"use client";

import Link from "next/link";
import { signIn, signOut } from "next-auth/react";
import { useState } from "react";
import { pedir, textoError, useYo } from "@/lib/cliente";
import { DEMO } from "@/lib/modo";
import { LARGO, type Yo } from "@/lib/temas";
import { Grupo, Renglon } from "./Menu";

export const BotonGoogle = ({ destino }: { destino: string }) => (
  <button className="btn btn-principal" onClick={() => signIn("google", { callbackUrl: destino })}>Entrar con Google</button>
);

export const PedirEntrar = ({ volver, para }: { volver: string; para: string }) => DEMO ? <p className="caja">Es una demostración: acá el foro es solo para leer.</p> : (
  <p className="caja">
    Para leer no hace falta cuenta. Para {para} tenés que entrar con Google. Los demás no ven tu nombre ni tu correo.{" "}
    <Link href={`/entrar?callbackUrl=${encodeURIComponent(volver)}`}>Entrar</Link>
  </p>
);

export function FormApodo({ actual, onListo }: { actual: string | null; onListo(): void }) {
  const [apodo, setApodo] = useState(actual ?? "");
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="campo">
      <label htmlFor="apodo">Tu apodo</label>
      <div className="fila-campo">
        <input id="apodo" value={apodo} minLength={LARGO.apodoMin} maxLength={LARGO.apodoMax} autoComplete="off" onChange={(e) => setApodo(e.target.value)} />
        <button
          type="button" className="btn btn-borde" disabled={apodo.trim().length < LARGO.apodoMin || apodo.trim() === actual}
          onClick={() => pedir("foro", { accion: "apodo", apodo }).then(() => { setError(null); onListo(); }, (e) => setError(textoError(e)))}
        >Guardar</button>
      </div>
      <p className="nota">Es lo que ven los demás. No pongas tu nombre real si no querés que te reconozcan.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

/** Con qué nombre sale lo que se escribe. */
export function Firma({ yo, anonimo, onCambio, onApodo }: { yo: Yo; anonimo: boolean; onCambio(a: boolean): void; onApodo(): void }) {
  return (
    <fieldset className="firma">
      <legend>¿Cómo querés aparecer?</legend>
      <label><input type="radio" name="firma" checked={anonimo} onChange={() => onCambio(true)} /> Anónimo</label>
      <label><input type="radio" name="firma" checked={!anonimo} onChange={() => onCambio(false)} /> {yo.apodo ? `Como ${yo.apodo}` : "Con un apodo"}</label>
      {!anonimo && !yo.apodo && <FormApodo actual={null} onListo={onApodo} />}
    </fieldset>
  );
}

/** La cuenta del foro, en el menú “Más”. */
export function CuentaEnMenu() {
  const [yo] = useYo();
  return (
    <Grupo titulo="Tu cuenta del foro">
      {!yo ? <Renglon icono="persona" titulo="Cargando…" />
        : yo.entro ? <Renglon icono="persona" titulo={yo.apodo ?? "Elegí tu apodo"} detalle="Cambiar el apodo o salir" href="/mas/cuenta" />
        : DEMO ? <Renglon icono="persona" titulo="Sin cuenta" detalle="En la demostración, el foro es solo para leer" />
        : <Renglon icono="persona" titulo="Entrar con Google" detalle="Solo para escribir en el foro" href="/entrar?callbackUrl=%2Fmas" />}
      {yo?.admin && <Renglon icono="listo" titulo="Administrar" detalle={`${yo.cola} del foro por revisar, ${yo.buzon ?? 0} sugerencias`} href="/moderar" />}
    </Grupo>
  );
}

export function Cuenta() {
  const [yo, refrescar] = useYo();
  if (!yo) return <p className="nota">Cargando…</p>;
  if (!yo.entro) return <PedirEntrar volver="/mas/cuenta" para="escribir en el foro" />;
  return (
    <>
      <FormApodo key={yo.apodo} actual={yo.apodo} onListo={refrescar} />
      <button className="btn btn-borde" onClick={() => signOut({ callbackUrl: "/" })}>Salir de mi cuenta</button>
    </>
  );
}
