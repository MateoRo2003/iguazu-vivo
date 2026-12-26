"use client";

import { useState } from "react";
import { NIVELES, PARA_MARCAR, transito } from "@/lib/puente";
import { duracion, largo, plural, tiempo } from "@/lib/textos";
import { MIN, type Estado, type EstadoSentido, type Fila, type Sentido } from "@/lib/tipos";
import { Icono } from "./Icono";

const NOMBRE: Record<Sentido, string> = { ida: "a Foz", vuelta: "a Argentina" };
export const SENTIDOS = ["ida", "vuelta"] as const;

function detalle(e: EstadoSentido, ahora: number): string {
  if (e.minutos !== null) return `según ${plural(e.cruces, "cruce")}, el último hace ${duracion(ahora - e.ultimo!.cuando)}`;
  if (e.ultimo) return `último cruce hace ${duracion(ahora - e.ultimo.cuando)}: tardó ${e.ultimo.tardo} min`;
  return e.enFila ? "todavía no cruzó nadie" : "nadie avisó todavía";
}

function Tiempo({ sentido, e, ahora }: { sentido: Sentido; e: EstadoSentido; ahora: number }) {
  const t = tiempo(e, ahora);
  const espera = e.esperaDesde === null ? 0 : ahora - e.esperaDesde;
  const crece = e.minutos !== null && espera > (e.minutos + 10) * MIN;
  return (
    <div className="sentido">
      <h3>
        <Icono n={sentido} /> {sentido === "ida" ? "A Foz" : "A Argentina"}
      </h3>
      <p className="tiempo">{t ? <>{t}<small> min</small></> : <span aria-label="sin dato">– –</span>}</p>
      <p className="detalle">{detalle(e, ahora)}</p>
      {e.enFila > 0 && (
        <p className="detalle">
          {crece ? `Está creciendo: hay gente hace ${duracion(espera)}` : `${plural(e.enFila, "persona")} en la fila`}
        </p>
      )}
      {e.cola && <p className="detalle"><i className={`muestra ${e.cola.nivel}`} /> {e.cola.marcada ? "Llega a" : "Llegaría a"} {largo(e.cola.metros)} de la Aduana</p>}
      {!t && <a className="btn btn-linea transito" href={transito(sentido)} target="_blank" rel="noreferrer">Ver tránsito en Google Maps</a>}
    </div>
  );
}

/** Cartel finito arriba del mapa en el teléfono. */
export function Tira({ estado, ahora, fila, onAbrir }: { estado: Estado | null; ahora: number; fila: Fila | null; onAbrir(): void }) {
  return (
    <button className="tira" onClick={onAbrir}>
      <Icono n="puente" />
      {fila ? (
        <span className="tira-fila">Estás en la fila {NOMBRE[fila.sentido]} hace <b>{duracion(ahora - fila.entro)}</b>. <u>Avisá cuando cruces</u></span>
      ) : (
        SENTIDOS.map((s) => {
          const t = estado && tiempo(estado.puente[s], ahora);
          return <span key={s} className="tira-dato"><small>{s === "ida" ? "A Foz" : "A Argentina"}</small><b>{t ? `${t} min` : "sin datos"}</b></span>;
        })
      )}
      <Icono n="derecha" />
    </button>
  );
}

interface Props {
  estado: Estado | null;
  ahora: number;
  fila: Fila | null;
  ocupado: boolean;
  onEntrar(s: Sentido): void;
  onMarcar(): void;
  onCruzar(): void;
  onSalir(): void;
  onCompartir(): void;
}

export function Puente({ estado, ahora, fila, ocupado, onEntrar, onMarcar, onCruzar, onSalir, onCompartir }: Props) {
  const [eligiendo, setEligiendo] = useState(false);

  return (
    <section className="cartel" aria-labelledby="titulo-puente">
      <h2 id="titulo-puente">Puente Tancredo Neves</h2>
      <div className="sentidos" aria-busy={!estado}>
        {estado ? SENTIDOS.map((s) => <Tiempo key={s} sentido={s} e={estado.puente[s]} ahora={ahora} />) : <p className="detalle">Cargando…</p>}
      </div>

      {fila ? (
        <>
          <p className="en-fila">
            Estás en la fila {NOMBRE[fila.sentido]} hace <strong>{duracion(ahora - fila.entro)}</strong>. Avisá cuando pases el último control.
          </p>
          {fila.metros === undefined && ahora - fila.entro < PARA_MARCAR && (
            <>
              <button className="btn btn-claro" disabled={ocupado} onClick={onMarcar}>La fila termina acá</button>
              <p className="detalle">Tocalo si recién frenaste. Tu teléfono manda solo a cuántos metros de la Aduana estás.</p>
            </>
          )}
          <div className="botones">
            <button className="btn btn-claro" disabled={ocupado} onClick={onCruzar}>Ya crucé</button>
            <button className="btn btn-linea" disabled={ocupado} onClick={onSalir}>Me salí</button>
          </div>
        </>
      ) : eligiendo ? (
        <>
          <p className="en-fila">¿Para qué lado vas?</p>
          <div className="botones">
            {SENTIDOS.map((s) => (
              <button key={s} className="btn btn-claro" disabled={ocupado} onClick={() => { setEligiendo(false); onEntrar(s); }}>
                {s === "ida" ? "A Foz" : "A Argentina"}
              </button>
            ))}
            <button className="btn btn-linea" onClick={() => setEligiendo(false)}>Cancelar</button>
          </div>
        </>
      ) : (
        <div className="botones">
          <button className="btn btn-claro" disabled={!estado} onClick={() => setEligiendo(true)}>Estoy en la fila</button>
          <button className="btn btn-linea" disabled={!estado} onClick={onCompartir}>Compartir</button>
        </div>
      )}
    </section>
  );
}

export function ComoFunciona() {
  return (
    <>
      <h2>Cómo se sabe cuánto hay</h2>
      <ol className="pasos">
        <li><strong>Frenaste en la fila:</strong> tocá “Estoy en la fila” y elegí para qué lado vas.</li>
        <li><strong>Pasaste el último control:</strong> volvé y tocá “Ya crucé”.</li>
        <li><strong>Los demás ven tu tiempo,</strong> junto con el de todos los que cruzaron en la última media hora.</li>
      </ol>
      <p className="nota">
        Mientras nadie avise, “Ver tránsito en Google Maps” te muestra cuánto calcula Google para ese cruce en este momento. Mide cómo se mueven los autos: lo que
        tardan los controles puede no estar incluido.
      </p>
      <h3>La línea de color en el mapa</h3>
      <ul className="pasos-color">
        <li><i className="muestra poca" /> Hasta {NIVELES.poca} minutos</li>
        <li><i className="muestra media" /> Hasta {NIVELES.media} minutos</li>
        <li><i className="muestra mucha" /> Más de {NIVELES.media} minutos</li>
      </ul>
      <p className="nota">
        Muestra hasta dónde llega la fila. Quien recién entra la marca con “La fila termina acá”. Si nadie la marcó, la calculamos con los minutos de demora y dice “aprox.”.
      </p>
      <p className="nota">Si vas manejando, que lo toque quien te acompaña.</p>
    </>
  );
}
