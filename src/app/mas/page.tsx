import type { Metadata } from "next";
import { Ahora } from "@/componentes/Ahora";
import { Cabecera } from "@/componentes/Cabecera";
import { Instalar } from "@/componentes/Instalar";
import { Grupo, Renglon } from "@/componentes/Menu";
import { ParaVer } from "@/componentes/ParaVer";
import { CuentaEnMenu } from "@/componentes/Sesion";
import { EMERGENCIAS } from "@/lib/telefonos";

export const metadata: Metadata = { title: "Más" };

export default function Mas() {
  return (
    <div className="con-lado">
      <div className="columna">
        <Cabecera titulo="Más" />
        <ul className="emergencias" aria-label="Emergencias">
          {EMERGENCIAS.slice(0, 3).map((t) => <li key={t.ver}><a href={`tel:${t.marcar}`}><strong>{t.ver}</strong>{t.nombre}</a></li>)}
        </ul>
        <Grupo>
          <ParaVer />
          <Renglon icono="telefono" titulo="Teléfonos" detalle="Hospital, luz, agua y Municipalidad" href="/telefonos" />
          <Renglon icono="megafono" titulo="Hacer un reclamo" detalle="A la Municipalidad, al IMAS o a Energía de Misiones" href="/reclamar" />
          <Renglon icono="metricas" titulo="Métricas" detalle="Qué se rompe y cuánto tardan en arreglarlo" href="/metricas" />
        </Grupo>
        <Grupo>
          <CuentaEnMenu />
          <Instalar />
          <Renglon icono="pregunta" titulo="Ayuda y reglas" href="/mas/ayuda" />
        </Grupo>
        <p className="nota">Hecha por vecinos. No es una página oficial ni avisa a emergencias.</p>
      </div>
      <Ahora />
    </div>
  );
}
