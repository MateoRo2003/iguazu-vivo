"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef, useState, type RefObject } from "react";
import zona from "@/datos/zona-iguazu.json";
import type { Punto } from "@/lib/geo";
import { BARRIOS, barrioPorId, centroDeBarrio, colorear, conBarrio, hectareas } from "@/lib/barrios";
import { CLAVE_TRANSITO } from "@/lib/extras";
import { tramo } from "@/lib/fila";
import { capaDe } from "@/lib/filtros";
import { colorDe } from "@/lib/puente";
import { svg } from "@/lib/iconos";
import { GRUPOS_LUGAR, type LugarUtil } from "@/lib/lugares";
import { acomodar, ICONO, PUNTO, type Marca } from "@/lib/marcas";
import { porIrse, titulo, type Aviso } from "@/lib/reportes";
import { claseDe, TEMAS, type EnMapa } from "@/lib/temas";
import { plural } from "@/lib/textos";
import { HORA, PARA_CONFIRMAR, TIPOS, type EstadoSentido, type Sentido, type TipoReporte } from "@/lib/tipos";
import { CapaFondo } from "./CapaFondo";
import { Icono } from "./Icono";
import type { Posicion } from "./ubicacion";

export const CENTRO: Punto = { lat: -25.606, lng: -54.5712 };
export const ADUANA: Punto = { lat: -25.60006, lng: -54.56186 };
/** Su nombre va pegado al control, a la izquierda de la fila que vuelve. */
const CARTEL = L.latLng(tramo("vuelta", 1)[0]);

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
  /** Qué se está marcando: la mira lleva su ícono y su color. */
  marcando: TipoReporte | null;
  /** "lat,lng,zoom". Al cambiar, el mapa va ahí. */
  destino: string | null;
  /** Los minutos de cada lado, para el lector de pantalla. */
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
  /** La farmacia que atiende ahora: se ve siempre, sin tener que sumar las farmacias al mapa. */
  turno: LugarUtil | null;
  /** "Farmacia de turno", o lo que se sepa de ella. */
  queTurno: string;
  onTurno(): void;
  /** Está abierta la pantalla de la farmacia: su marca va más grande. */
  viendoTurno: boolean;
  children?: React.ReactNode;
}

const BORDE: Linea = zona.map(([lng, lat]) => [lat, lng]);
/** Hasta dónde se puede mover el mapa: la ciudad, y la avenida Mercosul de Foz por si la fila de vuelta llega hasta ahí. */
const VISTA = L.latLngBounds(BORDE).extend([-25.565, -54.553]).pad(0.03);
/** Lo que se ve al entrar: el centro, los barrios de alrededor y la Aduana. */
const CIUDAD = L.latLngBounds([-25.6245, -54.5925], [-25.5872, -54.558]);
export function verCiudad(m: L.Map, animate = true) {
  // Si sobra alto se ve más ciudad para el sur: al norte está el río y ya es Brasil
  const zoom = m.getBoundsZoom(CIUDAD), arriba = m.project(CIUDAD.getNorthWest(), zoom).y;
  const centro = L.point(m.project(CIUDAD.getCenter(), zoom).x, arriba + m.getSize().y / 2);
  m.setView(m.unproject(centro, zoom), zoom, { animate });
}

/** Que el mapa no se vaya de Iguazú. Lo más lejos, la ciudad entera; si de ancho o de alto sobra lugar, queda en el medio. */
function limitar(m: L.Map, vista: L.LatLngBounds) {
  const z = m.getZoom(), pantalla = m.getSize();
  const enPixeles = (b: L.LatLngBounds) => L.bounds(m.project(b.getNorthWest(), z), m.project(b.getSouthEast(), z));
  const ciudad = enPixeles(L.latLngBounds(BORDE)).getSize(), v = enPixeles(vista), t = v.getSize();
  m.setMinZoom(z + Math.log2(Math.min(pantalla.x / ciudad.x, pantalla.y / ciudad.y) / 1.12));
  const sobra = L.point(Math.max(0, pantalla.x - t.x), Math.max(0, pantalla.y - t.y)).divideBy(2);
  m.setMaxBounds(L.latLngBounds(m.unproject(v.min!.subtract(sobra), z), m.unproject(v.max!.add(sobra), z)));
}

/** Con menos zoom los nombres de los lugares se tapan entre sí. */
const ZOOM_NOMBRES = 16;
/** Más lejos que esto los avisos son todos puntos, también con un filtro. Desde acá, cada uno con su dibujo: se sabe qué es sin tocarlo. */
const ZOOM_ICONOS = 15;
/** Desde acá se pinta también la cuadra de cada aviso, y entra lo del foro. */
const ZOOM_TODO = 16;
/** Píxeles entre dos íconos: entran todos los que no se tapen. */
const AIRE = 2 * ICONO + 2;

/** Cuál se ve primero: lo que corta el paso, lo que más vecinos confirman y lo más nuevo. */
function peso(a: Aviso, ahora: number): number {
  const { deCerca, grupo } = TIPOS[a.tipo];
  const confirman = Math.max(...a.reportes.map((r) => r.confirmaciones)) + a.reportes.length;
  return (deCerca ? 0 : 100) + (a.tipo === "accidente" ? 60 : 0) + (a.zona ? 40 : grupo === "transito" ? 15 : 0) + Math.min(confirman, 10) * 3 - Math.min((ahora - a.reportes[0].creado) / HORA, 12);
}

const centroDe = (a: Aviso): L.LatLngTuple => [
  a.reportes.reduce((s, r) => s + r.lat, 0) / a.reportes.length,
  a.reportes.reduce((s, r) => s + r.lng, 0) / a.reportes.length,
];

/** Un dedo no es preciso: cuántos metros son 26 píxeles con el zoom actual. */
const tolerancia = (m: L.Map, e: L.LeafletMouseEvent) =>
  Math.max(25, e.latlng.distanceTo(m.containerPointToLatLng(e.containerPoint.add([26, 0]))));

type Poner = (p: { icono: boolean; en: L.LatLng }) => L.Marker;

function alActivar(m: L.Marker, nombre: string, hacer: () => void) {
  m.on("click", hacer).on("keydown", (e) => {
    if (["Enter", " "].includes(e.originalEvent.key)) hacer();
  });
  m.once("add", () => m.getElement()?.setAttribute("aria-label", nombre));
  return m;
}

export default function Mapa(p: Props) {
  const { mapaRef, avisos, foro, todo, barrio, trazos, elegido, resaltado, marcando, destino, encuadre, puente, colas, ahora, yo, verBarrios, verTransito, sitios, sitio, turno, queTurno, viendoTurno } = p;
  const caja = useRef<HTMLDivElement>(null);
  const fondo = useRef<CapaFondo>(null);
  const capas = useRef<Record<"barrios" | "turno" | "barrio" | "cola" | "marcas" | "resaltado" | "aduana" | "yo", L.LayerGroup> | null>(null);
  const nombres = useRef<L.Marker[]>([]);
  const vista = useRef(VISTA);
  const [zoom, setZoom] = useState(14);
  // Al marcar, la cuadra cambia con cada movimiento: los nombres no se corren atrás de ella
  const senalado = marcando ? null : resaltado;
  const props = useRef(p);
  useEffect(() => void (props.current = p));

  useEffect(() => {
    // Con zoomSnap en 0 el mapa queda justo donde se lo suelta: el fondo se dibuja con cualquier zoom
    const m = L.map(caja.current!, {
      center: CENTRO, zoom: 14, minZoom: 11, maxZoom: 18, zoomSnap: 0, wheelPxPerZoomLevel: 100, zoomControl: false, maxBoundsViscosity: 1,
    });
    if (matchMedia("(pointer: fine)").matches)
      L.control.zoom({ position: "bottomright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(m);
    m.attributionControl.setPrefix(false).addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>');
    fondo.current = new CapaFondo().addTo(m);
    const alZoom = () => {
      setZoom(m.getZoom());
      m.getContainer().classList.toggle("de-cerca", m.getZoom() >= ZOOM_NOMBRES);
    };
    verCiudad(m, false);
    alZoom();
    m.on("zoomend", alZoom);
    m.on("zoomend resize", () => limitar(m, vista.current));
    limitar(m, vista.current);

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
    capas.current = { barrios: capa(), barrio: capa(), resaltado: capa(), cola: capa(), aduana: capa(), turno: capa(), marcas: capa(), yo: capa() };
    mapaRef.current = m;
    // Hasta que alguien lo mueva, la ciudad entra justa aunque el panel de abajo crezca
    let entrada = { centro: m.getCenter(), zoom: m.getZoom() };
    const ro = new ResizeObserver(() => {
      const quieto = m.getZoom() === entrada.zoom && m.getCenter().equals(entrada.centro);
      m.invalidateSize({ animate: false });
      if (!quieto) return;
      verCiudad(m, false);
      entrada = { centro: m.getCenter(), zoom: m.getZoom() };
    });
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
      L.marker(CARTEL, {
        icon: L.divIcon({ className: "aduana", html: "Aduana", iconSize: [74, 44], iconAnchor: [86, 22] }),
        zIndexOffset: -100,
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
      for (const className of ["cola-borde", `cola ${colorDe(colas[s])}`]) L.polyline(linea, { className, interactive: false }).addTo(c);
      // Más ancha que la que se ve, para acertarle con el dedo. Al marcar un aviso, el toque sigue de largo hasta el mapa
      L.polyline(linea, { className: "cola-toque" }).on("click", (e) => {
        if (props.current.marcando) return;
        L.DomEvent.stopPropagation(e);
        props.current.onAduana();
      }).addTo(c);
      L.marker(linea.at(-1)!, {
        icon: L.divIcon({ className: "cola-nombre", html: s === "ida" ? "A Foz" : "A Argentina", iconSize: [100, 20], iconAnchor: [-12, 10] }),
        interactive: false, keyboard: false,
      }).addTo(c);
    }
  }, [colas]);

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
      clave: CLAVE_TRANSITO, maxZoom: 19, bounds: VISTA, className: "capa-transito", attribution: "Tránsito © TomTom",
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
    nombres.current = [];
    if (!verBarrios) return;
    const color = colorear();
    // De mayor a menor: las zonas grandes quedan abajo de los barrios que tienen adentro
    nombres.current = [...BARRIOS].sort((a, b) => hectareas(b) - hectareas(a)).map((b) => {
      // Sin clic propio: así se pueden seguir tocando las calles
      L.polygon(b.borde.map(([lng, lat]) => [lat, lng]), { className: `barrio-capa b${color.get(b.id)}`, interactive: false }).addTo(c);
      return alActivar(
        L.marker(centroDeBarrio(b), { icon: L.divIcon({ className: "barrio-nombre", html: `<span>${b.nombre}</span>`, iconSize: [0, 0] }), zIndexOffset: -600 }),
        `Ver ${conBarrio(b)}`,
        () => props.current.onBarrio(b.id),
      ).addTo(c);
    });
  }, [verBarrios]);

  useEffect(() => {
    const c = capas.current!.turno.clearLayers();
    // Si no se está mirando, es una marca más: se pone junto con los avisos
    if (!turno || !viendoTurno) return;
    alActivar(
      L.marker(turno, {
        icon: L.divIcon({ className: "sitio de-turno elegido", html: `${svg("farmacia")}<b>${turno.nombre}</b>`, iconSize: [46, 46] }),
        title: `${queTurno}: ${turno.nombre}`, zIndexOffset: 1500,
      }),
      `${queTurno}: ${turno.nombre}`,
      () => props.current.onTurno(),
    ).addTo(c);
  }, [turno, queTurno, viendoTurno]);

  useEffect(() => {
    const c = capas.current!.barrio.clearLayers();
    if (!barrio) return;
    L.polygon(barrio, { className: "barrio-visto", interactive: false }).addTo(c);
    mapaRef.current!.fitBounds(L.latLngBounds(barrio), { padding: [24, 24], maxZoom: 16 });
  }, [mapaRef, barrio]);

  useEffect(() => {
    // Las marcas se vuelven a poner cada tanto: si una tenía el foco del teclado, no lo pierde
    const conFoco = caja.current!.contains(document.activeElement) && document.activeElement!.getAttribute("aria-label");
    const c = capas.current!.marcas.clearLayers();
    const m = mapaRef.current!;
    const deCerca = todo || zoom >= ZOOM_TODO;
    const conIconos = zoom >= ZOOM_ICONOS;
    // De lejos y con algo elegido, los lugares también quedan en puntos: se ve grande solo lo que se está mirando
    const lugarConIcono = conIconos || !(elegido || sitio || viendoTurno);
    const pintadas: Linea[] = [];
    const marcas: (Marca & { donde: L.LatLng; poner: Poner })[] = [];
    const sumar = (en: L.LatLngExpression, resto: Pick<Marca, "peso" | "icono" | "r"> & { poner: Poner }) => {
      const donde = L.latLng(en);
      const { x, y } = m.project(donde, zoom);
      marcas.push({ donde, x, y, ...resto });
    };

    for (const a of avisos) {
      const { icono, deCerca: menor } = TIPOS[a.tipo];
      const esElegido = a.clave === elegido;
      const barrio = barrioPorId(a.zona);
      // El barrio entero y la cuadra se pintan si se está mirando ese aviso o ese tema: con todo junto no se entiende nada
      if (barrio && (todo || esElegido))
        L.polygon(barrio.borde.map(([lng, lat]) => [lat, lng]), { className: `zona ${a.tipo}`, interactive: false }).addTo(c);
      const apagado = porIrse(a, ahora) && !esElegido ? "por-irse" : "";
      const firme = a.zona || a.reportes[0].confirmaciones >= PARA_CONFIRMAR;
      if (trazos[a.clave] && (deCerca || esElegido)) {
        L.polyline(trazos[a.clave], { className: `trazo ${a.tipo} ${apagado}`, interactive: false }).addTo(c);
        pintadas.push(trazos[a.clave]);
      }
      const poner: Poner = ({ icono: conIcono, en }) => {
        const lado = esElegido ? 50 : conIcono ? 2 * ICONO : 28;
        const clases = [conIcono ? "pin" : "mota", a.tipo, firme ? "" : "dudoso", !conIcono && menor && !todo ? "menor" : "", apagado, esElegido ? "elegido" : ""];
        return alActivar(
          L.marker(en, {
            icon: L.divIcon({ className: clases.join(" "), html: conIcono ? svg(icono) : "", iconSize: [lado, lado] }),
            // Los puntos no se recorren con el teclado: lo mismo está en la lista
            title: titulo(a), keyboard: conIcono, zIndexOffset: esElegido ? 1500 : conIcono ? 500 : 0,
          }),
          titulo(a),
          () => props.current.onElegir(a.clave),
        ).addTo(c);
      };
      if (esElegido) poner({ icono: true, en: L.latLng(centroDe(a)) });
      else sumar(centroDe(a), { peso: peso(a, ahora), icono: conIconos, poner });
    }

    for (const l of sitios) {
      const esElegido = l.id === sitio;
      const poner: Poner = ({ icono, en }) => alActivar(
        L.marker(en, {
          icon: L.divIcon({
            className: icono ? `sitio ${esElegido ? "elegido" : ""}` : "mota de-lugar",
            html: icono ? `${svg(GRUPOS_LUGAR[l.grupo].icono)}${l.nombre === l.que ? "" : `<b>${l.nombre}</b>`}` : "",
            iconSize: esElegido ? [44, 44] : [28, 28],
          }),
          title: l.nombre, keyboard: icono, zIndexOffset: esElegido ? 1500 : icono ? 300 : 0,
        }),
        l.nombre,
        () => props.current.onSitio(l.id),
      ).addTo(c);
      if (esElegido) poner({ icono: true, en: L.latLng(l) });
      else sumar(l, { peso: -20, icono: lugarConIcono, r: 15, poner });
    }

    // La farmacia de turno: de lejos un punto, como los avisos. Con las demás farmacias a la vista, va con su cruz
    if (turno && !viendoTurno) {
      const nombre = `${queTurno}: ${turno.nombre}`;
      sumar(turno, {
        peso: -10, r: 15, icono: conIconos || (lugarConIcono && sitios.some((l) => l.grupo === "farmacias")),
        poner: ({ icono, en }) => alActivar(
          L.marker(en, {
            icon: L.divIcon({ className: icono ? "sitio de-turno" : "mota de-farmacia", html: icono ? `${svg("farmacia")}<b>${turno.nombre}</b>` : "", iconSize: icono ? [30, 30] : [28, 28] }),
            title: nombre, keyboard: icono, zIndexOffset: icono ? 400 : 0,
          }),
          nombre,
          () => props.current.onTurno(),
        ).addTo(c),
      });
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
      const nombre = `${xs.length > 1 ? plural(xs.length, "publicación", "publicaciones") : `${clase ? `${clase.nombre}: ` : ""}${xs[0].titulo}`}, en ${lugar.nombre}`;
      sumar(lugar, {
        peso: -40, icono: conIconos,
        poner: ({ icono, en }) => alActivar(
          L.marker(en, {
            icon: L.divIcon({ className: icono ? `globo ${capa}` : `mota menor ${capa}`, html: icono ? svg(capa === "foro" ? "foro" : TEMAS[capa].icono) : "", iconSize: icono ? [34, 30] : [28, 28] }),
            title: nombre, keyboard: icono,
          }),
          nombre,
          () => props.current.onForo(lugar),
        ).addTo(c),
      });
    }

    const fijo = (en: L.LatLngExpression, radio: number) => ({ ...m.project(en, zoom), r: radio });
    /** El lugar elegido, que además lleva el nombre abajo. */
    const conNombre = (en: L.LatLngExpression) => {
      const { x, y } = m.project(en, zoom);
      return [{ x, y, r: 26 }, ...[-42, -14, 14, 42].map((d) => ({ x: x + d, y: y + 40, r: 14 }))];
    };
    // El control y la palabra "Aduana", que va a la izquierda
    const aduana = m.project(CARTEL, zoom);
    const fijas = [...[0, 24, 44, 66].map((d) => ({ x: aduana.x - d, y: aduana.y, r: 9 })), ...(turno && viendoTurno ? conNombre(turno) : []), ...sitios.filter((l) => l.id === sitio).flatMap(conNombre), ...avisos.filter((a) => a.clave === elegido).map((a) => fijo(centroDe(a), 27))];
    const puestas = acomodar(marcas, AIRE, fijas).map(({ icono, dx, dy }, i) => {
      const { x, y, donde, poner } = marcas[i];
      const marca = poner({ icono, en: dx || dy ? m.unproject([x + dx, y + dy], zoom) : donde });
      return { marca, x: x + dx, y: y + dy, r: icono ? (marcas[i].r ?? ICONO) : PUNTO };
    });
    const tapan = [...puestas.map(({ x, y, r }) => ({ x, y, r })), ...fijas];

    // De cerca, los lugares llevan su nombre abajo. El que se pisaría con otro no se escribe: sale al tocarlo
    const deLugares = puestas.flatMap(({ marca, x, y, r }) => {
      const cartel = marca.getElement()!.querySelector("b");
      if (!cartel?.offsetWidth) return [];
      const [w, h] = [cartel.offsetWidth / 2, cartel.offsetHeight / 2];
      return [{ cartel, x, y: y + r + 3 + h, w, h }];
    });
    const escritos: typeof deLugares = [];
    for (const n of deLugares) {
      const libre = tapan.every((t) => Math.abs(t.x - n.x) > n.w + t.r || Math.abs(t.y - n.y) > n.h + t.r) && escritos.every((q) => Math.abs(q.x - n.x) > q.w + n.w + 4 || Math.abs(q.y - n.y) > q.h + n.h);
      if (libre) escritos.push(n);
      else n.cartel.style.visibility = "hidden";
    }
    for (const { x, y, w, h } of escritos) for (let d = -w + h; d <= w; d += 2 * h) tapan.push({ x: x + Math.min(d, Math.max(w - h, 0)), y, r: h });

    // Los nombres de barrios y calles se corren para no quedar abajo de una marca o de una cuadra pintada
    if (senalado && !senalado.barrio) pintadas.push(...(Array.isArray(senalado.linea[0][0]) ? (senalado.linea as Linea[]) : [senalado.linea as Linea]));
    const nombresCola: typeof tapan = [];
    for (const s of ["ida", "vuelta"] as const) {
      const cola = colas?.[s].cola;
      if (!cola) continue;
      const linea = tramo(s, cola.metros);
      const { x, y } = m.project(linea.at(-1)!, zoom);
      pintadas.push(linea);
      for (const d of [20, 45, 70]) nombresCola.push({ x: x + d, y, r: 9 });
    }
    const lineas = pintadas.flatMap((l) => l.slice(1).flatMap((p, i) => {
      const a = m.project(l[i], zoom), b = m.project(p, zoom);
      const pasos = Math.ceil(a.distanceTo(b) / 14) || 1;
      return Array.from({ length: pasos }, (_, j) => ({ x: a.x + ((b.x - a.x) * j) / pasos, y: a.y + ((b.y - a.y) * j) / pasos, r: 3 }));
    }));
    fondo.current!.esquivar([...tapan, ...lineas, ...nombresCola].map(({ x, y, r }) => ({ ...m.unproject([x, y], zoom), r })), !verBarrios);
    const puestos: { x: number; y: number; w: number; h: number }[] = [];
    for (const n of nombres.current) {
      const cartel = n.getElement()!.firstElementChild as HTMLElement;
      const { x, y } = m.project(n.getLatLng(), zoom);
      const [w, h] = [cartel.offsetWidth / 2, cartel.offsetHeight / 2 - 6];
      // El que no entra se esconde, y aparece al acercar el mapa
      const baja = [0, 18, -18, 34, -34].find((d) =>
        tapan.every((t) => Math.abs(t.x - x) > w + t.r || Math.abs(t.y - y - d) > h + t.r) && puestos.every((q) => Math.abs(q.x - x) > q.w + w || Math.abs(q.y - y - d) > q.h + h));
      n.getElement()!.style.visibility = baja === undefined ? "hidden" : "";
      if (baja === undefined) continue;
      cartel.style.top = `${baja}px`;
      puestos.push({ x, y: y + baja, w, h });
    }
    if (conFoco && document.activeElement === document.body)
      [...caja.current!.querySelectorAll<HTMLElement>(".leaflet-marker-icon")].find((e) => e.getAttribute("aria-label") === conFoco)?.focus({ preventScroll: true });
  }, [mapaRef, avisos, foro, todo, trazos, elegido, ahora, zoom, turno, queTurno, viendoTurno, sitios, sitio, verBarrios, senalado, colas]);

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
    vista.current = VISTA.pad(marcando ? 0.3 : 0);
    limitar(m, vista.current);
  }, [mapaRef, marcando]);

  useEffect(() => {
    if (!destino) return;
    const [lat, lng, zoom] = destino.split(",").map(Number);
    const m = mapaRef.current!;
    m.invalidateSize({ animate: false }); // el panel recién abierto ya le cambió el tamaño
    m.setView([lat, lng], Math.max(zoom, m.getZoom()));
  }, [mapaRef, destino]);

  useEffect(() => {
    if (!encuadre) return;
    const m = mapaRef.current!;
    m.invalidateSize({ animate: false });
    m.fitBounds(L.latLngBounds(encuadre.flat()), { padding: [30, 30], maxZoom: 17 });
  }, [mapaRef, encuadre]);

  return (
    <div className={`mapa ${marcando ? "marcando" : ""}`}>
      {/* Los botones van antes: con teclado no hay que pasar por todas las marcas para llegar */}
      {p.children}
      <div ref={caja} className="mapa-caja" role="application" aria-label="Mapa de Puerto Iguazú" />
      {marcando && <div className={`mira ${marcando}`}><span><Icono n={TIPOS[marcando].icono} /></span></div>}
    </div>
  );
}
