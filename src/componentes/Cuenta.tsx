"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { pedir, textoError, useAhora, useYo } from "@/lib/cliente";
import { LARGO, refPost, type Hilo, type Publicacion, type Yo } from "@/lib/temas";
import { Fila } from "./ForoLista";
import { RenglonesCargando } from "./Menu";
import { EsperarCuenta, guardarApodo, PedirEntrar } from "./Sesion";

function FormApodo({ actual, onListo }: { actual: string | null; onListo(): void }) {
  const [apodo, setApodo] = useState(actual ?? "");
  const [aviso, setAviso] = useState<{ texto: string; mal: boolean } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const igual = apodo.trim() === (actual ?? "");

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (igual || guardando) return;
    setGuardando(true);
    try {
      await guardarApodo(apodo);
      setAviso({ texto: actual ? "Listo. Lo que ya escribiste sigue con el apodo de antes." : "Listo, ya lo podés usar en el foro.", mal: false });
      onListo();
    } catch (x) {
      setAviso({ texto: textoError(x), mal: true });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="campo" noValidate onSubmit={guardar}>
      <label htmlFor="apodo">Tu apodo</label>
      <div className="fila-campo">
        <input id="apodo" value={apodo} maxLength={LARGO.apodoMax} autoComplete="off" spellCheck={false} aria-invalid={aviso?.mal ?? false} aria-describedby="apodo-nota" onChange={(e) => { setApodo(e.target.value); setAviso(null); }} />
        <button className="btn btn-borde" disabled={guardando || igual}>{guardando ? "Guardando…" : "Guardar"}</button>
      </div>
      <p id="apodo-nota" className={aviso?.mal ? "error" : "nota"} role="status">{aviso?.texto ?? "Es lo que ven los demás. No pongas tu nombre real si no querés que te reconozcan."}</p>
    </form>
  );
}

const ULTIMAS = 10;

/** Lo que publicó, para encontrarlo aunque todavía esté en revisión: en la lista del foro no aparece hasta que se aprueba. */
function Tuyas({ yo }: { yo: Yo }) {
  const ahora = useAhora();
  const [posts, setPosts] = useState<Publicacion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ids = yo.mios.filter((r) => r.startsWith("p:")).slice(0, ULTIMAS).map((r) => r.slice(2)).join();

  const cargar = useCallback(() => {
    // La que ya no está se saltea. Si lo que falla es la conexión, se dice
    const una = (id: string) => pedir<Hilo>(`foro/${id}`).then((h) => h.post, (e) => {
      if (textoError(e).startsWith("Esa publicación")) return null;
      throw e;
    });
    return Promise.all(ids.split(",").map(una)).then((l) => setPosts(l.filter((p) => p !== null)), (e) => setError(textoError(e)));
  }, [ids]);
  useEffect(() => void (ids && cargar()), [ids, cargar]);

  if (!ids || posts?.length === 0) return null;
  return (
    <section className="grupo lista-foro">
      <h2>Lo último que publicaste</h2>
      {error ? <div className="fallo"><p className="error" role="alert">{error}</p><button className="btn btn-borde chico" onClick={() => { setError(null); void cargar(); }}>Probar de nuevo</button></div>
        : posts ? <ul className="renglones">{posts.map((p) => <Fila key={p.id} p={p} ahora={ahora} mezclado enRevision={yo.enRevision.includes(refPost(p.id))} />)}</ul>
        : <RenglonesCargando n={3} />}
    </section>
  );
}

export function Cuenta() {
  const [yo, refrescar] = useYo();
  if (!yo) return <EsperarCuenta n={3} refrescar={refrescar} />;
  if (!yo.entro) return <PedirEntrar volver="/mas/cuenta" para="escribir en el foro" />;
  return (
    <>
      <FormApodo actual={yo.apodo} onListo={refrescar} />
      <Tuyas yo={yo} />
      <section className="grupo con-google">
        <h2>Tu cuenta de Google</h2>
        <p>Se usa solo para escribir en el foro. Los demás no ven tu nombre, tu foto ni tu correo. <Link className="junto" href="/privacidad#foro">Qué se guarda</Link></p>
        <button className="btn btn-borde" onClick={() => signOut({ callbackUrl: "/" })}>Salir de mi cuenta</button>
      </section>
    </>
  );
}
