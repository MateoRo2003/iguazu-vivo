// Tipos y reglas que comparten el servidor y la pantalla.

import type { NombreIcono } from "./iconos";

export const MIN = 60_000;
export const HORA = 60 * MIN;

export type Sentido = "ida" | "vuelta";
export const DIA = 24 * HORA;

export type TipoReporte =
  | "luz" | "agua"
  | "accidente" | "lento" | "control" | "calle" | "semaforo"
  | "inundacion" | "arbol" | "bache" | "alumbrado" | "basura";
export type Grupo = "servicios" | "transito" | "barrio";

/** En el orden en que se listan: primero lo que cambia el viaje de alguien ahora. */
export const GRUPOS: Record<Grupo, string> = { transito: "Tránsito", servicios: "Servicios", barrio: "En la calle" };

interface Tipo {
  nombre: string;
  /** Para las solapas y los botones, donde entra poco. */
  corto: string;
  /** Cómo se cuentan: "1 corte de luz", "3 cortes de luz". */
  cuenta: [uno: string, varios: string];
  icono: NombreIcono;
  ayuda: string;
  grupo: Grupo;
  dura: number;
  /** Aunque lo sigan confirmando, no queda más que esto. Si sigue ahí, alguien lo avisa de nuevo. */
  tope?: number;
  /** Se cuenta por barrio (cortes) en vez de por esquina. */
  porBarrio?: boolean;
  /** Se pinta la cuadra entera en el mapa. */
  cuadra?: boolean;
  /** No es un problema para arreglar: se borra al vencer y no queda anotado en las métricas dónde estuvo. */
  sinHistorial?: boolean;
  /** Dura días y no apura: en el mapa aparece recién al acercarse. */
  deCerca?: boolean;
}

export const TIPOS: Record<TipoReporte, Tipo> = {
  luz: { nombre: "Corte de luz", corto: "Luz", cuenta: ["corte de luz", "cortes de luz"], icono: "luz", ayuda: "No hay luz en tu casa o tu cuadra", grupo: "servicios", dura: 4 * HORA, porBarrio: true },
  agua: { nombre: "Corte de agua", corto: "Agua", cuenta: ["corte de agua", "cortes de agua"], icono: "agua", ayuda: "No sale agua o sale muy poca", grupo: "servicios", dura: 6 * HORA, porBarrio: true },
  accidente: { nombre: "Accidente", corto: "Accidente", cuenta: ["accidente", "accidentes"], icono: "alerta", ayuda: "Hay un choque y el tránsito está lento", grupo: "transito", dura: HORA, tope: 3 * HORA, cuadra: true },
  lento: { nombre: "Tránsito lento", corto: "Tránsito", cuenta: ["lugar con tránsito lento", "lugares con tránsito lento"], icono: "auto", ayuda: "Hay fila o se avanza muy despacio", grupo: "transito", dura: HORA, tope: 3 * HORA, cuadra: true },
  control: { nombre: "Control de tránsito", corto: "Control", cuenta: ["control de tránsito", "controles de tránsito"], icono: "sirena", ayuda: "De la policía o la Municipalidad", grupo: "transito", dura: HORA, tope: 3 * HORA, sinHistorial: true },
  calle: { nombre: "Calle cortada", corto: "Calle cortada", cuenta: ["calle cortada", "calles cortadas"], icono: "obra", ayuda: "No se puede pasar, por obra u otro motivo", grupo: "transito", dura: DIA, cuadra: true },
  semaforo: { nombre: "Semáforo roto", corto: "Semáforo", cuenta: ["semáforo roto", "semáforos rotos"], icono: "semaforo", ayuda: "Está apagado o no cambia", grupo: "transito", dura: DIA },
  inundacion: { nombre: "Calle inundada", corto: "Inundación", cuenta: ["calle inundada", "calles inundadas"], icono: "olas", ayuda: "El agua tapa la calle", grupo: "barrio", dura: 6 * HORA, cuadra: true },
  arbol: { nombre: "Árbol o cable caído", corto: "Árbol o cable", cuenta: ["árbol o cable caído", "árboles o cables caídos"], icono: "arbol", ayuda: "Tapa la calle o es un peligro. No te acerques a los cables", grupo: "barrio", dura: 12 * HORA },
  bache: { nombre: "Bache", corto: "Bache", cuenta: ["bache", "baches"], icono: "cono", ayuda: "Hay un pozo peligroso en la calle", grupo: "barrio", dura: 15 * DIA, deCerca: true },
  alumbrado: { nombre: "Luz de la calle rota", corto: "Alumbrado", cuenta: ["luz de la calle rota", "luces de la calle rotas"], icono: "foco", ayuda: "La cuadra está a oscuras de noche", grupo: "barrio", dura: 7 * DIA, deCerca: true },
  basura: { nombre: "Basura acumulada", corto: "Basura", cuenta: ["aviso de basura", "avisos de basura"], icono: "basura", ayuda: "No pasó el camión o hay un basural", grupo: "barrio", dura: 3 * DIA, deCerca: true },
};
export const LISTA_TIPOS = Object.keys(TIPOS) as [TipoReporte, ...TipoReporte[]];

/** Confirmaciones para mostrar un reporte destacado. */
export const PARA_CONFIRMAR = 3;
/** Votos de "ya no está" para bajar un reporte. */
export const PARA_BAJAR = 2;
/** Reportes del mismo tipo en un barrio para pintar el barrio entero. */
export const PARA_AGRUPAR = 3;

export interface Reporte {
  id: string;
  tipo: TipoReporte;
  lat: number;
  lng: number;
  /** Id del barrio, o null si el punto no cae en ninguno. */
  barrio: string | null;
  /** Esquina o cuadra más cercana. Los cortes de luz y agua no la llevan: van por barrio. */
  lugar: string | null;
  creado: number;
  vence: number;
  confirmaciones: number;
}

/** Hasta dónde llega la fila del puente. */
export interface Cola {
  /** Desde el control argentino, siguiendo la ruta. */
  metros: number;
  /** La marcó gente que recién entraba. Si no, sale de los minutos y es aproximada. */
  marcada: boolean;
  nivel: "poca" | "media" | "mucha";
}

export interface EstadoSentido {
  /** Mediana de los cruces de los últimos 30 minutos. */
  minutos: number | null;
  /** Cuántos cruces entraron en esa mediana. */
  cruces: number;
  ultimo: { cuando: number; tardo: number } | null;
  enFila: number;
  /** Desde cuándo espera la persona que entró primero, entre las que siguen en la fila. */
  esperaDesde: number | null;
  cola: Cola | null;
  /** Lo dicen dos personas o más. Con una sola se muestra, pero sin color y aclarándolo. */
  confirmado: boolean;
}

export interface Estado {
  ahora: number;
  puente: Record<Sentido, EstadoSentido>;
  reportes: Reporte[];
}

export interface Fila {
  sentido: Sentido;
  entro: number;
  /** A cuántos metros del control terminaba la fila cuando entró, si lo marcó. */
  metros?: number;
}
