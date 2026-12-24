import type { Metadata } from "next";
import { Moderar } from "@/componentes/Moderar";

export const metadata: Metadata = { title: "Moderar", robots: { index: false } };

export default function Pagina() {
  return <Moderar />;
}
