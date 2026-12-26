import type { Metadata } from "next";
import Link from "next/link";
import { Pasos } from "@/componentes/Guia";
import { Icono } from "@/componentes/Icono";
import { Instalar } from "@/componentes/Instalar";
import { Cuenta } from "@/componentes/Sesion";
import { duracion } from "@/lib/textos";
import { LISTA_TIPOS, TIPOS } from "@/lib/tipos";

export const metadata: Metadata = { title: "Ayuda y cuenta" };

export default function Mas() {
  return (
    <div className="columna">
      <h1>Ayuda y cuenta</h1>
      <Link className="btn btn-principal btn-icono" href="/noticias"><Icono n="noticias" /> Noticias de Iguazú</Link>
      <Link className="btn btn-borde btn-icono" href="/telefonos"><Icono n="telefono" /> Teléfonos útiles</Link>
      <Link className="btn btn-borde btn-icono" href="/reclamar"><Icono n="escribir" /> Hacer un reclamo</Link>
      <Link className="btn btn-borde btn-icono" href="/sugerencias"><Icono n="idea" /> Mandar una sugerencia</Link>
      <h2>Tenela como app</h2>
      <Instalar />
      <h2>Qué pasa en Iguazú</h2>
      <Link className="btn btn-borde btn-icono" href="/metricas"><Icono n="metricas" /> Ver las métricas</Link>
      <h2>Cómo se usa</h2>
      <Pasos />
      <h2>Qué se puede avisar</h2>
      <ul className="lista leyenda">
        {LISTA_TIPOS.map((t) => (
          <li key={t}>
            <span className={`punto ${t}`} ><Icono n={TIPOS[t].icono} /></span>
            <span><strong>{TIPOS[t].nombre}</strong><small>{TIPOS[t].ayuda}. Se borra en {duracion(TIPOS[t].dura)} si nadie más avisa{TIPOS[t].tope && `, y nunca queda más de ${duracion(TIPOS[t].tope)}`}.</small></span>
          </li>
        ))}
      </ul>
      <h2>Emergencias</h2>
      <p>Esta página no avisa a emergencias. Llamá al <a href="tel:911">911</a> (policía), <a href="tel:107">107</a> (ambulancia) o <a href="tel:100">100</a> (bomberos). En <Link href="/telefonos">Teléfonos útiles</Link> están todos.</p>
      <h2>Tu cuenta del foro</h2>
      <Cuenta />
      <nav className="enlaces" aria-label="Información">
        <Link href="/terminos">Reglas</Link>
        <Link href="/privacidad">Privacidad</Link>
        <Link href="/contacto">Contacto</Link>
      </nav>
      <p className="nota">Hecha por vecinos. No es una página oficial.</p>
    </div>
  );
}
