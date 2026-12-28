import L from "leaflet";
import { cargarCalles, olvidarMedidas, pintar, type Ocupado } from "./fondo";

/** Lo que L.Renderer tiene adentro y @types/leaflet no declara. */
interface Adentro {
  _map: L.Map & { _animatingZoom?: boolean };
  _container: HTMLCanvasElement;
  /** Lo que está dibujado, en píxeles del mapa, y con qué zoom. */
  _bounds?: L.Bounds;
  _zoom: number;
  _update(): void;
  _updateTransform(centro: L.LatLng, zoom: number): void;
}
const Base = L.Renderer as unknown as new (o: L.RendererOptions) => L.Renderer & Adentro;

/** Un canvas de iPhone no puede tener más píxeles que estos. */
const TOPE = 16_000_000;

/**
 * El fondo del mapa en un solo canvas, más grande que la pantalla para poder arrastrar sin que se vea el borde.
 * De L.Renderer sale acomodarlo al mover y al acercar. Se dibuja con cualquier zoom, no solo con los enteros.
 */
export class CapaFondo extends Base {
  private ocupado: Ocupado[] = [];
  private conBarrios = true;
  private cuadro = 0;

  constructor() {
    super({ pane: "tilePane", padding: 0.35 });
  }

  getEvents() {
    return { ...super.getEvents!(), move: this.alMover };
  }

  _initContainer() {
    this._container = document.createElement("canvas");
    // Las calles y la letra llegan después que el mapa
    const deNuevo = () => void (this._map?.hasLayer(this) && this._update());
    void cargarCalles().then(deNuevo, () => {});
    void document.fonts.ready.then(olvidarMedidas).then(deNuevo);
  }

  _destroyContainer() {
    cancelAnimationFrame(this.cuadro);
    this._container.remove();
  }

  /** Dónde hay marcas, para no escribir un nombre abajo. Sin los nombres de los barrios, si ya los pone el mapa. */
  esquivar(ocupado: Ocupado[], conBarrios: boolean) {
    if (conBarrios === this.conBarrios && JSON.stringify(ocupado) === JSON.stringify(this.ocupado)) return;
    this.ocupado = ocupado;
    this.conBarrios = conBarrios;
    if (this._bounds) this._update();
  }

  /** Si se arrastra lejos sin soltar, se termina lo dibujado. */
  alMover() {
    const m = this._map;
    if (m.getZoom() !== this._zoom) return;
    const visto = L.bounds(m.containerPointToLayerPoint([0, 0]), m.containerPointToLayerPoint(m.getSize()));
    if (!this._bounds?.contains(visto)) this._update();
  }

  /** Al soltar el mapa cambian varias cosas seguidas (el lugar y después las marcas): se espera un cuadro y se dibuja una sola vez. */
  _update() {
    cancelAnimationFrame(this.cuadro);
    this.cuadro = requestAnimationFrame(() => {
      this.cuadro = requestAnimationFrame(() => this.dibujar());
    });
  }

  /** Antes del primer dibujo no hay nada que acomodar. */
  _updateTransform(centro: L.LatLng, zoom: number) {
    if (this._bounds) super._updateTransform(centro, zoom);
  }

  private dibujar() {
    if (this._map._animatingZoom && this._bounds) return;
    super._update();
    const { min } = this._bounds!;
    const { x: ancho, y: alto } = this._bounds!.getSize();
    if (!ancho || !alto) return;
    const dpr = Math.min(devicePixelRatio || 1, Math.sqrt(TOPE / (ancho * alto)));
    const c = this._container;
    L.DomUtil.setPosition(c, min!);
    c.width = Math.round(ancho * dpr);
    c.height = Math.round(alto * dpr);
    c.style.width = `${ancho}px`;
    c.style.height = `${alto}px`;
    const { x, y } = this._map.getPixelOrigin().add(min!);
    pintar(c.getContext("2d")!, { zoom: this._map.getZoom(), x, y, ancho, alto, dpr }, getComputedStyle(document.body).fontFamily, this.ocupado, this.conBarrios);
  }
}
