"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Resultado } from "@/lib/buscar";
import { pedir, textoError, useYo } from "@/lib/cliente";
import type { Punto } from "@/lib/geo";
import { claseDe, clasesDe, datosTema, LARGO, LISTA_TEMAS, TEMAS, type Tema } from "@/lib/temas";
import { normalizar } from "@/lib/telefono";
import { mayuscula } from "@/lib/textos";
import { Buscador } from "./Buscador";
import { CabeceraForo, comoTema, envejecer, Reglas } from "./Foro";
import { ElegirFotos } from "./Fotos";
import { Icono } from "./Icono";
import { Renglon, RenglonesCargando } from "./Menu";
import { EsperarCuenta, Firma, PedirEntrar, useFirma } from "./Sesion";

interface Lugar {
  en: Punto | { barrio: string };
  nombre: string;
  /** Con qué nombre lo van a ver los demás, si no es el que se eligió. */
  sale?: string | null;
}

/** Cómo lo va a nombrar el servidor: la cuadra, no el punto exacto. null si queda fuera de Iguazú. */
async function comoSale(punto: Punto): Promise<string | null> {
  const [c, b] = await Promise.all([import("@/lib/calles"), import("@/lib/barrios")]);
  if (!c.enIguazu(punto)) return null;
  const cuadra = c.cuadraDe(punto);
  const barrio = b.barrioDe(punto);
  return mayuscula((cuadra && c.nombreCuadra(cuadra)) ?? (barrio ? b.conBarrio(barrio) : "Un lugar del mapa"));
}

/** La calle que viene elegida desde el mapa (?en=lat,lng). */
function useLugar(en: string | null) {
  const [lugar, setLugar] = useState<Lugar | null>(null);
  useEffect(() => {
    const [lat, lng] = (en ?? "").split(",").map(Number);
    if (!en || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    void comoSale({ lat, lng }).then((nombre) => nombre && setLugar({ en: { lat, lng }, nombre }), () => {});
  }, [en]);
  return [lugar, setLugar] as const;
}

/** Debajo del nombre del tema, donde lo de TEMAS repite el nombre o no entra en un renglón. */
const DE_QUE: Partial<Record<Tema, string>> = { mascotas: "Perdidas y encontradas", objetos: "Documentos, llaves y celulares", trabajo: "Puestos, changas y oficios" };

/** Qué quiere decir cada opción, para no equivocarse de lado. */
const OPCIONES: Record<string, string> = {
  perdida: "La buscás",
  encontrada: "Buscás al dueño",
  perdido: "Lo buscás",
  encontrado: "Buscás al dueño",
  ofrezco: "Necesitás a alguien",
  busco: "Contás qué sabés hacer",
  oficio: "Albañil, electricista, costurera y más",
};

/** Ayudas para escribir, según lo que se eligió: la clase o, si no tiene, el tema. */
const GUIAS: Record<string, { titulo: string; texto: string; nota?: string }> = {
  ofrezco: { titulo: "Busco ayudante de cocina", texto: "Qué hay que hacer, días y horarios, y cuánto se paga.", nota: "Decí para quién es el trabajo y si es fijo o por el día." },
  busco: { titulo: "Busco trabajo de limpieza", texto: "Qué sabés hacer, tu experiencia y en qué horarios podés.", nota: "No pongas tu dirección ni tu DNI." },
  oficio: { titulo: "Electricista matriculado", texto: "Qué trabajos hacés, en qué zonas y en qué horarios.", nota: "Podés sumar fotos de trabajos tuyos." },
  perdida: { titulo: "Perrita marrón con collar rojo", texto: "Cómo es, si responde a un nombre, y cuándo y dónde la vieron por última vez." },
  encontrada: { titulo: "Encontré un gato gris", texto: "Cómo es y dónde está ahora. Guardate una seña sin contar, para saber quién es el dueño." },
  perdido: { titulo: "Perdí un llavero con tres llaves", texto: "Qué es, y cuándo y dónde lo perdiste.", nota: "Si es un documento, no pongas el número." },
  encontrado: { titulo: "Encontré una billetera", texto: "Qué es y dónde lo encontraste. Guardate un detalle sin contar, para saber quién es el dueño.", nota: "Si es un documento, alcanza con el nombre de pila. No pongas el número ni una foto donde se lea." },
  puente: { titulo: "¿Cómo está la fila para volver?", texto: "Para qué lado, a qué hora y qué necesitás saber." },
  servicios: { titulo: "Sin agua desde la mañana", texto: "Desde cuándo, en qué cuadras y si ya hiciste el reclamo." },
  transito: { titulo: "Calle cortada por una obra", texto: "Qué pasa, desde cuándo y por dónde conviene ir." },
  preguntas: { titulo: "¿Qué día pasa la basura?", texto: "Los datos que ayuden a que te respondan." },
  avisos: { titulo: "Reunión de vecinos el sábado", texto: "Qué es, cuándo y dónde." },
};

/** El teléfono puede cerrar la página al abrir la cámara: lo escrito se recupera, si es del mismo tema. */
const BORRADOR = "foro-borrador";
interface Borrador { titulo: string; texto: string; telefono: string }
const VACIO: Borrador = { titulo: "", texto: "", telefono: "" };
function borrador(tema: Tema | null): Borrador {
  try {
    const { tema: de, ...b } = JSON.parse(sessionStorage.getItem(BORRADOR)!);
    return de === tema ? { ...VACIO, ...b } : VACIO;
  } catch {
    return VACIO;
  }
}
function guardar(b: (Borrador & { tema: Tema }) | null) {
  try {
    if (b) sessionStorage.setItem(BORRADOR, JSON.stringify(b));
    else sessionStorage.removeItem(BORRADOR);
  } catch {
    // Sin lugar o en privado: se sigue sin borrador
  }
}

/** Lo que se puede dejar vacío se dice más bajo que la pregunta. */
function Pregunta({ children: texto }: { children: string }) {
  const [antes, opcional] = texto.split(/ (?=\()/);
  return <>{antes}{opcional && <small> {opcional}</small>}</>;
}

const SOLO_LUGARES: Resultado["tipo"][] = ["calle", "esquina", "barrio"];

function ElegirLugar({ pregunta, lugar, onCambio }: { pregunta: string; lugar: Lugar | null; onCambio(l: Lugar | null): void }) {
  return (
    <fieldset>
      <legend><Pregunta>{pregunta}</Pregunta></legend>
      {lugar ? (
        <div className="lugar-elegido">
          <Icono n="lugar" />
          <p><strong>{lugar.nombre}</strong><small>{"barrio" in lugar.en ? "Se ve en el mapa, en el medio del barrio." : lugar.sale && lugar.sale !== lugar.nombre ? `Los demás van a ver la cuadra: ${lugar.sale}.` : "Los demás ven la cuadra, no el punto exacto."}</small></p>
          <button type="button" className="cuadrado" aria-label="Quitar el lugar" onClick={() => onCambio(null)}><Icono n="cerrar" /></button>
        </div>
      ) : (
        <Buscador
          etiqueta="Buscar calle, esquina o barrio" solo={SOLO_LUGARES}
          onElegir={(r) => {
            // De una calle entera hace falta saber qué parte: se pasa a sus esquinas
            if (r.tipo === "calle") return `${r.nombre} y `;
            if (r.tipo === "esquina") void comoSale(r.punto).catch(() => null).then((sale) => onCambio({ en: r.punto, nombre: r.nombre, sale }));
            if (r.tipo === "barrio") onCambio({ en: { barrio: r.id }, nombre: r.nombre });
          }}
        />
      )}
    </fieldset>
  );
}

type Errores = Partial<Record<keyof Borrador, string>>;

/** Lo que se ve antes de saber en qué paso está. */
export const NuevoCargando = () => (
  <div className="columna nuevo">
    <CabeceraForo volver="/foro" titulo={<h1>Escribir en el foro</h1>} />
    <RenglonesCargando n={8} />
  </div>
);

/** El paso queda anotado en el historial, para poder sacarlo al publicar. */
const DESDE_TEMAS = { desdeTemas: true };
const pasoAnterior = () => (window.history.state?.desdeTemas ? DESDE_TEMAS : {});

/** Que la flecha, desde lo recién publicado, vuelva al foro y no al primer paso de este formulario. */
const sacarPaso = () => new Promise<void>((listo) => {
  if (!window.history.state?.desdeTemas) return listo();
  window.addEventListener("popstate", () => listo(), { once: true });
  setTimeout(listo, 600); // por si el navegador no avisa
  window.history.back();
});

/** Primero de qué se trata, y recién después lo que corresponde a ese tema. El paso va en la dirección: la flecha y el botón de atrás vuelven al anterior. */
export function Nuevo() {
  const router = useRouter();
  const q = useSearchParams();
  const tema = comoTema(q.get("tema"));
  const [yo, refrescar] = useYo();
  const firma = useFirma(yo, refrescar);
  const [escrito, setEscrito] = useState(() => borrador(tema));
  const [fotos, setFotos] = useState<string[]>([]);
  const [lugar, setLugar] = useLugar(q.get("en"));
  const [errores, setErrores] = useState<Errores>({});
  const [error, setError] = useState<string | null>(null);
  const [mandando, setMandando] = useState(false);
  const [publicada, setPublicada] = useState(false);
  const [porTemas, setPorTemas] = useState(false);
  const arriba = useRef<HTMLHeadingElement>(null);
  const anterior = useRef(tema);

  // Cada paso empieza desde arriba
  useEffect(() => {
    if (anterior.current === tema) return;
    anterior.current = tema;
    window.scrollTo(0, 0);
    arriba.current?.focus();
  }, [tema]);

  // El error empuja el botón hacia abajo: que se vean los dos
  const pie = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) pie.current?.scrollIntoView({ block: "nearest" });
  }, [error]);

  const clases = tema && clasesDe(tema);
  const claseElegida = tema && claseDe(tema, q.get("clase")) ? q.get("clase") : null;
  const guia = tema && GUIAS[claseElegida ?? tema];

  const conParametros = (cambios: Record<string, string>) => `?${new URLSearchParams({ ...Object.fromEntries(q), ...cambios })}`;
  function elegirTema(t: Tema) {
    setErrores({});
    setError(null);
    setPorTemas(true);
    window.history.pushState({ ...DESDE_TEMAS }, "", conParametros({ tema: t }));
  }
  /** Quien viene de la lista de un tema ya lo trae puesto, y puede ser sobre otra cosa. */
  function cambiarTema() {
    if (window.history.state?.desdeTemas) return window.history.back();
    const p = new URLSearchParams(q);
    p.delete("tema");
    p.delete("clase");
    window.history.replaceState({}, "", `/foro/nuevo${p.size ? `?${p}` : ""}`);
  }
  // En la dirección, para que una recarga no la pierda
  const elegirClase = (clase: string) => window.history.replaceState({ ...pasoAnterior() }, "", conParametros({ clase }));
  function escribir(campo: keyof Borrador, valor: string) {
    const nuevo = { ...escrito, [campo]: valor };
    setEscrito(nuevo);
    setErrores({ ...errores, [campo]: undefined });
    guardar({ ...nuevo, tema: tema! });
  }

  async function publicar(e: React.FormEvent) {
    e.preventDefault();
    if (!tema || mandando) return;
    const pideTelefono = datosTema(tema).telefono;
    const mal: Errores = {
      ...(escrito.titulo.trim().length < 5 && { titulo: "Falta el título, de 5 letras o más." }),
      ...(!escrito.texto.trim() && { texto: "Falta contar un poco más." }),
      ...(pideTelefono && escrito.telefono.trim() && !normalizar(escrito.telefono) && { telefono: "No parece completo. Escribilo con la característica, por ejemplo 3757 123456." }),
    };
    setErrores(mal);
    setError(null);
    const primero = (["titulo", "texto", "telefono"] as const).find((c) => mal[c]);
    if (primero) return document.getElementById(primero)?.focus();
    setMandando(true);
    try {
      if (!(await firma.firmar())) return setMandando(false);
      const { id } = await pedir<{ id: string }>("foro", {
        accion: "publicar", tema, titulo: escrito.titulo, texto: escrito.texto, anonimo: firma.anonimo,
        ...(claseElegida && { clase: claseElegida }),
        ...(lugar && { en: lugar.en }),
        ...(pideTelefono && escrito.telefono.trim() && { telefono: escrito.telefono }),
        ...(fotos.length && { fotos: fotos.map((f) => f.slice(f.indexOf(",") + 1)) }),
      });
      guardar(null);
      envejecer();
      setPublicada(true);
      await sacarPaso();
      router.replace(`/foro/${id}`);
    } catch (x) {
      setError(textoError(x));
      setMandando(false);
    }
  }

  const titulo = !yo?.entro ? "Escribir en el foro" : tema ? TEMAS[tema].nombre : "¿De qué se trata?";
  const marco = (adentro: React.ReactNode) => (
    <div className="columna nuevo">
      <CabeceraForo volver="/foro" titulo={<h1 ref={arriba} tabIndex={-1}>{titulo}</h1>} />
      {adentro}
    </div>
  );

  if (publicada) return marco(<p role="status">Publicada. Abriendo…</p>);
  if (!yo) return marco(<EsperarCuenta n={8} refrescar={refrescar} />);
  if (!yo.entro) return marco(<PedirEntrar volver={`/foro/nuevo${q.size ? `?${q}` : ""}`} para="escribir" />);
  if (yo.bloqueado) return marco(<p>Tu cuenta está bloqueada en el foro. Si creés que es un error, escribinos desde <Link href="/contacto">Contacto</Link>.</p>);
  if (!tema)
    return marco(
      <>
        {lugar && <p>Vas a escribir sobre <b>{lugar.nombre}</b>.</p>}
        <ul className="renglones">
          {LISTA_TEMAS.map((t) => <Renglon key={t} icono={TEMAS[t].icono} titulo={TEMAS[t].nombre} detalle={DE_QUE[t] ?? TEMAS[t].ayuda} onClick={() => elegirTema(t)} />)}
        </ul>
      </>,
    );

  const describe = (c: keyof Borrador, ayuda?: string) => ({ "aria-invalid": Boolean(errores[c]), "aria-describedby": [ayuda, errores[c] && `${c}-error`].filter(Boolean).join(" ") || undefined });
  const mal = (c: keyof Borrador) => errores[c] && <p id={`${c}-error`} className="error">{errores[c]}</p>;
  const partesFotos = <ElegirFotos fotos={fotos} onCambio={setFotos} />;
  return marco(
    <form className="formulario" noValidate onSubmit={publicar}>
      {!porTemas && <p className="nota otra-cosa">¿Es sobre otra cosa? <button type="button" className="enlace" onClick={cambiarTema}>Cambiar el tema</button></p>}
      {clases && (
        <fieldset>
          <legend>{datosTema(tema).pregunta}</legend>
          <div className={`opciones ${Object.keys(clases).length > 2 ? "de-a-una" : ""}`}>
            {Object.entries(clases).map(([c, { nombre }]) => (
              <label key={c} className="opcion">
                <input type="radio" name="clase" checked={claseElegida === c} onChange={() => elegirClase(c)} />
                <span>{nombre}<small>{OPCIONES[c]}</small></span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {(!clases || claseElegida) && (
        <>
          {/* A una mascota se la reconoce por la foto */}
          {tema === "mascotas" && partesFotos}
          <div className="campo">
            <label htmlFor="titulo">Título</label>
            <input
              id="titulo" required maxLength={LARGO.titulo} enterKeyHint="next" autoComplete="off" value={escrito.titulo} placeholder={`Ej.: ${guia!.titulo}`} {...describe("titulo")}
              onChange={(e) => escribir("titulo", e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                document.getElementById("texto")?.focus();
              }}
            />
            {mal("titulo")}
          </div>
          <div className="campo">
            <label htmlFor="texto">Contá un poco más</label>
            <p id="texto-ayuda" className="nota">{guia!.texto}</p>
            <div className="crece" data-texto={escrito.texto}>
              <textarea id="texto" required rows={5} maxLength={LARGO.texto} value={escrito.texto} {...describe("texto", "texto-ayuda texto-nota")} onChange={(e) => escribir("texto", e.target.value)} />
            </div>
            {mal("texto")}
            {LARGO.texto - escrito.texto.length < 100 && <p className="nota">Quedan {LARGO.texto - escrito.texto.length} letras</p>}
            {clases && <p id="texto-nota" className="nota">{guia!.nota} {tema === "trabajo" ? "El teléfono va abajo, no en el texto." : "Te van a responder acá mismo. Si ponés un teléfono, un moderador lo mira antes de que salga."}</p>}
          </div>
          {tema !== "mascotas" && partesFotos}
          <ElegirLugar pregunta={datosTema(tema).donde ?? "¿Es sobre un lugar? (si querés)"} lugar={lugar} onCambio={setLugar} />
          {datosTema(tema).telefono && (
            <div className="campo">
              <label htmlFor="telefono"><Pregunta>Tu teléfono o WhatsApp (si querés)</Pregunta></label>
              <input id="telefono" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={escrito.telefono} placeholder="Ej.: 3757 123456" {...describe("telefono", "telefono-nota")} onChange={(e) => escribir("telefono", e.target.value)} />
              {mal("telefono")}
              <p id="telefono-nota" className="nota">Poné solo el tuyo. Lo ven los que entraron con su cuenta, y a los 60 días se borra solo.</p>
            </div>
          )}
          <Firma yo={yo} firma={firma} />
          <Reglas />
          <div className="publicar" ref={pie}>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn btn-principal" aria-disabled={mandando}>{mandando ? "Publicando…" : "Publicar"}</button>
            {mandando && fotos.length > 0 && <p className="nota" role="status">Se están subiendo las fotos. Puede tardar un poco.</p>}
          </div>
        </>
      )}
    </form>,
  );
}
