import { ImageResponse } from "next/og";
import { DEMO } from "@/lib/modo";

export const alt = "Iguazú Vivo: qué pasa ahora en Puerto Iguazú";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** La letra de la página. ImageResponse no puede usar la que baja next/font. Si no llega, sale con la que trae. */
async function letra(): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch("https://fonts.googleapis.com/css2?family=Overpass:wght@800", { cache: "force-cache" })).text();
    const r = await fetch(css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/)![1], { cache: "force-cache" });
    return r.ok ? await r.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Imagen() {
  const data = await letra();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#fff", color: "#101a15", fontWeight: 800 }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 72px 28px" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 54 }}>
            <svg width="80" height="80" viewBox="0 0 512 512">
              <rect width="512" height="512" rx="96" fill="#0a5c36" />
              <path d="M96 272C136 260 164 200 174 152 190 212 216 248 256 248S322 212 338 152C348 200 376 260 416 272M96 320H416M176 220V400M336 220V400" fill="none" stroke="#fff" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span style={{ margin: "8px 0 0 24px" }}>Iguazú Vivo</span>
            {DEMO && <span style={{ margin: "10px 0 0 auto", fontSize: 32, color: "#875000" }}>Demo, datos inventados</span>}
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 124, lineHeight: 1.06, letterSpacing: "-0.02em" }}>
            <span>Qué pasa ahora</span>
            <span>en Puerto Iguazú</span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", height: 142, padding: "10px 72px 0", background: "#0a5c36", color: "#fff", fontSize: 46 }}>
          Farmacia de turno, puente a Foz, cortes y calles
        </div>
      </div>
    ),
    { ...size, fonts: data ? [{ name: "Overpass", data, weight: 800, style: "normal" }] : undefined },
  );
}
