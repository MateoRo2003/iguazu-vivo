import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/componentes/Icono";
import { db } from "@/lib/almacen";
import { encendido, PARA_ESCRIBIR, type Salida } from "@/lib/avisar";
import { entidad } from "@/lib/entidades";
import { PERIODOS, resumen, type Resumen } from "@/lib/metricas";
import { duracion, mayuscula, plural } from "@/lib/textos";
import { TIPOS } from "@/lib/tipos";

export const metadata: Metadata = {
  title: "Métricas",
  description: "Qué problemas avisaron los vecinos de Puerto Iguazú, cuántos se resolvieron y qué se le mandó a cada entidad.",
};

const SALIDA: Record<Salida, string> = {
  enviado: "Correo enviado",
  fallo: "El correo no salió",
  tope: "Sin correo: tope del día",
  "sin-correo": "Sin correo: no tenemos una dirección",
  apagado: "Sin correo: el envío está apagado",
};

const corto = (dia: string) => dia.split("-").reverse().slice(0, 2).join("/");

function Barras({ titulo, filas }: { titulo: string; filas: { clave: string; nombre: string; n: number }[] }) {
  const max = Math.max(...filas.map((f) => f.n));
  return (
    <table className="barras">
      <caption>{titulo}</caption>
      <tbody>
        {filas.map((f) => (
          <tr key={f.clave}>
            <th scope="row">{f.nombre}</th>
            <td><i style={{ width: `${(f.n / max) * 100}%` }} /><span>{f.n}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PorDia({ barras }: Pick<Resumen, "barras">) {
  const max = Math.max(...barras.map((b) => b.n));
  const mayor = barras.findIndex((b) => b.n === max);
  const rango = (b: Resumen["barras"][number]) => (b.desde === b.hasta ? corto(b.desde) : `${corto(b.desde)} al ${corto(b.hasta)}`);
  return (
    <figure className="dias">
      <figcaption>Avisos por {barras[0].desde === barras[0].hasta ? "día" : "semana"}</figcaption>
      <ol style={{ "--n": barras.length } as React.CSSProperties}>
        {barras.map((b, i) => (
          <li key={b.desde} tabIndex={0} aria-label={`${rango(b)}: ${plural(b.n, "aviso")}`}>
            <i style={{ height: `${(b.n / max) * 100}%` }}>{i === mayor && <b>{max}</b>}</i>
            <span>{rango(b)}<b>{plural(b.n, "aviso")}</b></span>
          </li>
        ))}
      </ol>
      <p aria-hidden="true"><span>{corto(barras[0].desde)}</span><span>{corto(barras[barras.length - 1].hasta)}</span></p>
    </figure>
  );
}

export default async function Metricas({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const pedido = Number((await searchParams).dias);
  const dias = PERIODOS.find((p) => p === pedido) ?? 30;
  const ahora = new Date().getTime();
  const r = await resumen(db, dias, ahora);
  const correos = r.entidades.reduce((s, e) => s + e.correos, 0);

  return (
    <div className="columna">
      <h1>Métricas</h1>
      <p className="nota">Lo que avisaron los vecinos y lo que se le mandó a cada entidad. Son cuentas de esta página, no datos oficiales.</p>
      <nav className="chips" aria-label="Período">
        {PERIODOS.map((p) => (
          <Link key={p} className="chip" href={`/metricas?dias=${p}`} replace scroll={false} aria-current={p === dias ? "page" : undefined}>Últimos {p} días</Link>
        ))}
      </nav>

      {r.avisos > 0 ? (
        <>
          <dl className="cifras">
            <div><dt>Avisos</dt><dd>{r.avisos}</dd></div>
            <div><dt>Resueltos</dt><dd>{r.resueltos}</dd></div>
            <div><dt>Tardaron, en promedio</dt><dd>{r.tardo === null ? "Sin datos" : duracion(r.tardo)}</dd></div>
            <div><dt>Correos a entidades</dt><dd>{correos}</dd></div>
          </dl>
          <p className="nota">“Resuelto” quiere decir que los vecinos avisaron que ya no está. Los avisos que vencen solos no se cuentan ahí.</p>
          <PorDia barras={r.barras} />
          <Barras titulo="Por problema" filas={r.tipos.map((t) => ({ clave: t.tipo, ...t }))} />
          <Barras titulo="Por barrio" filas={r.barrios.map((b) => ({ clave: b.id, ...b }))} />
        </>
      ) : (
        <p className="vacio">Nadie avisó de nada en este período.</p>
      )}

      <h2>Qué se le avisó a cada entidad</h2>
      <p className="nota">Cuando {PARA_ESCRIBIR} vecinos confirman un problema, se le escribe a quien le corresponde.{!encendido() && <strong> Por ahora el envío de correos está apagado.</strong>}</p>
      <div className="tabla">
        <table>
          <thead><tr><th scope="col">Entidad</th><th scope="col">Avisos</th><th scope="col">Confirmados</th><th scope="col">Correos</th></tr></thead>
          <tbody>
            {r.entidades.map((e) => (
              <tr key={e.id}><th scope="row">{entidad(e.id).nombre}</th><td>{e.avisos}</td><td>{e.casos}</td><td>{e.correos}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      {r.ultimos.length > 0 && (
        <>
          <h2>Últimos problemas confirmados</h2>
          <ul className="lista leyenda">
            {r.ultimos.map((c) => (
              <li key={`${c.cuando}${c.tipo}${c.donde}`}>
                <span className={`punto ${c.tipo}`}><Icono n={TIPOS[c.tipo].icono} /></span>
                <span>
                  <strong>{TIPOS[c.tipo].nombre} en {c.donde}</strong>
                  <small>{mayuscula(entidad(c.entidad).a)}, hace {duracion(ahora - c.cuando)} · {plural(c.vecinos, "vecino")} · {SALIDA[c.correo]}</small>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
