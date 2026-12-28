import Link from "next/link";
import { DEMO } from "@/lib/modo";

/** El puente del ícono de la app y el nombre. */
export const Marca = () => (
  <Link href="/" className="marca">
    <svg viewBox="0 0 512 512" aria-hidden="true">
      <rect width="512" height="512" rx="96" />
      <path d="M96 272C136 260 164 200 174 152 190 212 216 248 256 248S322 212 338 152C348 200 376 260 416 272M96 320H416M176 220V400M336 220V400" />
    </svg>
    Iguazú Vivo
  </Link>
);

/** Con datos inventados tiene que verse en todas las pantallas, para que nadie los tome por ciertos. */
export const Demo = ({ largo }: { largo?: boolean }) =>
  DEMO && <span className="demo" title="Versión de prueba, con datos inventados">Demo{largo && <i>, datos inventados</i>}</span>;
