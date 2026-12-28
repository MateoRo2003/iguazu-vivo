import type { Metadata } from "next";
import Link from "next/link";
import { Ahora } from "@/componentes/Ahora";
import { Cabecera } from "@/componentes/Cabecera";
import { Icono } from "@/componentes/Icono";
import { PARA_BAJAR } from "@/lib/tipos";

export const metadata: Metadata = {
  title: "Cómo se usa",
  description: "Cómo ver y avisar cortes, tránsito y calles rotas en el mapa de Puerto Iguazú, y cómo se sabe cuánto se tarda en el puente.",
};

export default function ComoSeUsa() {
  return (
    <div className="con-lado">
      <div className="columna">
        <Cabecera titulo="Cómo se usa" volver="/mas/ayuda" />
        <div className="texto">
          <p>Lo que ves en el mapa lo avisan los vecinos, en el momento. Para mirar y para avisar no hace falta cuenta.</p>

          <h2>Qué es cada marca</h2>
          <ul className="simbolos">
            <li><span className="simbolo accidente"><Icono n="alerta" /></span><p><b>Rojo:</b> tránsito, calles cortadas y controles</p></li>
            <li><span className="simbolo luz"><Icono n="luz" /></span><p><b>Ámbar:</b> cortes de luz y de agua</p></li>
            <li><span className="simbolo bache"><Icono n="cono" /></span><p><b>Gris:</b> baches, basura, alumbrado, árboles y calles inundadas</p></li>
            <li><span className="simbolo dudoso accidente"><Icono n="alerta" /></span><p><b>En blanco:</b> falta que otros vecinos lo confirmen</p></li>
            <li><span className="simbolo punto-chico bache" /><p><b>Un punto:</b> también es un aviso. Acercate para ver de qué</p></li>
            <li><span className="simbolo cruz"><Icono n="farmacia" /></span><p><b>La cruz verde:</b> la farmacia de turno</p></li>
            <li><span className="simbolo linea"><i className="poca" /><i className="media" /><i className="mucha" /></span><p><b>La línea en la Aduana:</b> hasta dónde llega la fila del puente. Verde si avanza, naranja con demora, roja con mucha</p></li>
          </ul>

          <h2>Ver una sola cosa</h2>
          <p>Arriba del mapa están los problemas: tocá Luz, Agua o el que busques y queda solo ese. Con el botón <Icono n="capas" /> del mapa sumás los barrios, las escuelas y otros lugares. Con la lupa buscás una calle, una esquina o un barrio.</p>

          <h2>La lista de avisos</h2>
          <p>En el teléfono, deslizá para arriba la franja que está abajo del mapa y sale la lista con todo lo que hay ahora. En la computadora está siempre al costado.</p>

          <h2>Avisar</h2>
          <ol>
            <li>Tocá <b>Avisar</b> y elegí qué pasa. También podés tocar la calle en el mapa.</li>
            <li>Mové el mapa hasta el lugar, o tocá <b>Estoy ahí</b>. La luz y el agua se avisan por barrio.</li>
            <li>Tocá <b>Publicar</b>.</li>
          </ol>
          <p>Se borra solo: <Link href="/mas/avisos">cuánto queda cada uno</Link>.</p>

          <h2>Confirmar lo que avisó otro</h2>
          <p>Tocá el aviso y decí si sigue o si ya no está. Con cada “sigue” dura más; cuando {PARA_BAJAR} personas dicen que ya no está, se saca.</p>

          <h2>La farmacia de turno</h2>
          <p>Está junto al mapa: tocala para llamar o ver cómo llegar. Cambia todos los días a las 8 de la mañana. <Link href="/farmacias">Ver los próximos turnos</Link>.</p>

          <h2>El puente a Foz</h2>
          <p>Los minutos salen de la gente que cruza. Cuando frenes en la fila tocá <b>Estoy en la fila</b>, y al pasar el último control, <b>Ya crucé</b>. Si vas manejando, que lo toque quien te acompaña.</p>

          <h2>El foro</h2>
          <p>Leer es libre. Para preguntar, publicar una mascota perdida o buscar trabajo entrás con Google, y podés aparecer como anónimo.</p>
        </div>
        <Link className="btn btn-principal" href="/">Ir al mapa</Link>
      </div>
      <Ahora />
    </div>
  );
}
