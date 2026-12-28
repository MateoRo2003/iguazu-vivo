"use client";

import { useRef, useState, type CSSProperties } from "react";
import { MAX_FOTOS } from "@/lib/temas";
import { Icono } from "./Icono";

// ===== Ver =====

/** Las fotos de una publicación. Al tocar una se ve entera. */
export function VerFotos({ fotos, de }: { fotos: { src: string; ancho: number; alto: number }[]; de: string }) {
  const visor = useRef<HTMLDialogElement>(null);
  const tira = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);
  const varias = fotos.length > 1;
  const cual = (i: number) => (varias ? `Foto ${i + 1} de ${fotos.length}: ${de}` : `Foto: ${de}`);

  function abrir(i: number) {
    visor.current!.showModal();
    setN(i);
    tira.current!.scrollTo({ left: i * tira.current!.clientWidth, behavior: "instant" });
  }
  const mover = (lado: 1 | -1) => tira.current!.scrollBy({ left: lado * tira.current!.clientWidth });
  const cerrar = () => visor.current!.close();

  /* eslint-disable @next/next/no-img-element -- las fotos ya vienen achicadas */
  return (
    <>
      <ul className={varias ? "fotos varias" : "fotos"}>
        {fotos.map((f, i) => (
          <li key={i} style={{ "--razon": f.ancho / f.alto } as CSSProperties}>
            <button type="button" onClick={() => abrir(i)}><img src={f.src} width={f.ancho} height={f.alto} alt={cual(i)} /><span className="oculto">. Ver más grande</span></button>
          </li>
        ))}
      </ul>
      <dialog
        ref={visor} className="visor" aria-label={varias ? "Fotos" : "Foto"}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          mover(e.key === "ArrowLeft" ? -1 : 1);
        }}
      >
        <button type="button" className="visor-cerrar" aria-label="Cerrar" onClick={cerrar}><Icono n="cerrar" /></button>
        <div
          ref={tira} className="visor-tira" tabIndex={-1}
          onScroll={(e) => setN(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          onClick={(e) => !(e.target instanceof HTMLImageElement) && cerrar()}
        >
          {fotos.map((f, i) => <div key={i}><img src={f.src} width={f.ancho} height={f.alto} alt={cual(i)} loading="lazy" /></div>)}
        </div>
        {varias && (
          <div className="visor-pie">
            <button type="button" aria-label="Foto anterior" disabled={n === 0} onClick={() => mover(-1)}><Icono n="izquierda" /></button>
            <span role="status">{n + 1} de {fotos.length}</span>
            <button type="button" aria-label="Foto siguiente" disabled={n === fotos.length - 1} onClick={() => mover(1)}><Icono n="derecha" /></button>
          </div>
        )}
      </dialog>
    </>
  );
  /* eslint-enable @next/next/no-img-element */
}

// ===== Elegir =====

const LADO = 1600;
/** Lo que acepta el servidor por foto, con un poco de margen. */
const PESO = 1_350_000;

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
  let foto = lienzo.toDataURL("image/jpeg", 0.8);
  // Con mucho detalle (pasto, hojas) puede pasarse de lo que se puede mandar
  for (let calidad = 0.65; foto.length > PESO && calidad > 0.3; calidad -= 0.15) foto = lienzo.toDataURL("image/jpeg", calidad);
  return foto;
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
      <legend>Fotos <small>(hasta {MAX_FOTOS}, si querés)</small></legend>
      {fotos.length > 0 && (
        <ul>
          {fotos.map((f, i) => (
            <li key={f.slice(-40) + i}>
              {/* eslint-disable-next-line @next/next/no-img-element -- todavía está solo en el teléfono */}
              <img src={f} alt={`Foto ${i + 1} para publicar`} />
              <button type="button" aria-label={`Quitar la foto ${i + 1}`} onClick={() => onCambio(fotos.filter((_, j) => j !== i))}><Icono n="cerrar" /></button>
            </li>
          ))}
        </ul>
      )}
      {fotos.length < MAX_FOTOS && (
        <label className="btn btn-borde">
          <input type="file" className="oculto" accept="image/jpeg,image/png,image/webp" multiple disabled={abriendo} onChange={sumar} />
          <Icono n="camara" /> {abriendo ? "Abriendo…" : fotos.length ? "Agregar otra" : "Agregar fotos"}
        </label>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <p className="nota">Que no se vean caras de otras personas, chicos, DNI ni patentes. La ubicación que guarda la cámara se borra sola.</p>
    </fieldset>
  );
}
