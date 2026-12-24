// Qué textos mira una persona antes de publicarse: datos personales e insultos comunes.
// Ante la duda, a revisión: no se pierde nada, solo tarda un poco más en salir.

const PATRONES = [
  /(?<![$\d.,])\d(?:[ .\-/]?\d){6,}/, // DNI o teléfono: 7 números o más, salvo que sea un precio
  /\b[a-z]{2}\d{3}[a-z]{2}\b|\b[a-z]{3}\d{3}\b|\b[a-z]\d{3}[a-z]{3}\b/i, // patentes de auto y moto, todo junto
  /\b[A-Z]{2}[ -]\d{3}[ -][A-Z]{2}\b|\b[A-Z]{3}[ -]\d{3}\b/, // patentes con espacios
  /\S+@\S+\.\S+/, // correos
];

const INSULTOS = [
  "puto", "puta", "putos", "putas", "hdp", "hijo de puta", "hija de puta", "forro", "forra", "pelotudo", "pelotuda", "boludo de mierda",
  "mierda", "mogolico", "mogolica", "trolo", "trola", "conchudo", "conchuda", "chorro", "chorra", "chorros", "ladron", "ladrona", "ladrones",
  "estafador", "estafadora", "violador", "abusador", "pedofilo", "narco", "narcos", "corrupto", "corrupta", "coimero", "coimera",
  "negro de mierda", "bolita", "paragua", "macaco", "viado", "caralho", "filho da puta", "ladrao", "vagabundo", "vagabunda",
];
const conInsulto = new RegExp(`\\b(?:${INSULTOS.join("|")})\\b`);

export function pideRevision(texto: string): boolean {
  if (PATRONES.some((p) => p.test(texto))) return true;
  const llano = texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return conInsulto.test(llano);
}
