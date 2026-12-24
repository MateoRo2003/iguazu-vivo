import type { Metadata } from "next";
import { Reclamar } from "@/componentes/Reclamar";
import { encendido } from "@/lib/avisar";
import { barrioDe, barrioPorId, conBarrio } from "@/lib/barrios";
import { enIguazu, lugarDe } from "@/lib/calles";
import { ASUNTOS, type Asunto } from "@/lib/reclamos";

export const metadata: Metadata = {
  title: "Hacer un reclamo",
  description: "Reclamos a la Municipalidad de Puerto Iguazú, al IMAS y a Energía de Misiones, desde una sola página.",
};

/** Desde un aviso del mapa llega con el problema y el lugar ya puestos. */
export default async function Pagina({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { asunto, en, barrio } = await searchParams;
  const [lat, lng] = typeof en === "string" ? en.split(",").map(Number) : [];
  const punto = Number.isFinite(lat) && Number.isFinite(lng) && enIguazu({ lat, lng }) ? { lat, lng } : undefined;
  const b = punto ? barrioDe(punto) : barrioPorId(typeof barrio === "string" ? barrio : null);
  const donde = [punto && lugarDe(punto), b && conBarrio(b)].filter(Boolean).join(", ");
  const elegido = typeof asunto === "string" && ASUNTOS.has(asunto) ? (asunto as Asunto) : null;
  return <Reclamar key={`${elegido}|${donde}`} asunto={elegido} donde={donde} punto={punto} directo={encendido()} />;
}
