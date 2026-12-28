"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LARGO_BUZON as L, LISTA_TEMAS_BUZON, TEMAS_BUZON, type Sugerencia, type TemaBuzon } from "@/lib/buzon";
import { pedir, textoError } from "@/lib/cliente";
import { Cabecera } from "./Cabecera";
import { Icono } from "./Icono";

function Recibida({ contacto, onOtra }: { contacto: string; onOtra(): void }) {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollTo(0, 0);
    caja.current!.focus({ preventScroll: true });
  }, []);
  return (
    <div className="columna buzon" ref={caja} tabIndex={-1}>
      <Cabecera titulo="Recibida, gracias" volver="/mas" />
      <p>Ya le llegó a quien administra la página.{contacto && <> Si hace falta, te escribe a <strong>{contacto}</strong>.</>}</p>
      <div className="botones">
        <Link className="btn btn-principal" href="/">Volver al mapa</Link>
        <button type="button" className="btn btn-borde" onClick={onOtra}>Mandar otra</button>
      </div>
    </div>
  );
}

/** Para escribirle a quien administra la página. No hace falta cuenta. */
export function Buzon({ tema: temaInicial, donde: dondeInicial, mapa }: { tema: TemaBuzon | null; donde: string; mapa?: Sugerencia["mapa"] }) {
  const [tema, setTema] = useState(temaInicial);
  const [donde, setDonde] = useState(dondeInicial);
  const [texto, setTexto] = useState("");
  const [contacto, setContacto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [mandando, setMandando] = useState(false);
  const [listo, setListo] = useState(false);
  const elegido = tema && TEMAS_BUZON[tema];

  async function mandar(e: React.FormEvent) {
    e.preventDefault();
    if (!tema) return setError("Elegí de qué se trata.");
    setMandando(true);
    setError(null);
    try {
      await pedir("buzon", {
        tema, texto: texto.trim(),
        ...(elegido?.donde && donde.trim() && { donde: donde.trim() }),
        ...(contacto.trim() && { contacto: contacto.trim() }),
        // Si cambió el lugar a mano, lo que venía del mapa ya no vale
        ...(elegido?.donde && mapa && donde === dondeInicial && { mapa }),
      } satisfies Sugerencia);
      setListo(true);
    } catch (x) {
      setError(textoError(x));
    }
    setMandando(false);
  }

  if (listo) return <Recibida contacto={contacto.trim()} onOtra={() => { setListo(false); setTexto(""); setDonde(""); setTema(null); }} />;
  return (
    <div className="columna buzon">
      <Cabecera titulo="Sugerencias" volver="/mas" />
      <p>
        Las lee quien administra la página. No se publican y no hace falta cuenta. Si es por la luz, el agua o la Municipalidad, va
        en <Link href="/reclamar">Hacer un reclamo</Link>.
      </p>
      <form className="formulario" onSubmit={mandar}>
        <fieldset>
          <legend>¿De qué se trata?</legend>
          <div className="opciones">
            {LISTA_TEMAS_BUZON.map((t) => (
              <label key={t} className="opcion">
                <input type="radio" name="tema" className="oculto" required checked={tema === t} onChange={() => setTema(t)} />
                <Icono n={TEMAS_BUZON[t].icono} /> {TEMAS_BUZON[t].nombre}
              </label>
            ))}
          </div>
        </fieldset>
        {elegido?.donde && (
          <div className="campo">
            <label htmlFor="donde">{elegido.donde}</label>
            <input id="donde" required maxLength={L.donde} value={donde} onChange={(e) => setDonde(e.target.value)} />
          </div>
        )}
        <div className="campo">
          <label htmlFor="texto">Contanos</label>
          <textarea id="texto" required minLength={L.textoMin} maxLength={L.texto} rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={elegido?.guia} />
        </div>
        <div className="campo">
          <label htmlFor="contacto">Tu correo o teléfono (si querés respuesta)</label>
          <input id="contacto" maxLength={L.contacto} value={contacto} onChange={(e) => setContacto(e.target.value)} />
        </div>
        <div className="mandar">
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn-principal" disabled={mandando}>{mandando ? "Enviando…" : "Enviar"}</button>
        </div>
      </form>
    </div>
  );
}
