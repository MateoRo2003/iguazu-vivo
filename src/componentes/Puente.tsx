"use client";

import Link from "next/link";
import { useState } from "react";
import { colorDe, NIVELES, PARA_MARCAR, transito } from "@/lib/puente";
import { duracion, largo, plural, tiempo } from "@/lib/textos";
import { MIN, type Estado, type EstadoSentido, type Fila, type Sentido } from "@/lib/tipos";
import { Icono } from "./Icono";
import { Titulo } from "./Panel";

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
      {e.cola && <p className="detalle"><i className={`muestra ${colorDe(e)}`} /> {e.cola.marcada ? "Llega a" : "Llegaría a"} {largo(e.cola.metros)} de la Aduana</p>}
      {!e.confirmado && (t || e.cola) && <p className="detalle"><b>Sin confirmar:</b> lo dice una sola persona</p>}
      {!t && <a className="btn btn-linea transito" href={transito(sentido)} target="_blank" rel="noreferrer">Ver tránsito en Google Maps</a>}
    </div>
  );
}

/** Lo primero que se ve en el inicio: el dato del puente, chico, y la entrada a las noticias. */
export function Vistazo({ estado, ahora, fila, onPuente }: { estado: Estado | null; ahora: number; fila: Fila | null; onPuente(): void }) {
  if (fila)
    return (
      <div className="vistazo">
        <button onClick={onPuente}>
          <Icono n="puente" />
          <span className="vistazo-fila">Estás en la fila {NOMBRE[fila.sentido]} hace <b>{duracion(ahora - fila.entro)}</b>. <u>Avisá cuando cruces</u></span>
        </button>
      </div>
    );
  return (
    <div className="vistazo">
      <button onClick={onPuente}>
        <Icono n="puente" />
        <span className="oculto">Demora en el puente.</span>
        {SENTIDOS.map((s) => {
          const e = estado?.puente[s];
          const t = e && tiempo(e, ahora);
          return (
            <span key={s} className="vistazo-dato">
              <small>{t && e.cola && <i className={colorDe(e)} />}{s === "ida" ? "A Foz" : "A Arg."}</small>
              <b>{t ? `${t} min` : estado ? "sin datos" : "…"}</b>
            </span>
          );
        })}
      </button>
      <Link href="/noticias"><Icono n="noticias" /> Noticias</Link>
    </div>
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
  onCerrar(): void;
}

export function Puente({ estado, ahora, fila, ocupado, onEntrar, onMarcar, onCruzar, onSalir, onCompartir, onCerrar }: Props) {
  const [eligiendo, setEligiendo] = useState(false);

  return (
    <section className="cartel" aria-label="Puente a Foz">
      <Titulo onCerrar={onCerrar}>Puente Tancredo Neves</Titulo>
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
          <p className="detalle">Tu teléfono revisa que estés en la ruta. La ubicación no se manda.</p>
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
        <li><i className="muestra dudosa" /> Sin confirmar: lo dice una sola persona</li>
      </ul>
      <p className="nota">
        Muestra hasta dónde llega la fila. Quien recién entra la marca con “La fila termina acá”. Si nadie la marcó, la calculamos con los minutos de demora y dice “aprox.”.
      </p>
      <p className="nota">
        Para que nadie invente filas, solo se puede avisar desde la ruta al puente, y cada teléfono cuenta una vez por hora para cada lado.
      </p>
      <p className="nota">Si vas manejando, que lo toque quien te acompaña.</p>
    </>
  );
}
