import type { Metadata } from "next";
import { Ahora } from "@/componentes/Ahora";
import { Buzon } from "@/componentes/Buzon";
import { barrioDe, barrioPorId, conBarrio } from "@/lib/barrios";
import { TEMAS_BUZON, type Sugerencia, type TemaBuzon } from "@/lib/buzon";
import { enIguazu, lugarDe } from "@/lib/calles";
import { lugarPorId } from "@/lib/lugares";
import { mayuscula } from "@/lib/textos";

export const metadata: Metadata = {
  title: "Sugerencias",
  description: "Avisá si un barrio está mal marcado, si falta una calle, o contanos qué le agregarías a Iguazú Vivo.",
};

/** Desde el mapa llega con el tema y el lugar ya puestos. */
export default async function Pagina({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, typeof v === "string" ? v : null]));
  const tema = q.tema && Object.hasOwn(TEMAS_BUZON, q.tema) ? (q.tema as TemaBuzon) : null;
  const barrio = barrioPorId(q.barrio ?? null);
  const sitio = lugarPorId(q.sitio ?? null);
  const [lat, lng] = (q.en ?? "").split(",").map(Number);
  let donde = "";
  let mapa: Sugerencia["mapa"];
  if (barrio) [donde, mapa] = [conBarrio(barrio), { barrio: barrio.id }];
  else if (sitio) [donde, mapa] = [sitio.nombre, { sitio: sitio.id }];
  else if (q.en && Number.isFinite(lat) && Number.isFinite(lng) && enIguazu({ lat, lng })) {
    const b = barrioDe({ lat, lng });
    donde = mayuscula(lugarDe({ lat, lng }) ?? (b ? conBarrio(b) : ""));
    mapa = { en: `${lat.toFixed(5)},${lng.toFixed(5)}` };
  }
  return (
    <div className="con-lado">
      <Buzon key={`${tema}|${donde}`} tema={tema} donde={donde} mapa={mapa} />
      <Ahora />
    </div>
  );
}
