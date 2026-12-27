import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/componentes/Icono";
import { Instalar } from "@/componentes/Instalar";
import { Grupo, Renglon } from "@/componentes/Menu";
import { CuentaEnMenu } from "@/componentes/Sesion";
import type { NombreIcono } from "@/lib/iconos";

export const metadata: Metadata = { title: "Más" };

const ACCESOS: { href: string; icono: NombreIcono; titulo: string; detalle: string }[] = [
  { href: "/?ver=puente", icono: "puente", titulo: "Puente", detalle: "Cuánto se tarda" },
  { href: "/farmacias", icono: "farmacia", titulo: "Farmacias", detalle: "Cuál está de turno" },
  { href: "/telefonos", icono: "telefono", titulo: "Teléfonos", detalle: "Tocá y llamá" },
  { href: "/reclamar", icono: "escribir", titulo: "Reclamar", detalle: "Luz, agua y calles" },
];

const EMERGENCIAS = [["911", "Policía"], ["107", "Ambulancia"], ["100", "Bomberos"]];

export default function Mas() {
  return (
    <div className="columna menu">
      <h1>Más</h1>
      <nav className="accesos" aria-label="Accesos">
        {ACCESOS.map((a) => (
          <Link key={a.href} href={a.href} className={`acceso-${a.icono}`}>
            <span><Icono n={a.icono} /></span>
            <strong>{a.titulo}</strong>
            <small>{a.detalle}</small>
          </Link>
        ))}
      </nav>
      <section className="grupo">
        <h2>Emergencias</h2>
        <div className="llamar">
          {EMERGENCIAS.map(([n, quien]) => <a key={n} href={`tel:${n}`}><strong>{n}</strong><small>{quien}</small></a>)}
        </div>
      </section>
      <CuentaEnMenu />
      <Grupo titulo="La app">
        <Instalar />
        <Renglon icono="tocar" titulo="Cómo se usa" href="/mas/como-se-usa" />
        <Renglon icono="megafono" titulo="Qué se puede avisar" detalle="Y cuánto dura cada aviso" href="/mas/avisos" />
        <Renglon icono="idea" titulo="Mandar una sugerencia" href="/sugerencias" />
      </Grupo>
      <Grupo titulo="Información">
        <Renglon icono="metricas" titulo="Métricas" detalle="Qué pasa y dónde" href="/metricas" />
        <Renglon icono="documento" titulo="Reglas" href="/terminos" />
        <Renglon icono="escudo" titulo="Privacidad" href="/privacidad" />
        <Renglon icono="mensaje" titulo="Contacto" href="/contacto" />
      </Grupo>
      <p className="nota">Hecha por vecinos. No es una página oficial ni avisa a emergencias.</p>
    </div>
  );
}
