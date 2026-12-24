"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef, type RefObject } from "react";
import trazadas from "@/datos/calles-trazadas.json";
import zona from "@/datos/zona-iguazu.json";
import type { Punto } from "@/lib/geo";
import { barrioPorId } from "@/lib/barrios";
import { capaDe } from "@/lib/filtros";
import { svg, type NombreIcono } from "@/lib/iconos";
import { titulo, type Aviso } from "@/lib/reportes";
import { claseDe, TEMAS, type EnMapa } from "@/lib/temas";
import { plural } from "@/lib/textos";
import { PARA_CONFIRMAR, TIPOS } from "@/lib/tipos";
import { Icono } from "./Icono";

export const CENTRO: Punto = { lat: -25.606, lng: -54.5712 };
export const ADUANA: Punto = { lat: -25.60006, lng: -54.56186 };

export type Linea = [number, number][];

interface Props {
  mapaRef: RefObject<L.Map | null>;
  avisos: Aviso[];
  /** Publicaciones del foro que hablan de una calle. */
  foro: EnMapa[];
  /** Contorno del barrio que se está filtrando. Al cambiar, el mapa va ahí. */
  barrio: Linea | null;
  /** Cuadra que se pinta para un aviso, si corresponde. */
  trazos: Record<string, Linea>;
  elegido: string | null;
  /** Lo que se está señalando: una cuadra, una calle entera o el contorno de un barrio. */
  resaltado: { linea: Linea | Linea[]; barrio?: boolean } | null;
  /** Una calle entera. Al cambiar, el mapa se acomoda para que se vea toda. */
  encuadre: Linea[] | null;
  /** Ícono de la mira cuando se marca un lugar. */
  marcando: NombreIcono | null;
  /** "lat,lng,zoom". Al cambiar, el mapa va ahí. */
  destino: string | null;
  /** Texto corto del cartel de la aduana. */
  puente: string;
  /** Cuadra más cercana, para mostrarla al pasar el mouse. */
  cuadraEn: ((p: Punto, metros: number) => Linea | null) | null;
  onElegir(clave: string): void;
  onMover(p: Punto): void;
  onTocar(p: Punto, metros: number): void;
  onForo(p: Punto): void;
  onAduana(): void;
  children?: React.ReactNode;
}

const BORDE: Linea = zona.map(([lng, lat]) => [lat, lng]);
/** Calles que el fondo todavía no dibuja. */
const TRAZADAS: Linea[] = trazadas.map((c) => Array.from({ length: c.length / 2 }, (_, i) => [c[2 * i], c[2 * i + 1]]));
const LIMITES = L.latLngBounds(BORDE);
const AFUERA: Linea = [[-60, -120], [-60, 0], [20, 0], [20, -120]];

const centroDe = (a: Aviso): L.LatLngTuple => [
  a.reportes.reduce((s, r) => s + r.lat, 0) / a.reportes.length,
  a.reportes.reduce((s, r) => s + r.lng, 0) / a.reportes.length,
];

/** Un dedo no es preciso: cuántos metros son 26 píxeles con el zoom actual. */
const tolerancia = (m: L.Map, e: L.LeafletMouseEvent) =>
  Math.max(25, e.latlng.distanceTo(m.containerPointToLatLng(e.containerPoint.add([26, 0]))));

function alActivar(m: L.Marker, nombre: string, hacer: () => void) {
  m.on("click", hacer).on("keydown", (e) => {
    if (["Enter", " "].includes(e.originalEvent.key)) hacer();
  });
  m.once("add", () => m.getElement()?.setAttribute("aria-label", nombre));
  return m;
}

export default function Mapa(p: Props) {
  const { mapaRef, avisos, foro, barrio, trazos, elegido, resaltado, marcando, destino, encuadre, puente } = p;
  const caja = useRef<HTMLDivElement>(null);
  const capas = useRef<Record<"barrio" | "avisos" | "foro" | "resaltado" | "aduana", L.LayerGroup> | null>(null);
  const props = useRef(p);
  useEffect(() => void (props.current = p));

  useEffect(() => {
    const m = L.map(caja.current!, {
      center: CENTRO, zoom: 14, minZoom: 12, zoomControl: false,
      maxBounds: LIMITES.pad(0.03), maxBoundsViscosity: 1,
    });
    if (matchMedia("(pointer: fine)").matches)
      L.control.zoom({ position: "bottomright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(m);
    m.attributionControl.setPrefix(false);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    // Imitan a las del fondo: el ancho sigue al zoom
    const [borde, calle] = ["calle-borde", "calle-nueva"].map((className) => L.polyline(TRAZADAS, { className, interactive: false }).addTo(m));
    const ancho = () => {
      const w = Math.max(1, 2 ** (m.getZoom() - 14.4));
      calle.setStyle({ weight: w });
      borde.setStyle({ weight: w + 1.5 });
    };
    ancho();
    m.on("zoomend", ancho);
    // Lo que no es Iguazú queda tapado
    L.polygon([AFUERA, BORDE], { className: "afuera", interactive: false }).addTo(m);

    const encima = L.polyline([], { className: "encima", interactive: false }).addTo(m);
    m.on("mousemove", (e) => {
      if (!matchMedia("(hover: hover)").matches || props.current.marcando) return void encima.setLatLngs([]);
      encima.setLatLngs(props.current.cuadraEn?.(e.latlng, 20) ?? []);
    });
    m.on("mouseout", () => encima.setLatLngs([]));
    m.on("click", (e) => props.current.onTocar(e.latlng, tolerancia(m, e)));
    m.on("moveend", () => props.current.onMover(m.getCenter()));

    const capa = () => L.layerGroup().addTo(m);
    capas.current = { barrio: capa(), resaltado: capa(), foro: capa(), avisos: capa(), aduana: capa() };
    mapaRef.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize({ animate: false }));
    ro.observe(caja.current!);
    return () => {
      ro.disconnect();
      m.remove();
      mapaRef.current = null;
    };
  }, [mapaRef]);

  useEffect(() => {
    const c = capas.current!.aduana.clearLayers();
    alActivar(
      L.marker(ADUANA, {
        icon: L.divIcon({ className: "aduana", html: `<div>${svg("aduana")}<b>Aduana</b><small>${puente}</small></div>`, iconSize: [0, 0] }),
        zIndexOffset: 1000,
      }),
      `Aduana y puente a Foz. ${puente}`,
      () => props.current.onAduana(),
    ).addTo(c);
  }, [puente]);

  useEffect(() => {
    const c = capas.current!.barrio.clearLayers();
    if (!barrio) return;
    L.polygon(barrio, { className: "barrio-visto", interactive: false }).addTo(c);
    mapaRef.current!.fitBounds(L.latLngBounds(barrio), { padding: [24, 24], maxZoom: 16 });
  }, [mapaRef, barrio]);

  useEffect(() => {
    const c = capas.current!.foro.clearLayers();
    // Varias sobre la misma cuadra: un solo globo con la cantidad
    const lugares = new Map<string, EnMapa[]>();
    for (const x of foro) {
      const k = `${x.lugar.lat},${x.lugar.lng}`;
      lugares.set(k, [...(lugares.get(k) ?? []), x]);
    }
    for (const xs of lugares.values()) {
      const { lugar } = xs[0];
      // Si son de distintos temas, el globo común del foro
      const capa = xs.every((x) => capaDe(x) === capaDe(xs[0])) ? capaDe(xs[0]) : "foro";
      const icono = capa === "foro" ? "foro" : TEMAS[capa].icono;
      const clase = claseDe(xs[0].tema, xs[0].clase);
      alActivar(
        L.marker(lugar, {
          icon: L.divIcon({ className: `globo ${capa}`, html: `${svg(icono)}${xs.length > 1 ? `<b>${xs.length}</b>` : ""}`, iconSize: [34, 30], iconAnchor: [17, 38] }),
        }),
        `${xs.length > 1 ? plural(xs.length, "publicación", "publicaciones") : `${clase ? `${clase.nombre}: ` : ""}${xs[0].titulo}`}, en ${lugar.nombre}`,
        () => props.current.onForo(lugar),
      ).addTo(c);
    }
  }, [foro]);

  useEffect(() => {
    const c = capas.current!.avisos.clearLayers();
    for (const a of avisos) {
      const barrio = barrioPorId(a.zona);
      // Sin clic propio: así se puede seguir tocando las calles de un barrio pintado
      if (barrio) L.polygon(barrio.borde.map(([lng, lat]) => [lat, lng]), { className: `zona ${a.tipo}`, weight: 2, interactive: false }).addTo(c);
      if (trazos[a.clave]) L.polyline(trazos[a.clave], { className: `trazo ${a.tipo}`, interactive: false }).addTo(c);
      const n = a.reportes[0].confirmaciones;
      const clase = a.zona || n >= PARA_CONFIRMAR ? "firme" : n === 0 ? "tenue" : "";
      alActivar(
        L.marker(centroDe(a), {
          icon: L.divIcon({
            className: `pin ${a.tipo} ${clase} ${a.clave === elegido ? "elegido" : ""}`,
            html: `${svg(TIPOS[a.tipo].icono)}${a.zona ? `<b>${a.reportes.length}</b>` : ""}`,
            iconSize: [42, 42],
          }),
          zIndexOffset: a.zona ? 500 : 0,
        }),
        titulo(a),
        () => props.current.onElegir(a.clave),
      ).addTo(c);
    }
  }, [avisos, trazos, elegido]);

  useEffect(() => {
    const c = capas.current!.resaltado.clearLayers();
    if (!resaltado) return;
    if (resaltado.barrio) return void L.polygon(resaltado.linea, { className: "sel-barrio", interactive: false }).addTo(c);
    for (const className of ["sel-borde", "sel"]) L.polyline(resaltado.linea, { className, interactive: false }).addTo(c);
  }, [resaltado]);

  // Al marcar hace falta precisión: sin el envión después de arrastrar, y con margen para que la mira llegue al borde
  useEffect(() => {
    const m = mapaRef.current!;
    m.options.inertia = !marcando;
    m.setMaxBounds(LIMITES.pad(marcando ? 0.3 : 0.03));
  }, [mapaRef, marcando]);

  useEffect(() => {
    if (!destino) return;
    const [lat, lng, zoom] = destino.split(",").map(Number);
    const m = mapaRef.current!;
    m.setView([lat, lng], Math.max(zoom, m.getZoom()));
  }, [mapaRef, destino]);

  useEffect(() => {
    if (!encuadre) return;
    const m = mapaRef.current!;
    m.invalidateSize({ animate: false }); // el panel recién abierto ya le cambió el tamaño
    m.fitBounds(L.latLngBounds(encuadre.flat()), { padding: [30, 30], maxZoom: 17 });
  }, [mapaRef, encuadre]);

  return (
    <div className={`mapa ${marcando ? "marcando" : ""}`}>
      <div ref={caja} className="mapa-caja" role="application" aria-label="Mapa de Puerto Iguazú" />
      {marcando && <div className="mira"><span><Icono n={marcando} /></span></div>}
      {p.children}
    </div>
  );
}
