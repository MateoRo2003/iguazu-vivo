"use client";

import Link from "next/link";
import { useState } from "react";
import { pedir, textoError } from "@/lib/cliente";
import { entidad } from "@/lib/entidades";
import { aQuien, ASUNTOS, escribirReclamo, LARGO_RECLAMO as L, LISTA_ASUNTOS, type Asunto, type Reclamo } from "@/lib/reclamos";
import { DEMO } from "@/lib/modo";
import { normalizar } from "@/lib/telefono";
import { Icono } from "./Icono";

/** Lo manda la página, o se abre el correo o el WhatsApp de la persona con todo escrito. */
type Via = "pagina" | "correo" | "whatsapp";
interface Hecho { via: Via; a: string; correo?: string; numero?: string; asunto: string; texto: string; enlace?: string }

const BOTON: Record<Via, string> = { pagina: "Enviar reclamo", correo: "Abrir en mi correo", whatsapp: "Abrir en WhatsApp" };

function Listo({ hecho, onOtro }: { hecho: Hecho; onOtro(): void }) {
  const [copiado, setCopiado] = useState(false);
  const { via, a, numero, correo, asunto, texto, enlace } = hecho;
  return (
    <div className="columna">
      <h1 tabIndex={-1} ref={(h) => h?.focus()}>{via === "pagina" ? "Reclamo enviado" : "Falta un paso: tocá enviar"}</h1>
      {via === "pagina" ? (
        <p>Se lo mandamos por correo {a}. Tu referencia es <strong>{numero}</strong>. La respuesta, si la dan, te llega a <strong>{correo}</strong>.</p>
      ) : (
        <>
          <p>Te abrimos {via === "correo" ? "tu correo" : "WhatsApp"} con el reclamo escrito {a}. Sale recién cuando tocás enviar ahí.</p>
          <a className="btn btn-principal" href={enlace} target={via === "whatsapp" ? "_blank" : undefined} rel="noreferrer">Abrir de nuevo</a>
          {via === "correo" && <p className="nota">Si no se abrió nada, copiá el texto y mandalo a <strong className="cortable">{correo}</strong>.</p>}
        </>
      )}
      <details className="caja" open={via !== "pagina"}>
        <summary>El texto del reclamo</summary>
        <p className="reclamo-texto">{texto}</p>
      </details>
      <div className="botones">
        <button className="btn btn-borde" onClick={() => navigator.clipboard.writeText(`${asunto}\n\n${texto}`).then(() => setCopiado(true), () => {})}>{copiado ? "Copiado" : "Copiar el texto"}</button>
        <button className="btn btn-borde" onClick={onOtro}>Hacer otro reclamo</button>
      </div>
      <p className="nota">Guardá una copia: esta página no conserva el reclamo.</p>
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
  const via: Via = !destino?.correo ? "whatsapp" : directo ? "pagina" : "correo";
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
    const a = aQuien(destino);
    setError(null);
    if (via !== "pagina") {
      const t = escribirReclamo(r);
      const enlace = via === "whatsapp"
        ? `https://wa.me/${entidad(destino.entidad).whatsapp}?text=${encodeURIComponent(t.texto)}`
        : `mailto:${destino.correo}?subject=${encodeURIComponent(t.asunto)}&body=${encodeURIComponent(t.texto.replace(/\n/g, "\r\n"))}`;
      if (via === "whatsapp") window.open(enlace, "_blank", "noopener");
      else location.href = enlace;
      void pedir("cuenta", { que: "reclamo", asunto }).catch(() => {});
      return setHecho({ via, a, correo: destino.correo, enlace, ...t });
    }
    setMandando(true);
    try {
      const { numero } = await pedir<{ numero: string }>("reclamos", r);
      setHecho({ via, a, correo: r.correo, numero, ...escribirReclamo(r, numero) });
    } catch (x) {
      setError(textoError(x));
    }
    setMandando(false);
  }

  if (hecho) return <Listo hecho={hecho} onOtro={() => { setHecho(null); setAsunto(null); setDetalle(""); setDonde(""); }} />;
  return (
    <div className="columna">
      <h1>Hacer un reclamo</h1>
      <p className="nota">Completalo acá y le llega a quien le corresponde. Si hay peligro, llamá al <a href="tel:911">911</a> o al <a href="tel:100">100</a>.</p>
      <form className="formulario" onSubmit={mandar}>
        <fieldset>
          <legend>¿Qué querés reclamar?</legend>
          <div className="tipos">
            {LISTA_ASUNTOS.map((x) => (
              <label key={x} className="tipo">
                <input type="radio" name="asunto" className="oculto" checked={asunto === x} onChange={() => setAsunto(x)} />
                <Icono n={ASUNTOS.get(x)!.icono} /> {ASUNTOS.get(x)!.nombre}
              </label>
            ))}
          </div>
        </fieldset>
        {destino && (
          <p className="caja" aria-live="polite">
            Va <strong>{aQuien(destino)}</strong>
            {via === "pagina" && ", por correo. Lo mandamos nosotros."}
            {via === "correo" && ", por correo. Te lo dejamos escrito en tu correo y vos tocás enviar."}
            {via === "whatsapp" && ", por WhatsApp: no publican un correo para reclamos. Te lo dejamos escrito y vos tocás enviar."}
          </p>
        )}
        <div className="campo">
          <label htmlFor="donde">¿Dónde es?</label>
          <input id="donde" required minLength={3} maxLength={L.donde} value={donde} onChange={(e) => setDonde(e.target.value)} placeholder={servicio ? "Calle, número y barrio" : "Calle, esquina o barrio"} />
        </div>
        {servicio && (
          <div className="campo">
            <label htmlFor="cliente">Número de cliente (si lo tenés)</label>
            <input id="cliente" maxLength={L.cliente} value={cliente} onChange={(e) => setCliente(e.target.value)} />
            <p className="nota">Está en la factura.</p>
          </div>
        )}
        <div className="campo">
          <label htmlFor="detalle">Contá qué pasa</label>
          <textarea id="detalle" required minLength={10} maxLength={L.detalle} rows={5} value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Desde cuándo está así y a quién afecta" />
        </div>
        <div className="campo">
          <label htmlFor="nombre">Tu nombre y apellido</label>
          <input id="nombre" required minLength={3} maxLength={L.nombre} autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        {via === "pagina" && (
          <div className="campo">
            <label htmlFor="correo">Tu correo</label>
            <input id="correo" type="email" required maxLength={L.correo} autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} />
            <p className="nota">Ahí te llega la respuesta.</p>
          </div>
        )}
        <div className="campo">
          <label htmlFor="telefono">Tu teléfono (si querés)</label>
          <input id="telefono" type="tel" inputMode="tel" maxLength={L.telefono} autoComplete="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Ej.: 3757 123456" />
        </div>
        <p className="nota">Tus datos van solo en el reclamo. No se publican ni quedan guardados en esta página. <Link href="/privacidad">Privacidad</Link></p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-principal" disabled={mandando}>{mandando ? "Enviando…" : destino ? BOTON[via] : "Continuar"}</button>
      </form>
    </div>
  );
}
