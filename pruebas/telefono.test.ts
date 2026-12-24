import { expect, test } from "vitest";
import { mostrar, normalizar, paraLlamar, paraWhatsapp } from "@/lib/telefono";

test("todas las formas de escribir el mismo celular dan lo mismo", () => {
  for (const t of ["3757 123456", "03757-123456", "3757 15 123456", "03757 15-12-3456", "15 123456", "123456", "+54 9 3757 123456", "+54 3757 12-3456", "5493757123456", "0054 9 3757 123456"])
    expect(normalizar(t), t).toBe("543757123456");
});

test("otras características y Brasil", () => {
  expect(normalizar("376 4123456")).toBe("543764123456");
  expect(normalizar("11 15 2345-6789")).toBe("541123456789");
  expect(normalizar("+55 45 99912-3456")).toBe("5545999123456");
});

test("lo que no es un teléfono no pasa", () => {
  for (const t of ["", "1234", "llamame", "3757 123456 o 3757 654321", "ana@correo.com", "12345678901234567"]) expect(normalizar(t), t).toBeNull();
});

test("se muestra, se llama y se abre en WhatsApp", () => {
  expect(mostrar("543757123456")).toBe("3757 12-3456");
  expect(mostrar("543764123456")).toBe("376 412-3456");
  expect(mostrar("5545999123456")).toBe("+55 45 99912-3456");
  expect(paraLlamar("543757123456")).toBe("tel:03757123456");
  expect(paraWhatsapp("543757123456")).toBe("https://wa.me/5493757123456");
  expect(paraWhatsapp("5545999123456")).toBe("https://wa.me/5545999123456");
});
