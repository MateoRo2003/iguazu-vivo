import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/componentes/Icono";
import { crucesDesde, estado } from "@/lib/acciones";
import { db } from "@/lib/almacen";
import { encendido, PARA_ESCRIBIR, type Salida } from "@/lib/avisar";
import { entidad } from "@/lib/entidades";
import { cuentasForo } from "@/lib/foro";
import { horaDe, inicioDe, PERIODOS, resumen, type Tramo } from "@/lib/metricas";
import { historial, MIN_FRANJA } from "@/lib/puente";
import { avisos } from "@/lib/reportes";
import { TEMAS } from "@/lib/temas";
import { duracion, mayuscula, plural, tiempo } from "@/lib/textos";
import { MIN, TIPOS } from "@/lib/tipos";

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

/** `texto`: cómo se lee el valor, si no alcanza con el número. */
function Barras({ titulo, filas }: { titulo: string; filas: { clave: string; nombre: string; n: number; texto?: string }[] }) {
  const max = Math.max(...filas.map((f) => f.n));
  return (
    <table className="barras">
      <caption>{titulo}</caption>
      <tbody>
        {filas.map((f) => (
          <tr key={f.clave}>
            <th scope="row">{f.nombre}</th>
            <td><i style={{ width: `${(f.n / max) * 100}%` }} /><span>{f.texto ?? f.n}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Columnas en el tiempo. Al pasar o tocar una se ve el detalle. */
function Columnas({ titulo, cols, puntas }: { titulo: string; cols: { clave: string; nombre: string; n: number; texto: string }[]; puntas: string[] }) {
  const max = Math.max(...cols.map((c) => c.n));
  const mayor = cols.findIndex((c) => c.n === max);
  return (
    <figure className="dias">
      <figcaption>{titulo}</figcaption>
      <ol style={{ "--n": cols.length } as React.CSSProperties}>
        {cols.map((c, i) => (
          <li key={c.clave} tabIndex={0} aria-label={`${c.nombre}: ${c.texto}`}>
            <i style={{ height: `${(c.n / max) * 100}%` }}>{i === mayor && <b>{max}</b>}</i>
            <span>{c.nombre}<b>{c.texto}</b></span>
          </li>
        ))}
      </ol>
      <p aria-hidden="true">{puntas.map((p) => <span key={p}>{p}</span>)}</p>
    </figure>
  );
}

function PorDia({ titulo, barras, uno }: { titulo: string; barras: Tramo[]; uno: string }) {
  const rango = (b: Tramo) => (b.desde === b.hasta ? corto(b.desde) : `${corto(b.desde)} al ${corto(b.hasta)}`);
  return (
    <Columnas
      titulo={`${titulo} por ${barras[0].desde === barras[0].hasta ? "día" : "semana"}`}
      cols={barras.map((b) => ({ clave: b.desde, nombre: rango(b), n: b.n, texto: plural(b.n, uno) }))}
      puntas={[corto(barras[0].desde), corto(barras[barras.length - 1].hasta)]}
    />
  );
}

function Cifra({ nombre, children, nota }: { nombre: string; children: React.ReactNode; nota?: string | null }) {
  return <div><dt>{nombre}</dt><dd>{children}</dd>{nota && <dd className="cifra-nota">{nota}</dd>}</div>;
}

const minutos = (m: number | null) => (m === null ? "Sin datos" : duracion(m * MIN));
const hora = (h: number) => `${h} h`;

export default async function Metricas({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const pedido = Number((await searchParams).dias);
  const dias = PERIODOS.find((p) => p === pedido) ?? 30;
  const ahora = new Date().getTime();
  const desde = inicioDe(dias, ahora);
  const [r, e, cruces, foro] = await Promise.all([resumen(db, dias, ahora), estado(db, ahora), crucesDesde(db, desde), cuentasForo(db, desde)]);
  const correos = r.entidades.reduce((s, x) => s + x.correos, 0);
  const reclamos = r.entidades.reduce((s, x) => s + x.reclamos, 0);
  const puente = (["ida", "vuelta"] as const).map((s) => ({ sentido: s, nombre: s === "ida" ? "A Foz" : "A Argentina", vivo: tiempo(e.puente[s], ahora), ...historial(s, cruces, horaDe) }));
  const resueltos = r.tipos.filter((t) => t.tardo !== null).sort((a, b) => b.tardo! - a.tardo!);
  const contra = (n: number, antes?: number) => {
    if (antes === undefined) return null;
    return n === antes ? `Igual que los ${dias} días anteriores` : `${Math.abs(n - antes)} ${n > antes ? "más" : "menos"} que los ${dias} días anteriores`;
  };

  return (
    <div className="columna">
      <h1>Métricas</h1>
      <p className="nota">Lo que avisaron los vecinos y lo que se le mandó a cada entidad. Son cuentas de esta página, no datos oficiales.</p>

      <h2>Ahora mismo</h2>
      <dl className="cifras">
        <Cifra nombre="Avisos en el mapa">{avisos(e.reportes).length}</Cifra>
        {puente.map((p) => <Cifra key={p.sentido} nombre={`Puente a${p.nombre.slice(1)}`}>{p.vivo ? `${p.vivo} min` : "Sin datos"}</Cifra>)}
        <Cifra nombre="Personas en la fila">{e.puente.ida.enFila + e.puente.vuelta.enFila}</Cifra>
      </dl>

      <nav className="chips" aria-label="Período">
        {PERIODOS.map((p) => (
          <Link key={p} className="chip" href={`/metricas?dias=${p}`} replace scroll={false} aria-current={p === dias ? "page" : undefined}>Últimos {p} días</Link>
        ))}
      </nav>

      <h2>Problemas avisados</h2>
      <dl className="cifras">
        <Cifra nombre="Avisos" nota={contra(r.avisos, r.antes?.avisos)}>{r.avisos}</Cifra>
        <Cifra nombre="Resueltos" nota={contra(r.resueltos, r.antes?.resueltos)}>{r.resueltos}</Cifra>
        <Cifra nombre="Tardaron, en promedio">{r.tardo === null ? "Sin datos" : duracion(r.tardo)}</Cifra>
        <Cifra nombre="Votos de vecinos" nota="“Sigue así” o “Ya no está”">{r.confirmaciones}</Cifra>
      </dl>
      {r.avisos > 0 ? (
        <>
          <PorDia titulo="Avisos" barras={r.barras} uno="aviso" />
          {r.horas.some(Boolean) && (
            <Columnas
              titulo="A qué hora se avisa"
              cols={r.horas.map((n, h) => ({ clave: String(h), nombre: `De ${h} a ${h + 1} h`, n, texto: plural(n, "aviso") }))}
              puntas={["0 h", "12 h", "24 h"]}
            />
          )}
          <Barras titulo="Por problema" filas={r.tipos.map((t) => ({ clave: t.tipo, nombre: t.nombre, n: t.n }))} />
          <Barras titulo="Por barrio" filas={r.barrios.map((b) => ({ clave: b.id, nombre: b.nombre, n: b.n }))} />
          {resueltos.length > 0 && <Barras titulo="Cuánto tardó en resolverse, en promedio" filas={resueltos.map((t) => ({ clave: t.tipo, nombre: t.nombre, n: t.tardo!, texto: duracion(t.tardo!) }))} />}
          <p className="nota">“Resuelto” quiere decir que los vecinos avisaron que ya no está. Los avisos que vencen solos no se cuentan ahí.</p>
        </>
      ) : (
        <p className="vacio">Nadie avisó de nada en este período. Con los primeros avisos aparecen acá los gráficos por día, hora, problema y barrio.</p>
      )}

      <h2>Puente a Foz</h2>
      <dl className="cifras">
        <Cifra nombre="Cruces avisados">{cruces.length}</Cifra>
        {puente.map((p) => <Cifra key={p.sentido} nombre={`Habitual a${p.nombre.slice(1)}`} nota={p.cruces ? `según ${plural(p.cruces, "cruce")}` : null}>{minutos(p.minutos)}</Cifra>)}
      </dl>
      {puente.map((p) => {
        const franjas = p.franjas.filter((f) => f.minutos !== null);
        return franjas.length > 0 && (
          <Barras key={p.sentido} titulo={`${p.nombre}, según la hora de llegada a la fila`} filas={franjas.map((f) => ({ clave: String(f.desde), nombre: `De ${hora(f.desde)} a ${hora(f.hasta)}`, n: f.minutos!, texto: minutos(f.minutos) }))} />
        );
      })}
      <p className="nota">Sale de quienes tocan “Estoy en la fila” y “Ya crucé”. Cada horario se muestra cuando junta {MIN_FRANJA} cruces o más.</p>

      <h2>Qué se le avisó a cada entidad</h2>
      <dl className="cifras">
        <Cifra nombre="Reclamos hechos">{reclamos}</Cifra>
        <Cifra nombre="Correos de la página">{correos}</Cifra>
      </dl>
      <div className="tabla">
        <table>
          <thead><tr><th scope="col">Entidad</th><th scope="col">Avisos</th><th scope="col">Confirmados</th><th scope="col">Resueltos</th><th scope="col">Reclamos</th></tr></thead>
          <tbody>
            {r.entidades.map((x) => (
              <tr key={x.id}><th scope="row">{entidad(x.id).nombre}</th><td>{x.avisos}</td><td>{x.casos}</td><td>{x.resueltos}</td><td>{x.reclamos}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="nota">
        “Confirmados” son los que avisaron {PARA_ESCRIBIR} vecinos o más: a esos se le escribe a quien le corresponde.{!encendido() && <strong> Por ahora ese envío está apagado.</strong>} “Reclamos” son
        los que se completaron en <Link href="/reclamar">Hacer un reclamo</Link>. Cuando la persona lo manda desde su correo o su WhatsApp, no sabemos si llegó a enviarlo.
      </p>

      {r.ultimos.length > 0 && (
        <>
          <h3>Últimos problemas confirmados</h3>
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

      <h2>Foro</h2>
      <dl className="cifras">
        <Cifra nombre="Publicaciones">{foro.publicaciones}</Cifra>
        <Cifra nombre="Respuestas">{foro.respuestas}</Cifra>
        <Cifra nombre="Mascotas y objetos que aparecieron">{foro.aparecieron}</Cifra>
      </dl>
      {foro.temas.length > 0 && <Barras titulo="Por tema" filas={foro.temas.map((t) => ({ clave: t.tema, nombre: TEMAS[t.tema].nombre, n: t.n }))} />}

      <h2>Uso de la página</h2>
      <dl className="cifras">
        <Cifra nombre="Visitas" nota={contra(r.visitas.total, r.antes?.visitas)}>{r.visitas.total}</Cifra>
        <Cifra nombre="Con la app instalada">{r.visitas.instalada}</Cifra>
      </dl>
      {r.visitas.total > 0 && <PorDia titulo="Visitas" barras={r.visitas.barras} uno="visita" />}
      <p className="nota">Se cuenta una por día por cada teléfono o computadora, sin guardar de quién es.</p>
    </div>
  );
}
