// Teléfonos de contacto que deja la gente en Trabajo y oficios. Se guardan sin espacios y con el código del país.

/** Pasa lo que se escribió a "543757123456" o, si es de Brasil, a "5545999999999". null si no parece un teléfono. */
export function normalizar(escrito: string): string | null {
  if (/[^\d\s()+.\-/]/.test(escrito)) return null;
  let n = escrito.replace(/\D/g, "").replace(/^00/, "");
  if (/^55\d{10,11}$/.test(n)) return n;
  n = n.replace(/^549?(?=\d{10})/, "").replace(/^0/, "");
  // Sin característica: es de Iguazú. El 15 de los celulares no va.
  if (/^15\d{6}$/.test(n)) n = n.slice(2);
  if (n.length === 6) n = `3757${n}`;
  // Con característica y 15: 3757 15 123456
  if (n.length === 12) n = n.replace(/^(\d{2,4})15(?=\d{6,8}$)/, "$1");
  return /^[1-9]\d{9}$/.test(n) ? `54${n}` : null;
}

const partes = (t: string) => ({ brasil: t.startsWith("55"), n: t.slice(2) });

/** Como se lee: "3757 12-3456". */
export function mostrar(t: string): string {
  const { brasil, n } = partes(t);
  if (brasil) return `+55 ${n.slice(0, 2)} ${n.slice(2, -4)}-${n.slice(-4)}`;
  const area = n.startsWith("11") ? 2 : n.startsWith("37") && !/^37[69]/.test(n) ? 4 : 3;
  return `${n.slice(0, area)} ${n.slice(area, -4)}-${n.slice(-4)}`;
}
export const paraLlamar = (t: string) => `tel:${partes(t).brasil ? `+${t}` : `0${partes(t).n}`}`;
export const paraWhatsapp = (t: string) => `https://wa.me/${partes(t).brasil ? t : `549${partes(t).n}`}`;
