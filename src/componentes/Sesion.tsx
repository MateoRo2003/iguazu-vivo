"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { pedir, textoError, useYo } from "@/lib/cliente";
import { LARGO, type Yo } from "@/lib/temas";
import { Renglon, RenglonesCargando } from "./Menu";

export const BotonGoogle = ({ destino }: { destino: string }) => (
  <button className="btn btn-principal" onClick={() => signIn("google", { callbackUrl: destino })}>Entrar con Google</button>
);

/** Después de entrar se vuelve a donde se estaba. */
export const paraEntrar = (volver: string) => `/entrar?callbackUrl=${encodeURIComponent(volver)}`;

export const PedirEntrar = ({ volver, para }: { volver: string; para: string }) => (
  <div className="pedir-entrar">
    <p>Para leer no hace falta cuenta. Para {para} tenés que entrar con Google. Los demás no ven tu nombre ni tu correo.</p>
    <Link className="btn btn-principal" href={paraEntrar(volver)}>Entrar</Link>
  </div>
);

/** Mientras no se sabe quién es. Si no hay señal, `useYo` no avisa: a los 8 segundos se ofrece probar de nuevo. */
export function EsperarCuenta({ n, refrescar }: { n: number; refrescar(): Promise<void> }) {
  const [vez, setVez] = useState(0);
  const [tarda, setTarda] = useState(false);
  useEffect(() => {
    const reloj = setTimeout(() => setTarda(true), 8000);
    return () => clearTimeout(reloj);
  }, [vez]);
  if (!tarda) return <RenglonesCargando n={n} />;
  return (
    <div className="fallo">
      <p role="alert">No pudimos cargar tu cuenta. Fijate si tenés conexión.</p>
      <button className="btn btn-borde" onClick={() => { setTarda(false); setVez(vez + 1); void refrescar(); }}>Probar de nuevo</button>
    </div>
  );
}

const SE_PUEDE = /^[\p{L}\p{N}_. -]+$/u;

/** Si no se puede, tira un Error con un texto que se puede mostrar. */
export async function guardarApodo(escrito: string) {
  const apodo = escrito.trim();
  if (apodo.length < LARGO.apodoMin) throw new Error(`El apodo tiene que tener ${LARGO.apodoMin} letras o más.`);
  if (!SE_PUEDE.test(apodo)) throw new Error("En el apodo van solo letras, números, espacios, puntos y guiones.");
  await pedir("foro", { accion: "apodo", apodo });
}

/** Con qué nombre sale lo que se escribe. Si el apodo es nuevo se guarda solo, al mandar. */
export function useFirma(yo: Yo | null, refrescar: () => Promise<void>) {
  const [anonimo, setAnonimo] = useState(true);
  const [apodo, setApodo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const falta = !anonimo && !yo?.apodo;

  /** Hay que llamarla antes de mandar. Falso si no se pudo: el motivo queda al lado del campo. */
  async function firmar(): Promise<boolean> {
    if (!falta) return true;
    try {
      await guardarApodo(apodo);
      await refrescar();
      return true;
    } catch (e) {
      setError(textoError(e));
      document.getElementById("apodo")?.focus();
      return false;
    }
  }
  return {
    anonimo, falta, apodo, error, firmar,
    elegir: (a: boolean) => { setAnonimo(a); setError(null); },
    escribir: (a: string) => { setApodo(a); setError(null); },
  };
}

/** `corta`: en un renglón, para responder. */
export function Firma({ yo, firma, corta }: { yo: Yo; firma: ReturnType<typeof useFirma>; corta?: boolean }) {
  const opcion = corta ? undefined : "opcion";
  return (
    <>
      <fieldset className={corta ? "firma-corta" : undefined}>
        <legend className={corta ? "oculto" : undefined}>¿Con qué nombre sale?</legend>
        <div className={corta ? undefined : "opciones"}>
          <label className={opcion}><input type="radio" name="firma" checked={firma.anonimo} onChange={() => firma.elegir(true)} /> Anónimo</label>
          <label className={opcion}><input type="radio" name="firma" checked={!firma.anonimo} onChange={() => firma.elegir(false)} /> <span>{yo.apodo ?? "Con un apodo"}</span></label>
        </div>
      </fieldset>
      {firma.falta && (
        <div className="campo campo-apodo">
          <label htmlFor="apodo" className={corta ? "oculto" : undefined}>Tu apodo</label>
          <input id="apodo" placeholder={corta ? "Tu apodo" : undefined} value={firma.apodo} maxLength={LARGO.apodoMax} autoComplete="off" spellCheck={false} aria-invalid={Boolean(firma.error)} aria-describedby="apodo-nota" onChange={(e) => firma.escribir(e.target.value)} />
          <p id="apodo-nota" className={firma.error ? "error" : "nota"} role={firma.error ? "alert" : undefined}>{firma.error ?? (corta ? "Lo ven los demás. Mejor que no sea tu nombre real." : "Es lo que ven los demás, y te queda para la próxima. No pongas tu nombre real si no querés que te reconozcan.")}</p>
        </div>
      )}
    </>
  );
}

/** La cuenta del foro, en el menú “Más”. */
export function CuentaEnMenu() {
  const [yo] = useYo();
  return (
    <>
      {yo?.admin && <Renglon icono="listo" titulo="Administrar" detalle={`${yo.cola} del foro por revisar, ${yo.buzon ?? 0} sugerencias`} href="/moderar" />}
      {yo?.entro ? <Renglon icono="persona" titulo={yo.apodo ?? "Elegí tu apodo"} detalle="Tu cuenta del foro" href="/mas/cuenta" />
        : <Renglon icono="persona" titulo="Entrar con Google" detalle="Solo hace falta para escribir en el foro" href="/entrar?callbackUrl=%2Fmas" />}
    </>
  );
}
