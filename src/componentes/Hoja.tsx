"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { colorDe } from "@/lib/puente";
import { duracion } from "@/lib/textos";
import type { Estado, Fila, Sentido } from "@/lib/tipos";
import type { Meses } from "@/lib/turnos";
import { Icono } from "./Icono";
import { minutosDe, SENTIDOS } from "./Minutos";
import { turnoDe } from "./Turno";

/** La parte de arriba de la hoja. Se desliza, o se toca la rayita, y sale el resto. */
export const Asoma = ({ abierta, que, onAlternar, children }: { abierta: boolean; que: string; onAlternar(): void; children: ReactNode }) => (
  <div className="asoma">
    <button type="button" className="asa" aria-expanded={abierta} aria-controls="hoja-lista" aria-label={que} onClick={onAlternar}><i /><i /></button>
    {children}
  </div>
);

/** Entero, y como entra en los teléfonos angostos. */
const PARA: Record<Sentido, [string, string]> = { ida: ["Puente a Foz", "Ir a Foz"], vuelta: ["A Argentina", "Volver"] };

/** Lo que más se pregunta, en dos renglones: qué farmacia está de turno y cuánto hay en el puente. */
export function DosDatos({ meses, estado, sinRed, ahora, fila, onTurno, onPuente }: {
  meses: Meses | "falla" | null; estado: Estado | null; sinRed: boolean; ahora: number; fila: Fila | null; onTurno(): void; onPuente(): void;
}) {
  const turno = meses && turnoDe(meses, ahora);
  const nombre = turno?.farmacia.nombre.replace("Farmacia ", "");
  const nada = estado ? SENTIDOS.every((s) => !minutosDe(estado, s, ahora)) : sinRed;
  return (
    <div className="dos-datos">
      <button type="button" className="pregunta-rapida" aria-busy={!meses} onClick={onTurno}>
        <span className="cuando"><Icono n="farmacia" /> {turno && !turno.sabida ? "Abierta las 24 horas" : "Farmacia de turno"}</span>
        {nombre ? <strong className={nombre.length > 16 ? "largo" : ""}>{nombre}</strong> : <i className="hueso" />}
      </button>
      <button type="button" className="pregunta-rapida" aria-busy={!estado && !sinRed} onClick={onPuente}>
        {fila ? (
          <>
            <span>En la fila hace {duracion(ahora - fila.entro)}</span>
            <strong>Avisá al cruzar</strong>
          </>
        ) : nada ? (
          <>
            <span>Puente a Foz</span>
            <span className="sin-dato">Sin datos ahora</span>
          </>
        ) : SENTIDOS.map((s) => {
          const e = estado?.puente[s];
          const t = estado && minutosDe(estado, s, ahora);
          return (
            <span key={s} className="hacia">
              <i className={`nivel ${e?.cola && t ? colorDe(e) : ""}`} /> <span className="entero">{PARA[s][0]}</span><span className="angosto">{PARA[s][1]}</span>{" "}
              {!e ? <i className="hueso" /> : !t ? <b className="sin-dato">sin datos</b> : e.confirmado ? <b>{t} min</b> : <b className="sin-dato">¿{t} min?<span className="oculto"> Sin confirmar</span></b>}
            </span>
          );
        })}
      </button>
    </div>
  );
}

/** Con este envión alcanza, aunque la hayan movido poco. En píxeles por milisegundo. */
const ENVION = 0.3;
/** Sin envión, desde acá se entiende que la quieren abrir o cerrar. */
const TIRON = 60;

/** Del mapa siempre queda a la vista una buena parte. */
const TOPE = 0.56;

const estaAbierta = (h: HTMLElement) => h.hasAttribute("data-abierta");
const listaDe = (h: HTMLElement) => h.querySelector<HTMLElement>(".hoja-lista")!;
function poner(h: HTMLElement, abierta: boolean) {
  if (estaAbierta(h) === abierta) return;
  h.dataset.mueve = "";
  h.toggleAttribute("data-abierta", abierta);
  // Cuando terminó de bajar: la próxima vez arranca de arriba
  if (!abierta) setTimeout(() => void (!estaAbierta(h) && listaDe(h)?.scrollTo(0, 0)), 400);
}

/** Cuánto se ve cerrada. En el inicio es fijo. En lo demás, hasta lo que lleva `data-asoma`: lo que se vino a buscar y sus botones. */
function medir(h: HTMLElement) {
  const pantalla = h.parentElement!, panel = h.querySelector<HTMLElement>(".panel")!;
  const arriba = panel.getBoundingClientRect().top, asa = (h.firstElementChild as HTMLElement).offsetHeight;
  const todo = asa + panel.offsetHeight, tope = pantalla.clientHeight * TOPE;
  // El último que entre entero: en un teléfono bajito no queda un botón cortado
  const hasta = [...panel.querySelectorAll("[data-asoma]")].map((e) => asa + e.getBoundingClientRect().bottom - arriba + 20).filter((y) => y <= tope).at(-1);
  const asoma = Math.min(hasta ?? tope, todo);
  // Acá no está el menú de abajo: se deja libre la rayita del iPhone
  pantalla.style.setProperty("--asoma", `calc(${Math.round(asoma)}px + env(safe-area-inset-bottom))`);
  // Si ya se ve todo no hay nada que subir
  h.toggleAttribute("data-entera", todo - asoma < 24);
}
/** El mapa llega hasta donde empieza la hoja cerrada, y sigue un poco por detrás. */
const asomaDe = (h: HTMLElement) => parseFloat(getComputedStyle(h.parentElement!.querySelector(".marco-mapa")!).marginBottom) + 16;

export const INICIO = "inicio";
interface Modo {
  /** Qué se está mirando. Al cambiar, la hoja aparece donde va. null: acá no hay hoja. */
  clave: string | null;
  abierta: boolean;
  alCambiar(abrir: boolean): void;
  /** Tirar para abajo cuando ya está cerrada. */
  alBajar?(): void;
}

/**
 * La hoja sigue al dedo. Cerrada se agarra de cualquier lado; abierta, de arriba, o de la lista si está en el primer renglón.
 * Se mueve en el momento, sin esperar a que cambie `abierta`, que es lo que manda después.
 */
export function useDeslizar(hoja: RefObject<HTMLElement | null>, modo: Modo) {
  const { clave, abierta } = modo;
  const m = useRef(modo);
  useLayoutEffect(() => void (m.current = modo));
  /** Lo que se pidió con el dedo y `abierta` todavía no dice. */
  const pedida = useRef<boolean | null>(null);
  const puesta = useRef<string | null>(null);
  const bajada = useRef(0);

  useLayoutEffect(() => {
    const h = hoja.current!;
    if (puesta.current === clave) {
      if (clave === null || (pedida.current !== null && pedida.current !== abierta)) return;
      pedida.current = null;
      return poner(h, abierta);
    }
    // Viene de otra pantalla: aparece donde va, sin moverse, y la lista donde había quedado
    puesta.current = clave;
    pedida.current = null;
    h.style.transform = "";
    delete h.dataset.mueve;
    h.toggleAttribute("data-abierta", clave !== null && abierta);
    if (clave === null || clave === INICIO) {
      h.parentElement!.style.removeProperty("--asoma");
      h.removeAttribute("data-entera");
    } else medir(h);
    if (clave !== null) listaDe(h).scrollTop = abierta && clave === INICIO ? bajada.current : 0;
  });

  useEffect(() => {
    const h = hoja.current;
    if (!h || clave === null) return;
    const lista = listaDe(h);
    const enLista = (e: Event) => lista.contains(e.target as Node);
    const altura = () => new DOMMatrixReadOnly(getComputedStyle(h).transform).m42;
    let y0 = 0, base = 0, ultima = 0, cuando = 0, envion = 0, movida = false;
    /** Si el gesto es de la hoja. null: todavía no se sabe. */
    let suyo: boolean | null = false;

    const agarrar = (y: number, t: number) => {
      [y0, ultima, cuando, envion, movida, suyo] = [y, y, t, 0, false, null];
    };
    const mover = (y: number, t: number, desdeLista: boolean) => {
      if (suyo === null) {
        const d = y - y0;
        if (Math.abs(d) < 5) return;
        // Si adentro no hay nada que bajar el gesto también es de la hoja: suelto, el navegador se come el toque que sigue
        suyo = !desdeLista || !estaAbierta(h) || lista.scrollHeight <= lista.clientHeight + 1 || (d > 0 && lista.scrollTop <= 0);
        if (!suyo) return;
        base = altura();
        [y0, movida] = [y, true];
        delete h.dataset.mueve;
      }
      if (!suyo) return;
      envion = (envion + (y - ultima) / Math.max(1, t - cuando)) / 2;
      [ultima, cuando] = [y, t];
      const tope = m.current.alBajar && !estaAbierta(h) ? h.offsetHeight : h.offsetHeight - asomaDe(h);
      h.style.transform = `translateY(${Math.min(Math.max(base + y - y0, 0), tope)}px)`;
    };
    const soltar = (t: number) => {
      if (!suyo) return;
      suyo = false;
      if (t - cuando > 80) envion = 0;
      const corrio = altura() - base, estaba = estaAbierta(h);
      const abrir = Math.abs(envion) > ENVION ? envion < 0 : Math.abs(corrio) > TIRON ? corrio < 0 : estaba;
      h.dataset.mueve = "";
      if (!estaba && corrio > 0 && (envion > ENVION || corrio > TIRON)) return m.current.alBajar?.();
      h.style.transform = "";
      if (abrir === estaba) return;
      poner(h, abrir);
      pedida.current = abrir;
      m.current.alCambiar(abrir);
    };

    const fin = new AbortController();
    const { signal } = fin;
    const oir = <K extends keyof HTMLElementEventMap>(que: K, hacer: (e: HTMLElementEventMap[K]) => void, mas?: AddEventListenerOptions) =>
      h.addEventListener(que, hacer, { ...mas, signal });
    oir("touchstart", (e) => (e.touches.length === 1 ? agarrar(e.touches[0].clientY, e.timeStamp) : soltar(e.timeStamp)), { passive: true });
    oir("touchmove", (e) => {
      mover(e.touches[0].clientY, e.timeStamp, enLista(e));
      if (suyo && e.cancelable) e.preventDefault();
    }, { passive: false });
    oir("touchend", (e) => soltar(e.timeStamp));
    oir("touchcancel", (e) => soltar(e.timeStamp));
    oir("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button || enLista(e)) return;
      agarrar(e.clientY, e.timeStamp);
      const sigue = (x: PointerEvent) => mover(x.clientY, x.timeStamp, false);
      addEventListener("pointermove", sigue, { signal });
      addEventListener("pointerup", (x) => {
        removeEventListener("pointermove", sigue);
        soltar(x.timeStamp);
      }, { once: true, signal });
    });
    // El clic que llega después de arrastrar no es un clic. Con el teclado, detail es 0
    oir("click", (e) => {
      if (movida && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
      movida = false;
    }, { capture: true });
    let rueda = 0;
    oir("wheel", (e) => {
      // Solo si es un giro nuevo: que el envión de la lista no cierre la hoja
      const nuevo = e.timeStamp - rueda > 200;
      rueda = e.timeStamp;
      const esta = estaAbierta(h);
      if (nuevo && (esta ? e.deltaY < 0 && lista.scrollTop <= 0 : e.deltaY > 0)) m.current.alCambiar(!esta);
    }, { passive: true });
    // Con el teclado se llega a lo que todavía no se ve: se sube para mostrarlo
    oir("focusin", (e) => {
      if (e.target !== h && !estaAbierta(h) && (e.target as HTMLElement).getBoundingClientRect().bottom > h.parentElement!.getBoundingClientRect().bottom) m.current.alCambiar(true);
    });
    // `puesta` y no `clave`: al abrir un aviso la lista va a cero, y ese scroll puede llegar antes de que se desarme este efecto
    lista.addEventListener("scroll", () => void (puesta.current === INICIO && (bajada.current = lista.scrollTop)), { passive: true, signal });
    addEventListener("popstate", () => {
      pedida.current = null;
      poner(h, new URLSearchParams(location.search).get("ver") === "avisos");
    }, { signal });
    const ro = new ResizeObserver(() => medir(h));
    if (clave !== INICIO) {
      ro.observe(h.querySelector(".panel")!);
      ro.observe(h.parentElement!);
    }
    return () => {
      fin.abort();
      ro.disconnect();
    };
  }, [hoja, clave]);
}
