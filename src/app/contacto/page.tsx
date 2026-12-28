import type { Metadata } from "next";
import Link from "next/link";
import { Ahora } from "@/componentes/Ahora";
import { Cabecera } from "@/componentes/Cabecera";

export const metadata: Metadata = { title: "Contacto y bajas" };

const correo = process.env.NEXT_PUBLIC_CORREO_CONTACTO;

export default function Contacto() {
  return (
    <div className="con-lado">
      <div className="columna">
        <Cabecera titulo="Contacto y bajas" volver="/mas/ayuda" />
        <article className="texto">
          <p>Escribinos si querés que se saque un reporte o un mensaje del foro, si tu barrio está mal marcado o si algo no funciona. Si querés que te respondamos, dejá un correo o un teléfono.</p>
          <p><Link className="btn btn-principal" href="/sugerencias?tema=otro">Escribirnos</Link></p>
          {correo && <p>O por correo: <a href={`mailto:${correo}?subject=${encodeURIComponent("Iguazú Vivo")}`}>{correo}</a></p>}
          <h2>Para pedir una baja, contanos</h2>
          <ul>
            <li>Qué reporte es y dónde está en el mapa, o el link del mensaje del foro.</li>
            <li>A qué hora lo viste.</li>
            <li>Por qué hay que sacarlo.</li>
          </ul>
          <p>Por emergencias no escribas acá: llamá al <a href="tel:911">911</a>, al <a href="tel:107">107</a> (ambulancia) o al <a href="tel:100">100</a> (bomberos).</p>
        </article>
      </div>
      <Ahora />
    </div>
  );
}
