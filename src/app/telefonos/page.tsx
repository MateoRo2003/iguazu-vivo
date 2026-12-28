import type { Metadata } from "next";
import Link from "next/link";
import { Cabecera } from "@/componentes/Cabecera";
import { TurnoEnRenglon } from "@/componentes/DeTurno";
import { Icono } from "@/componentes/Icono";
import { Renglon } from "@/componentes/Menu";
import { EMERGENCIAS, enlaceDe, FUENTES, GRUPOS, REVISADO } from "@/lib/telefonos";

export const metadata: Metadata = {
  title: "Teléfonos útiles",
  description: "Emergencias, hospital, luz, agua y Municipalidad de Puerto Iguazú. Tocá uno para llamar.",
};

export default function Telefonos() {
  return (
    <div className="columna ancha telefonos">
      <Cabecera titulo="Teléfonos útiles" volver="/mas" />
      <ul className="emergencias" aria-label="Emergencias">
        {EMERGENCIAS.map((t) => <li key={t.ver}><a href={enlaceDe(t)}><strong>{t.ver}</strong>{t.nombre}</a></li>)}
      </ul>
      <div className="agenda">
        {GRUPOS.map((g) => (
          <section className="grupo" key={g.titulo}>
            <h2>{g.titulo}</h2>
            <ul className="renglones">
              {g.titulo === "Salud" && <TurnoEnRenglon />}
              {g.telefonos.map((t) => (
                // El globito es solo de WhatsApp: los demás llaman
                <Renglon key={t.ver} titulo={t.nombre} detalle={t.nota} href={enlaceDe(t)} valor={t.whatsapp ? <><Icono n="mensaje" /> {t.ver}</> : t.ver} />
              ))}
              {g.titulo === "Luz y agua" && <Renglon titulo="IMAS" detalle="Por falta de agua recibe los reclamos en su página" href="https://imas.misiones.gob.ar/reclamos/" valor={<Icono n="afuera" />} />}
            </ul>
          </section>
        ))}
      </div>
      <details className="plegado">
        <summary>De dónde salen</summary>
        <p>Los revisamos el {REVISADO} en estas páginas. Si alguno no anda, avisanos desde <Link href="/contacto">Contacto</Link>.</p>
        <ul>{FUENTES.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer">{f.texto}</a></li>)}</ul>
      </details>
    </div>
  );
}
