# Simulador de Tanque 3D

Fase 2 de del proyecto para la materia Computación Gráfica I. Consiste en una escena 3D interactiva desarrollada con WebGL2 y TypeScript sobre la librería FixedFunction, enfocada en jerarquías de transformación mediante árbol de escena, física parabólica, colisiones 3D, cámaras múltiples e interfaz gráfica 2D en proyección ortográfica.

## Integrantes

- David Pereira
- Rossana Ilardo

## Controles

- Teclas W / S: Avanzar y retroceder el tanque (con aceleración y frenado)
- Teclas A / D: Girar la base del tanque sobre su eje vertical
- Flechas Izquierda / Derecha: Rotar la torreta de forma independiente
- Flechas Arriba / Abajo: Ajustar la inclinación del cañón (entre 5° y 80°)
- Teclas 1, 2, 3 / F: Cambiar el nivel de potencia del disparo (1, 2 o 3)
- Barra Espaciadora: Disparar el proyectil
- Tecla C: Alternar entre cámara en tercera persona, cenital y primera persona desde el cañón
- Tecla V: Cambiar el color del camuflaje del tanque
- Tecla R: Reiniciar la partida (posición del tanque, objetivos, puntaje y cámara)

## Lo que hace el proyecto

- Jerarquía de escena n-aria (`SceneNode`) para encadenar las transformaciones de la base del tanque, las ruedas giratorias, la torreta, el cañón y el proyectil
- Tres vistas de cámara: seguimiento en tercera persona, vista cenital y cámara en primera persona en la punta del cañón con mira (crosshair) 2D
- Interfaz gráfica 2D superpuesta dentro del mismo contexto WebGL usando proyección ortográfica (`mat4.ortho`), con mapeo de fuente bitmap para mostrar la cámara activa y el puntaje, más un indicador gráfico de barras para la potencia
- Simulación de trayectoria parabólica con previsualización en tiempo real e integración por delta time
- Detección y respuesta de colisiones AABB entre el tanque, los proyectiles y las cajas de obstáculos, además de caída por gravedad si el tanque sale de los límites del terreno
- Skybox cúbico centrado en la cámara y billboards cilíndricos con transparencia ordenados de atrás hacia adelante para la vegetación
- Textura neutra en escala de grises para el tanque que se multiplica dinámicamente con la paleta de colores al presionar `V`

## Créditos y recursos

- Arbusto (`Bush_2_YELLOWISH GREEN.png`): tomado del repositorio oficial de la asignatura (`jorge-codes/computer-graphics-usb`, directorio `ci4321-computer-graphics-i/lab`)
- Tipografía bitmap (`BoldPixels-white.png` / `BoldPixels-black.png`): utilizada para el font mapping del HUD 2D
- Texturas procedurales (`src/textures.ts`): césped del terreno, cajas de madera, degradado del cielo, barras de potencia y patrón de corazones del tanque generados por código mediante Canvas 2D

## Cómo correr el proyecto

1. Instalar las dependencias del proyecto:
   npm install

2. Iniciar el servidor local de desarrollo:
   npm run dev

3. Abrir en el navegador la dirección indicada: http://localhost:5173

## Tecnologías

Lenguaje: TypeScript
Gráficos: WebGL2 / FixedFunction / gl-matrix
Herramienta de compilación: Vite
Entorno: Node.js