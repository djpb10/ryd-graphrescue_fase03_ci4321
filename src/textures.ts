import { TEXTURE_UNIT } from './vendor/ff/ff';

export interface GameTextures {
  ground: WebGLTexture;
  crate: WebGLTexture;
  tankCamo: WebGLTexture;
  bush: WebGLTexture;
  sky: WebGLTexture;
  font: WebGLTexture;
  powerBars: [WebGLTexture, WebGLTexture, WebGLTexture];
  particleSpark: WebGLTexture;
  particleSmoke: WebGLTexture;
  particleSnow: WebGLTexture;
  particleRain: WebGLTexture;
  particleOrb: WebGLTexture;
}

function uploadCanvasToTexture(
  gl: WebGL2RenderingContext,
  texture: WebGLTexture,
  source: TexImageSource,
  repeat: boolean
): void {
  gl.activeTexture(gl.TEXTURE0 + TEXTURE_UNIT);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.generateMipmap(gl.TEXTURE_2D);

  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
}

function createTextureWithOptionalFile(
  gl: WebGL2RenderingContext,
  fallbackCanvas: HTMLCanvasElement,
  optionalUrl: string,
  repeat: boolean
): WebGLTexture {
  const tex = gl.createTexture()!;
  uploadCanvasToTexture(gl, tex, fallbackCanvas, repeat);

  const img = new Image();
  img.onload = () => {
    uploadCanvasToTexture(gl, tex, img, repeat);
  };
  img.src = optionalUrl;

  return tex;
}

function makeGroundCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Base de césped en 4 cuadrantes ligeramente alternados (efecto tablero sutil)
  ctx.fillStyle = '#4e7a34';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#56853a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillRect(256, 256, 256, 256);

  // Briznas de hierba y textura orgánica
  for (let i = 0; i < 4500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137 + Math.floor(i / 7) * 19) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(34, 58, 20, 0.45)' : 'rgba(135, 178, 84, 0.38)';
    ctx.fillRect(x, y, 3, 7);
  }

  // Florecitas silvestres pequeñas (blancas, amarillas y rosadas)
  const flowerColors = ['#fff5f7', '#ffe066', '#ff9ebb'];
  for (let i = 0; i < 95; i++) {
    const fx = (i * 193 + 29) % 500 + 6;
    const fy = (i * 311 + 47) % 500 + 6;
    ctx.fillStyle = flowerColors[i % flowerColors.length];
    ctx.beginPath();
    ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e09f3e';
    ctx.fillRect(fx - 1, fy - 1, 2, 2);
  }

  // Bordes sutiles de cuadrícula táctica para dar referencia de velocidad y distancia
  ctx.strokeStyle = 'rgba(30, 50, 18, 0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 509, 509);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  return c;
}

function makeCrateCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9c6b3b';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#7d5229';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 3);
  }
  ctx.strokeStyle = '#543518';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 238, 238);

  ctx.beginPath();
  ctx.moveTo(16, 16);
  ctx.lineTo(240, 240);
  ctx.lineWidth = 14;
  ctx.stroke();
  return c;
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.translate(0, -size * 0.5);

  ctx.beginPath();
  const topCurve = size * 0.3;
  ctx.moveTo(0, topCurve);
  ctx.bezierCurveTo(0, 0, -size / 2, 0, -size / 2, topCurve);
  ctx.bezierCurveTo(-size / 2, (size + topCurve) / 2, 0, (size + topCurve) / 1.4, 0, size);
  ctx.bezierCurveTo(0, (size + topCurve) / 1.4, size / 2, (size + topCurve) / 2, size / 2, topCurve);
  ctx.bezierCurveTo(size / 2, 0, 0, 0, 0, topCurve);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// Textura neutra de camuflaje de corazones para teñir el tanque con la tecla V
function makeNeutralCamoCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Fondo base claro
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, 256, 256);

  const shades = ['#ffffff', '#9a9a9a', '#7d7d7d', '#f2f2f2', '#b5b5b5'];
  const step = 42;
  let index = 0;

  for (let y = 20; y < 256; y += step) {
    for (let x = 20; x < 256; x += step) {
      const offsetX = (Math.floor(y / step) % 2) * 18;
      const px = (x + offsetX) % 256;
      const size = 22 + (index % 3) * 6;
      const angle = ((index * 0.7) % 1.2) - 0.6;

      ctx.fillStyle = shades[index % shades.length];
      drawHeart(ctx, px, y, size, angle);
      index++;
    }
  }

  return c;
}

// Textura con transparencia alfa para los billboards cilíndricos
function makeBushCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const blobs = [
    { x: 128, y: 155, r: 72, color: '#2d5e24' },
    { x: 82, y: 175, r: 54, color: '#38732c' },
    { x: 174, y: 175, r: 54, color: '#38732c' },
    { x: 105, y: 125, r: 52, color: '#478f38' },
    { x: 152, y: 130, r: 50, color: '#4ea13d' },
    { x: 128, y: 165, r: 46, color: '#5cb848' },
  ];

  for (const b of blobs) {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function makeSkyCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1e5fa8');
  grad.addColorStop(0.55, '#6cb4ee');
  grad.addColorStop(0.85, '#cde6fa');
  grad.addColorStop(1.0, '#8aa878');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  const clouds = [
    [90, 160, 48], [130, 155, 38], [165, 165, 32],
    [320, 130, 52], [365, 125, 42], [405, 138, 34],
    [210, 210, 40], [250, 205, 34],
  ];
  for (const [cx, cy, r] of clouds) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

// Carga y configuración de textura para tipografía con filtrado nearest
function uploadFontTexture(
  gl: WebGL2RenderingContext,
  texture: WebGLTexture,
  source: TexImageSource
): void {
  gl.activeTexture(gl.TEXTURE0 + TEXTURE_UNIT);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

// Creación de textura de tipografía con respaldo temporal
function createFontTexture(gl: WebGL2RenderingContext, optionalUrl: string): WebGLTexture {
  const tex = gl.createTexture()!;
  const fallback = document.createElement('canvas');
  fallback.width = 1;
  fallback.height = 1;
  uploadFontTexture(gl, tex, fallback);

  const img = new Image();
  img.onload = () => {
    uploadFontTexture(gl, tex, img);
  };
  img.src = optionalUrl;
  if (img.complete && img.naturalWidth !== 0) {
    uploadFontTexture(gl, tex, img);
  }

  return tex;
}

function makePowerBarCanvas(level: 1 | 2 | 3): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  // Marco oscuro del HUD
  ctx.fillStyle = 'rgba(15, 20, 25, 0.78)';
  ctx.fillRect(4, 4, 248, 56);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);

  // Colores por nivel: 1 = verde, 2 = amarillo, 3 = rojo/naranja
  const activeColors = ['#38d948', '#f5c518', '#ff4d2e'];
  const barWidth = 68;
  const barHeight = 36;
  const gap = 12;
  const startX = 14;
  const startY = 14;

  for (let i = 0; i < 3; i++) {
    const x = startX + i * (barWidth + gap);
    if (i < level) {
      ctx.fillStyle = activeColors[level - 1];
      ctx.fillRect(x, startY, barWidth, barHeight);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(x, startY, barWidth, barHeight);
    }
  }

  return c;
}

// Textura radial con núcleo brillante y destello en cruz para chispas y fuegos artificiales
function makeParticleSparkCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.25, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.6, 'rgba(255, 255, 255, 0.25)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Destello en cruz centrado para dar forma de chispa
  ctx.save();
  ctx.translate(64, 64);
  for (let i = 0; i < 2; i++) {
    const ray = ctx.createLinearGradient(-56, 0, 56, 0);
    ray.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    ray.addColorStop(0.5, 'rgba(255, 255, 255, 0.9)');
    ray.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = ray;
    ctx.fillRect(-56, -3, 112, 6);
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();

  return c;
}

// Textura suave multi-lóbulo para humo y gases flotantes (se tiñe con el color del vértice)
function makeParticleSmokeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const puffs = [
    { x: 64, y: 64, r: 44, a: 0.72 },
    { x: 46, y: 58, r: 34, a: 0.55 },
    { x: 82, y: 60, r: 34, a: 0.55 },
    { x: 58, y: 46, r: 30, a: 0.50 },
    { x: 68, y: 80, r: 32, a: 0.50 },
  ];

  for (const p of puffs) {
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r);
    grad.addColorStop(0.0, `rgba(255, 255, 255, ${p.a})`);
    grad.addColorStop(0.55, `rgba(255, 255, 255, ${p.a * 0.45})`);
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

// Textura cristalina de copo suave para clima de nieve
function makeParticleSnowCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 52);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.5)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(64, 64);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(34, 0);
    ctx.stroke();
    ctx.rotate(Math.PI / 3);
  }
  ctx.restore();

  return c;
}

// Textura vertical alargada y translúcida para gotas de lluvia
function makeParticleRainCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 128);

  const vGrad = ctx.createLinearGradient(0, 8, 0, 120);
  vGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  vGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.65)');
  vGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.95)');
  vGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = vGrad;
  ctx.beginPath();
  ctx.ellipse(32, 64, 6, 54, 0, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

// Textura de orbe luminoso suave para enjambres, luciérnagas y energía mágica
function makeParticleOrbCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(64, 64, 3, 64, 64, 58);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.9)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.35)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createCanvasTexture(
  gl: WebGL2RenderingContext,
  canvas: HTMLCanvasElement,
  repeat = false
): WebGLTexture {
  const tex = gl.createTexture()!;
  uploadCanvasToTexture(gl, tex, canvas, repeat);
  return tex;
}

export function createGameTextures(gl: WebGL2RenderingContext): GameTextures {
  const bar1 = createCanvasTexture(gl, makePowerBarCanvas(1));
  const bar2 = createCanvasTexture(gl, makePowerBarCanvas(2));
  const bar3 = createCanvasTexture(gl, makePowerBarCanvas(3));

  return {
    ground: createTextureWithOptionalFile(gl, makeGroundCanvas(), './textures/ground.png', true),
    crate: createTextureWithOptionalFile(gl, makeCrateCanvas(), './textures/Wood_07-512x512.png', false),
    tankCamo: createTextureWithOptionalFile(gl, makeNeutralCamoCanvas(), './textures/camo.png', false),
    bush: createTextureWithOptionalFile(gl, makeBushCanvas(), './textures/Bush_2_YELLOWISH GREEN.png', false),
    sky: createTextureWithOptionalFile(gl, makeSkyCanvas(), './textures/sky.png', false),
    font: createFontTexture(gl, './textures/BoldPixels-white.png'),
    powerBars: [bar1, bar2, bar3],
    particleSpark: createCanvasTexture(gl, makeParticleSparkCanvas()),
    particleSmoke: createCanvasTexture(gl, makeParticleSmokeCanvas()),
    particleSnow: createCanvasTexture(gl, makeParticleSnowCanvas()),
    particleRain: createCanvasTexture(gl, makeParticleRainCanvas()),
    particleOrb: createCanvasTexture(gl, makeParticleOrbCanvas()),
  };
}