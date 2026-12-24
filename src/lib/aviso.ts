/** Error que se le puede mostrar a la persona. */
export class Aviso extends Error {
  constructor(
    mensaje: string,
    readonly status = 400,
  ) {
    super(mensaje);
  }
}
