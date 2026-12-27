import type { Metadata } from "next";
import Link from "next/link";
import { DeTurno } from "@/componentes/DeTurno";
import { Icono } from "@/componentes/Icono";
import { dbReal } from "@/lib/almacen";
import { turnosCargados } from "@/lib/cargar-turnos";
import { FUENTE_TURNOS, llamarA, SIEMPRE_ABIERTA } from "@/lib/turnos";

export const metadata: Metadata = {
  title: "Farmacia de turno",
  description: "Qué farmacia está de turno ahora en Puerto Iguazú, dónde queda y cuáles siguen.",
};
// Lo que se carga desde el panel tiene que verse enseguida
export const dynamic = "force-dynamic";

const cargar = () => turnosCargados(dbReal).then((meses) => ({ meses, cargado: Date.now() }), (e) => (console.error(e), null));

export default async function Farmacias() {
  const turnos = await cargar();
  return (
    <div className="columna">
      <h1>Farmacia de turno</h1>
      {turnos ? <DeTurno {...turnos} /> : <p className="error" role="alert">No pudimos ver los turnos. Probá de nuevo en un rato.</p>}
      <section className="grupo">
        <h2>Abierta las 24 horas</h2>
        <ul>
          <li>
            <a href={llamarA(SIEMPRE_ABIERTA.tel!)}>
              <Icono n="telefono" />
              <span><strong>{SIEMPRE_ABIERTA.nombre}</strong><small>{SIEMPRE_ABIERTA.direccion}. Según Google Maps</small></span>
              <b>{SIEMPRE_ABIERTA.tel}</b>
            </a>
          </li>
        </ul>
      </section>
      <details className="caja">
        <summary>De dónde sale</summary>
        <p>
          Del cronograma que publica cada mes <a href={FUENTE_TURNOS}>Farmacia Giofarma en Instagram</a>. Las direcciones son las del cronograma y
          los teléfonos, los de Google Maps. Si algo está mal, <Link href="/sugerencias?tema=lugar">avisanos</Link>.
        </p>
      </details>
    </div>
  );
}
