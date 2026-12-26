// Avisos por correo a la entidad que corresponde, cuando varios vecinos confirman un problema.
// Apagado hasta que se configura (ver .env.example). Cada caso queda anotado, salga el correo o no.

import type { Almacen } from "./almacen";
import { barrioPorId, conBarrio } from "./barrios";
import { entidadDe, type IdEntidad } from "./entidades";
import { anotar, CASOS } from "./metricas";
import { DEMO } from "./modo";
import { ASUNTOS, enMapa, type Asunto } from "./reclamos";
import { DIA, HORA, TIPOS, type Reporte, type TipoReporte } from "./tipos";

/** Personas distintas que hacen falta para escribirle a una entidad. */
export const PARA_ESCRIBIR = 3;
/** Un corte que sigue se vuelve a avisar recién después de esto. Lo demás se avisa una sola vez. */
const REPETIR = 12 * HORA;
const CORREOS_POR_DIA = 20;
export const AVISADOS = "avisados";

export type Salida = "enviado" | "fallo" | "tope" | "sin-correo" | "apagado";
export interface Caso {
  entidad: IdEntidad;
  tipo: TipoReporte;
  barrio: string | null;
  donde: string;
  /** Punto del problema. En los cortes no va: puede ser la casa de alguien. */
  punto: { lat: number; lng: number } | null;
  vecinos: number;
  desde: number;
  cuando: number;
  correo: Salida;
}
type Pendiente = Omit<Caso, "correo" | "cuando"> & { clave: string };

/** Junta los reportes en casos y deja los que ya confirmaron varias personas. */
export function confirmados(reportes: Reporte[]): Pendiente[] {
  const grupos = new Map<string, Reporte[]>();
  for (const r of reportes) {
    const k = TIPOS[r.tipo].porBarrio && r.barrio ? `${r.tipo}|${r.barrio}` : r.id;
    grupos.set(k, [...(grupos.get(k) ?? []), r]);
  }
  return [...grupos].flatMap(([clave, rs]) => {
    const [{ tipo, barrio, lugar, lat, lng }] = rs;
    const id = entidadDe(tipo);
    // Quien confirma un barrio entero suma en cada reporte: se toma el mayor, para no contarlo de más
    const vecinos = Math.max(rs.length, 1 + Math.max(...rs.map((r) => r.confirmaciones)));
    if (!id || vecinos < PARA_ESCRIBIR) return [];
    const b = barrioPorId(barrio);
    const zona = b ? conBarrio(b) : null;
    const { porBarrio } = TIPOS[tipo];
    return [{
      clave, entidad: id, tipo, barrio,
      donde: (porBarrio ? zona : lugar && zona ? `${lugar} (${zona})` : (lugar ?? zona)) ?? "Puerto Iguazú, fuera de los barrios marcados",
      punto: porBarrio ? null : { lat, lng },
      vecinos,
      desde: Math.min(...rs.map((r) => r.creado)),
    }];
  });
}

export interface Correo {
  para: string[];
  asunto: string;
  texto: string;
  /** A quién le llega la respuesta. */
  responder?: string;
}

const fecha = (t: number) =>
  new Date(t).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

export function redactar(c: Omit<Caso, "correo" | "cuando">, sitio = "", contacto = ""): Omit<Correo, "para"> {
  const que = TIPOS[c.tipo].nombre;
  return {
    asunto: `${que} en ${c.donde}: avisaron ${c.vecinos} vecinos`,
    texto: [
      "Buenas:",
      "",
      `${c.vecinos} vecinos de Puerto Iguazú avisaron este problema:`,
      "",
      `Qué pasa: ${que}`,
      `Dónde: ${c.donde}`,
      ...(c.punto ? [`En el mapa: ${enMapa(c.punto)}`] : []),
      `Primer aviso: ${fecha(c.desde)}`,
      "",
      "Les escribe Iguazú Vivo, una página gratuita hecha por vecinos. No es oficial. Este correo sale solo cuando por lo menos " +
        `${PARA_ESCRIBIR} personas confirman el problema, y no lleva datos de quienes avisaron.`,
      ...(sitio ? ["", `Lo que se avisó a cada entidad es público: ${sitio}/metricas`] : []),
      ...(contacto ? ["", `Si ya lo están arreglando o quieren recibir estos avisos en otra dirección, escriban a ${contacto}.`] : []),
    ].join("\n"),
  };
}

/** El área que corresponde. Con CORREO_PRUEBA va todo ahí, para probar sin escribirle a nadie más. */
function correosDe(_: IdEntidad, asunto: Asunto): string[] {
  const correo = ASUNTOS.get(asunto)?.correo;
  return correo ? [process.env.CORREO_PRUEBA || correo] : [];
}

export const encendido = () => !DEMO && process.env.AVISOS_ACTIVOS === "si" && Boolean(process.env.RESEND_API_KEY && process.env.AVISOS_DESDE);

async function porResend({ para, asunto, texto, responder }: Correo) {
  const contacto = responder ?? process.env.NEXT_PUBLIC_CORREO_CONTACTO;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.AVISOS_DESDE, to: para, subject: asunto, text: texto, ...(contacto && { reply_to: contacto }) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`Resend respondió ${r.status}`);
}

export interface Salidas {
  activo: boolean;
  correos(id: IdEntidad, asunto: Asunto): string[];
  enviar(c: Correo): Promise<void>;
}
export const SALIDAS: Salidas = { activo: encendido(), correos: correosDe, enviar: porResend };

async function mandar(db: Almacen, c: Pendiente, s: Salidas): Promise<Salida> {
  const para = s.correos(c.entidad, c.tipo);
  if (!s.activo) return "apagado";
  if (!para.length) return "sin-correo";
  if ((await db.contar(`limite:correo:${c.entidad}`, DIA / 1000)) > CORREOS_POR_DIA) return "tope";
  try {
    await s.enviar({ para, ...redactar(c, process.env.NEXT_PUBLIC_URL_SITIO, process.env.NEXT_PUBLIC_CORREO_CONTACTO) });
    return "enviado";
  } catch (e) {
    console.error("No salió el correo", e);
    return "fallo";
  }
}

/** Se llama después de cada aviso o confirmación, con los reportes vigentes. */
export async function avisarEntidades(
  db: Almacen,
  reportes: Reporte[],
  ahora = Date.now(),
  salidas: Salidas = SALIDAS,
): Promise<Caso[]> {
  const casos = confirmados(reportes);
  if (!casos.length) return [];
  const avisados = await db.hgetall<number>(AVISADOS);
  const viejos = Object.keys(avisados).filter((k) => ahora - avisados[k] > (k.includes("|") ? REPETIR : 30 * DIA));
  if (viejos.length) await db.hdel(AVISADOS, ...viejos);

  const hechos = await Promise.all(
    casos.map(async ({ clave, ...c }): Promise<Caso | null> => {
      if (avisados[clave] && !viejos.includes(clave)) return null;
      // Si dos vecinos confirman a la vez, solo uno se lo queda
      if (!(await db.hsetnx(AVISADOS, clave, ahora))) return null;
      const caso: Caso = { ...c, cuando: ahora, correo: await mandar(db, { clave, ...c }, salidas) };
      await Promise.all([db.lpush(CASOS, caso), anotar(db, "casos", c, ahora), caso.correo === "enviado" && anotar(db, "correos", c, ahora)]);
      return caso;
    }),
  );
  return hechos.filter((c): c is Caso => c !== null);
}
