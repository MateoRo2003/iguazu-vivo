import type { Metadata } from "next";
import Link from "next/link";
import { Cabecera } from "@/componentes/Cabecera";
import { DeTurno, DeTurnoGuardado } from "@/componentes/DeTurno";
import { dbReal } from "@/lib/almacen";
import { turnosCargados } from "@/lib/cargar-turnos";
import { FUENTE_TURNOS } from "@/lib/turnos";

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
    <div className="columna ancha farmacias">
      <Cabecera titulo="Farmacia de turno" volver="/mas" />
      {turnos ? <DeTurno {...turnos} /> : <DeTurnoGuardado />}
      <p className="nota fuente">
        Los turnos salen del cronograma que publica cada mes <a href={FUENTE_TURNOS} target="_blank" rel="noopener noreferrer">Farmacia Giofarma en Instagram</a> y
        los teléfonos, de Google Maps. Si algo está mal, <Link href="/sugerencias?tema=lugar">avisanos</Link>.
      </p>
    </div>
  );
}
