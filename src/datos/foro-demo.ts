// Publicaciones inventadas para la página de demostración. Sin nombres de personas ni de comercios.

import type { Tema } from "@/lib/temas";

export interface PostDemo {
  tema: Tema;
  clase?: string;
  titulo: string;
  texto: string;
  /** Apodo de quien escribe. Sin apodo: anónimo. */
  de?: string;
  /** Hace cuántas horas. */
  hace: number;
  /** Id del barrio. `calle`: en una cuadra de ese barrio, y no en el barrio entero. */
  barrio?: string;
  calle?: true;
  foto?: "perro" | "gato" | "llaves" | "documento" | "mochila";
  telefono?: true;
  resuelto?: true;
  /** [apodo o null si es anónimo, texto] */
  respuestas?: [string | null, string][];
}

export const FORO_DEMO: PostDemo[] = [
  { tema: "mascotas", clase: "perdida", titulo: "Se perdió Toby, marrón, con collar rojo", foto: "perro", de: "Vecina del Obrero", hace: 2, barrio: "obrero", calle: true,
    texto: "Se escapó a la tarde por el ruido. Es mediano, manso y responde al nombre. Si lo ven, avisen por acá así lo vamos a buscar.",
    respuestas: [["Fer 57", "Vi uno parecido hace un rato cerca de la plaza, iba para el lado del centro."], [null, "Lo comparto en el grupo de la escuela."], ["Vecina del Obrero", "¡Gracias! Vamos para allá."]] },
  { tema: "puente", titulo: "¿Cómo está la fila para volver de Foz?", de: "Marce", hace: 1,
    texto: "Tengo que volver con los chicos antes de las 8. ¿Conviene ahora o espero un rato?",
    respuestas: [[null, "Recién crucé, tardé casi una hora. Hay dos carriles abiertos."], ["Yaguareté", "Fijate en la parte de Puente, ahí van marcando los que cruzan."], ["Marce", "Espero entonces. ¡Gracias!"]] },
  { tema: "servicios", titulo: "Otra vez sin luz en Villa Alta", de: "Don Lapacho", hace: 1.4, barrio: "villa-alta",
    texto: "Se cortó hace más de una hora. ¿Alguien sabe si ya están trabajando?",
    respuestas: [["Naty", "En mi cuadra también. Ya lo marqué en el mapa."], [null, "Hice el reclamo desde acá, me dejó el mensaje escrito."], ["Coatí", "A nosotros nos volvió recién."]] },
  { tema: "trabajo", clase: "oficio", titulo: "Electricista: instalaciones y arreglos", hace: 5, barrio: "villa-nueva", telefono: true, de: "Chispa",
    texto: "Hago instalaciones, cambio de térmicas, ventiladores y luces. Paso a ver el trabajo y te digo el precio antes de empezar.",
    respuestas: [["Naty", "Me arregló el tablero la semana pasada, muy prolijo."]] },
  { tema: "transito", titulo: "Obra en la calle: conviene dar la vuelta", hace: 6, barrio: "obrero", calle: true, de: "Remis nocturno",
    texto: "Están trabajando y no se pasa. Hay lugar por la paralela, pero vayan despacio que quedó angosto.",
    respuestas: [[null, "Gracias, justo iba para ahí."]] },
  { tema: "objetos", clase: "encontrado", titulo: "Encontré un manojo de llaves", foto: "llaves", hace: 8, barrio: "centro", calle: true,
    texto: "Son tres llaves con un llavero de tela azul. Las tengo guardadas. Contame cómo es el llavero de atrás y te las doy.",
    respuestas: [["Pía", "¿Alguna es de moto? Mi hermano perdió unas ayer."], [null, "No, son de casa. Suerte con las otras."]] },
  { tema: "avisos", titulo: "Limpieza de la plaza el domingo a las 9", de: "Comisión del barrio", hace: 10, barrio: "santa-rosa",
    texto: "Nos juntamos a limpiar y pintar los bancos. Llevar guantes y agua. Si llueve, pasa al domingo siguiente.",
    respuestas: [["Coatí", "Voy con mis hijos."], ["Fer 57", "Puedo llevar dos rastrillos y bolsas."], [null, "¿Hace falta pintura? Me sobró una lata."], ["Comisión del barrio", "¡Sí, traela!"]] },
  { tema: "preguntas", titulo: "¿Qué piden para renovar el carnet de conducir?", hace: 13, de: "Pía",
    texto: "Se me vence en unas semanas. ¿Hay que sacar turno o se va directo?",
    respuestas: [["Marce", "Yo saqué turno antes. Llevá el carnet anterior y el documento."], [null, "Andá temprano, a la mañana hay menos gente."]] },
  { tema: "trabajo", clase: "ofrezco", titulo: "Se busca persona para cocina, turno noche", hace: 16, barrio: "centro", telefono: true,
    texto: "De martes a domingo. Se pide experiencia y ganas de trabajar en equipo. Mandar mensaje contando dónde trabajaste.",
    respuestas: [["Yaguareté", "¿Es para empezar ya o en enero?"], [null, "Para empezar la semana que viene."]] },
  { tema: "mascotas", clase: "encontrada", titulo: "Apareció esta gatita en mi patio", foto: "gato", hace: 20, barrio: "villa-florida", calle: true, de: "Naty",
    texto: "Es gris, muy mimosa y se nota que es de casa. Le di agua y comida. ¿Es de alguien?",
    respuestas: [["Pía", "Qué linda. Pregunto en mi cuadra."], [null, "Fijate si tiene chip, en la veterinaria lo leen."]] },
  { tema: "servicios", titulo: "Poca presión de agua en las 2000", hace: 22, barrio: "2000-hectareas",
    texto: "Hace dos días que sube apenas al tanque. ¿A alguien más le pasa?",
    respuestas: [["Don Lapacho", "Sí, en toda mi cuadra."], ["Coatí", "A la madrugada sube un poco más."], [null, "Ya somos cinco los que lo marcamos en el mapa."]] },
  { tema: "trabajo", clase: "busco", titulo: "Busco trabajo de limpieza o cuidado", hace: 26, barrio: "primavera", telefono: true,
    texto: "Tengo experiencia en casas y en hoteles. Disponible a la mañana, de lunes a sábado." },
  { tema: "transito", titulo: "El semáforo quedó en intermitente", hace: 28, barrio: "centro", calle: true, de: "Fer 57",
    texto: "Pasen con cuidado, sobre todo a la hora de la salida de los chicos.",
    respuestas: [[null, "Casi me chocan ahí ayer."], ["Marce", "Ya hice el reclamo."]] },
  { tema: "objetos", clase: "perdido", titulo: "Perdí la billetera con los documentos", foto: "documento", hace: 31, barrio: "villa-nueva", calle: true,
    texto: "Es negra, de cuero. Lo importante son los documentos. Si alguien la encuentra, por favor escriba acá.",
    respuestas: [["Yaguareté", "La comparto."], [null, "Preguntá en la terminal, a veces las dejan ahí."]] },
  { tema: "puente", titulo: "¿Se puede cruzar con el DNI o hace falta pasaporte?", hace: 36,
    texto: "Vamos por primera vez con mi mamá. ¿Qué llevan ustedes?",
    respuestas: [["Coatí", "Nosotros siempre con el DNI, el de tarjeta y en buen estado."], ["Marce", "Si viajan menores, fijate antes en la página de Migraciones qué autorización piden."]] },
  { tema: "avisos", titulo: "Clases de apoyo gratis para la primaria", hace: 40, barrio: "libertad", de: "Biblioteca popular",
    texto: "Martes y jueves de 17 a 19. Matemática y lengua. Hay lugar para diez chicos más.",
    respuestas: [["Naty", "¡Qué bueno! ¿Hay que anotarse?"], ["Biblioteca popular", "Sí, se anotan ahí mismo el primer día."], [null, "Gracias por esto."]] },
  { tema: "mascotas", clase: "perdida", titulo: "Buscamos a Luna, negra con el pecho blanco", hace: 50, barrio: "1-de-mayo", calle: true, resuelto: true, de: "Pía",
    texto: "Salió por el portón y no volvió. Es chiquita y asustadiza.",
    respuestas: [["Fer 57", "La vi recién en la esquina de la escuela."], ["Pía", "¡La encontramos! Gracias a todos."], [null, "¡Qué alegría!"], ["Naty", "Me hicieron el día."]] },
  { tema: "trabajo", clase: "oficio", titulo: "Albañil: revoques, pisos y techos", hace: 55, barrio: "san-lucas", telefono: true,
    texto: "Trabajo con mi hermano. Hacemos ampliaciones y arreglos chicos también.",
    respuestas: [["Don Lapacho", "¿Hacen veredas?"], [null, "Sí, también."]] },
  { tema: "servicios", titulo: "¿Qué día pasa el camión de la basura?", hace: 60, barrio: "hermoso", de: "Coatí",
    texto: "Me mudé hace poco y no quiero dejar las bolsas afuera de más.",
    respuestas: [["Yaguareté", "En mi calle, lunes, miércoles y viernes a la mañana."], [null, "Sacalas temprano, por los perros."]] },
  { tema: "preguntas", titulo: "¿Dónde vacunan contra la gripe?", hace: 70, barrio: "belen",
    texto: "Es para mi papá, que es mayor. ¿Hace falta turno?",
    respuestas: [["Marce", "Preguntá en la salita de tu barrio, a mi mamá la vacunaron ahí."]] },
  { tema: "objetos", clase: "encontrado", titulo: "Mochila escolar en la parada", foto: "mochila", hace: 76, barrio: "villa-tacuara", calle: true, resuelto: true, de: "Remis nocturno",
    texto: "Es roja, con cuadernos adentro. La guardé para que no se moje.",
    respuestas: [[null, "Es de mi hija, ¿dónde paso a buscarla?"], ["Remis nocturno", "Ya se la llevaron. ¡Listo!"]] },
  { tema: "transito", titulo: "Pozo grande, tapado por el agua", hace: 90, barrio: "las-orquideas", calle: true, de: "Yaguareté",
    texto: "Cuando llueve no se ve. Le pusimos una rama para marcarlo.",
    respuestas: [["Fer 57", "Rompí una goma ahí. Buen dato."], [null, "Ya está marcado en el mapa, súmense."]] },
  { tema: "avisos", titulo: "Torneo de fútbol para chicos", hace: 100, barrio: "bicentenario", de: "Club del barrio",
    texto: "De 8 a 12 años, mixto. Empieza el sábado a las 10 en la cancha. Es gratis.",
    respuestas: [["Naty", "Anoto a dos."], [null, "¿Hay que llevar canilleras?"], ["Club del barrio", "Si tienen, mejor. Si no, prestamos."]] },
  { tema: "puente", titulo: "¿A qué hora hay menos fila?", hace: 120, de: "Don Lapacho",
    texto: "Voy una vez por semana y siempre me toca esperar.",
    respuestas: [["Coatí", "Antes de las 7 paso enseguida."], ["Marce", "En Métricas está el promedio por horario."], [null, "Los domingos a la tarde ni lo intentes."]] },
  { tema: "trabajo", clase: "ofrezco", titulo: "Buscamos repartidor con moto", hace: 130, barrio: "villa-alta", telefono: true, resuelto: true,
    texto: "Zona centro y Villa Alta, de 19 a 24. Papeles al día." },
  { tema: "mascotas", clase: "encontrada", titulo: "Perrito con correa, solo por la calle", hace: 150, barrio: "industrial", calle: true, resuelto: true,
    texto: "Lo tengo en casa. Es joven y juguetón.",
    respuestas: [["Pía", "Creo que es de la otra cuadra, les aviso."], [null, "Ya volvió con su familia."]] },
  { tema: "servicios", titulo: "Internet muy lento a la noche", hace: 170, barrio: "santa-rita",
    texto: "De día anda bien y después de las 20 no carga nada. ¿Les pasa?",
    respuestas: [["Fer 57", "Igual acá."], ["Naty", "Reiniciá el equipo, a mí me mejoró un poco."]] },
  { tema: "preguntas", titulo: "¿Alguien arregla máquinas de coser?", hace: 200, barrio: "almirante-brown",
    texto: "Es una antigua, a pedal. Era de mi abuela y quiero volver a usarla.",
    respuestas: [["Coatí", "Mi vecino se da maña con eso, le pregunto."]] },
  { tema: "avisos", titulo: "Donación de sangre: buscan todos los grupos", hace: 230, barrio: "centro",
    texto: "Se puede ir a la mañana, con desayuno liviano y documento.",
    respuestas: [[null, "Voy mañana."], ["Marce", "¿Hasta qué hora?"], [null, "Hasta las 11."]] },
  { tema: "objetos", clase: "perdido", titulo: "Perdí un audífono, es de mi abuelo", hace: 260, barrio: "malvinas", calle: true, resuelto: true, de: "Fer 57",
    texto: "Es chiquito, color piel. Creemos que se cayó camino al almacén.",
    respuestas: [["Yaguareté", "¡Lo encontré! Estaba en el cordón."], ["Fer 57", "No sabés lo que te agradecemos."]] },
  { tema: "transito", titulo: "¿Pueden poner un lomo de burro acá?", hace: 300, barrio: "union", calle: true,
    texto: "Pasan muy rápido y hay una escuela a media cuadra.",
    respuestas: [["Pía", "Firmo con ustedes si hacen una nota."], ["Don Lapacho", "Hagamos el reclamo entre varios, tiene más peso."]] },
  { tema: "trabajo", clase: "oficio", titulo: "Corto el pasto y limpio terrenos", hace: 350, barrio: "nuevo-iguazu", telefono: true,
    texto: "Tengo máquina propia y me llevo las ramas." },
  { tema: "preguntas", titulo: "¿Qué árbol da buena sombra y no rompe la vereda?", hace: 420, barrio: "los-cedros", de: "Naty",
    texto: "Quiero plantar uno en el frente. Me gustaría que sea de la zona.",
    respuestas: [["Yaguareté", "Preguntá en el vivero, te dicen cuál no levanta la vereda."], ["Coatí", "Sea cual sea, dejale buen espacio alrededor."]] },
  { tema: "avisos", titulo: "Feria de libros usados", hace: 520, barrio: "centro", de: "Biblioteca popular",
    texto: "Cambio y venta a colaboración. Lo que se junte es para comprar libros infantiles.",
    respuestas: [[null, "Llevo una caja."], ["Pía", "Hermosa idea."]] },
];
