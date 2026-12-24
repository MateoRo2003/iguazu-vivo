// Teléfonos útiles de Puerto Iguazú. Un número equivocado es peor que ninguno: acá va solo lo que
// se leyó en la fuente. Al cambiar algo, revisar la fuente y actualizar REVISADO.

export const REVISADO = "24/12/2026";

export interface Telefono {
  nombre: string;
  /** Como se lee. */
  ver: string;
  /** Lo que marca el teléfono. */
  marcar: string;
  nota?: string;
  /** Abre WhatsApp en vez de llamar. */
  whatsapp?: boolean;
}
interface Grupo {
  titulo: string;
  telefonos: Telefono[];
}

export const EMERGENCIAS: Telefono[] = [
  { nombre: "Policía", ver: "911", marcar: "911" },
  { nombre: "Ambulancia", ver: "107", marcar: "107" },
  { nombre: "Bomberos", ver: "100", marcar: "100" },
  { nombre: "Defensa Civil", ver: "103", marcar: "103" },
];

export const GRUPOS: Grupo[] = [
  {
    titulo: "Si no te atienden",
    telefonos: [
      { nombre: "Bomberos Voluntarios", ver: "3757 69-3311", marcar: "03757693311", nota: "La otra línea del cuartel" },
      { nombre: "Policía", ver: "101", marcar: "101" },
    ],
  },
  {
    titulo: "Salud",
    telefonos: [
      { nombre: "Hospital SAMIC", ver: "3757 42-0626", marcar: "03757420626", nota: "Av. Victoria Aguirre 142" },
      { nombre: "Laboratorio del SAMIC", ver: "3757 44-7411", marcar: "5493757447411", nota: "Solo turnos, por WhatsApp", whatsapp: true },
      { nombre: "Hospital Modular Turístico", ver: "3757 33-7404", marcar: "03757337404", nota: "Av. San Martín 125" },
    ],
  },
  {
    titulo: "Para pedir ayuda",
    telefonos: [
      { nombre: "Violencia familiar o sexual", ver: "137", marcar: "137", nota: "Gratis, las 24 horas" },
      { nombre: "Diversidad y Género", ver: "3757 52-2105", marcar: "03757522105", nota: "Dirección de la Municipalidad" },
      { nombre: "Prevención del suicidio", ver: "0800 345 1435", marcar: "08003451435", nota: "Para vos o para ayudar a alguien, de 8 a 24" },
      { nombre: "Trata de personas", ver: "145", marcar: "145", nota: "Gratis y anónima, las 24 horas" },
      { nombre: "Prefectura", ver: "106", marcar: "106", nota: "Emergencias en el río" },
    ],
  },
  {
    titulo: "Luz y agua",
    telefonos: [
      { nombre: "Energía de Misiones", ver: "0800 888 3672", marcar: "08008883672", nota: "Cortes y emergencias" },
      { nombre: "Energía de Misiones", ver: "376 424-2514", marcar: "5493764242514", nota: "Consultas y trámites, por WhatsApp", whatsapp: true },
    ],
  },
  {
    titulo: "Municipalidad",
    telefonos: [
      { nombre: "Municipalidad", ver: "3757 68-6344", marcar: "03757686344", nota: "Lunes a viernes de 7:30 a 12:30" },
      { nombre: "Oficina de Empleo", ver: "3757 42-1515", marcar: "03757421515" },
      { nombre: "Turismo (ITUREM)", ver: "3757 42-3951", marcar: "03757423951" },
      { nombre: "Concejo Deliberante", ver: "3757 42-1518", marcar: "03757421518" },
      { nombre: "Dirección de Cultura", ver: "3757 41-5358", marcar: "03757415358" },
      { nombre: "Rentas de Misiones", ver: "3757 42-2649", marcar: "03757422649" },
      { nombre: "Cementerio", ver: "3757 42-3007", marcar: "03757423007" },
    ],
  },
];

export const enlaceDe = (t: Telefono) => (t.whatsapp ? `https://wa.me/${t.marcar}` : `tel:${t.marcar}`);

export const FUENTES: { texto: string; url: string }[] = [
  { texto: "Municipalidad de Puerto Iguazú", url: "https://www.iguazu.gob.ar/contacto/" },
  { texto: "Ministerio de Salud de Misiones", url: "https://salud.misiones.gob.ar/hospitales/" },
  { texto: "Energía de Misiones", url: "https://www.energiademisiones.com.ar/contacto/" },
  { texto: "Emergencias, Gobierno nacional", url: "https://www.argentina.gob.ar/tema/emergencias" },
  { texto: "Línea 137", url: "https://www.argentina.gob.ar/violencia-familiar-y-sexual" },
  { texto: "Línea 145", url: "https://www.argentina.gob.ar/node/502555" },
  { texto: "Centro de Asistencia al Suicida", url: "https://www.asistenciaalsuicida.org.ar/horarios-de-atencion" },
  { texto: "Bomberos, en Radio Cataratas", url: "https://radiocataratas.com/2026/12/16/bomberos-de-puerto-iguazu-realizaron-tres-intervenciones-durante-la-noche-y-la-madrugada/" },
  { texto: "Laboratorio, en La Voz de Cataratas", url: "https://lavozdecataratas.com/2026/03/06/nuevo-sistema-en-el-samic-los-turnos-de-laboratorio-se-solicitaran-unicamente-por-whatsapp/" },
];
