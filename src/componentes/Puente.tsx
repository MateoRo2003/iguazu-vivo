"use client";

import { useState } from "react";
import { colorDe, NIVELES, PARA_MARCAR, transito } from "@/lib/puente";
import { duracion, largo } from "@/lib/textos";
import { MIN, type Estado, type EstadoSentido, type Fila, type Sentido } from "@/lib/tipos";
import { HACIA, haceCuanto, minutosDe, SENTIDOS } from "./Minutos";
import { Titulo } from "./Titulo";

export const NOMBRE: Record<Sentido, string> = { ida: "a Foz", vuelta: "a Argentina" };
const minuscula = (t: string) => t[0].toLowerCase() + t.slice(1);
const NIVEL = { poca: "Fluido", media: "Con demora", mucha: "Mucha demora", dudosa: "Sin confirmar" };

/** De dónde sale el número. Para seguir el renglón: "A Foz: cruzaron 6…". */
function deDonde(e: EstadoSentido, ahora: number): string {
  if (e.minutos !== null) return e.cruces === 1 ? "Cruzó uno solo en la última media hora" : `Cruzaron ${e.cruces} en la última media hora`;
  if (e.ultimo) return `El último cruzó hace ${duracion(ahora - e.ultimo.cuando)} y tardó ${e.ultimo.tardo} min`;
  return e.enFila ? "Todavía no cruzó nadie" : "Nadie avisó todavía";
}

function Hacia({ sentido, estado, ahora }: { sentido: Sentido; estado: Estado | null; ahora: number }) {
  if (!estado) return <li><h3>{HACIA[sentido]}</h3><i className="hueso" style={{ width: "4em", height: "2.6em" }} /></li>;
  const e = estado.puente[sentido];
  const t = minutosDe(estado, sentido, ahora);
  const espera = e.esperaDesde === null ? 0 : ahora - e.esperaDesde;
  const crece = e.minutos !== null && espera > (e.minutos + 10) * MIN;
  const fila = e.cola && `${e.cola.marcada ? "fila de" : "fila de unos"} ${largo(e.cola.metros)}`;
  return (
    <li>
      <div>
        <h3>{HACIA[sentido]}</h3>
        {(t || e.cola) && <p className="como"><i className={`nivel ${colorDe(e)}`} /> {[NIVEL[colorDe(e)], fila].filter(Boolean).join(", ")}</p>}
        {crece && <p className="nota">Está creciendo: hay gente hace {duracion(espera)}.</p>}
        {!t && <><p className="nota">{deDonde(e, ahora)}.</p><a href={transito(sentido)} target="_blank" rel="noreferrer">Ver tránsito en Google Maps</a></>}
      </div>
      {t ? <b>{t}<small> min</small></b> : <b className="sin-dato">Sin datos</b>}
    </li>
  );
}

/** Quiénes lo cuentan, para que cada uno le crea lo que quiera. */
const Respaldo = ({ estado, ahora }: { estado: Estado; ahora: number }) => (
  <section className="grupo">
    <h3>De dónde salen los minutos</h3>
    {SENTIDOS.map((s) => {
      const e = estado.puente[s];
      return <p key={s} className="nota">{HACIA[s]}: {minuscula(deDonde(e, ahora))}.{e.enFila > 0 && ` ${e.enFila === 1 ? "Espera" : "Esperan"}\u00a0${e.enFila}.`}{!e.confirmado && minutosDe(estado, s, ahora) && " Lo dice una sola persona."}</p>;
    })}
  </section>
);

export function Puente({ estado, ahora, fila, ocupado, onEntrar, onMarcar, onCruzar, onSalir, onCompartir, onCerrar }: {
  estado: Estado | null; ahora: number; fila: Fila | null; ocupado: boolean;
  onEntrar(s: Sentido): void; onMarcar(): void; onCruzar(): void; onSalir(): void; onCompartir(): void; onCerrar(): void;
}) {
  const [eligiendo, setEligiendo] = useState(false);
  return (
    <>
      <Titulo onVolver={onCerrar} derecha={<span className="nota">{haceCuanto(estado, ahora)}</span>}>Puente a Foz</Titulo>
      <ul className="cruces" aria-busy={!estado}>{SENTIDOS.map((s) => <Hacia key={s} sentido={s} estado={estado} ahora={ahora} />)}</ul>
      {fila ? (
        <section className="acciones">
          <p>Estás en la fila {NOMBRE[fila.sentido]} hace <strong>{duracion(ahora - fila.entro)}</strong>. Avisá cuando pases el último control.</p>
          <div className="botones" data-asoma>
            <button className="btn btn-principal" disabled={ocupado} onClick={onCruzar}>Ya crucé</button>
            <button className="btn btn-borde" disabled={ocupado} onClick={onSalir}>Me salí</button>
          </div>
          {fila.metros === undefined && ahora - fila.entro < PARA_MARCAR && (
            <>
              <button className="btn btn-borde" disabled={ocupado} onClick={onMarcar}>La fila termina acá</button>
              <p className="nota" data-asoma>Tocalo si recién frenaste. Tu teléfono manda solo a cuántos metros de la Aduana estás.</p>
            </>
          )}
        </section>
      ) : eligiendo ? (
        <section className="acciones">
          <h3>¿Para qué lado vas?</h3>
          <div className="botones">
            {SENTIDOS.map((s) => <button key={s} className="btn btn-principal" disabled={ocupado} onClick={() => { setEligiendo(false); onEntrar(s); }}>{HACIA[s]}</button>)}
          </div>
          <button className="btn btn-texto" onClick={() => setEligiendo(false)}>Cancelar</button>
          <p className="nota" data-asoma>Tu teléfono revisa que estés en la ruta. La ubicación no se manda.</p>
        </section>
      ) : (
        <section className="acciones">
          <button className="btn btn-principal" disabled={!estado} onClick={() => setEligiendo(true)}>Estoy en la fila</button>
          <p className="nota centrada" data-asoma>Contá cuánto tardaste y ayudás al que sale después.</p>
          <button className="btn btn-texto" disabled={!estado} onClick={onCompartir}>Compartir</button>
        </section>
      )}
      {estado && <Respaldo estado={estado} ahora={ahora} />}
      <ComoFunciona />
    </>
  );
}

const ComoFunciona = () => (
  <details className="caja">
    <summary>Cómo se sabe cuánto hay</summary>
    <ol>
      <li><strong>Frenaste en la fila:</strong> tocá “Estoy en la fila” y elegí para qué lado vas.</li>
      <li><strong>Pasaste el último control:</strong> volvé y tocá “Ya crucé”.</li>
      <li><strong>Los demás ven tu tiempo,</strong> junto con el de todos los que cruzaron en la última media hora.</li>
    </ol>
    <h3>La línea de color en el mapa</h3>
    <ul className="referencias">
      <li><i className="nivel poca" /> Hasta {NIVELES.poca} minutos</li>
      <li><i className="nivel media" /> Hasta {NIVELES.media} minutos</li>
      <li><i className="nivel mucha" /> Más de {NIVELES.media} minutos</li>
      <li><i className="nivel dudosa" /> Lo dice una sola persona</li>
    </ul>
    <p>Muestra hasta dónde llega la fila. Quien recién entra la marca con “La fila termina acá”. Si nadie la marcó, se calcula con los minutos de demora.</p>
    <p>Para que nadie invente filas, solo se puede avisar desde la ruta al puente, y cada teléfono cuenta una vez por hora para cada lado. Si vas manejando, que lo toque quien te acompaña.</p>
    <p>Mientras nadie avise, Google Maps muestra cuánto calcula para ese cruce. Mide cómo se mueven los autos: lo que tardan los controles puede no estar incluido.</p>
  </details>
);
