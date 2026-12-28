"use client";

import type L from "leaflet";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { barrioDe, barrioPorId, conBarrio, type Barrio } from "@/lib/barrios";
import type { Resultado } from "@/lib/buscar";
import { compartir, useAcostado, useAncho } from "@/lib/cliente";
import type { Extra } from "@/lib/extras";
import { metrosDe, noPuedeCruzar, noPuedeEntrar, tramo } from "@/lib/fila";
import { capaDe, contar, hayFiltro, nombreCapa, pasa, SIN_FILTRO, type Filtro } from "@/lib/filtros";
import { distancia, type Punto } from "@/lib/geo";
import { lugarPorId, LUGARES } from "@/lib/lugares";
import { DEMO } from "@/lib/modo";
import { avisos as armarAvisos, donde, titulo } from "@/lib/reportes";
import { conReciente, guardarRecientes, leerRecientes } from "@/lib/sugerencias";
import type { EnMapa } from "@/lib/temas";
import { duracion, enEsquina, plural, textoCompartir, tiempo } from "@/lib/textos";
import { MIN, TIPOS, type Estado, type Fila, type Sentido, type TipoReporte } from "@/lib/tipos";
import { VER_TODO } from "./Barra";
import { Buscador } from "./Buscador";
import { ListaBarrios, VerBarrio, VerSitio } from "./Curiosos";
import { VerFarmacia } from "./Farmacia";
import { Puestos, QueVer, SolapasAvisos } from "./Filtros";
import { Asoma, DosDatos, INICIO, useDeslizar } from "./Hoja";
import { Icono } from "./Icono";
import Mapa, { ADUANA, CENTRO, verCiudad, type Linea } from "./Mapa";
import { Demo, Marca } from "./Marca";
import { SENTIDOS } from "./Minutos";
import { Calle, Detalle, ElegirTipo, Lista, Listo, Lugar, Marcar, type Termino } from "./Panel";
import { Pista } from "./Pista";
import { Puente } from "./Puente";
import { FilaPuente } from "./Resumen";
import { Sugerencias } from "./Sugerencias";
import { Titulo } from "./Titulo";
import { BloqueTurno, turnoDe, useTurnos } from "./Turno";
import { useUbicacion, type Falla } from "./ubicacion";
import { leerPropio, useVista } from "./vista";

const aTexto = (p: Punto) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
function aPunto(t: string | null): Punto | null {
  const [lat, lng] = (t ?? "").split(",").map(Number);
  return t && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

const bordeDe = (b: Barrio) => b.borde.map(([x, y]): [number, number] => [y, x]);

/** El filtro y las capas siguen puestos al volver del foro, y se pierden al cerrar la página. */
const memoria: { filtro: Filtro; extras: Extra[] } = { filtro: SIN_FILTRO, extras: [] };
const recordar = (x: Partial<typeof memoria>) => void Object.assign(memoria, x);

export default function Inicio() {
  const { ver, tipo, id, en, que, sinMapa, ir, cerrar } = useVista();
  const ancho = useAncho();
  const acostado = useAcostado();
  const inicio = !ver || (ver === "avisos" && !ancho && !acostado);
  /** En el teléfono el mapa ocupa todo y lo demás va en una hoja que se desliza. Al marcar no: ahí el mapa no puede cambiar de tamaño. */
  const enHoja = !ancho && !acostado && (inicio || (!sinMapa && ver !== "marcar" && ver !== "listo"));
  const hoja = useRef<HTMLElement>(null);
  const mapaRef = useRef<L.Map | null>(null);
  const { yo, pedir } = useUbicacion();
  const [estado, setEstado] = useState<Estado | null>(null);
  const meses = useTurnos();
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
  const [subida, setSubida] = useState({ vista, si: false });
  if (subida.vista !== vista) setSubida({ vista, si: false });
  /** En el inicio, abierta es la lista de avisos y tiene su dirección. En lo demás, solo se ve más. */
  const abierta = enHoja && (inicio ? ver === "avisos" : subida.si);
  function subir(abrir: boolean) {
    if (!inicio) setSubida({ vista, si: abrir });
    else if (abrir) ir({ ver: "avisos" });
    else cerrar();
  }
  const vistaAnterior = useRef(vista);
  useEffect(() => {
    if (vistaAnterior.current === vista) return;
    vistaAnterior.current = vista;
    hoja.current?.scrollTo(0, 0);
    // El buscador pone el foco en su campo
    if (ver !== "buscar") hoja.current?.focus({ preventScroll: true });
  }, [vista, hoja, ver]);
  useDeslizar(hoja, { clave: !enHoja ? null : inicio ? INICIO : vista, abierta, alCambiar: subir, alBajar: inicio ? undefined : cerrar });

  useEffect(() => {
    const verTodo = () => void (mapaRef.current && verCiudad(mapaRef.current));
    addEventListener(VER_TODO, verTodo);
    return () => removeEventListener(VER_TODO, verTodo);
  }, []);

  useEffect(() => {
    if (!ver) return;
    const conEscape = (e: KeyboardEvent) => void (e.key === "Escape" && cerrar());
    addEventListener("keydown", conEscape);
    return () => removeEventListener("keydown", conEscape);
  }, [ver, cerrar]);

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
    avisar(`Gracias. Tardaste ${duracion(d.tardo)}, y ya les sirve a los que vienen atrás.`);
  }
  async function salir() {
    if (await mandar("puente", { accion: "salir" })) setPropio((p) => ({ ...p, fila: null }));
  }
  const cartelAduana = useMemo(() => {
    const t = estado && ([["A Foz", estado.puente.ida], ["A Argentina", estado.puente.vuelta]] as const).flatMap(([n, e]) => {
      const min = tiempo(e, ahora);
      return min ? [`${n}, ${min} minutos`] : [];
    });
    return t?.length ? t.join(". ") : "Sin datos de la fila";
  }, [estado, ahora]);

  // ===== Reportes =====
  const todos = useMemo(() => armarAvisos((estado?.reportes ?? []).filter((r) => r.vence > ahora)), [estado, ahora]);
  // El recién publicado se busca por su reporte: si completó un barrio, ya es parte de otro aviso
  const elegido = ver === "aviso" ? todos.find((a) => a.clave === id) : ver === "listo" ? todos.find((a) => a.reportes.some((r) => r.id === id)) : undefined;
  const cuentas = useMemo(() => contar(filtro, todos, foro), [filtro, todos, foro]);
  const avisos = useMemo(() => todos.filter((a) => pasa(filtro, a.tipo, a.reportes[0].barrio)), [todos, filtro]);
  // El que se está mirando se ve aunque el filtro lo deje afuera
  const enMapa = useMemo(() => (elegido && !avisos.includes(elegido) ? [...avisos, elegido] : avisos), [avisos, elegido]);
  const publicaciones = useMemo(() => foro.filter((p) => pasa(filtro, capaDe(p), p.lugar.barrio)), [foro, filtro]);
  const barrioVisto = useMemo(() => {
    const b = barrioPorId(filtro.barrio);
    return b && bordeDe(b);
  }, [filtro.barrio]);
  function filtrar(f: Filtro) {
    recordar({ filtro: f });
    setFiltro(f);
  }
  /** Si el mapa está en otro lado, elegir "Luz" no mostraría ninguno. */
  function encontrar(f: Filtro) {
    const puntos = [
      ...todos.filter((a) => pasa(f, a.tipo, a.reportes[0].barrio)).map((a) => a.reportes[0]),
      ...foro.filter((p) => pasa(f, capaDe(p), p.lugar.barrio)).map((p) => p.lugar),
    ].map((p): [number, number] => [p.lat, p.lng]);
    if (!hayFiltro(f) || !puntos.length) return;
    // Cuando el mapa ya volvió a su tamaño
    setTimeout(() => {
      const m = mapaRef.current;
      m?.invalidateSize({ animate: false });
      if (m && !puntos.some((p) => m.getBounds().contains(p))) m.fitBounds(puntos, { padding: [60, 60], maxZoom: 16 });
    }, 60);
  }
  function sumar(e: Extra[]) {
    recordar({ extras: e });
    setExtras(e);
  }
  const barrioElegido = ver === "barrio" ? barrioPorId(id) : null;
  const sitio = ver === "sitio" ? lugarPorId(id) : null;
  const farmacia = meses && turnoDe(meses, ahora);
  const sitioTurno = farmacia && lugarPorId(farmacia.farmacia.sitio);
  // Con un filtro se ve solo lo que se eligió: la de turno queda si se la está mirando o si se sumaron las farmacias
  const turnoEnMapa =
    sitioTurno && (ver === "farmacia" || !hayFiltro(filtro) || (extras.includes("farmacias") && (!filtro.barrio || sitioTurno.barrio === filtro.barrio)))
      ? sitioTurno : null;
  // El que se está mirando se ve aunque su grupo no esté puesto
  const sitios = useMemo(
    () => LUGARES.filter((l) => l !== sitioTurno && (l === sitio || (extras.includes(l.grupo) && (!filtro.barrio || l.barrio === filtro.barrio)))),
    [extras, sitio, sitioTurno, filtro.barrio],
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
  const zonaElegida = elegido?.zona ?? null;
  const encuadre = useMemo(() => {
    if (ver === "puente") return filaIda || filaVuelta ? [tramo("ida", filaIda), tramo("vuelta", filaVuelta)] : null;
    // De un corte interesa hasta dónde llega: el barrio entero
    const barrio = barrioElegido ?? barrioPorId(zonaElegida);
    return calle?.tramos ?? (barrio && [bordeDe(barrio)]);
  }, [ver, filaIda, filaVuelta, calle, barrioElegido, zonaElegida]);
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
    : marcando ? (aPunto(en) ? `${en},17` : `${aTexto(CENTRO)},16`)
    : sitio ? `${aTexto(sitio)},16`
    : ver === "farmacia" && sitioTurno ? `${aTexto(sitioTurno)},16`
    : elegido && !elegido.zona ? `${aTexto(elegido.reportes[0])},16`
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
    if (r.tipo === "turno") return ir({ ver: "farmacia" });
    // El barrio se suma a los problemas que ya estén filtrados
    const f = r.tipo === "barrio" ? { ...filtro, barrio: r.id } : { ...filtro, capas: [r.capa] };
    filtrar(f);
    encontrar(f);
    cerrar();
  }

  function marcar(t: TipoReporte, desde?: Punto) {
    // Sin un punto elegido arranca donde esté el mapa, acercado para que se distingan las calles
    ir({ ver: "marcar", tipo: t, en: aTexto(desde ?? centro) });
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
    const d = await mandar<{ id: string; que: Termino }>("reportes", { tipo: t, lat: p.lat, lng: p.lng });
    if (!d) return;
    if (d.que === "nuevo") setPropio((x) => ({ ...x, reportes: [d.id, ...x.reportes].slice(0, 50) }));
    if (d.que === "sumado") setPropio((x) => ({ ...x, votos: { ...x.votos, [d.id]: "si" } }));
    filtrar(SIN_FILTRO);
    ir({ ver: "listo", id: d.id, que: d.que });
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
    avisar(mio ? "Listo, lo sacamos del mapa." : "Gracias por avisar.");
  }

  // Mientras se marca un lugar, tocar otra cosa del mapa no saca de ahí
  const libre = ver !== "marcar";
  // Desde la lista del teléfono, volver lleva otra vez a la lista
  const verAviso = (clave: string) => libre && ir({ ver: "aviso", id: clave }, ver === "avisos" || undefined);
  const verBarrio = (b: string) => libre && ir({ ver: "barrio", id: b });
  const verSitio = (s: string) => libre && ir(s === sitioTurno?.id ? { ver: "farmacia" } : { ver: "sitio", id: s });
  const verTurno = () => libre && ir({ ver: "farmacia" });
  const verPuente = () => libre && ver !== "puente" && ir({ ver: "puente" });
  const reportar = () => ir({ ver: "reportar" });
  function elegirSolapa(f: Filtro) {
    filtrar(f);
    encontrar(f);
  }

  const filtrada = hayFiltro(filtro);
  const unTipo = filtro.capas.length === 1 && filtro.capas[0] in TIPOS ? TIPOS[filtro.capas[0] as TipoReporte] : null;
  /** "3 cortes de luz en Villa Alta", "12 avisos". */
  const cuantos = !estado ? (sinRed ? "Sin conexión" : "Viendo qué pasa…") : [
    unTipo ? (avisos.length ? plural(avisos.length, ...unTipo.cuenta) : `No hay ${unTipo.cuenta[1]}`)
      : filtro.capas.length === 1 ? `${nombreCapa(filtro.capas[0])}: ${publicaciones.length || "nada"} en el mapa`
      : filtrada && cuentas.total ? plural(cuentas.total, "resultado")
      : !filtrada && todos.length ? plural(todos.length, "aviso") : "Nada por ahora",
    barrioPorId(filtro.barrio)?.nombre,
  ].filter(Boolean).join(" en ");
  const lista = <Lista avisos={avisos} foro={publicaciones} filtrada={filtrada} solo={Boolean(unTipo)} ahora={ahora} cargado={Boolean(estado)} sinRed={sinRed} onElegir={verAviso} onReportar={reportar} />;
  const tituloLista = <h2>{estado && todos.length ? `${plural(todos.length, "aviso")} ahora` : "Avisos"}</h2>;
  /** "Villa Alta, Santa Rita". */
  const lugares = [...new Set([...avisos.map((a) => enEsquina(donde(a))), ...publicaciones.map((p) => p.titulo)])].join(", ");
  const solapas = <SolapasAvisos filtro={filtro} onFiltro={elegirSolapa} />;

  function contenido() {
    if (ver === "farmacia") return <VerFarmacia meses={meses} ahora={ahora} onSitio={verSitio} onCerrar={cerrar} />;
    if (ver === "puente")
      return (
        <Puente
          estado={estado} ahora={ahora} fila={propio.fila} ocupado={ocupado} onEntrar={entrar} onMarcar={marcarCola} onCruzar={cruzar} onSalir={salir}
          onCompartir={() => compartir(textoCompartir(estado!, Date.now()), "/?ver=puente")} onCerrar={cerrar}
        />
      );
    if (ver === "reportar") return <ElegirTipo onElegir={(t) => marcar(t)} onCerrar={cerrar} />;
    if (marcando)
      return (
        <Marcar
          tipo={marcando} ocupado={ocupado} adentro={foco?.adentro ?? true} lugar={(porBarrio ? null : foco?.nombre) ?? (foco?.barrio ? conBarrio(foco.barrio) : null)}
          onUbicarme={ubicarme} onConfirmar={() => confirmar(marcando)} onCerrar={cerrar}
        />
      );
    if (ver === "listo" && (elegido || !estado) && (que === "nuevo" || que === "sumado" || que === "repetido"))
      return <Listo que={que} aviso={elegido} onOtra={reportar} onCompartir={() => compartirAviso()} onCerrar={cerrar} />;
    if (ver === "filtros" || ver === "capas")
      return (
        <QueVer
          lugares={ver === "capas"} filtro={filtro} extras={extras} cuentas={cuentas} onFiltro={filtrar} onExtras={sumar}
          onIr={(v) => ir({ ver: v })} onBarrios={() => ir({ ver: "barrios" })} onCerrar={() => { cerrar(); encontrar(filtro); }}
        />
      );
    if (ver === "barrios") return <ListaBarrios cuantos={cuentas.barrio} onElegir={verBarrio} onCerrar={cerrar} />;
    if (barrioElegido)
      return (
        <VerBarrio
          barrio={barrioElegido} calles={callesDelBarrio} ahora={ahora} onAviso={verAviso} onSitio={verSitio} onCerrar={cerrar}
          avisos={todos.filter((a) => a.reportes[0].barrio === barrioElegido.id)} posts={foro.filter((p) => p.lugar.barrio === barrioElegido.id)}
          onSolo={() => {
            filtrar({ barrio: barrioElegido.id, capas: [] });
            cerrar();
          }}
        />
      );
    if (sitio) return <VerSitio sitio={sitio} turno={farmacia} onAvisar={() => tocar(sitio, 60)} onBarrio={() => verBarrio(sitio.barrio!)} onTurno={verTurno} onCerrar={cerrar} />;
    if (ver === "buscar")
      return (
        <Buscador
          etiqueta="Calle, esquina o barrio" enfocar onElegir={alBuscar}
          antes={<button type="button" className="volver" aria-label="Volver al mapa" onClick={cerrar}><Icono n="volver" /></button>}
        >
          <h2 className="oculto">Buscar</h2>
          <Sugerencias turno={farmacia} onUbicarme={() => { cerrar(); ubicarme(); }} onElegir={alBuscar} />
        </Buscador>
      );
    if (calle)
      return (
        <Calle
          nombre={calle.nombre} esquinas={calle.esquinas} cerca={enCalle} posts={foro.filter((p) => p.lugar.calle === calle.nombre)} ahora={ahora}
          onAviso={verAviso} onEsquina={(p) => ir({ ver: "lugar", en: aTexto(p) })} onCerrar={cerrar}
        />
      );
    if (lugar)
      return (
        <Lugar
          nombre={foco?.nombre ?? null} barrio={foco?.barrio ? conBarrio(foco.barrio) : null} ahora={ahora}
          cerca={todos.filter((a) =>
            TIPOS[a.tipo].porBarrio ? foco?.barrio && a.reportes[0].barrio === foco.barrio.id : distancia(a.reportes[0], lugar) < 80,
          )}
          posts={sobreEsto} escribir={`/foro/nuevo?${new URLSearchParams({ en: aTexto(lugar) })}`} corregir={`/sugerencias?${new URLSearchParams({ tema: "calle", en: aTexto(lugar) })}`}
          onAviso={verAviso} onElegir={(t) => marcar(t, lugar)} onCerrar={cerrar} onBarrio={() => verBarrio(foco!.barrio!.id)}
        />
      );
    if (ver === "aviso" && elegido)
      return (
        <Detalle
          aviso={elegido} ahora={ahora} ocupado={ocupado} propio={elegido.reportes.some((r) => propio.reportes.includes(r.id))}
          voto={elegido.reportes.map((r) => propio.votos[r.id]).find(Boolean)}
          onVotar={votar} onTambien={() => marcar(elegido.tipo, elegido.reportes[0])} onCompartir={() => compartirAviso()} onCerrar={cerrar}
        />
      );
    const seFue = (ver === "aviso" || ver === "listo") && estado;
    if (ver)
      return (
        <>
          <Titulo onVolver={cerrar}>{seFue ? "Ese aviso ya no está" : cuantos}</Titulo>
          {seFue && <p className="bajada">Se resolvió o venció. Esto es lo que hay ahora.</p>}
          {ver === "avisos" && !ancho && solapas}
          {lista}
        </>
      );
    // Sin nada elegido. Con un filtro, primero lo que se está buscando; pero si está en la fila, que se acuerde de avisar
    const filaPuente = <FilaPuente estado={estado} sinRed={sinRed} ahora={ahora} fila={propio.fila} onVer={verPuente} />;
    return filtrada ? (
      <>
        {propio.fila && filaPuente}
        <h2>{cuantos}</h2>
        {lista}
      </>
    ) : (
      <>
        <BloqueTurno />
        {filaPuente}
        {tituloLista}
        {lista}
      </>
    );
  }
  const alternar = () => subir(!abierta);
  const contenidoHoja = () => (
    <>
      <Asoma abierta={abierta} que={inicio ? "Lista de avisos" : "Más datos"} onAlternar={alternar}>
        {inicio && (filtrada ? (
          <button type="button" className="pregunta-rapida" onClick={alternar}>
            <strong>{cuantos}</strong>
            <span>{lugares || (estado ? "Nadie avisó nada de esto por ahora" : sinRed && "No pudimos traer los avisos")}</span>
          </button>
        ) : <DosDatos meses={meses} estado={estado} sinRed={sinRed} ahora={ahora} fila={propio.fila} onTurno={verTurno} onPuente={verPuente} />)}
      </Asoma>
      <div id="hoja-lista" className="hoja-lista" inert={inicio && !abierta}>
        <div className="panel">{inicio ? <>{!filtrada && tituloLista}{lista}</> : contenido()}</div>
      </div>
    </>
  );
  const compartirAviso = () => compartir(titulo(elegido!), `/?${new URLSearchParams({ ver: "aviso", id: elegido!.clave })}`);

  // En el teléfono, una lista tapa el mapa: lo de abajo no se tiene que poder tocar ni leer
  const tapado = sinMapa && !ancho;
  const avisoSinRed = sinRed && <p className="sin-red">Sin conexión.{estado && ` Los avisos son de hace ${duracion(Math.max(MIN, ahora - estado.ahora))}.`}</p>;
  return (
    <div className={`pantalla ${inicio ? "inicio" : `${sinMapa ? "sin-mapa" : "con-mapa"} ver-${ver}`} ${enHoja ? "con-hoja" : ""}`}>
      {inicio && !ancho && (
        <div className="encabezado">
          <Marca /><Demo />
          <Link className="cuadrado" href="/?ver=buscar" aria-label="Buscar calle o barrio" onClick={(e) => { e.preventDefault(); ir({ ver: "buscar" }); }}><Icono n="buscar" /></Link>
        </div>
      )}
      {(ancho || inicio) && solapas}
      {enHoja && avisoSinRed}
      {/* Antes que el mapa: con teclado o lector de pantalla no hay que pasar por todas las marcas para llegar */}
      <aside ref={hoja} tabIndex={-1} className="hoja" aria-label="Información">
        {enHoja ? contenidoHoja() : <>{avisoSinRed}<div className="panel">{contenido()}</div></>}
      </aside>
      <div className="marco-mapa" inert={tapado}>
        <Mapa
          mapaRef={mapaRef} avisos={enMapa} foro={publicaciones} todo={filtrada} barrio={barrioVisto} trazos={trazos} elegido={elegido?.clave ?? null} resaltado={resaltado}
          marcando={marcando} destino={destino} encuadre={encuadre} puente={cartelAduana} colas={estado?.puente ?? null} ahora={ahora} yo={yo}
          verBarrios={extras.includes("barrios")} verTransito={extras.includes("transito")} sitios={sitios} sitio={sitio?.id ?? null}
          turno={turnoEnMapa} queTurno={farmacia?.que ?? ""} viendoTurno={ver === "farmacia"} onTurno={verTurno}
          onBarrio={verBarrio} onSitio={verSitio} onSinTransito={() => avisar("No se pudo cargar el tránsito. Probá de nuevo más tarde.")}
          cuadraEn={calles && ((p, m) => calles.cuadraDe(p, m)?.puntos ?? null)}
          onElegir={verAviso} onMover={setCentro} onTocar={tocar} onForo={(p) => libre && ir({ ver: "lugar", en: aTexto(p) })} onAduana={verPuente}
        >
          {!inicio && !ancho && <button className="cuadrado sobre-mapa volver-mapa" aria-label="Volver" onClick={cerrar}><Icono n="volver" /></button>}
          {(ancho || inicio) && (
            <>
              <Puestos filtro={filtro} extras={extras} onFiltro={filtrar} onExtras={sumar} />
              <button className="cuadrado sobre-mapa que-ver" aria-label="Qué ver en el mapa" title="Qué ver en el mapa" onClick={() => ir({ ver: "capas" })}><Icono n="capas" /></button>
            </>
          )}
          <button className="cuadrado sobre-mapa ubicarme" aria-label="Dónde estoy" title="Dónde estoy" onClick={ubicarme}><Icono n="ubicar" /></button>
          {inicio && !ancho && <button className="btn btn-principal avisar" onClick={reportar}><Icono n="mas" /> Avisar</button>}
          {!ver && !propio.vioGuia && <Pista onCerrar={() => setPropio((p) => ({ ...p, vioGuia: true }))} />}
        </Mapa>
      </div>
      <div className="mensaje" role="status">{mensaje && <p>{mensaje}</p>}</div>
    </div>
  );
}
