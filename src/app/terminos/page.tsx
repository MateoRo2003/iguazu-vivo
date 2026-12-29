import type { Metadata } from "next";
import Link from "next/link";
import { Lectura } from "@/componentes/Lectura";

export const metadata: Metadata = { title: "Reglas y términos" };

export default function Terminos() {
  return (
    <Lectura titulo="Reglas y términos" volver="/mas/ayuda">
      <p>
        Iguazú Vivo es una página gratuita hecha por un vecino. <strong>No es oficial</strong>: no tiene relación con la Municipalidad,
        Aduana, Migraciones, Energía de Misiones ni ninguna otra empresa u organismo.
      </p>

      <h2 id="datos">De dónde salen los datos</h2>
      <p>
        Los avisos, el puente y el foro los cargan las personas que usan la página. Puede estar desactualizado o equivocado. Usalo como una orientación, no
        para decidir algo urgente. <strong>En una emergencia llamá al 911, al 107 (ambulancia) o al 100 (bomberos).</strong> En <Link href="/telefonos">Teléfonos útiles</Link> hay más.
      </p>

      <p>
        Los barrios y los lugares útiles salen de OpenStreetMap y pueden tener errores. Si ves uno, <Link href="/sugerencias">avisanos</Link>.
      </p>

      <h2 id="noticias">Noticias</h2>
      <ul>
        <li>En <Link href="/noticias">Noticias</Link> se ven los titulares que publican los medios de Iguazú y la Municipalidad, con el link a cada nota. No las escribimos ni las revisamos: lo que dicen es de cada medio.</li>
        <li>No copiamos los textos. Las fotos se muestran desde la página de cada medio y los videos desde su canal de YouTube.</li>
        <li>Hay de todos los temas, también policiales y accidentes. El tema se elige por palabras y a veces puede estar mal.</li>
        <li>Si sos de un medio y no querés aparecer, o ves una noticia que te perjudica, escribinos desde <Link href="/contacto">Contacto</Link>.</li>
      </ul>

      <h2 id="puente">Cómo se calcula el tiempo del puente</h2>
      <ul>
        <li>Tocá “Estoy en la fila” cuando frenás en la fila y “Ya crucé” cuando pasás el último control. Está pensado para autos.</li>
        <li>El número es el tiempo del medio entre los que cruzaron en los últimos 30 minutos.</li>
        <li>Para avisar tenés que estar en la ruta al puente, y cada teléfono cuenta una vez por hora para cada lado.</li>
        <li>Si lo dice una sola persona, aparece en gris y como “sin confirmar”.</li>
        <li>Si aparece con un signo “+”, todavía no cruzó nadie, pero hay gente que ya espera ese tiempo.</li>
        <li>“Ver tránsito en Google Maps” abre el cálculo de Google, no el nuestro. Mide cómo se mueven los autos y puede no incluir los controles.</li>
        <li>Si vas manejando, no uses el teléfono: pedile a quien te acompaña.</li>
      </ul>

      <h2 id="avisar">Reglas para reportar</h2>
      <ul>
        <li>Reportá solo lo que estás viendo o te está pasando.</li>
        <li>Cada reporte se borra solo: un accidente en 1 hora, un corte de luz en 4, un bache en 15 días. Acá está <Link href="/mas/avisos">cuánto dura cada uno</Link>. Si alguien confirma que sigue, dura más. Los accidentes, el tránsito lento y los controles nunca quedan más de 3 horas.</li>
        <li>De los controles de tránsito se muestra solo dónde están, para que vayas despacio y con los papeles a mano. No guardamos dónde hubo antes. Si tomaste alcohol, no manejes.</li>
        <li>Cuando dos personas avisan que ya no está, se saca. En un barrio con muchos reportes hacen falta más avisos.</li>
        <li>De los accidentes se informa solo que el tránsito está lento. No se publican fotos, nombres ni patentes.</li>
        <li>Hay un límite de acciones por hora para evitar abusos.</li>
      </ul>

      <h2 id="entidades">Avisos a las entidades</h2>
      <ul>
        <li>Cuando 3 personas confirman un problema, la página le puede escribir a quien le corresponde: la luz a Energía de Misiones, el agua al IMAS y el resto a la Municipalidad.</li>
        <li>Eso no reemplaza tu reclamo, no da un número de reclamo y no asegura una respuesta.</li>
        <li>En <Link href="/metricas">Métricas</Link> se ve qué se mandó y qué no.</li>
      </ul>

      <h2 id="reclamos">Reclamos que hacés vos</h2>
      <ul>
        <li>En <Link href="/reclamar">Hacer un reclamo</Link> escribís una vez y le llega al área que corresponde. Según el caso lo manda la página, o te lo deja escrito en tu correo o en WhatsApp.</li>
        <li>Poné tus datos reales y contá solo lo que pasa. No uses el nombre de otra persona.</li>
        <li>La referencia que da la página no es un número de expediente. Responder y resolver depende de cada entidad.</li>
        <li>La página manda hasta 3 reclamos por persona por día.</li>
      </ul>

      <h2 id="foro">Reglas del foro</h2>
      <ul>
        <li>No se nombra ni se acusa a personas particulares.</li>
        <li>Nada de datos de otros: DNI, patentes, direcciones ni teléfonos.</li>
        <li>Hasta 3 fotos por publicación. Nada de caras de otras personas, chicos, heridos, documentos ni patentes.</li>
        <li>Si encontraste algo, guardate un detalle sin contar: sirve para saber quién es el dueño. No des ni pidas plata por adelantado para devolverlo.</li>
        <li>Lo perdido, lo encontrado y los trabajos con lugar se ven en el mapa durante 45 días, o hasta que se marquen como resueltos.</li>
        <li>Nada de ventas, publicidad ni spam. Este foro no es para comercio.</li>
        <li>En “Trabajo y oficios” se puede ofrecer un puesto, buscar trabajo u ofrecer un oficio. Nadie puede pedir plata, fotos del DNI ni datos del banco para dar un trabajo.</li>
        <li>En ese tema podés dejar tu teléfono, nunca el de otra persona. La página no verifica a quien publica ni participa en lo que arreglen entre ustedes.</li>
        <li>Lo que denuncian 3 personas se oculta hasta que lo revise un moderador.</li>
        <li>Las primeras 2 publicaciones de cada cuenta, y los textos con datos personales o insultos, se revisan antes de salir.</li>
        <li>Se pueden hacer hasta 5 publicaciones y 30 respuestas por día.</li>
        <li>Cada persona es responsable de lo que escribe. A quien no cumple se le bloquea la cuenta.</li>
      </ul>

      <h2 id="bajas">Pedir que se saque algo</h2>
      <p>Si un dato o un mensaje del foro te perjudica o es falso, tocá “Denunciar” o escribinos desde <Link href="/contacto">Contacto</Link>. Respondemos en 24 a 48 horas.</p>

      <h2 id="mapa">Mapa y barrios</h2>
      <p>
        El mapa y las calles son de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> y sus colaboradores, con licencia ODbL.
        Algunas calles de tierra que faltaban las trazamos nosotros mirando imágenes satelitales (Esri, Vantor, Earthstar Geographics) y las
        detecciones de calles de Microsoft, también ODbL. Pueden tener errores.
        Los límites de los barrios no son oficiales y algunos son aproximados. Si el tuyo está mal, avisanos.
      </p>
    </Lectura>
  );
}
