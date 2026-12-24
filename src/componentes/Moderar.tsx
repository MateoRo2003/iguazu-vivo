"use client";

import { useCallback, useEffect, useState } from "react";
import { pedir, textoError } from "@/lib/cliente";
import { urlFoto, type EnCola, type Ref } from "@/lib/temas";
import { mostrar } from "@/lib/telefono";
import { duracion, plural } from "@/lib/textos";

interface Datos {
  cola: EnCola[];
  bloqueados: { id: string; autor: string; cuando: number }[];
}

const DECISIONES = [
  { accion: "aprobar", texto: "Publicar", clase: "btn-principal" },
  { accion: "borrar", texto: "Borrar", clase: "btn-borde" },
  { accion: "bloquear", texto: "Borrar y bloquear", clase: "btn-borde" },
] as const;

export function Moderar() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  /** Lo que no se puede deshacer pide un segundo toque. */
  const [seguro, setSeguro] = useState<string | null>(null);

  const pedirCola = useCallback((cuerpo: object) => pedir<Datos>("moderar", cuerpo).then(
    (d) => {
      setDatos(d);
      setAhora(Date.now());
      setError(null);
    },
    (e) => setError(textoError(e)),
  ), []);
  useEffect(() => void pedirCola({ accion: "ver" }), [pedirCola]);

  async function hacer(cuerpo: object) {
    setOcupado(true);
    setSeguro(null);
    await pedirCola(cuerpo);
    setOcupado(false);
  }
  function decidir(accion: string, ref: Ref) {
    const clave = `${accion}|${ref}`;
    if (accion !== "aprobar" && seguro !== clave) return setSeguro(clave);
    void hacer({ accion, ref });
  }

  return (
    <div className="columna">
      <h1>Moderar el foro</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!datos ? (
        !error && <p className="nota">Cargando…</p>
      ) : (
        <>
          {!datos.cola.length && <p className="vacio">No hay nada por revisar.</p>}
          <ul className="posts">
            {datos.cola.map((x) => (
              <li key={x.ref} className="post">
                <small>{x.ref.startsWith("p:") ? "Publicación" : "Respuesta"} · {x.motivo === "oculto" ? `oculta por ${plural(x.denuncias, "denuncia")}` : "espera revisión"}</small>
                {x.titulo && <strong>{x.titulo}</strong>}
                {x.lugar && <p className="nota">Sobre: {x.lugar}</p>}
                <p className="cuerpo">{x.texto}</p>
                {x.telefono && <p className="nota">Teléfono: {mostrar(x.telefono)}</p>}
                {x.fotos > 0 && (
                  <div className="fotos">
                    {Array.from({ length: x.fotos }, (_, i) => (
                      // eslint-disable-next-line @next/next/no-img-element -- la foto ya viene achicada
                      <img key={i} src={urlFoto(x.ref.split(":")[1], i)} alt={`Foto ${i + 1} de ${x.fotos}`} />
                    ))}
                  </div>
                )}
                <p className="pie"><b>{x.autor}</b> · hace {duracion(ahora - x.creado)}</p>
                <div className="botones">
                  {DECISIONES.map((d) => (
                    <button key={d.accion} className={`btn ${d.clase}`} disabled={ocupado} onClick={() => decidir(d.accion, x.ref)}>
                      {seguro === `${d.accion}|${x.ref}` ? "¿Seguro? Tocá de nuevo" : d.texto}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          {datos.bloqueados.length > 0 && (
            <>
              <h2>Cuentas bloqueadas</h2>
              <ul className="posts">
                {datos.bloqueados.map((b) => (
                  <li key={b.id} className="post">
                    <p>Escribía como <b>{b.autor}</b>. Bloqueada hace {duracion(ahora - b.cuando)}.</p>
                    <button className="btn btn-borde" disabled={ocupado} onClick={() => hacer({ accion: "desbloquear", id: b.id })}>Desbloquear</button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
