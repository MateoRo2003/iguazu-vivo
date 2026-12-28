"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { pedir, textoError } from "@/lib/cliente";
import { entidad } from "@/lib/entidades";
import { aQuien, ASUNTOS, escribirReclamo, LARGO_RECLAMO as L, LISTA_ASUNTOS, type Asunto, type Destino, type Reclamo } from "@/lib/reclamos";
import { DEMO } from "@/lib/modo";
import { normalizar } from "@/lib/telefono";
import { Cabecera } from "./Cabecera";
import { Icono } from "./Icono";

/** Lo manda la página, o se abre el correo o el WhatsApp de la persona con todo escrito. */
type Via = "pagina" | "correo" | "whatsapp";
interface Hecho { via: Via; destino: Destino; correo?: string; numero?: string; asunto: string; texto: string; enlace?: string }

const BOTON: Record<Via, string> = { pagina: "Enviar reclamo", correo: "Abrir en mi correo", whatsapp: "Abrir en WhatsApp" };
const MEDIO: Record<Via, string> = {
  pagina: "Correo. Lo mandamos nosotros.",
  correo: "Correo. Se abre el tuyo con el reclamo escrito y vos tocás enviar.",
  whatsapp: "WhatsApp, porque no publican un correo para reclamos. Se abre con el reclamo escrito y vos tocás enviar.",
};
const viaDe = (d: Destino, directo: boolean): Via => (!d.correo ? "whatsapp" : directo ? "pagina" : "correo");

/** A quién le llega y cómo, igual que arriba de una carta. Se ve antes de completar nada. */
function Sobre({ destino, directo }: { destino: Destino | null; directo: boolean }) {
  if (!destino)
    return (
      <section className="sobre">
        <h2>A quién le llega</h2>
        <dl>
          <dt>Luz</dt><dd>Energía de Misiones, por WhatsApp</dd>
          <dt>Agua</dt><dd>IMAS, por correo</dd>
          <dt>Lo demás</dt><dd>Municipalidad, por correo al área que corresponde</dd>
        </dl>
      </section>
    );
  const { nombre, telefono, web } = entidad(destino.entidad);
  return (
    <section className="sobre">
      <h2>A quién le llega</h2>
      <dl>
        <dt>Para</dt><dd><strong>{nombre}</strong>{destino.area && <><br />{destino.area.charAt(0).toUpperCase() + destino.area.slice(1)}</>}</dd>
        <dt>Por</dt><dd>{MEDIO[viaDe(destino, directo)]}</dd>
        <dt>También</dt>
        <dd>{telefono && <><a href={`tel:${telefono.marcar}`}>{telefono.ver}</a><br /></>}<a href={web.url} target="_blank" rel="noopener noreferrer">{web.texto}</a></dd>
      </dl>
    </section>
  );
}

function Listo({ hecho, onOtro }: { hecho: Hecho; onOtro(): void }) {
  const [copiado, setCopiado] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const { via, destino, numero, correo, asunto, texto, enlace } = hecho;
  // Que se vea y se lea primero cómo quedó
  useEffect(() => {
    scrollTo(0, 0);
    caja.current!.focus({ preventScroll: true });
  }, []);
  return (
    <div className="columna ancha reclamo listo" ref={caja} tabIndex={-1}>
      <Cabecera titulo={via === "pagina" ? "Reclamo enviado" : "Falta un paso: tocá enviar"} volver="/mas" />
      <div className="resultado">
        {via === "pagina" ? (
          <dl>
            <dt>Para</dt><dd>{entidad(destino.entidad).nombre}{destino.area && `, ${destino.area}`}</dd>
            <dt>Referencia</dt><dd><strong>{numero}</strong></dd>
            <dt>Respuesta</dt><dd>Si la dan, te llega a <strong>{correo}</strong></dd>
          </dl>
        ) : (
          <>
            <p>Te abrimos {via === "correo" ? "tu correo" : "WhatsApp"} con el reclamo escrito {aQuien(destino)}. <strong>Sale recién cuando tocás enviar ahí.</strong></p>
            <a className="btn btn-principal" href={enlace} target={via === "whatsapp" ? "_blank" : undefined} rel="noreferrer">{via === "correo" ? "Abrir mi correo de nuevo" : "Abrir WhatsApp de nuevo"}</a>
            {via === "correo" && <p className="nota">Si no se abrió nada, copiá el texto y mandalo a <strong>{correo}</strong>.</p>}
          </>
        )}
      </div>
      <section className="copia">
        <h2>Tu reclamo</h2>
        <p className="nota">Guardá una copia: esta página no lo conserva.</p>
        <p className="reclamo-texto">{texto}</p>
        <div className="botones">
          <button type="button" className="btn btn-borde" onClick={() => navigator.clipboard.writeText(`${asunto}\n\n${texto}`).then(() => setCopiado(true), () => {})}><span role="status">{copiado ? "Copiado" : "Copiar el texto"}</span></button>
          <button type="button" className="btn btn-borde" onClick={onOtro}>Hacer otro reclamo</button>
        </div>
      </section>
    </div>
  );
}

export function Reclamar({ asunto: inicial, donde: lugar, punto, directo }: {
  asunto: Asunto | null; donde: string; punto?: Reclamo["punto"];
  /** El envío desde la página está encendido. */
  directo: boolean;
}) {
  const [asunto, setAsunto] = useState(inicial);
  const [donde, setDonde] = useState(lugar);
  const [detalle, setDetalle] = useState("");
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [telefono, setTelefono] = useState("");
  const [cliente, setCliente] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [mandando, setMandando] = useState(false);
  const [hecho, setHecho] = useState<Hecho | null>(null);

  const destino = asunto && ASUNTOS.get(asunto)!;
  const via = destino && viaDe(destino, directo);
  const servicio = asunto === "luz" || asunto === "agua";

  async function mandar(e: React.FormEvent) {
    e.preventDefault();
    if (DEMO) return setError("Es una demostración: desde acá no se mandan reclamos.");
    if (!asunto || !destino) return setError("Elegí qué querés reclamar.");
    const tel = telefono.trim() ? normalizar(telefono) : undefined;
    if (tel === null) return setError("Revisá el teléfono: no parece un número completo.");
    // Si cambió el lugar a mano, el punto del mapa ya no vale
    const conPunto = punto && donde === lugar && !servicio;
    const r: Reclamo = {
      asunto, donde: donde.trim(), detalle: detalle.trim(), nombre: nombre.trim(),
      ...(via === "pagina" && { correo: correo.trim() }),
      ...(tel && { telefono: tel }),
      ...(servicio && cliente.trim() && { cliente: cliente.trim() }),
      ...(conPunto && { punto }),
    };
    setError(null);
    if (via === "correo" || via === "whatsapp") {
      const t = escribirReclamo(r);
      const enlace = via === "whatsapp"
        ? `https://wa.me/${entidad(destino.entidad).whatsapp}?text=${encodeURIComponent(t.texto)}`
        : `mailto:${destino.correo}?subject=${encodeURIComponent(t.asunto)}&body=${encodeURIComponent(t.texto.replace(/\n/g, "\r\n"))}`;
      if (via === "whatsapp") window.open(enlace, "_blank", "noopener");
      else location.href = enlace;
      void pedir("cuenta", { que: "reclamo", asunto }).catch(() => {});
      return setHecho({ via, destino, correo: destino.correo, enlace, ...t });
    }
    setMandando(true);
    try {
      const { numero } = await pedir<{ numero: string }>("reclamos", r);
      setHecho({ via: "pagina", destino, correo: r.correo, numero, ...escribirReclamo(r, numero) });
    } catch (x) {
      setError(textoError(x));
    }
    setMandando(false);
  }

  if (hecho) return <Listo hecho={hecho} onOtro={() => { setHecho(null); setAsunto(null); setDetalle(""); setDonde(""); }} />;
  return (
    <div className="columna ancha reclamo">
      <Cabecera titulo="Hacer un reclamo" volver="/mas" />
      <p className="peligro">Si hay peligro, llamá al <a href="tel:911">911</a> o al <a href="tel:100">100</a>.</p>
      <form className="formulario" onSubmit={mandar}>
        <fieldset>
          <legend>¿Qué querés reclamar?</legend>
          <div className="opciones">
            {LISTA_ASUNTOS.map((x) => (
              <label key={x} className="opcion">
                <input type="radio" name="asunto" className="oculto" required checked={asunto === x} onChange={() => setAsunto(x)} />
                <Icono n={ASUNTOS.get(x)!.icono} /> {ASUNTOS.get(x)!.nombre}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="al-lado" aria-live="polite"><Sobre destino={destino} directo={directo} /></div>
        <div className="campo">
          <label htmlFor="donde">¿Dónde es?</label>
          {/* Desde el mapa llega una dirección larga: tiene que verse entera */}
          <textarea
            id="donde" className="un-renglon" rows={donde.length > 36 ? 2 : 1} required minLength={3} maxLength={L.donde} value={donde}
            onChange={(e) => setDonde(e.target.value.replace(/\n/g, " "))} placeholder={servicio ? "Calle, número y barrio" : "Calle, esquina o barrio"}
          />
        </div>
        {servicio && (
          <div className="campo">
            <label htmlFor="cliente">Número de cliente (si lo tenés)</label>
            <input id="cliente" maxLength={L.cliente} value={cliente} onChange={(e) => setCliente(e.target.value)} aria-describedby="nota-cliente" />
            <p className="nota" id="nota-cliente">Está en la factura.</p>
          </div>
        )}
        <div className="campo">
          <label htmlFor="detalle">Contá qué pasa</label>
          <textarea id="detalle" required minLength={10} maxLength={L.detalle} rows={5} value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Desde cuándo está así y a quién afecta" />
        </div>
        <div className="tus-datos">
          <h2>Tus datos</h2>
          <p className="nota">Van solo en el reclamo. No se publican ni quedan guardados en esta página. <Link href="/privacidad">Privacidad</Link></p>
        </div>
        <div className="de-a-dos">
          <div className="campo">
            <label htmlFor="nombre">Tu nombre y apellido</label>
            <input id="nombre" required minLength={3} maxLength={L.nombre} autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="telefono">Tu teléfono (si querés)</label>
            <input id="telefono" type="tel" inputMode="tel" maxLength={L.telefono} autoComplete="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Ej.: 3757 123456" />
          </div>
        </div>
        {via === "pagina" && (
          <div className="campo">
            <label htmlFor="correo">Tu correo</label>
            <input id="correo" type="email" required maxLength={L.correo} autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} aria-describedby="nota-correo" />
            <p className="nota" id="nota-correo">Ahí te llega la respuesta.</p>
          </div>
        )}
        <div className="mandar">
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn-principal" disabled={mandando}>{mandando ? "Enviando…" : via ? BOTON[via] : "Continuar"}</button>
          {destino && <p className="nota solo-movil">Va {aQuien(destino)}.{via !== "pagina" && " Sale recién cuando tocás enviar ahí."}</p>}
        </div>
      </form>
    </div>
  );
}
