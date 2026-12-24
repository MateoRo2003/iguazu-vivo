import type { Metadata } from "next";

export const metadata: Metadata = { title: "Contacto y bajas" };

const correo = process.env.NEXT_PUBLIC_CORREO_CONTACTO;

export default function Contacto() {
  return (
    <article className="texto">
      <h1>Contacto y bajas</h1>
      <p>Escribinos si querés que se saque un reporte o un mensaje del foro, si tu barrio está mal marcado o si algo no funciona. Respondemos en 24 a 48 horas.</p>
      {correo ? (
        <p><a href={`mailto:${correo}?subject=${encodeURIComponent("Iguazú Vivo")}`}>{correo}</a></p>
      ) : (
        <p><strong>El correo de contacto todavía no está configurado.</strong></p>
      )}
      <h2>Para pedir una baja, contanos</h2>
      <ul>
        <li>Qué reporte es y dónde está en el mapa, o el link del mensaje del foro.</li>
        <li>A qué hora lo viste.</li>
        <li>Por qué hay que sacarlo.</li>
      </ul>
      <p>Por emergencias no escribas acá: llamá al 911, al 107 (ambulancia) o al 100 (bomberos).</p>
    </article>
  );
}
