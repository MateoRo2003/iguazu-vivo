"use client";

import { useState } from "react";
import { MAX_FOTOS } from "@/lib/temas";
import { Icono } from "./Icono";

const LADO = 1600;

/** Achica la foto en el teléfono: sube rápido aunque haya poca señal, y ya sale sin la ubicación. */
async function achicar(archivo: File): Promise<string> {
  const img = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  const escala = Math.min(1, LADO / Math.max(img.width, img.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(img.width * escala);
  lienzo.height = Math.round(img.height * escala);
  const c = lienzo.getContext("2d")!;
  c.fillStyle = "#fff"; // los PNG transparentes quedarían negros
  c.fillRect(0, 0, lienzo.width, lienzo.height);
  c.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  img.close();
  return lienzo.toDataURL("image/jpeg", 0.8);
}

/** Elegir hasta 3 fotos. Se guardan como data URL hasta publicar. */
export function ElegirFotos({ fotos, onCambio }: { fotos: string[]; onCambio(f: string[]): void }) {
  const [error, setError] = useState<string | null>(null);
  const [abriendo, setAbriendo] = useState(false);

  async function sumar(e: React.ChangeEvent<HTMLInputElement>) {
    const archivos = [...(e.target.files ?? [])];
    e.target.value = ""; // para poder elegir la misma otra vez
    if (!archivos.length) return;
    const lugar = MAX_FOTOS - fotos.length;
    setAbriendo(true);
    const listas = await Promise.all(archivos.slice(0, lugar).map((a) => achicar(a).catch(() => null)));
    const buenas = listas.filter((x) => x !== null);
    setAbriendo(false);
    setError(
      buenas.length < listas.length ? "No pudimos abrir una de las fotos. Probá con otra."
      : archivos.length > lugar ? `Entran hasta ${MAX_FOTOS} fotos.`
      : null,
    );
    onCambio([...fotos, ...buenas]);
  }

  return (
    <fieldset className="fotos-elegir">
      <legend>Fotos (hasta {MAX_FOTOS}, si querés)</legend>
      <div>
        {fotos.map((f, i) => (
          <span key={f.slice(-40) + i} className="foto-elegida">
            {/* eslint-disable-next-line @next/next/no-img-element -- todavía está solo en el teléfono */}
            <img src={f} alt={`Foto ${i + 1} para publicar`} />
            <button type="button" aria-label={`Quitar la foto ${i + 1}`} onClick={() => onCambio(fotos.filter((_, j) => j !== i))}><Icono n="cerrar" /></button>
          </span>
        ))}
        {fotos.length < MAX_FOTOS && (
          <label className="foto-sumar">
            <input type="file" className="oculto" accept="image/jpeg,image/png,image/webp" multiple disabled={abriendo} onChange={sumar} />
            <Icono n="camara" /> {abriendo ? "Abriendo…" : "Agregar foto"}
          </label>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="nota">Que no se vean caras de otras personas, chicos, DNI ni patentes. La ubicación que guarda la cámara se borra sola.</p>
    </fieldset>
  );
}
