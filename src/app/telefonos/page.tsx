import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/componentes/Icono";
import { Grupo, Renglon } from "@/componentes/Menu";
import { EMERGENCIAS, enlaceDe, FUENTES, GRUPOS, REVISADO } from "@/lib/telefonos";

export const metadata: Metadata = {
  title: "Teléfonos útiles",
  description: "Emergencias, hospital, luz, agua y Municipalidad de Puerto Iguazú. Tocá uno para llamar.",
};

export default function Telefonos() {
  return (
    <div className="columna">
      <h1>Teléfonos útiles</h1>
      <p className="nota">Tocá uno para llamar.</p>
      <ul className="emergencias" aria-label="Emergencias">
        {EMERGENCIAS.map((t) => (
          <li key={t.nombre}><a href={enlaceDe(t)}><strong>{t.ver}</strong>{t.nombre}</a></li>
        ))}
      </ul>
      <Grupo><Renglon icono="farmacia" titulo="Farmacia de turno" detalle="Cuál atiende ahora y su teléfono" href="/farmacias" /></Grupo>
      {GRUPOS.map((g) => (
        <section className="grupo" key={g.titulo}>
          <h2>{g.titulo}</h2>
          <ul>
            {g.telefonos.map((t) => (
              <li key={t.ver}>
                <a href={enlaceDe(t)} {...(t.whatsapp && { target: "_blank", rel: "noopener noreferrer" })}>
                  <Icono n={t.whatsapp ? "mensaje" : "telefono"} />
                  <span><strong>{t.nombre}</strong>{t.nota && <small>{t.nota}</small>}</span>
                  <b>{t.ver}</b>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="nota">Por falta de agua, el IMAS recibe reclamos en <a href="https://imas.misiones.gob.ar/reclamos/">su página</a>.</p>
      <details className="caja">
        <summary>De dónde salen</summary>
        <p>Los revisamos el {REVISADO} en estas páginas. Si alguno no anda, avisanos desde <Link href="/contacto">Contacto</Link>.</p>
        <ul>{FUENTES.map((f) => <li key={f.url}><a href={f.url}>{f.texto}</a></li>)}</ul>
      </details>
    </div>
  );
}
