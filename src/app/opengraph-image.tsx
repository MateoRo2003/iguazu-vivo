import { ImageResponse } from "next/og";

export const alt = "Iguazú Vivo: fila del puente a Foz y cortes en el mapa";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Imagen() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0a5c36", padding: 28 }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", border: "8px solid #fff", borderRadius: 36, padding: "0 70px", color: "#fff" }}>
          <div style={{ fontSize: 44 }}>Iguazú Vivo</div>
          <div style={{ fontSize: 104, fontWeight: 700, lineHeight: 1.1, marginTop: 10 }}>¿Hay fila en el puente?</div>
          <div style={{ fontSize: 40, marginTop: 28 }}>Tiempo para cruzar a Foz, cortes de luz y de agua, avisados por los vecinos.</div>
        </div>
      </div>
    ),
    size,
  );
}
