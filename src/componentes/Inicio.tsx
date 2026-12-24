"use client";

import type L from "leaflet";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { barrioDe, barrioPorId, conBarrio, type Barrio } from "@/lib/barrios";
import type { Resultado } from "@/lib/buscar";
import { CAPAS_FORO, capaDe, contar, hayFiltro, pasa, resumen, SIN_FILTRO, type Filtro } from "@/lib/filtros";
import { compartir } from "@/lib/cliente";
import { distancia, type Punto } from "@/lib/geo";
import { avisos as armarAvisos, titulo } from "@/lib/reportes";
import type { EnMapa } from "@/lib/temas";
import { duracion, plural, textoCompartir, tiempo } from "@/lib/textos";
import { conReciente, guardarRecientes, leerRecientes } from "@/lib/sugerencias";
import { HORA, LISTA_TIPOS, MIN, TIPOS, type Estado, type Fila, type Sentido, type TipoReporte } from "@/lib/tipos";
import { VER_TODO } from "./Barra";
import { Buscador } from "./Buscador";
import { Chips, Filtros } from "./Filtros";
import { Guia } from "./Guia";
import { Icono } from "./Icono";
import { Sugerencias } from "./Sugerencias";
import Mapa, { ADUANA, CENTRO, type Linea } from "./Mapa";
import { Calle, Detalle, ElegirTipo, Lista, Lugar, Marcar, Titulo } from "./Panel";
import { ComoFunciona, Puente, Tira } from "./Puente";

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

/** El filtro sigue puesto al volver del foro, y se pierde al cerrar la página. */
const memoria = { filtro: SIN_FILTRO };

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
  const [estado, setEstado] = useState<Estado | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [sinRed, setSinRed] = useState(false);
  const [propio, setPropio] = useState(leerPropio);
  const [centro, setCentro] = useState<Punto>(CENTRO);
  const [filtro, setFiltro] = useState<Filtro>(memoria.filtro);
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

  // ===== Puente =====
  async function entrar(sentido: Sentido) {
    const d = await mandar<{ fila: Fila }>("puente", { accion: "entrar", sentido });
    if (!d) return;
    setPropio((p) => ({ ...p, fila: d.fila }));
    avisar("Listo. Cuando pases el último control, volvé y tocá “Ya crucé”.");
  }
  async function cruzar() {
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
  const encuadre = calle?.tramos ?? null;
  const enCalle = useMemo(
    () => (calle ? todos.filter((a) => !TIPOS[a.tipo].porBarrio && calles!.cuadraDe(a.reportes[0], 30)?.calle === calle.nombre) : []),
    [calle, calles, todos],
  );
  const resaltado = useMemo(() => {
    if (calle) return { linea: calle.tramos };
    if (porBarrio) return foco?.barrio ? { linea: bordeDe(foco.barrio), barrio: true } : null;
    return foco?.cuadra ? { linea: foco.cuadra.puntos } : null;
  }, [foco, porBarrio, calle]);

  /** Lo del foro que habla de la calle tocada, en cualquiera de sus cuadras. */
  const sobreEsto = useMemo(() => {
    if (!lugar) return [];
    const { cuadra } = foco!;
    const centro = cuadra ? calles!.medioDe(cuadra) : lugar;
    return foro.filter((p) => (cuadra?.calle && cuadra.calle === p.lugar.calle) || distancia(p.lugar, centro) < 30 || distancia(p.lugar, lugar) < 5);
  }, [lugar, foco, calles, foro]);

  const destino =
    ver === "puente" ? `${aTexto(ADUANA)},15`
    : lugar ? `${aTexto(lugar)},16`
    : marcando && aPunto(en) ? `${en},17`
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
    if (r.tipo === "puente") return ir({ ver: "puente" });
    // El barrio se suma a los problemas que ya estén filtrados
    filtrar(r.tipo === "barrio" ? { ...filtro, barrio: r.id } : { ...filtro, capas: [r.capa] });
    cerrar();
  }

  function marcar(t: TipoReporte, desde?: Punto) {
    // Sin un punto elegido arranca donde esté el mapa, acercado para que se distingan las calles
    ir({ ver: "marcar", tipo: t, en: aTexto(desde ?? centro), ...(desde && { elegido: "1" }) });
  }

  function ubicarme() {
    if (!navigator.geolocation) return avisar("Tu navegador no permite ver la ubicación.");
    avisar("Buscando dónde estás…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const p = { lat: coords.latitude, lng: coords.longitude };
        if (calles && !calles.enIguazu(p)) return avisar("Parece que no estás en Puerto Iguazú. Tocá la calle en el mapa.");
        setMensaje(null);
        mapaRef.current?.setView([p.lat, p.lng], 17);
      },
      () => avisar("No pudimos ver tu ubicación. Tocá la calle en el mapa."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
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
        mapaRef={mapaRef} avisos={enMapa} foro={publicaciones} barrio={barrioVisto} trazos={trazos} elegido={elegido?.clave ?? null} resaltado={resaltado}
        marcando={marcando && TIPOS[marcando].icono} destino={destino} encuadre={encuadre} puente={cartelAduana}
        cuadraEn={calles && ((p, m) => calles.cuadraDe(p, m)?.puntos ?? null)}
        onElegir={verAviso} onMover={setCentro} onTocar={tocar} onForo={(p) => ver !== "marcar" && ir({ ver: "lugar", en: aTexto(p) })} onAduana={() => ver !== "marcar" && ir({ ver: "puente" })}
      >
        <div className="arriba">
          <Tira estado={estado} ahora={ahora} fila={propio.fila} onAbrir={() => ir({ ver: "puente" })} />
          <div className="buscar-fila">
            <button className="abrir-buscador" onClick={() => ir({ ver: "buscar" })}><Icono n="buscar" /> Buscar calle, esquina o barrio</button>
            <button className="chip" onClick={() => ir({ ver: "filtros" })}><Icono n="filtros" /> Filtrar</button>
          </div>
          <Chips filtro={filtro} cuentas={cuentas} onCambio={filtrar} />
        </div>
        <button className="ubicarme" aria-label="Ir a donde estoy" onClick={ubicarme}>
          <Icono n="ubicar" />
        </button>
        <div className="mensaje" role="status">{mensaje && <p>{mensaje}</p>}</div>
      </Mapa>

      <aside ref={hoja} tabIndex={-1} className="hoja" aria-label="Información">
        {ver && <div className="agarre" {...agarre} />}
        <Puente
          estado={estado} ahora={ahora} fila={propio.fila} ocupado={ocupado}
          onEntrar={entrar} onCruzar={cruzar} onSalir={salir} onCompartir={() => compartir(textoCompartir(estado!, Date.now()), "/?ver=puente")}
        />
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
          ) : ver === "filtros" ? (
            <Filtros filtro={filtro} cuentas={cuentas} onCambio={filtrar} onCerrar={cerrar} />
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
              posts={sobreEsto} escribir={`/foro/nuevo?${new URLSearchParams({ en: aTexto(lugar) })}`}
              onAviso={verAviso} onElegir={(t) => marcar(t, lugar)} onCerrar={cerrar}
              onBarrio={() => {
                filtrar({ barrio: foco!.barrio!.id, capas: [] });
                cerrar();
              }}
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
              <button className="asomar" onClick={() => ir({ ver: "avisos" })}>
                <span>
                  <strong>
                    {hayFiltro(filtro) ? (cuentas.total ? plural(cuentas.total, "resultado") : "No hay nada de eso ahora")
                    : todos.length ? `${plural(todos.length, "aviso")} ahora` : "Todo tranquilo por ahora"}
                  </strong>
                  <small>{hayFiltro(filtro) ? `Solo: ${resumen(filtro)}` : "Tocá una calle para avisar o escribir algo"}</small>
                </span>
                <Icono n="arriba" />
              </button>
              <div className="solo-ancho">{lista(false)}</div>
            </>
          )}
        </div>
      </aside>

      {!propio.vioGuia && <Guia onCerrar={() => setPropio((p) => ({ ...p, vioGuia: true }))} />}
    </div>
  );
}
