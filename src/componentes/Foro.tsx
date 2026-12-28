"use client";

// Lo que comparten la lista (ForoLista), la publicación (ForoHilo) y el formulario (ForoNuevo).

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { barrioPorId, conBarrio } from "@/lib/barrios";
import { claseDe, LISTA_TEMAS, type LugarForo, type Publicacion, type Tema } from "@/lib/temas";
import { DIA, HORA, MIN } from "@/lib/tipos";
import { Icono } from "./Icono";
import { Demo } from "./Marca";

export const comoTema = (t: string | null): Tema | null => LISTA_TEMAS.find((x) => x === t) ?? null;

/** Lo primero que hay que saber: "Perdida", "Ofrecen trabajo" o, si se resolvió, "Ya apareció". */
export function estadoDe({ tema, clase, resuelto }: Pick<Publicacion, "tema" | "clase" | "resuelto">): string | null {
  const c = claseDe(tema, clase);
  return c && (resuelto ? c.listo : tema === "trabajo" ? c.mensaje : c.nombre);
}

/** "Villa Alta" se entiende solo. "Hermoso" o "1 de Mayo", no: "barrio Hermoso". */
const SOLOS = /^(Centro|Villa|Santa|San|Las|Los|Altos|Nuevo|Rivera|Cataratas)\b/;

/** En la lista alcanza con el barrio para saber si queda cerca. La cuadra se ve al entrar. */
export function zonaDe(lugar: LugarForo | null): string | null {
  const b = barrioPorId(lugar?.barrio ?? null);
  if (!b) return lugar?.nombre ?? null;
  return SOLOS.test(b.nombre) ? b.nombre : conBarrio(b).replace(/^B/, "b");
}

/** Día de Argentina (UTC-3 todo el año): el servidor y el teléfono tienen que decir lo mismo. */
const dia = (t: number) => Math.floor((t - 3 * HORA) / DIA);
const fecha = (t: number, como: Intl.DateTimeFormatOptions) => new Date(t).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", ...como });

function hace(t: number, ahora: number): string {
  const paso = ahora - t;
  if (paso < MIN) return "recién";
  if (paso < HORA) return `hace ${Math.floor(paso / MIN)} min`;
  const dias = dia(ahora) - dia(t);
  // A la madrugada, lo de anoche todavía se cuenta en horas
  if (dias < 1 || paso < 12 * HORA) return `hace ${Math.round(paso / HORA)} h`;
  if (dias === 1) return "ayer";
  if (dias < 31) return `hace ${dias} días`;
  const otroAno = fecha(t, { year: "numeric" }) !== fecha(ahora, { year: "numeric" });
  return `el ${fecha(t, { day: "numeric", month: "long", ...(otroAno && { year: "numeric" }) })}`;
}

/** "hace 5 min", "ayer", "el 4 de octubre". Con el mouse encima, la hora exacta. */
export const Cuando = ({ t, ahora }: { t: number; ahora: number }) => (
  <time dateTime={new Date(t).toISOString()} title={fecha(t, { dateStyle: "long", timeStyle: "short" })} suppressHydrationWarning>{hace(t, ahora)}</time>
);

/**
 * Como `Cabecera`, pero la flecha vuelve a la pantalla de la que se venía tal como estaba, con la lista en el mismo lugar.
 * `volver` es para quien entró directo, por un enlace de WhatsApp.
 */
export function CabeceraForo({ volver, titulo, children }: { volver: string; titulo?: ReactNode; children?: ReactNode }) {
  const router = useRouter();
  function alVolver(e: React.MouseEvent) {
    const { navigation } = window as Window & { navigation?: { canGoBack: boolean } };
    if (!(navigation?.canGoBack ?? traidas.size > 0) || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    router.back();
  }
  return (
    <div className="cabecera con-volver">
      <Link href={volver} className="volver" aria-label="Volver" onClick={alVolver}><Icono n="volver" />{!titulo && <span className="solo-ancho">Volver</span>}</Link>
      {titulo}
      <Demo />
      {children}
    </div>
  );
}

export const Reglas = () => (
  <details className="reglas">
    <summary>Reglas del foro <Icono n="abajo" /></summary>
    <ol>
      <li>No se nombra ni se acusa a personas particulares.</li>
      <li>Nada de datos de otros: DNI, patentes, direcciones ni teléfonos.</li>
      <li>Nada de ventas ni spam. Ofrecer trabajo o un oficio sí, en su tema.</li>
      <li>Nadie puede pedir plata para darte un trabajo. Si pasa, denuncialo.</li>
      <li>En las fotos, nada de caras de otros, chicos, heridos, DNI ni patentes.</li>
      <li>Lo que denuncian 3 personas se oculta hasta revisarlo.</li>
    </ol>
    <p><Link href="/terminos#foro">Todas las reglas</Link></p>
  </details>
);

// ===== Lo que ya se trajo =====
// Al volver de una publicación, la lista aparece entera y donde estaba. Y al abrir una, el texto se ve sin esperar.

export interface Pagina {
  posts: Publicacion[];
  sigue: number | null;
}
interface Traida extends Pagina {
  /** 0: hay que volver a pedirla. */
  cuando: number;
}
export const traidas = new Map<string, Traida>();

export const yaVista = (id: string): Publicacion | null => [...traidas.values()].flatMap((t) => t.posts).find((p) => p.id === id) ?? null;

let cambio = 0;
/** La lista puede venir con hasta un minuto de atraso, y quien recién escribió algo lo busca ahí: se pide sin copia. */
export const sinCopia = () => (Date.now() - cambio < MIN ? `&v=${cambio}` : "");

/** Alguien publicó, respondió o borró: la próxima lista se pide de nuevo. */
export function envejecer(borrada?: string) {
  cambio = Date.now();
  for (const [clave, t] of traidas) traidas.set(clave, { ...t, cuando: 0, posts: t.posts.filter((p) => p.id !== borrada) });
}
