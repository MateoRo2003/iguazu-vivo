"use client";

import { useAhora, useAncho, useEstado } from "@/lib/cliente";
import { Renglon } from "./Menu";
import { minutosDe, SENTIDOS } from "./Minutos";
import { turnoDe, useTurnos } from "./Turno";

/** Lo que más se busca en “Más”, con la respuesta en el mismo renglón: muchas veces no hace falta entrar. */
export function ParaVer() {
  // En la computadora ya está al costado
  return useAncho() ? null : <Filas />;
}

function Filas() {
  const ahora = useAhora();
  const estado = useEstado();
  const meses = useTurnos();
  const turno = meses && turnoDe(meses, ahora);
  const minutos = SENTIDOS.flatMap((s) => {
    const t = estado && minutosDe(estado, s, ahora);
    return t ? [`${t} min para ${s === "ida" ? "ir" : "volver"}${estado.puente[s].confirmado ? "" : " (sin confirmar)"}`] : [];
  });
  return (
    <>
      <Renglon icono="farmacia" clase="de-turno" titulo={turno?.que ?? "Farmacia de turno"} detalle={turno ? `${turno.farmacia.nombre}, ${turno.farmacia.direccion}` : "Cuál atiende hoy"} href="/?ver=farmacia" />
      <Renglon icono="puente" titulo="Puente a Foz" detalle={minutos.join(", ") || "Cuánto se tarda en cruzar"} href="/?ver=puente" />
    </>
  );
}
