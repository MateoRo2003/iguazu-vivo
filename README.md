# Iguazú Vivo

Fila del puente a Foz, avisos de Puerto Iguazú en un mapa y foro de vecinos. El plan completo está en `../iguazu-en-vivo.md`. Están hechas las etapas 1 y 2.

```
npm install
npm run dev     # http://localhost:3000, sin configurar nada (guarda en memoria)
npm test
npm run build
```

En desarrollo, sin Google configurado, entrás al foro como un usuario local que también modera.

La versión de prueba está en https://iguazu-en-vivo.vercel.app. Se publica sola con cada `git push` a `main`. Las demás ramas generan una vista previa aparte. Las variables de `.env.example` se cargan en Vercel.

- `src/lib/acciones.ts`: todo lo que se puede hacer (entrar a la fila, cruzar, reportar, votar).
- `src/lib/foro.ts`: publicar, comentar, denunciar y moderar. `src/lib/filtro.ts` decide qué se revisa antes de salir.
- `src/lib/avisar.ts`: le escribe a la entidad que corresponde cuando 3 vecinos confirman un problema. Apagado hasta completar `.env.example`.
- `src/lib/entidades.ts`: qué problema le toca a quién y sus contactos públicos.
- `src/lib/noticias.ts`: trae los titulares de los medios por RSS, saca los policiales y junta los que cuentan lo mismo. Ahí se elige de qué medios se muestran fotos (`FOTOS`) y videos (`YOUTUBE`).
- `src/lib/metricas.ts`: las cuentas de `/metricas`.
- `src/lib/tipos.ts`: tipos de aviso y cuánto dura cada uno.
- `src/lib/calles.ts`: qué cuadra está más cerca de un punto.
- `src/componentes/Inicio.tsx`: la pantalla del mapa. Lo que muestra la hoja vive en la dirección (`?ver=…`).
- `src/lib/puente.ts` y `src/lib/reportes.ts`: las reglas, sin base de datos.
- `src/datos/barrios-iguazu.json`: límites de los barrios. El orden importa: gana el primero que contiene el punto, así que los barrios van antes que las zonas grandes.
- `src/datos/calles-iguazu.json`: esquinas y calles de OpenStreetMap (24/12/2026), con y sin nombre, más 15 tramos trazados por nosotros.
- `src/datos/zona-iguazu.json`: contorno de la ciudad, el puente y la aduana. Afuera de eso no se puede avisar.
- `src/datos/calles-trazadas.json`: las calles que sumamos a mano, para dibujarlas (el fondo de OpenStreetMap no las tiene). Ya están también en `calles-iguazu.json`; si se vuelve a generar ese archivo hay que agregarlas de nuevo, con sus esquinas.

Mapa, calles y barrios: © colaboradores de OpenStreetMap, ODbL. Las calles agregadas se trazaron sobre imágenes de Esri (Esri, Vantor, Earthstar Geographics). Contains road detections from Microsoft, mined from Bing Maps imagery, licensed under ODbL.

## Demostración

Con `NEXT_PUBLIC_DEMO=si` la página se llena de datos de prueba, con un cartel fijo que lo dice. Las noticias siguen siendo reales. Los avisos, el puente y el foro de verdad no se tocan.

En tu computadora: `npm run demo`. En Vercel va en el mismo proyecto; para volver a la página normal, borrar la variable y publicar de nuevo.
