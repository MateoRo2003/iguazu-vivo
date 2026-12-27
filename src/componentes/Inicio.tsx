"use client";

import type L from "leaflet";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { barrioDe, barrioPorId, conBarrio, type Barrio } from "@/lib/barrios";
import type { Resultado } from "@/lib/buscar";
import type { Extra } from "@/lib/extras";
import { CAPAS_FORO, capaDe, contar, hayFiltro, pasa, resumen, SIN_FILTRO, type Filtro } from "@/lib/filtros";
import { compartir } from "@/lib/cliente";
import { metrosDe, noPuedeCruzar, noPuedeEntrar, tramo } from "@/lib/fila";
import { distancia, type Punto } from "@/lib/geo";
import { lugarPorId, LUGARES } from "@/lib/lugares";
import { avisos as armarAvisos, titulo } from "@/lib/reportes";
import { DEMO } from "@/lib/modo";
import type { EnMapa } from "@/lib/temas";
import { duracion, plural, textoCompartir, tiempo } from "@/lib/textos";
import { conReciente, guardarRecientes, leerRecientes } from "@/lib/sugerencias";
import { HORA, LISTA_TIPOS, MIN, TIPOS, type Estado, type Fila, type Sentido, type TipoReporte } from "@/lib/tipos";
import { VER_TODO } from "./Barra";
import { Buscador } from "./Buscador";
import { Capas, ListaBarrios, VerBarrio, VerSitio } from "./Curiosos";
import { Chips, Filtros, Solapas } from "./Filtros";
import { Guia } from "./Guia";
import { Icono } from "./Icono";
import { Sugerencias } from "./Sugerencias";
import Mapa, { ADUANA, CENTRO, type Linea } from "./Mapa";
import { Calle, Detalle, ElegirTipo, Lista, Lugar, Marcar, Titulo } from "./Panel";
import { ComoFunciona, Puente, SENTIDOS, Vistazo } from "./Puente";
import { useUbicacion, type Falla } from "./ubicacion";

/** Lo que este teléfono recuerda: su lugar en la fila, sus reportes y sus votos. */
interface Propio {
  fila: Fila | null;
  reportes: string[];
  votos: Record<string, "si" | "no">;
  vioGuia: boolean;
}

function leerPropio(): Propio {
  const vacio: Propio = { fila: null, reportes: [], votos: {}, vioGuia: false };
  try {
    const p = { ...vacio, ...JSON.parse(localStorage.getItem("iguazu-en-vivo") ?? "{}") } as Propio;
    return p.fila && Date.now() - p.fila.entro > 4 * HORA ? { ...p, fila: null } : p;
  } catch {
    return vacio;
  }
}

const aTexto = (p: Punto) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
function aPunto(t: string | null): Punto | null {
  const [lat, lng] = (t ?? "").split(",").map(Number);
  return t && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

const bordeDe = (b: Barrio) => b.borde.map(([x, y]): [number, number] => [y, x]);

/** El filtro y las capas siguen puestos al volver del foro, y se pierden al cerrar la página. */
const memoria: { filtro: Filtro; extras: Extra[] } = { filtro: SIN_FILTRO, extras: [] };

/**
 * Lo que muestra el panel vive en la dirección (?ver=…): así funciona el botón de volver del teléfono
 * y se puede compartir un aviso.
 */
function useVista() {
  const q = useSearchParams();
  const abierta = q.get("ver") !== null;
  const empujada = useRef(false);
  const ir = useCallback((v: Record<string, string>) => {
    const url = `/?${new URLSearchParams(v)}`;
    if (abierta) return history.replaceState(null, "", url);
    empujada.current = true;
    history.pushState(null, "", url);
  }, [abierta]);
  const cerrar = useCallback(() => {
    if (empujada.current) history.back();
    else history.replaceState(null, "", "/");
    empujada.current = false;
  }, []);
  useEffect(() => {
    const alVolver = () => void (empujada.current = false);
    addEventListener("popstate", alVolver);
    return () => removeEventListener("popstate", alVolver);
  }, []);
  const tipo = LISTA_TIPOS.find((t) => t === q.get("tipo")) ?? null;
  const ver = q.get("ver");
  return { ver: ver === "marcar" && !tipo ? "reportar" : ver, tipo, id: q.get("id"), en: q.get("en"), revisar: q.has("elegido"), ir, cerrar };
}

/** Arrastrar hacia abajo la hoja del teléfono la cierra, como en cualquier app. */
function useArrastre(cerrar: () => void) {
  const hoja = useRef<HTMLElement>(null);
  const desde = useRef<number | null>(null);
  const mover = (y: number) => void (hoja.current!.style.transform = y > 0 ? `translateY(${y}px)` : "");
  return {
    hoja,
    agarre: {
      onPointerDown: (e: React.PointerEvent) => {
        desde.current = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: React.PointerEvent) => desde.current !== null && mover(e.clientY - desde.current),
      onPointerUp: (e: React.PointerEvent) => {
        const y = e.clientY - (desde.current ?? e.clientY);
        desde.current = null;
        mover(0);
        if (y > 50) cerrar();
      },
      onPointerCancel: () => {
        desde.current = null;
        mover(0);
      },
    },
  };
}

export default function Inicio() {
  const { ver, tipo, id, en, revisar, ir, cerrar } = useVista();
  const { hoja, agarre } = useArrastre(cerrar);
  const mapaRef = useRef<L.Map | null>(null);
  const { yo, pedir } = useUbicacion();
  const [estado, setEstado] = useState<Estado | null>(null);
  const router = useRouter();
  const [ahora, setAhora] = useState(() => Date.now());
  const [sinRed, setSinRed] = useState(false);
  const [propio, setPropio] = useState(leerPropio);
  const [centro, setCentro] = useState<Punto>(CENTRO);
  const [filtro, setFiltro] = useState<Filtro>(memoria.filtro);
  const [extras, setExtras] = useState<Extra[]>(memoria.extras);
  const [foro, setForo] = useState<EnMapa[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  // Los datos de las calles pesan: se cargan cuando el mapa ya se ve
  const [calles, setCalles] = useState<typeof import("@/lib/calles") | null>(null);
  useEffect(() => void import("@/lib/calles").then(setCalles, () => {}), []);

  // Si el foro no responde, el mapa funciona igual
  useEffect(() => void fetch("/api/foro?mapa=1").then((r) => (r.ok ? r.json() : { posts: [] })).then((d) => setForo(d.posts), () => {}), []);

  // La respuesta guardada en Vercel puede ser más vieja que lo que ya se ve: solo se acepta si es más nueva
  const recibir = useCallback((e: Estado) => {
    setEstado((v) => (v && v.ahora > e.ahora ? v : e));
    setAhora(Date.now());
  }, []);

  const actualizar = useCallback(async () => {
    try {
      const r = await fetch("/api/estado");
      if (!r.ok) throw new Error();
      recibir(await r.json());
      setSinRed(false);
    } catch {
      setSinRed(true);
      setAhora(Date.now());
    }
  }, [recibir]);

  useEffect(() => {
    const siVisible = () => {
      if (!document.hidden) void actualizar();
    };
    const primera = setTimeout(siVisible, 0);
    const cada = setInterval(siVisible, 30_000);
    document.addEventListener("visibilitychange", siVisible);
    return () => {
      clearTimeout(primera);
      clearInterval(cada);
      document.removeEventListener("visibilitychange", siVisible);
    };
  }, [actualizar]);

  useEffect(() => {
    try {
      localStorage.setItem("iguazu-en-vivo", JSON.stringify(propio));
    } catch {}
  }, [propio]);

  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  const avisar = useCallback((texto: string) => {
    setMensaje(texto);
    clearTimeout(reloj.current);
    reloj.current = setTimeout(() => setMensaje(null), 5000);
  }, []);

  /** Manda una acción. Devuelve la respuesta, o null si falló (y ya avisó por qué). */
  async function mandar<T>(ruta: string, cuerpo: object): Promise<T | null> {
    setOcupado(true);
    try {
      const r = await fetch(`/api/${ruta}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
      });
      const d = await r.json();
      if (!r.ok) {
        // El servidor ya no lo tiene en la fila: este teléfono tampoco
        if (ruta === "puente" && r.status === 409 && d.error.startsWith("No figurás")) setPropio((p) => ({ ...p, fila: null }));
        avisar(d.error);
        return null;
      }
      recibir(d.estado);
      return d;
    } catch {
      avisar("No hay conexión. Probá de nuevo.");
      return null;
    } finally {
      setOcupado(false);
    }
  }

  // Al cambiar lo que muestra el panel: arriba de todo y con el foco ahí, para quien usa teclado o lector de pantalla
  const vista = [ver, tipo, id, en].join("|");
  const vistaAnterior = useRef(vista);
  useEffect(() => {
    if (vistaAnterior.current === vista) return;
    vistaAnterior.current = vista;
    hoja.current?.scrollTo(0, 0);
    // El buscador pone el foco en su campo
    if (ver !== "buscar") hoja.current?.focus({ preventScroll: true });
  }, [vista, hoja, ver]);

  useEffect(() => {
    const verTodo = () => void mapaRef.current?.setView(CENTRO, 14);
    addEventListener(VER_TODO, verTodo);
    return () => removeEventListener(VER_TODO, verTodo);
  }, []);

  const sinUbicacion = (f: Falla) =>
    avisar(f === "bloqueada" ? "La ubicación está bloqueada. Activala para esta página en los permisos del navegador." : "No pudimos ver tu ubicación. Fijate que esté prendida en el teléfono.");

  // ===== Puente =====
  /** Revisa acá, en el teléfono, que la persona esté donde dice: la ubicación no se manda. */
  function desdeElPuente(porQueNo: (p: Punto) => string | null, seguir: () => void) {
    // En la demostración se prueba desde cualquier lado
    if (DEMO) return seguir();
    avisar("Viendo dónde estás…");
    pedir({
      listo(p) {
        if (p.precision > 150) return avisar("Tu ubicación es muy aproximada. Esperá unos segundos y probá de nuevo.");
        const no = porQueNo(p);
        if (no) avisar(no);
        else seguir();
      },
      fallo: sinUbicacion,
    });
  }
  const entrar = (sentido: Sentido) => desdeElPuente((p) => noPuedeEntrar(sentido, p), () => void sumarse(sentido));
  const cruzar = () => desdeElPuente((p) => noPuedeCruzar(propio.fila!.sentido, p), () => void contarCruce());
  async function sumarse(sentido: Sentido) {
    const d = await mandar<{ fila: Fila }>("puente", { accion: "entrar", sentido });
    if (!d) return;
    setPropio((p) => ({ ...p, fila: d.fila }));
    avisar("Listo. Cuando pases el último control, volvé y tocá “Ya crucé”.");
  }
  function marcarCola() {
    const { sentido } = propio.fila!;
    avisar("Buscando dónde estás…");
    pedir({
      // La cuenta se hace acá: la ubicación no sale del teléfono
      async listo(p) {
        if (p.precision > 150) return avisar("Tu ubicación es muy aproximada. Esperá unos segundos y probá de nuevo.");
        const metros = metrosDe(sentido, p);
        if (metros === null) return avisar("No parece que estés en la ruta al puente.");
        const d = await mandar<{ fila: Fila }>("puente", { accion: "cola", metros });
        if (!d) return;
        setPropio((x) => ({ ...x, fila: d.fila }));
        avisar("Gracias, ya se ve en el mapa hasta dónde llega.");
      },
      fallo: sinUbicacion,
    });
  }
  async function contarCruce() {
    const d = await mandar<{ tardo: number }>("puente", { accion: "cruzar" });
    if (!d) return;
    setPropio((p) => ({ ...p, fila: null }));
    avisar(`¡Gracias! Tardaste ${duracion(d.tardo)}. Ya les sirve a los que vienen atrás.`);
  }
  async function salir() {
    if (await mandar("puente", { accion: "salir" })) setPropio((p) => ({ ...p, fila: null }));
  }
  const cartelAduana = useMemo(() => {
    const t = estado && ([["Foz", estado.puente.ida], ["Arg.", estado.puente.vuelta]] as const).flatMap(([n, e]) => {
      const min = tiempo(e, ahora);
      return min ? [`${n} ${min} min`] : [];
    });
    return t?.length ? t.join(" · ") : "¿Hay fila?";
  }, [estado, ahora]);

  // ===== Reportes =====
  const todos = useMemo(() => armarAvisos((estado?.reportes ?? []).filter((r) => r.vence > ahora)), [estado, ahora]);
  const elegido = ver === "aviso" ? todos.find((a) => a.clave === id) : undefined;
  const cuentas = useMemo(() => contar(filtro, todos, foro), [filtro, todos, foro]);
  // Lo que más hay va primero. Respeta el barrio filtrado, porque al elegir un problema el barrio queda puesto
  const enElMapa = [...LISTA_TIPOS, ...CAPAS_FORO].map((c) => ({ capa: c, n: cuentas.capa(c) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 6);
  const avisos = useMemo(() => todos.filter((a) => pasa(filtro, a.tipo, a.reportes[0].barrio)), [todos, filtro]);
  // El que se está mirando se ve aunque el filtro lo deje afuera
  const enMapa = useMemo(() => (elegido && !avisos.includes(elegido) ? [...avisos, elegido] : avisos), [avisos, elegido]);
  const publicaciones = useMemo(() => foro.filter((p) => pasa(filtro, capaDe(p), p.lugar.barrio)), [foro, filtro]);
  const barrioVisto = useMemo(() => {
    const b = barrioPorId(filtro.barrio);
    return b && bordeDe(b);
  }, [filtro.barrio]);
  function filtrar(f: Filtro) {
    memoria.filtro = f;
    setFiltro(f);
  }
  /** Si el mapa está en otro lado, "Ver 7 resultados" no mostraría ninguno. */
  function encontrar(f: Filtro) {
    const puntos = [
      ...todos.filter((a) => pasa(f, a.tipo, a.reportes[0].barrio)).map((a) => a.reportes[0]),
      ...foro.filter((p) => pasa(f, capaDe(p), p.lugar.barrio)).map((p) => p.lugar),
    ].map((p): [number, number] => [p.lat, p.lng]);
    if (!hayFiltro(f) || !puntos.length) return;
    // Cuando la hoja ya bajó y el mapa volvió a su tamaño
    setTimeout(() => {
      const m = mapaRef.current;
      m?.invalidateSize({ animate: false });
      if (m && !puntos.some((p) => m.getBounds().contains(p))) m.fitBounds(puntos, { padding: [60, 60], maxZoom: 16 });
    }, 60);
  }
  function sumar(e: Extra[]) {
    memoria.extras = e;
    setExtras(e);
  }
  const barrioElegido = ver === "barrio" ? barrioPorId(id) : null;
  const sitio = ver === "sitio" ? lugarPorId(id) : null;
  // El que se está mirando se ve aunque su grupo no esté puesto
  const sitios = useMemo(
    () => LUGARES.filter((l) => l === sitio || (extras.includes(l.grupo) && (!filtro.barrio || l.barrio === filtro.barrio))),
    [extras, sitio, filtro.barrio],
  );
  const trazos = useMemo(() => {
    const t: Record<string, Linea> = {};
    for (const a of todos) {
      const c = TIPOS[a.tipo].cuadra && calles?.cuadraDe(a.reportes[0], 30);
      if (c) t[a.clave] = c.puntos;
    }
    return t;
  }, [todos, calles]);

  const lugar = useMemo(() => (ver === "lugar" ? aPunto(en) : null), [ver, en]);
  const marcando = ver === "marcar" ? tipo : null;
  /** Punto del que se habla: el que tocaron, o el centro del mapa mientras se marca. */
  const punto = lugar ?? (marcando ? centro : null);
  const foco = useMemo(() => {
    if (!punto) return null;
    const cuadra = calles?.cuadraDe(punto, marcando ? 40 : 15) ?? null;
    // Desde el buscador se llega justo a una esquina: se nombra la esquina
    const esquina = marcando ? null : calles?.lugarDe(punto, 3);
    return { cuadra, nombre: esquina ?? (cuadra && calles!.nombreCuadra(cuadra)), barrio: barrioDe(punto), adentro: calles?.enIguazu(punto) ?? true };
  }, [punto, calles, marcando]);
  const porBarrio = marcando && TIPOS[marcando].porBarrio;
  /** Una calle entera, elegida en el buscador. */
  const calle = useMemo(() => {
    const tramos = ver === "calle" && id ? calles?.CALLES.get(id) : undefined;
    return tramos ? { nombre: id!, tramos, esquinas: calles!.esquinasDe(id!) } : null;
  }, [ver, id, calles]);
  // De a 500 m: así el mapa no se mueve solo cada vez que la fila crece un poco
  const [filaIda, filaVuelta] = SENTIDOS.map((s) => Math.ceil((estado?.puente[s].cola?.metros ?? 0) / 500) * 500);
  const encuadre = useMemo(() => {
    if (ver === "puente") return filaIda || filaVuelta ? [tramo("ida", filaIda), tramo("vuelta", filaVuelta)] : null;
    return calle?.tramos ?? (barrioElegido && [bordeDe(barrioElegido)]);
  }, [ver, filaIda, filaVuelta, calle, barrioElegido]);
  const callesDelBarrio = useMemo(() => (barrioElegido && calles ? calles.callesEn(barrioElegido.borde) : null), [barrioElegido, calles]);
  const enCalle = useMemo(
    () => (calle ? todos.filter((a) => !TIPOS[a.tipo].porBarrio && calles!.cuadraDe(a.reportes[0], 30)?.calle === calle.nombre) : []),
    [calle, calles, todos],
  );
  const resaltado = useMemo(() => {
    if (calle) return { linea: calle.tramos };
    if (barrioElegido) return { linea: bordeDe(barrioElegido), barrio: true };
    if (porBarrio) return foco?.barrio ? { linea: bordeDe(foco.barrio), barrio: true } : null;
    return foco?.cuadra ? { linea: foco.cuadra.puntos } : null;
  }, [foco, porBarrio, calle, barrioElegido]);

  /** Lo del foro que habla de la calle tocada, en cualquiera de sus cuadras. */
  const sobreEsto = useMemo(() => {
    if (!lugar) return [];
    const { cuadra } = foco!;
    const centro = cuadra ? calles!.medioDe(cuadra) : lugar;
    return foro.filter((p) => (cuadra?.calle && cuadra.calle === p.lugar.calle) || distancia(p.lugar, centro) < 30 || distancia(p.lugar, lugar) < 5);
  }, [lugar, foco, calles, foro]);

  const destino =
    ver === "puente" ? (encuadre || !estado ? null : `${aTexto(ADUANA)},15`)
    : lugar ? `${aTexto(lugar)},16`
    : marcando && aPunto(en) ? `${en},17`
    : sitio ? `${aTexto(sitio)},16`
    : elegido ? `${aTexto(elegido.reportes[0])},${elegido.zona ? 14 : 16}`
    : null;

  function tocar(p: Punto, metros: number) {
    const punto = calles?.cuadraDe(p, metros)?.punto ?? p;
    if (calles && !calles.enIguazu(punto)) return avisar("Solo se puede avisar adentro de Puerto Iguazú.");
    if (marcando) return void mapaRef.current!.setView([punto.lat, punto.lng], Math.max(16, mapaRef.current!.getZoom()));
    ir({ ver: "lugar", en: aTexto(punto) });
  }

  function alBuscar(r: Resultado) {
    guardarRecientes(conReciente(leerRecientes(), r));
    if (r.tipo === "calle") return ir({ ver: "calle", id: r.nombre });
    if (r.tipo === "esquina") return ir({ ver: "lugar", en: aTexto(r.punto) });
    if (r.tipo === "sitio") return ir({ ver: "sitio", id: r.id });
    if (r.tipo === "puente") return ir({ ver: "puente" });
    if (r.tipo === "turno") return router.push("/farmacias");
    // El barrio se suma a los problemas que ya estén filtrados
    const f = r.tipo === "barrio" ? { ...filtro, barrio: r.id } : { ...filtro, capas: [r.capa] };
    filtrar(f);
    encontrar(f);
    cerrar();
  }

  function marcar(t: TipoReporte, desde?: Punto) {
    // Sin un punto elegido arranca donde esté el mapa, acercado para que se distingan las calles
    ir({ ver: "marcar", tipo: t, en: aTexto(desde ?? centro), ...(desde && { elegido: "1" }) });
  }

  function ubicarme() {
    avisar("Buscando dónde estás…");
    pedir({
      listo(p) {
        if (calles && !calles.enIguazu(p)) return avisar("Parece que no estás en Puerto Iguazú. Buscá la calle o tocala en el mapa.");
        if (p.precision > 300) avisar("Tu ubicación es aproximada: estás en algún lugar del círculo azul.");
        else setMensaje(null);
        mapaRef.current?.setView([p.lat, p.lng], p.precision > 1000 ? 14 : p.precision > 300 ? 15 : 17);
      },
      fallo: sinUbicacion,
    });
  }

  async function confirmar(t: TipoReporte) {
    const p = (!porBarrio && foco?.cuadra?.punto) || centro;
    const d = await mandar<{ id: string; que: "nuevo" | "sumado" | "repetido" }>("reportes", { tipo: t, lat: p.lat, lng: p.lng });
    if (!d) return;
    if (d.que === "nuevo") setPropio((x) => ({ ...x, reportes: [d.id, ...x.reportes].slice(0, 50) }));
    if (d.que === "sumado") setPropio((x) => ({ ...x, votos: { ...x.votos, [d.id]: "si" } }));
    filtrar(SIN_FILTRO);
    cerrar();
    avisar(
      { nuevo: "Gracias, ya está en el mapa.", sumado: "Ya lo habían avisado: sumamos tu confirmación.", repetido: "Ese ya lo habías avisado." }[d.que],
    );
  }

  async function votar(voto: "si" | "no") {
    const ids = elegido!.reportes.map((r) => r.id);
    const mio = ids.length === 1 && propio.reportes.includes(ids[0]);
    if (!(await mandar("votos", { ids, voto }))) return;
    setPropio((p) => ({
      ...p,
      votos: Object.fromEntries([...ids.map((x) => [x, voto] as const), ...Object.entries(p.votos).filter(([x]) => !ids.includes(x))].slice(0, 200)),
    }));
    if (mio) cerrar();
    avisar(mio ? "Listo, lo sacamos." : "Gracias por avisar.");
  }

  const verAviso = (clave: string) => ver !== "marcar" && ir({ ver: "aviso", id: clave });
  const verBarrio = (b: string) => ver !== "marcar" && ir({ ver: "barrio", id: b });
  const verSitio = (s: string) => ver !== "marcar" && ir({ ver: "sitio", id: s });
  const vistazo = <Vistazo estado={estado} ahora={ahora} fila={propio.fila} onPuente={() => ir({ ver: "puente" })} />;
  const lista = (conCierre: boolean) => (
    <Lista
      avisos={avisos} foro={publicaciones} filtro={resumen(filtro)} ahora={ahora} cargado={Boolean(estado)} onElegir={verAviso}
      onQuitarFiltro={() => filtrar(SIN_FILTRO)}
      onReportar={() => ir({ ver: "reportar" })} onCerrar={conCierre ? cerrar : undefined}
    />
  );

  return (
    <div className={`pantalla ver-${ver ?? "mapa"}`}>
      <Mapa
        mapaRef={mapaRef} avisos={enMapa} foro={publicaciones} todo={hayFiltro(filtro)} barrio={barrioVisto} trazos={trazos} elegido={elegido?.clave ?? null} resaltado={resaltado}
        marcando={marcando && TIPOS[marcando].icono} destino={destino} encuadre={encuadre} puente={cartelAduana} colas={estado?.puente ?? null} ahora={ahora} yo={yo}
        verBarrios={extras.includes("barrios")} verTransito={extras.includes("transito")} sitios={sitios} sitio={sitio?.id ?? null}
        onBarrio={verBarrio} onSitio={verSitio} onSinTransito={() => avisar("No se pudo cargar el tránsito. Probá de nuevo más tarde.")}
        cuadraEn={calles && ((p, m) => calles.cuadraDe(p, m)?.puntos ?? null)}
        onElegir={verAviso} onMover={setCentro} onTocar={tocar} onForo={(p) => ver !== "marcar" && ir({ ver: "lugar", en: aTexto(p) })} onAduana={() => ver !== "marcar" && ir({ ver: "puente" })}
      >
        <div className="arriba">
          <div className="buscar-fila">
            <button className="abrir-buscador" onClick={() => ir({ ver: "buscar" })}><Icono n="buscar" /> Buscar calle o barrio</button>
            <button className="abrir-filtros" aria-label="Qué ver en el mapa" onClick={() => ir({ ver: "filtros" })}><Icono n="filtros" /></button>
          </div>
          <Chips filtro={filtro} extras={extras} onCambio={filtrar} onExtras={sumar} />
        </div>
        <button className="ubicarme" aria-label="Dónde estoy" title="Dónde estoy" onClick={ubicarme}><Icono n="ubicar" /></button>
        <div className="mensaje" role="status">{mensaje && <p>{mensaje}</p>}</div>
      </Mapa>

      <aside ref={hoja} tabIndex={-1} className="hoja" aria-label="Información">
        {ver && <div className="agarre" {...agarre} />}
        {ver === "puente" && <Puente
          estado={estado} ahora={ahora} fila={propio.fila} ocupado={ocupado}
          onEntrar={entrar} onMarcar={marcarCola} onCruzar={cruzar} onSalir={salir} onCompartir={() => compartir(textoCompartir(estado!, Date.now()), "/?ver=puente")} onCerrar={cerrar}
        />}
        <div className="panel">
          {sinRed && (
            <p className="sin-red">Sin conexión.{estado && ` Estos datos son de hace ${duracion(Math.max(MIN, ahora - estado.ahora))}.`}</p>
          )}
          {ver === "puente" ? (
            <ComoFunciona />
          ) : ver === "reportar" ? (
            <ElegirTipo onElegir={(t) => marcar(t)} onCerrar={cerrar} />
          ) : ver === "marcar" ? (
            <Marcar
              tipo={tipo!} ocupado={ocupado} adentro={foco?.adentro ?? true} revisar={revisar}
              donde={(porBarrio ? null : foco?.nombre) ?? (foco?.barrio ? conBarrio(foco.barrio) : null)}
              onUbicarme={ubicarme} onConfirmar={() => confirmar(tipo!)} onCerrar={cerrar}
            />
          ) : ver === "filtros" || ver === "capas" ? (
            <>
              <Solapas capas={ver === "capas"} onIr={(v) => ir({ ver: v })} onCerrar={cerrar} />
              {ver === "capas" ? <Capas extras={extras} onCambio={sumar} onBarrios={() => ir({ ver: "barrios" })} onCerrar={cerrar} />
              : <Filtros filtro={filtro} cuentas={cuentas} onCambio={filtrar} onCerrar={() => { cerrar(); encontrar(filtro); }} />}
            </>
          ) : ver === "barrios" ? (
            <ListaBarrios cuantos={cuentas.barrio} onElegir={verBarrio} onCerrar={cerrar} />
          ) : barrioElegido ? (
            <VerBarrio
              barrio={barrioElegido} calles={callesDelBarrio} ahora={ahora} onAviso={verAviso} onSitio={verSitio} onCerrar={cerrar}
              avisos={todos.filter((a) => a.reportes[0].barrio === barrioElegido.id)} posts={foro.filter((p) => p.lugar.barrio === barrioElegido.id)}
              onSolo={() => {
                filtrar({ barrio: barrioElegido.id, capas: [] });
                cerrar();
              }}
            />
          ) : sitio ? (
            <VerSitio sitio={sitio} onAvisar={() => tocar(sitio, 60)} onBarrio={() => verBarrio(sitio.barrio!)} onCerrar={cerrar} />
          ) : ver === "buscar" ? (
            <>
              <Titulo onCerrar={cerrar}>Buscar en el mapa</Titulo>
              <Buscador etiqueta="Calle, esquina o barrio" enfocar onElegir={alBuscar}>
                <button className="btn btn-borde btn-icono" onClick={() => { cerrar(); ubicarme(); }}><Icono n="ubicar" /> Usar mi ubicación</button>
                <Sugerencias ahora={enElMapa} onElegir={alBuscar} />
                <p className="nota">También podés escribir una esquina, como “Misiones y Brasil”.</p>
              </Buscador>
            </>
          ) : calle ? (
            <Calle
              nombre={calle.nombre} esquinas={calle.esquinas} cerca={enCalle} posts={foro.filter((p) => p.lugar.calle === calle.nombre)} ahora={ahora}
              onAviso={verAviso} onEsquina={(p) => ir({ ver: "lugar", en: aTexto(p) })} onCerrar={cerrar}
            />
          ) : lugar ? (
            <Lugar
              nombre={foco?.nombre ?? null} barrio={foco?.barrio ? conBarrio(foco.barrio) : null} ahora={ahora}
              cerca={todos.filter((a) =>
                TIPOS[a.tipo].porBarrio ? foco?.barrio && a.reportes[0].barrio === foco.barrio.id : distancia(a.reportes[0], lugar) < 80,
              )}
              posts={sobreEsto} escribir={`/foro/nuevo?${new URLSearchParams({ en: aTexto(lugar) })}`} corregir={`/sugerencias?${new URLSearchParams({ tema: "calle", en: aTexto(lugar) })}`}
              onAviso={verAviso} onElegir={(t) => marcar(t, lugar)} onCerrar={cerrar}
              onBarrio={() => verBarrio(foco!.barrio!.id)}
            />
          ) : elegido ? (
            <Detalle
              aviso={elegido} ahora={ahora} ocupado={ocupado}
              propio={elegido.reportes.some((r) => propio.reportes.includes(r.id))}
              voto={elegido.reportes.map((r) => propio.votos[r.id]).find(Boolean)}
              onVotar={votar} onTambien={() => marcar(elegido.tipo, elegido.reportes[0])}
              onCompartir={() => compartir(titulo(elegido), `/?${new URLSearchParams({ ver: "aviso", id: elegido.clave })}`)}
              onCerrar={cerrar}
            />
          ) : ver ? (
            <>
              {ver === "aviso" && estado && <p className="sin-red">Ese aviso ya no está: se resolvió o venció.</p>}
              {lista(true)}
            </>
          ) : (
            <>
              <div className="asomar">
                <button onClick={() => ir({ ver: "avisos" })}>
                  <small>{hayFiltro(filtro) ? `Solo: ${resumen(filtro)}` : "En la ciudad"}</small>
                  <b>{!estado ? "…" : hayFiltro(filtro) ? (cuentas.total ? plural(cuentas.total, "resultado") : "No hay nada") : todos.length ? plural(todos.length, "aviso") : "Todo tranquilo"} <Icono n="arriba" /></b>
                </button>
                {vistazo}
              </div>
              <div className="solo-ancho">{vistazo}{lista(false)}</div>
            </>
          )}
        </div>
      </aside>

      {!propio.vioGuia && <Guia onCerrar={() => setPropio((p) => ({ ...p, vioGuia: true }))} />}
    </div>
  );
}
