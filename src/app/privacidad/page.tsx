import type { Metadata } from "next";
import Link from "next/link";
import { Lectura } from "@/componentes/Lectura";

export const metadata: Metadata = { title: "Privacidad" };

export default function Privacidad() {
  return (
    <Lectura titulo="Privacidad" volver="/mas/ayuda">
      <p>Para ver y avisar en el mapa no hace falta una cuenta. Para escribir en el foro hay que entrar con Google. No hay publicidad ni seguimiento.</p>

      <h2 id="que-se-guarda">Qué se guarda</h2>
      <ul>
        <li><strong>Los reportes:</strong> el tipo, el punto que marcaste en el mapa y la hora. Se borran cuando vencen. Para las <Link href="/metricas">métricas</Link> queda solo la cantidad por día, por tipo y por barrio.</li>
        <li><strong>Los problemas que confirman 3 vecinos o más:</strong> qué es, dónde y cuántos avisaron. Eso se publica en las métricas y se le puede mandar por correo a la entidad que corresponde. Nunca va quién avisó. En los cortes de luz y agua va el barrio, no el punto.</li>
        <li><strong>Los cruces del puente:</strong> el sentido, la hora en que entraste a la fila y la hora en que cruzaste. Si tocás “La fila termina acá”, también a cuántos metros de la Aduana estabas: la cuenta se hace en tu teléfono y tu ubicación no nos llega. Quedan guardados sin ningún dato que te identifique, para saber a qué hora conviene cruzar. Durante una hora recordamos que ese teléfono ya cruzó, para que no cuente dos veces.</li>
        <li><strong>Un número al azar en tu navegador</strong> (una cookie). Sirve para que nadie confirme su propio reporte ni vote dos veces. No dice quién sos y los demás no lo ven.</li>
        <li><strong>Que alguien entró hoy.</strong> Tu navegador suma uno a la cuenta de visitas del día, una sola vez. No se guarda quién fue ni qué miró.</li>
        <li><strong>Tus últimas 4 búsquedas en el mapa.</strong> Quedan solo en tu teléfono o tu computadora, para mostrártelas de nuevo. No nos llegan, y las podés borrar desde el buscador.</li>
        <li><strong>Los turnos de las farmacias y lo que estás escribiendo en el foro.</strong> También quedan solo en tu teléfono o tu computadora: los turnos, para verlos sin conexión; lo del foro, para que no se pierda, hasta que publiques o cierres la página.</li>
        <li><strong>Una huella de tu conexión</strong>, por una hora, para frenar abusos. No guardamos la dirección IP tal cual.</li>
      </ul>

      <h2 id="foro">Si entrás al foro</h2>
      <ul>
        <li>Google nos pasa tu nombre, tu correo y tu foto. Quedan solo en una cookie cifrada de tu navegador, hasta que salís.</li>
        <li>En la base de datos guardamos un código hecho a partir de tu correo, no el correo. Sirve para que puedas borrar lo tuyo, para los límites por día y para bloquear a quien no cumple las reglas.</li>
        <li>Los demás ven tu apodo o “Anónimo”, nunca tu nombre ni tu correo.</li>
        <li>Si escribís sobre una calle, se guarda y se muestra la cuadra, no el punto exacto.</li>
        <li>Las fotos se achican y se guardan de nuevo antes de publicarse: así se borran la ubicación, la fecha y el modelo del teléfono que la cámara deja adentro del archivo. A los 180 días se borran solas.</li>
        <li>Si dejás un teléfono en “Trabajo y oficios”, lo ven solo las personas que entraron con su cuenta. Se borra solo a los 60 días, o antes si borrás la publicación.</li>
        <li>Si borrás una publicación, se borran también sus fotos. Pueden tardar unos minutos en dejar de verse.</li>
        <li>Lo que escribís queda publicado hasta que lo borrás o lo saca un moderador. Lo que está en revisión, con sus fotos, lo ven solo vos y el moderador.</li>
      </ul>

      <h2 id="reclamos">Si hacés un reclamo</h2>
      <ul>
        <li>Tu nombre, tu correo y tu teléfono van en el reclamo, para que la entidad te pueda responder. Los ven la Municipalidad, el IMAS o Energía de Misiones, según a quién le reclames.</li>
        <li>No los guardamos en nuestra base ni los publicamos. Para las métricas queda solo que hubo un reclamo, a qué entidad y, a veces, de qué tipo y en qué barrio.</li>
        <li>Cuando lo manda la página, pasa por Resend, el servicio que entrega el correo, que conserva una copia por un tiempo.</li>
      </ul>

      <h2 id="sugerencias">Si mandás una sugerencia</h2>
      <p>
        La lee solo quien administra la página. Se guarda lo que escribiste, el lugar del mapa que estabas mirando y, si lo dejaste, tu correo o tu teléfono. Se borra
        cuando queda resuelta, o sola a los 180 días.
      </p>

      <h2 id="ubicacion">Tu ubicación</h2>
      <p>
        Si tocás “Dónde estoy” y das permiso, el teléfono te muestra con un punto azul que se mueve con vos mientras la página está abierta, y las próximas
        veces aparece solo. Nadie más lo ve: esa ubicación no se envía ni se guarda. Lo único que se guarda es el punto que confirmás con “Avisar”: en un corte de luz, si no querés marcar tu casa, marcá la esquina.
      </p>
      <p>En el puente, “Estoy en la fila” y “Ya crucé” también piden la ubicación. Tu teléfono revisa que estés en la ruta y no nos la manda.</p>

      <h2 id="servicios">Servicios que usa la página</h2>
      <p>
        El mapa viene con la página, hecho con datos de OpenStreetMap: ellos no ven tu dirección IP. Si prendés la capa “Tránsito”, sí la ve TomTom, que hace esos datos. En <Link href="/noticias">Noticias</Link>, las fotos
        se cargan desde la página de cada medio y los videos desde YouTube, que también ven tu dirección IP. YouTube puede guardar datos en tu navegador cuando un video se reproduce. La página está
        alojada en Vercel y los datos en Upstash.
      </p>

      <p>Para consultar o borrar algo tuyo, escribinos desde <Link href="/contacto">Contacto</Link>.</p>
    </Lectura>
  );
}
