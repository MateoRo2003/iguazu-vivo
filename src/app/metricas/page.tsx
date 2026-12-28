import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Cabecera } from "@/componentes/Cabecera";
import { Renglon } from "@/componentes/Menu";
import { Solapas } from "@/componentes/Solapas";
import { crucesDesde, estado } from "@/lib/acciones";
import { db } from "@/lib/almacen";
import { encendido, PARA_ESCRIBIR, type Caso, type Salida } from "@/lib/avisar";
import { entidad } from "@/lib/entidades";
import { cuentasForo } from "@/lib/foro";
import { horaDe, inicioDe, PERIODOS, resumen, type Tramo } from "@/lib/metricas";
import { historial, MIN_FRANJA } from "@/lib/puente";
import { avisos } from "@/lib/reportes";
import { TEMAS } from "@/lib/temas";
import { abreviar, antiguedad, duracion, mayuscula, plural, tiempo } from "@/lib/textos";
import { MIN, TIPOS } from "@/lib/tipos";

export const metadata: Metadata = {
  title: "Métricas",
  description: "Qué problemas avisaron los vecinos de Puerto Iguazú, cuántos se resolvieron y qué se le mandó a cada entidad.",
};

const SALIDA: Record<Salida, string> = {
  enviado: "correo enviado",
  fallo: "el correo no salió",
  tope: "sin correo, por el tope del día",
  "sin-correo": "sin correo, no tenemos una dirección",
  apagado: "sin correo, el envío está apagado",
};
/** Los que se ven sin abrir la lista entera. */
const BARRIOS = 11;
const CASOS = 6;

const num = (n: number) => n.toLocaleString("es-AR");
const cuantos = (n: number, uno: string) => `${num(n)} ${n === 1 ? uno : `${uno}s`}`;
const fecha = (dia: string, forma: Intl.DateTimeFormatOptions) => new Date(`${dia}T12:00:00Z`).toLocaleDateString("es-AR", { ...forma, timeZone: "UTC" });
const corta = (dia: string) => fecha(dia, { day: "numeric", month: "short" });

/** "14 h", con la unidad más chica. */
function medida(texto: string): ReactNode {
  const [, n, unidad] = /^(\d+) (.+)$/.exec(texto) ?? [];
  return n ? <>{n}<small> {unidad}</small></> : texto;
}
const Cifra = ({ nombre, valor, nota }: { nombre: string; valor: ReactNode; nota?: string | null }) => (
  <div>
    <dt>{nombre}</dt>
    <dd className={`cifra ${valor === null ? "sin-dato" : ""}`}>{typeof valor === "number" ? num(valor) : valor ?? "Sin datos"}</dd>
    {nota && <dd className="nota">{nota}</dd>}
  </div>
);

interface Columna { clave: string; nombre: string; n: number; eje?: string }
/**
 * Columnas en el tiempo. Al tocar una, o con las flechas del teclado, arriba dice cuánto fue.
 * Son botones de opción para que con el teclado cuenten como una sola parada, y no como treinta.
 */
function Columnas({ id, titulo, cols, uno, holgado }: { id: string; titulo: string; cols: Columna[]; uno: string; holgado?: boolean }) {
  const max = Math.max(...cols.map((c) => c.n));
  const mayor = cols.findIndex((c) => c.n === max);
  // Los números van arriba de cada columna solo si entran sin tocarse
  const letras = num(max).length * cols.length;
  const valores = letras <= 42 ? "con-valores" : holgado && letras <= 66 ? "con-valores-ancho" : "";
  return (
    <div className={`columnas ${valores}`} role="radiogroup" aria-labelledby={id} style={{ "--n": cols.length } as CSSProperties}>
      <h3 id={id}>{titulo}</h3>
      <p className="leido">El pico: {cols[mayor].nombre}, {cuantos(max, uno)}</p>
      <div className="columnas-barras">
        {cols.map((c, i) => (
          <label key={c.clave} className={i === mayor ? "mayor" : undefined}>
            <input type="radio" name={id} className="oculto" aria-label={`${mayuscula(c.nombre)}: ${cuantos(c.n, uno)}`} />
            <b aria-hidden="true">{num(c.n)}</b>
            <i style={{ "--parte": c.n / max } as CSSProperties} />
            <span className="leido" aria-hidden="true">{mayuscula(c.nombre)}: <b>{cuantos(c.n, uno)}</b></span>
          </label>
        ))}
      </div>
      <p className="eje" aria-hidden="true">{cols.map((c, i) => c.eje && <span key={c.clave} style={{ gridColumn: i + 1 }}>{c.eje}</span>)}</p>
    </div>
  );
}

function PorDia({ id, titulo, tramos, uno, holgado }: { id: string; titulo: string; tramos: Tramo[]; uno: string; holgado?: boolean }) {
  const semanas = tramos[0].desde !== tramos[0].hasta;
  const ultimo = tramos.length - 1;
  const cols = tramos.map((t, i) => ({
    clave: t.desde,
    n: t.n,
    nombre: semanas ? `del ${corta(t.desde)} al ${corta(t.hasta)}` : fecha(t.desde, { weekday: "long", day: "numeric", month: "long" }).replace(",", ""),
    eje: i === ultimo ? "hoy" : tramos.length === 7 ? fecha(t.desde, { weekday: "short" }) : i % (semanas ? 4 : 7) === 0 && ultimo - i > 1 ? corta(t.desde) : undefined,
  }));
  return <Columnas id={id} titulo={`${titulo} por ${semanas ? "semana" : "día"}`} cols={cols} uno={uno} holgado={holgado} />;
}

interface Fila { clave: string; nombre: string; n: number; otra?: string }
const Barra = ({ n, max }: { n: number; max: number }) => <i className="cuanto" style={{ width: `${(n / max) * 100}%` }} />;

/** Una cuenta por renglón, dibujada y escrita. `otra`: el título de una columna más. */
function Tabla({ titulo, de, que, otra, filas, max = filas[0].n }: { titulo: string; de: string; que: string; otra?: string; filas: Fila[]; max?: number }) {
  return (
    <table className="cuentas de-a-uno">
      <caption>{titulo}</caption>
      <thead><tr><th scope="col">{de}</th><td /><th scope="col" className={que.length > 8 ? "larga" : undefined}>{que}</th>{otra && <th scope="col">{otra}</th>}</tr></thead>
      <tbody>
        {filas.map((f) => (
          <tr key={f.clave}>
            <th scope="row">{f.nombre}</th>
            <td><Barra n={f.n} max={max} /></td>
            <td>{num(f.n)}</td>
            {otra && <td>{f.otra}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const Casos = ({ casos, ahora }: { casos: Caso[]; ahora: number }) => (
  <ul className="renglones casos">
    {casos.map((c) => (
      <Renglon
        key={`${c.cuando}${c.tipo}${c.donde}`} icono={TIPOS[c.tipo].icono} clase={c.tipo} titulo={TIPOS[c.tipo].nombre}
        // Si el envío está apagado para todos ya se dice una vez, más arriba
        detalle={<>{abreviar(c.donde)}<br />{mayuscula(entidad(c.entidad).a)}{(c.correo !== "apagado" || encendido()) && `, ${SALIDA[c.correo]}`}</>}
        valor={<>{antiguedad(ahora - c.cuando)}<small>{plural(c.vecinos, "vecino")}</small></>}
      />
    ))}
  </ul>
);

/** "unos 12 min", o "más de 25 min" si todavía no cruzó nadie de los que esperan. */
const demora = (t: string) => <b>{t.startsWith("+") ? "más de" : "unos"} {t.slice(1)} min</b>;

export default async function Metricas({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const pedido = Number((await searchParams).dias);
  const dias = PERIODOS.find((p) => p === pedido) ?? 30;
  const ahora = new Date().getTime();
  const desde = inicioDe(dias, ahora);
  const [r, e, cruces, foro] = await Promise.all([resumen(db, dias, ahora), estado(db, ahora), crucesDesde(db, desde), cuentasForo(db, desde)]);

  const enMapa = avisos(e.reportes).length;
  const enFila = e.puente.ida.enFila + e.puente.vuelta.enFila;
  const ida = tiempo(e.puente.ida, ahora);
  const vuelta = tiempo(e.puente.vuelta, ahora);
  const puente = (["ida", "vuelta"] as const).map((s) => ({ sentido: s, nombre: s === "ida" ? "A Foz" : "A Argentina", ...historial(s, cruces, horaDe) }));
  const franjas = puente[0].franjas.map((f, i) => ({ desde: f.desde, hasta: f.hasta, minutos: puente.map((p) => p.franjas[i].minutos) })).filter((f) => f.minutos.some((m) => m !== null));
  const masLarga = Math.max(...franjas.flatMap((f) => f.minutos.map((m) => m ?? 0)));
  const barrios = r.barrios.map((b) => ({ clave: b.id, nombre: b.nombre, n: b.n }));
  const suma = (que: "correos" | "reclamos") => r.entidades.reduce((s, x) => s + x[que], 0);
  const contra = (n: number, antes?: number) =>
    antes === undefined ? null : n === antes ? `Igual que los ${dias} días anteriores` : `${num(Math.abs(n - antes))} ${n > antes ? "más" : "menos"} que los ${dias} días anteriores`;

  return (
    <div className="columna ancha metricas">
      <Cabecera titulo="Métricas" volver="/mas" />
      <div className="entrada">
        <p>Lo que avisaron los vecinos y lo que se le mandó a cada entidad. Son cuentas de esta página, no datos oficiales.</p>
        <p>
          Ahora {enMapa ? <>hay <b>{plural(enMapa, "aviso")}</b></> : "no hay avisos"} en el mapa{enFila ? <> y <b>{plural(enFila, "persona")}</b> en la fila del puente.</> : ". Nadie avisó que está en la fila del puente."}{" "}
          {ida && vuelta ? <>Se tarda {demora(ida)} en cruzar a Foz y {demora(vuelta)} en volver.</>
            : ida ? <>Se tarda {demora(ida)} en cruzar a Foz. De la vuelta no hay datos.</>
            : vuelta ? <>Se tarda {demora(vuelta)} en volver de Foz. De la ida no hay datos.</>
            : "Cuánto se tarda en cruzar no lo sabemos: en la última media hora no avisó nadie."}
        </p>
      </div>
      <Solapas etiqueta="Período" actual={String(dias)} items={PERIODOS.map((p, i) => ({ clave: String(p), texto: `${i ? "" : "Últimos "}${p} días`, href: `/metricas?dias=${p}` }))} />

      <section className="parte">
        <h2>Problemas avisados</h2>
        <dl className="cifras">
          <Cifra nombre="avisos" valor={r.avisos} nota={contra(r.avisos, r.antes?.avisos)} />
          <Cifra nombre="resueltos" valor={r.resueltos} nota={contra(r.resueltos, r.antes?.resueltos)} />
          <Cifra nombre="tardaron, en promedio" valor={r.tardo === null ? null : medida(duracion(r.tardo))} nota="Desde el aviso hasta que dijeron que ya no está" />
          <Cifra nombre="votos de vecinos" valor={r.confirmaciones} nota="“Sigue” o “Ya no está”" />
        </dl>
        {r.avisos > 0 ? (
          <>
            <div className="par graficos" key={dias}>
              <PorDia id="avisos-por-dia" titulo="Avisos" tramos={r.barras} uno="aviso" holgado />
              {r.horas.some(Boolean) && (
                <Columnas
                  id="avisos-por-hora" titulo="A qué hora se avisa" uno="aviso"
                  cols={r.horas.map((n, h) => ({ clave: String(h), nombre: `de ${h} a ${h + 1} h`, n, eje: h === 23 ? "24 h" : h % 6 === 0 ? `${h} h` : undefined }))}
                />
              )}
            </div>
            <div className="par">
              <Tabla titulo="Por problema" de="Problema" que="Avisos" otra="Resuelto en" filas={r.tipos.map((t) => ({ clave: t.tipo, nombre: t.nombre, n: t.n, otra: t.tardo === null ? "sin datos" : duracion(t.tardo) }))} />
              <div>
                <Tabla titulo="Por barrio" de="Barrio" que="Avisos" filas={barrios.slice(0, BARRIOS)} />
                {barrios.length > BARRIOS && (
                  <details className="plegado">
                    <summary>{barrios.length === BARRIOS + 1 ? "Ver el que falta" : `Ver los otros ${barrios.length - BARRIOS}`}</summary>
                    <Tabla titulo="Los demás barrios" de="Barrio" que="Avisos" filas={barrios.slice(BARRIOS)} max={barrios[0].n} />
                  </details>
                )}
              </div>
            </div>
            <p className="nota">“Resuelto” quiere decir que los vecinos avisaron que ya no está. Los avisos que vencen solos no se cuentan ahí. El tiempo es un promedio.</p>
          </>
        ) : (
          <p className="vacio">Nadie avisó de nada en este período. Con los primeros avisos aparecen acá los gráficos por día, hora, problema y barrio.</p>
        )}
      </section>

      <section className="parte">
        <h2>Puente a Foz</h2>
        <div className="par">
          <div className="con-nota">
            <dl className="cifras">
              {puente.map((p) => <Cifra key={p.sentido} nombre={`lo habitual a${p.nombre.slice(1)}`} valor={p.minutos === null ? null : medida(duracion(p.minutos * MIN))} nota={p.cruces ? `Según ${cuantos(p.cruces, "cruce")}` : null} />)}
              <Cifra nombre="cruces avisados" valor={cruces.length} />
            </dl>
            <p className="nota">Sale de quienes tocan “Estoy en la fila” y “Ya crucé”. Cada horario se muestra cuando junta {MIN_FRANJA} cruces o más.</p>
          </div>
          {franjas.length > 0 && (
            <table className="cuentas por-hora">
              <caption>Cuánto se tarda, según la hora en que se llega a la fila</caption>
              <thead><tr><th scope="col">Hora</th>{puente.map((p) => <th key={p.sentido} scope="col">{p.nombre}</th>)}</tr></thead>
              <tbody>
                {franjas.map((f) => (
                  <tr key={f.desde}>
                    <th scope="row">{f.desde} a {f.hasta}</th>
                    {f.minutos.map((m, i) => <td key={i}>{m === null ? <small>sin datos</small> : <span><Barra n={m} max={masLarga} /><b>{duracion(m * MIN)}</b></span>}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="parte">
        <h2>Qué se le avisó a cada entidad</h2>
        <div className="par">
          <div className="con-nota">
            <dl className="cifras">
              <Cifra nombre="reclamos hechos desde acá" valor={suma("reclamos")} />
              <Cifra nombre="correos que mandó la página" valor={suma("correos")} />
            </dl>
            <p className="nota">
              Cuando {PARA_ESCRIBIR} vecinos confirman un problema, la página le escribe a quien le corresponde.{!encendido() && <strong> Por ahora ese envío está apagado.</strong>} Los
              reclamos se completan en <Link href="/reclamar">Hacer un reclamo</Link>: cuando la persona lo manda desde su correo o su WhatsApp, no sabemos si llegó a enviarlo.
            </p>
          </div>
          <table className="cuentas entidades">
            <caption className="oculto">Avisos, confirmados, resueltos y reclamos de cada entidad</caption>
            <thead><tr><td />{r.entidades.map((x) => <th key={x.id} scope="col">{entidad(x.id).nombre}</th>)}</tr></thead>
            <tbody>
              {([["avisos", "Avisos"], ["casos", "Confirmados", `por ${PARA_ESCRIBIR} o más`], ["resueltos", "Resueltos"], ["reclamos", "Reclamos", "hechos acá"]] as const).map(([que, nombre, nota]) => (
                <tr key={que}><th scope="row">{nombre}{nota && <small>{nota}</small>}</th>{r.entidades.map((x) => <td key={x.id}>{num(x[que])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        {r.ultimos.length > 0 && (
          <div>
            <h3>Últimos problemas confirmados</h3>
            <Casos casos={r.ultimos.slice(0, CASOS)} ahora={ahora} />
            {r.ultimos.length > CASOS && (
              <details className="plegado">
                <summary>{r.ultimos.length === CASOS + 1 ? "Ver el que falta" : `Ver los otros ${r.ultimos.length - CASOS}`}</summary>
                <Casos casos={r.ultimos.slice(CASOS)} ahora={ahora} />
              </details>
            )}
          </div>
        )}
      </section>

      <div className="par partes">
        <section className="parte">
          <h2>Foro</h2>
          <dl className="cifras">
            <Cifra nombre="publicaciones" valor={foro.publicaciones} />
            <Cifra nombre="respuestas" valor={foro.respuestas} />
            <Cifra nombre="mascotas y objetos que aparecieron" valor={foro.aparecieron} />
          </dl>
          {foro.temas.length > 0 && <Tabla titulo="Por tema" de="Tema" que="Publicaciones" filas={foro.temas.map((t) => ({ clave: t.tema, nombre: TEMAS[t.tema].nombre, n: t.n }))} />}
        </section>

        <section className="parte">
          <h2>Uso de la página</h2>
          <dl className="cifras">
            <Cifra nombre="visitas" valor={r.visitas.total} nota={contra(r.visitas.total, r.antes?.visitas)} />
            <Cifra nombre="con la app instalada" valor={r.visitas.instalada} />
          </dl>
          {r.visitas.total > 0 && <PorDia key={dias} id="visitas-por-dia" titulo="Visitas" tramos={r.visitas.barras} uno="visita" />}
          <p className="nota">Se cuenta una por día por cada teléfono o computadora, sin guardar de quién es.</p>
        </section>
      </div>
    </div>
  );
}
