import { colorDe } from "@/lib/puente";
import { duracion, tiempo } from "@/lib/textos";
import type { Estado, Sentido } from "@/lib/tipos";

export const SENTIDOS = ["ida", "vuelta"] as const;
export const HACIA: Record<Sentido, string> = { ida: "A Foz", vuelta: "A Argentina" };

/** "17", o "+25" si hay gente que ya espera eso y todavía no cruzó. */
export const minutosDe = (estado: Estado, s: Sentido, ahora: number) => tiempo(estado.puente[s], ahora)?.replace("~", "") ?? null;

/** Hace cuánto cruzó alguien que avisó. */
export function haceCuanto(estado: Estado | null, ahora: number): string | null {
  const t = Math.max(0, ...SENTIDOS.map((s) => estado?.puente[s].ultimo?.cuando ?? 0));
  return t ? `hace ${duracion(ahora - t)}` : null;
}

/** Cuánto se tarda en cruzar, para cada lado. */
export const Minutos = ({ estado, sinRed, ahora }: { estado: Estado | null; sinRed?: boolean; ahora: number }) => (
  <div className="minutos" aria-busy={!estado && !sinRed}>
    {SENTIDOS.map((s) => {
      const e = estado?.puente[s];
      const t = estado && minutosDe(estado, s, ahora);
      return (
        <p key={s}>
          {!e && !sinRed ? <b><i className="hueso" style={{ width: "2.2em", height: ".9em" }} /></b> : t ? <b>{t}<small> min</small></b> : <b className="sin-dato">Sin datos</b>}
          <span><i className={`nivel ${e?.cola && t ? colorDe(e) : ""}`} /> {HACIA[s]}{t && !e!.confirmado && ", sin confirmar"}</span>
        </p>
      );
    })}
  </div>
);
