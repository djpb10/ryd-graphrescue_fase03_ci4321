# Simulador de Tanque 3D · Fase 3

Proyecto de Computación Gráfica I (CI4321). La escena de la Fase 2 incorpora un sistema de partículas reutilizable en TypeScript y WebGL2 sobre FixedFunction 1.2.

## Integrantes

- David Pereira
- Rossana Ilardo

## Cómo correr el proyecto

Requiere Node.js 20.19+ o 22.12+ y un navegador compatible con WebGL2.

```sh
npm ci
npm run dev
```

Abre la dirección que indica Vite, normalmente [localhost:5173](http://localhost:5173). Para compilar y probar la distribución local, ejecuta `npm run build` y luego `npm run preview`.

## Controles

| Tecla | Acción |
| --- | --- |
| W / S | Avanzar y retroceder |
| A / D | Girar la base del tanque |
| ← / → | Girar la torreta |
| ↑ / ↓ | Ajustar la inclinación del cañón (5° a 80°) |
| 1 / 2 / 3 o F | Elegir la potencia de disparo o alternar entre los tres niveles |
| Espacio | Disparar |
| C | Cambiar de cámara entre tercera persona, cenital y vista desde el cañón |
| V | Cambiar el camuflaje |
| R | Reiniciar posición, objetivos, puntaje y cámara |
| E | Lanzar fuegos artificiales frente al tanque |
| H | Simular un impacto frente al tanque |
| L | Alternar entre nieve, lluvia y cielo despejado |
| B | Activar o desactivar los vórtices alrededor de los objetivos |

## Familias de partículas

| Familia | Efectos y cómo verlos |
| --- | --- |
| Ráfagas balísticas y de impulso | Dispara para ver el fogonazo. Pulsa H para ver chispas con rebote o E para una explosión de colores. |
| Clima ambiental y continuo | La nieve está activa al abrir el juego y los copos se balancean de lado a lado mientras caen. Pulsa L para ver la lluvia o despejar el campo. |
| Fluidos y gases flotantes | Usa W o S para intensificar el humo del escape. Pulsa H para ver la nube de un impacto. |
| Estelas y movimiento anclado | Dispara con Espacio. El emisor sigue el proyectil mientras vuela y las partículas anteriores se disipan a lo largo de la trayectoria. |
| Enjambres y campos atractores | Los objetivos activos tienen partículas atraídas al centro y aceleradas tangencialmente. Pulsa B para alternar la emisión. |

## Implementación

- [`src/particles.ts`](src/particles.ts) reutiliza un conjunto fijo de partículas por emisor. La misma simulación admite emisiones continuas y ráfagas, con configuraciones de forma, velocidad, vida, fuerzas, tamaño, color y textura.
- El renderizador extrae los vectores derecho y superior de la cámara para orientar los billboards esféricos. Dibuja los quads por lotes mediante FixedFunction con prueba de profundidad, escritura de profundidad deshabilitada y mezcla alfa o aditiva. Pulsa C para probar el efecto desde distintos ángulos.
- El humo aplica dos familias de interpolación no lineal. La curva cúbica de salida hace que la nube crezca rápido al principio y luego se estabilice. La curva sinusoidal de entrada conserva la opacidad inicial durante más tiempo y acelera el desvanecimiento hacia el final. Ambas usan la edad normalizada de la partícula.
- [`src/main.ts`](src/main.ts) conecta los emisores con los disparos, las colisiones, el movimiento del tanque y los objetivos de la escena.

## Créditos y recursos

- Las texturas de partículas, terreno, cajas, cielo, camuflaje y barras de potencia se generan mediante Canvas 2D en [`src/textures.ts`](src/textures.ts).
- Arbusto (`Bush_2_YELLOWISH GREEN.png`) tomado del [repositorio de la asignatura](https://github.com/jorge-codes/computer-graphics-usb), directorio `ci4321-computer-graphics-i/lab`.
- Tipografía del HUD [BoldPixels, de Yūki (@YukiPixels)](https://yukipixels.itch.io/boldpixels). Licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
