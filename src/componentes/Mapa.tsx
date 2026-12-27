"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef, useState, type RefObject } from "react";
import trazadas from "@/datos/calles-trazadas.json";
import zona from "@/datos/zona-iguazu.json";
import type { Punto } from "@/lib/geo";
import { BARRIOS, barrioPorId, centroDeBarrio, colorear, conBarrio, hectareas } from "@/lib/barrios";
import { agrupar } from "@/lib/cumulos";
import { CLAVE_TRANSITO } from "@/lib/extras";
import { tramo } from "@/lib/fila";
import { capaDe } from "@/lib/filtros";
import { colorDe } from "@/lib/puente";
import { svg, type NombreIcono } from "@/lib/iconos";
import { GRUPOS_LUGAR, type LugarUtil } from "@/lib/lugares";
import { porIrse, titulo, type Aviso } from "@/lib/reportes";
import { claseDe, TEMAS, type EnMapa } from "@/lib/temas";
import { duracion, largo, plural, tiempo } from "@/lib/textos";
import { PARA_CONFIRMAR, TIPOS, type EstadoSentido, type Sentido } from "@/lib/tipos";
import { Icono } from "./Icono";
import type { Posicion } from "./ubicacion";

export const CENTRO: Punto = { lat: -25.606, lng: -54.5712 };
export const ADUANA: Punto = { lat: -25.60006, lng: -54.56186 };

export type Linea = [number, number][];

interface Props {
  mapaRef: RefObject<L.Map | null>;
  avisos: Aviso[];
  /** Publicaciones del foro que hablan de una calle. */
  foro: EnMapa[];
  /** Hay un filtro puesto: se ve todo lo que pasa el filtro, también de lejos. */
  todo: boolean;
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
  /** Hasta dónde llega la fila, de ida y de vuelta. */
  colas: Record<Sentido, EstadoSentido> | null;
  ahora: number;
  /** Dónde está el teléfono, si dio permiso. */
  yo: Posicion | null;
  /** Todos los barrios dibujados, con su nombre. */
  verBarrios: boolean;
  verTransito: boolean;
  sitios: LugarUtil[];
  sitio: string | null;
  /** Cuadra más cercana, para mostrarla al pasar el mouse. */
  cuadraEn: ((p: Punto, metros: number) => Linea | null) | null;
  onElegir(clave: string): void;
  onMover(p: Punto): void;
  onTocar(p: Punto, metros: number): void;
  onForo(p: Punto): void;
  onAduana(): void;
  onBarrio(id: string): void;
  onSitio(id: string): void;
  onSinTransito(): void;
  children?: React.ReactNode;
}

const BORDE: Linea = zona.map(([lng, lat]) => [lat, lng]);
/** Calles que el fondo todavía no dibuja. */
const TRAZADAS: Linea[] = trazadas.map((c) => Array.from({ length: c.length / 2 }, (_, i) => [c[2 * i], c[2 * i + 1]]));
const LIMITES = L.latLngBounds(BORDE);
/** Hasta dónde se puede mover el mapa: suma la avenida Mercosul, por si la fila de vuelta llega hasta ahí, y lugar para leer su dato. */
const VISTA = L.latLngBounds(BORDE).extend([-25.565, -54.553]);
const AFUERA: Linea = [[-60, -120], [-60, 0], [20, 0], [20, -120]];

/** Con menos zoom los nombres de los lugares se tapan entre sí. */
const ZOOM_NOMBRES = 16;
/** De lejos se ve solo lo urgente. Desde acá, también los baches, la basura y lo del foro. */
const ZOOM_TODO = 16;
/** Desde acá cada marca va por su lado. */
const ZOOM_SUELTAS = 17;
/** Píxeles entre dos marcas para que no se tapen. */
const RADIO = 42;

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

/** Lo que se lee al tocar la línea de la fila. */
function datoDeFila(s: Sentido, e: EstadoSentido, ahora: number, onVerMas: () => void) {
  const { cola } = e;
  const t = tiempo(e, ahora);
  const caja = L.DomUtil.create("div", `dato-fila ${colorDe(e)}`);
  const linea = (tag: string, texto: string) => void (L.DomUtil.create(tag, "", caja).textContent = texto);
  linea("h3", s === "ida" ? "Fila a Foz" : "Fila a Argentina");
  linea("strong", t ? `${t} min` : "Sin tiempo todavía");
  linea("p", `${cola!.marcada ? "Llega a" : "Llegaría a"} ${largo(cola!.metros)} de la Aduana`);
  if (!e.confirmado) linea("p", "Sin confirmar: lo dice una sola persona");
  if (e.enFila) linea("p", `${plural(e.enFila, "persona")} en la fila`);
  if (e.ultimo) linea("p", `Último cruce hace ${duracion(ahora - e.ultimo.cuando)}`);
  const b = L.DomUtil.create("button", "enlace", caja);
  b.textContent = "Ver más del puente";
  b.onclick = onVerMas;
  return caja;
}

export default function Mapa(p: Props) {
  const { mapaRef, avisos, foro, todo, barrio, trazos, elegido, resaltado, marcando, destino, encuadre, puente, colas, ahora, yo, verBarrios, verTransito, sitios, sitio } = p;
  const caja = useRef<HTMLDivElement>(null);
  const capas = useRef<Record<"barrios" | "sitios" | "barrio" | "cola" | "marcas" | "resaltado" | "aduana" | "yo", L.LayerGroup> | null>(null);
  const [zoom, setZoom] = useState(14);
  const props = useRef(p);
  useEffect(() => void (props.current = p));

  useEffect(() => {
    const m = L.map(caja.current!, {
      center: CENTRO, zoom: 14, minZoom: 12, zoomControl: false,
      maxBounds: VISTA.pad(0.03), maxBoundsViscosity: 1,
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
    const alZoom = () => {
      ancho();
      setZoom(m.getZoom());
      m.getContainer().classList.toggle("de-cerca", m.getZoom() >= ZOOM_NOMBRES);
    };
    alZoom();
    m.on("zoomend", alZoom);
    // Lo que no es Iguazú queda tapado
    L.polygon([AFUERA, BORDE], { className: "afuera", interactive: false }).addTo(m);

    const encima = L.polyline([], { className: "encima", interactive: false }).addTo(m);
    m.on("mousemove", (e) => {
      const enFila = (e.originalEvent.target as Element).classList.contains("cola-toque");
      if (!matchMedia("(hover: hover)").matches || props.current.marcando || enFila) return void encima.setLatLngs([]);
      encima.setLatLngs(props.current.cuadraEn?.(e.latlng, 20) ?? []);
    });
    m.on("mouseout", () => encima.setLatLngs([]));
    m.on("click", (e) => props.current.onTocar(e.latlng, tolerancia(m, e)));
    m.on("moveend", () => props.current.onMover(m.getCenter()));

    const capa = () => L.layerGroup().addTo(m);
    capas.current = { barrios: capa(), sitios: capa(), barrio: capa(), cola: capa(), yo: capa(), resaltado: capa(), marcas: capa(), aduana: capa() };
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
        icon: L.divIcon({ className: "aduana", html: `<div>${svg("aduana")}<b>Aduana</b></div>`, iconSize: [0, 0] }),
        zIndexOffset: 1000,
      }),
      `Aduana y puente a Foz. ${puente}`,
      () => props.current.onAduana(),
    ).addTo(c);
  }, [puente]);

  useEffect(() => {
    const c = capas.current!.cola.clearLayers();
    if (!colas) return;
    for (const s of ["ida", "vuelta"] as const) {
      const { cola } = colas[s];
      if (!cola) continue;
      const linea = tramo(s, cola.metros);
      const color = colorDe(colas[s]);
      for (const className of ["cola-borde", `cola ${color}`]) L.polyline(linea, { className, interactive: false }).addTo(c);
      const mostrar = (donde: L.LatLngExpression) => {
        const m = mapaRef.current!;
        // Que no quede tapado por el buscador, que en el teléfono ocupa todo el ancho
        const arriba = m.getContainer().parentElement!.querySelector<HTMLElement>(".arriba")?.offsetHeight ?? 0;
        L.popup({ className: "globo-fila", minWidth: 190, maxWidth: 240, autoPanPaddingTopLeft: [12, arriba + 12], autoPanPaddingBottomRight: [12, 24] })
          .setLatLng(donde)
          .setContent(datoDeFila(s, colas[s], props.current.ahora, () => {
            m.closePopup();
            props.current.onAduana();
          }))
          .openOn(m);
      };
      // Más ancha que la que se ve, para acertarle con el dedo. Al marcar un aviso, el toque sigue de largo hasta el mapa
      L.polyline(linea, { className: "cola-toque" }).on("click", (e) => {
        if (props.current.marcando) return;
        L.DomEvent.stopPropagation(e);
        mostrar(e.latlng);
      }).addTo(c);
      const texto = `${s === "ida" ? "Fila a Foz" : "Fila a Argentina"}`;
      const cuanto = `${largo(cola.metros)}${cola.marcada ? "" : " aprox."}`;
      alActivar(
        L.marker(linea.at(-1)!, {
          icon: L.divIcon({ className: `cola-fin ${s} ${color}`, html: `<i></i><div><b>${texto}</b><small>${cuanto}</small></div>`, iconSize: [18, 18] }),
          zIndexOffset: 900,
        }),
        `${texto}: llega a ${cuanto} de la Aduana`,
        () => !props.current.marcando && mostrar(linea.at(-1)!),
      ).addTo(c);
    }
  }, [colas, mapaRef]);

  useEffect(() => {
    const c = capas.current!.yo.clearLayers();
    if (!yo) return;
    // Sin clic propio: así se puede tocar la calle donde uno está parado
    if (yo.precision > 15) L.circle(yo, { radius: yo.precision, className: "yo-error", interactive: false }).addTo(c);
    L.marker(yo, {
      icon: L.divIcon({ className: "yo", html: "<i></i><b>Estás acá</b>", iconSize: [22, 22] }),
      interactive: false, keyboard: false, zIndexOffset: 2000,
    }).addTo(c);
  }, [yo]);

  useEffect(() => {
    if (!verTransito || !CLAVE_TRANSITO) return;
    const capa = L.tileLayer("https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?key={clave}&tileSize=256", {
      clave: CLAVE_TRANSITO, maxZoom: 19, bounds: LIMITES, className: "capa-transito", attribution: "Tránsito © TomTom",
    } as L.TileLayerOptions).addTo(mapaRef.current!);
    let fallo = false;
    capa.on("tileerror", () => {
      if (!fallo) props.current.onSinTransito();
      fallo = true;
    });
    const cada = setInterval(() => void (!document.hidden && capa.redraw()), 5 * 60_000);
    return () => {
      clearInterval(cada);
      capa.remove();
    };
  }, [mapaRef, verTransito]);

  useEffect(() => {
    const c = capas.current!.barrios.clearLayers();
    if (!verBarrios) return;
    const m = mapaRef.current!;
    const color = colorear();
    // De mayor a menor: las zonas grandes quedan abajo de los barrios que tienen adentro
    const nombres = [...BARRIOS].sort((a, b) => hectareas(b) - hectareas(a)).map((b) => {
      // Sin clic propio: así se pueden seguir tocando las calles
      L.polygon(b.borde.map(([lng, lat]) => [lat, lng]), { className: `barrio-capa b${color.get(b.id)}`, interactive: false }).addTo(c);
      return alActivar(
        L.marker(centroDeBarrio(b), { icon: L.divIcon({ className: "barrio-nombre", html: `<span>${b.nombre}</span>`, iconSize: [0, 0] }), zIndexOffset: -600 }),
        `Ver ${conBarrio(b)}`,
        () => props.current.onBarrio(b.id),
      ).addTo(c);
    });
    // Los nombres que se pisan se esconden, y aparecen al acercar el mapa
    const acomodar = () => {
      const puestos: number[][] = [];
      for (const n of nombres) {
        const { x, y } = m.latLngToLayerPoint(n.getLatLng());
        const el = n.getElement()!;
        const { offsetWidth: w, offsetHeight: h } = el.firstElementChild as HTMLElement;
        const libre = puestos.every(([px, py, pw, ph]) => Math.abs(px - x) > (pw + w) / 2 || Math.abs(py - y) > (ph + h) / 2);
        el.style.visibility = libre ? "" : "hidden";
        if (libre) puestos.push([x, y, w, h]);
      }
    };
    acomodar();
    m.on("zoomend", acomodar);
    return () => void m.off("zoomend", acomodar);
  }, [mapaRef, verBarrios]);

  useEffect(() => {
    const c = capas.current!.sitios.clearLayers();
    for (const l of sitios)
      alActivar(
        L.marker(l, {
          icon: L.divIcon({ className: `sitio ${l.grupo} ${l.id === sitio ? "elegido" : ""}`, html: `${svg(GRUPOS_LUGAR[l.grupo].icono)}${l.nombre === l.que ? "" : `<b>${l.nombre}</b>`}`, iconSize: [28, 28] }),
          title: l.nombre, zIndexOffset: l.id === sitio ? 600 : -300,
        }),
        l.nombre,
        () => props.current.onSitio(l.id),
      ).addTo(c);
  }, [sitios, sitio]);

  useEffect(() => {
    const c = capas.current!.barrio.clearLayers();
    if (!barrio) return;
    L.polygon(barrio, { className: "barrio-visto", interactive: false }).addTo(c);
    mapaRef.current!.fitBounds(L.latLngBounds(barrio), { padding: [24, 24], maxZoom: 16 });
  }, [mapaRef, barrio]);

  useEffect(() => {
    const c = capas.current!.marcas.clearLayers();
    const m = mapaRef.current!;
    const deCerca = todo || zoom >= ZOOM_TODO;
    interface Marca { donde: L.LatLng; x: number; y: number; grupo: string; poner(): void }
    const marcas: Marca[] = [];
    const sumar = (en: L.LatLngExpression, grupo: string, poner: () => void) => {
      const donde = L.latLng(en);
      const { x, y } = m.project(donde, zoom);
      marcas.push({ donde, x, y, grupo, poner });
    };

    for (const a of avisos) {
      const { icono, deCerca: menor } = TIPOS[a.tipo];
      const esElegido = a.clave === elegido;
      if (menor && !deCerca && !esElegido) continue;
      const barrio = barrioPorId(a.zona);
      // Sin clic propio: así se puede seguir tocando las calles de un barrio pintado
      if (barrio) L.polygon(barrio.borde.map(([lng, lat]) => [lat, lng]), { className: `zona ${a.tipo}`, interactive: false }).addTo(c);
      const apagado = porIrse(a, ahora) ? "por-irse" : "";
      const firme = a.zona || a.reportes[0].confirmaciones >= PARA_CONFIRMAR ? "firme" : "";
      const poner = () => {
        if (trazos[a.clave]) L.polyline(trazos[a.clave], { className: `trazo ${a.tipo} ${apagado}`, interactive: false }).addTo(c);
        alActivar(
          L.marker(centroDe(a), {
            icon: L.divIcon({ className: `pin ${a.tipo} ${firme} ${apagado} ${esElegido ? "elegido" : ""}`, html: svg(icono), iconSize: [36, 36] }),
            zIndexOffset: a.zona || esElegido ? 500 : 0,
          }),
          titulo(a),
          () => props.current.onElegir(a.clave),
        ).addTo(c);
      };
      // El barrio pintado y el que se está mirando no se juntan con nada
      if (barrio || esElegido) poner();
      else sumar(centroDe(a), TIPOS[a.tipo].grupo, poner);
    }

    // Varias publicaciones sobre la misma cuadra: un solo globo
    const lugares = new Map<string, EnMapa[]>();
    for (const x of deCerca ? foro : []) {
      const k = `${x.lugar.lat},${x.lugar.lng}`;
      lugares.set(k, [...(lugares.get(k) ?? []), x]);
    }
    for (const xs of lugares.values()) {
      const { lugar } = xs[0];
      // Si son de distintos temas, el globo común del foro
      const capa = xs.every((x) => capaDe(x) === capaDe(xs[0])) ? capaDe(xs[0]) : "foro";
      const clase = claseDe(xs[0].tema, xs[0].clase);
      sumar(lugar, "foro", () => alActivar(
        L.marker(lugar, {
          icon: L.divIcon({ className: `globo ${capa}`, html: svg(capa === "foro" ? "foro" : TEMAS[capa].icono), iconSize: [32, 28], iconAnchor: [16, 36] }),
        }),
        `${xs.length > 1 ? plural(xs.length, "publicación", "publicaciones") : `${clase ? `${clase.nombre}: ` : ""}${xs[0].titulo}`}, en ${lugar.nombre}`,
        () => props.current.onForo(lugar),
      ).addTo(c));
    }

    for (const g of agrupar(marcas, zoom >= ZOOM_SUELTAS ? 0 : RADIO)) {
      if (g.length === 1) {
        g[0].poner();
        continue;
      }
      const limites = L.latLngBounds(g.map((x) => x.donde));
      alActivar(
        L.marker(limites.getCenter(), { icon: L.divIcon({ className: `monton ${g.every((x) => x.grupo === g[0].grupo) ? `de-${g[0].grupo}` : ""}`, html: String(g.length), iconSize: [38, 38] }) }),
        `${g.length} avisos juntos. Acercar`,
        () => !props.current.marcando && m.fitBounds(limites, { padding: [70, 70], maxZoom: ZOOM_SUELTAS }),
      ).addTo(c);
    }
  }, [mapaRef, avisos, foro, todo, trazos, elegido, ahora, zoom]);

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
    m.setMaxBounds(VISTA.pad(marcando ? 0.3 : 0.03));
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
