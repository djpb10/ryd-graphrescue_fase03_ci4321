import { mat4, vec3 } from 'gl-matrix';
import { FF } from './sceneGraph';
import { ATTRIB, LIGHTING, TEXTURE_2D, TEXTURE_UNIT } from './vendor/ff/ff';

export type EasingFn = (t: number) => number;
export type EmitterShape = 'point' | 'sphere' | 'cone' | 'box';
export type ParticleBlendMode = 'alpha' | 'additive';
type ParticleColor = readonly [number, number, number, number];

export interface ParticleSystemConfig {
  maxParticles: number;
  emissionRate: number;
  shape: EmitterShape;
  shapeRadius?: number;
  coneAngle?: number;
  boxExtents?: readonly [number, number, number];
  minLife: number;
  maxLife: number;
  minSpeed: number;
  maxSpeed: number;
  direction?: readonly [number, number, number];
  gravity?: readonly [number, number, number];
  drag?: number;
  bounceFactor?: number;
  turbulence?: number;
  horizontalSway?: { amplitude: number; frequencyHz: number };
  vortexStrength?: number;
  attractorStrength?: number;
  attractorPos?: vec3;
  startSize: number;
  endSize: number;
  sizeEasing?: EasingFn;
  startColor: ParticleColor;
  endColor: ParticleColor;
  alphaEasing?: EasingFn;
  initialRoll?: number;
  minRollSpeed?: number;
  maxRollSpeed?: number;
  texture: WebGLTexture;
  blendMode: ParticleBlendMode;
}

export interface Particle {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  roll: number;
  rollSpeed: number;
  swayPhase: number;
  size: number;
  startColor: ParticleColor;
  r: number;
  g: number;
  b: number;
  a: number;
}

const linearEase: EasingFn = (t: number) => t;
export const easeOutCubic: EasingFn = (t) => 1 - Math.pow(1 - t, 3);
export const easeInSine: EasingFn = (t) => 1 - Math.cos(t * Math.PI / 2);

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

// Genera un vector unitario aleatorio uniforme sobre la esfera
function randomUnitVector(out: vec3): vec3 {
  const z = Math.random() * 2 - 1;
  const phi = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.max(0, 1 - z * z));
  out[0] = r * Math.cos(phi);
  out[1] = z;
  out[2] = r * Math.sin(phi);
  return out;
}

// Genera una dirección aleatoria dentro de un cono alrededor de un eje normalizado
function randomConeDirection(out: vec3, axis: vec3, halfAngle: number): vec3 {
  const cosMax = Math.cos(halfAngle);
  const cosTheta = cosMax + Math.random() * (1 - cosMax);
  const sinTheta = Math.sqrt(Math.max(0, 1 - cosTheta * cosTheta));
  const phi = Math.random() * Math.PI * 2;

  // Base ortonormal (t1, t2, axis)
  const upRefX = Math.abs(axis[1]) < 0.99 ? 0 : 1;
  const upRefY = Math.abs(axis[1]) < 0.99 ? 1 : 0;
  const upRefZ = 0;

  let t1x = upRefY * axis[2] - upRefZ * axis[1];
  let t1y = upRefZ * axis[0] - upRefX * axis[2];
  let t1z = upRefX * axis[1] - upRefY * axis[0];
  const t1Len = Math.hypot(t1x, t1y, t1z) || 1;
  t1x /= t1Len;
  t1y /= t1Len;
  t1z /= t1Len;

  const t2x = axis[1] * t1z - axis[2] * t1y;
  const t2y = axis[2] * t1x - axis[0] * t1z;
  const t2z = axis[0] * t1y - axis[1] * t1x;

  const cPhi = Math.cos(phi);
  const sPhi = Math.sin(phi);
  out[0] = (t1x * cPhi + t2x * sPhi) * sinTheta + axis[0] * cosTheta;
  out[1] = (t1y * cPhi + t2y * sPhi) * sinTheta + axis[1] * cosTheta;
  out[2] = (t1z * cPhi + t2z * sPhi) * sinTheta + axis[2] * cosTheta;
  return out;
}

export class ParticleEmitter {
  public position: vec3 = vec3.create();
  public direction: vec3 = vec3.fromValues(0, 1, 0);
  public enabled = true;
  public config: ParticleSystemConfig;
  public readonly particles: Particle[];
  public activeCount = 0;

  private emissionAccumulator = 0;
  private cursor = 0;
  private readonly dirScratch = vec3.create();
  private readonly unitScratch = vec3.create();
  private readonly burstDir = vec3.create();

  constructor(config: ParticleSystemConfig) {
    this.config = config;
    if (config.direction) {
      vec3.normalize(this.direction, config.direction);
    }

    this.particles = new Array<Particle>(config.maxParticles);
    for (let i = 0; i < config.maxParticles; i++) {
      this.particles[i] = {
        active: false,
        age: 0,
        life: 1,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        roll: 0,
        rollSpeed: 0,
        swayPhase: 0,
        size: config.startSize,
        startColor: config.startColor,
        r: config.startColor[0],
        g: config.startColor[1],
        b: config.startColor[2],
        a: config.startColor[3],
      };
    }
  }

  private allocateSlot(): Particle {
    const max = this.particles.length;
    for (let i = 0; i < max; i++) {
      const idx = (this.cursor + i) % max;
      if (!this.particles[idx].active) {
        this.cursor = (idx + 1) % max;
        return this.particles[idx];
      }
    }
    // Si el pool está lleno, reutiliza la ranura siguiente
    const slot = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % max;
    return slot;
  }

  private spawnParticle(origin: vec3, baseDir: vec3, color = this.config.startColor): void {
    const p = this.allocateSlot();
    const cfg = this.config;

    p.active = true;
    p.age = 0;
    p.life = randomRange(cfg.minLife, cfg.maxLife);

    // Posición y dirección inicial según la forma del emisor
    const radius = cfg.shapeRadius ?? 0.5;
    if (cfg.shape === 'sphere') {
      randomUnitVector(this.unitScratch);
      const r = radius * Math.cbrt(Math.random());
      p.x = origin[0] + this.unitScratch[0] * r;
      p.y = origin[1] + this.unitScratch[1] * r;
      p.z = origin[2] + this.unitScratch[2] * r;
      vec3.copy(this.dirScratch, this.unitScratch);
    } else if (cfg.shape === 'cone') {
      const diskAngle = Math.random() * Math.PI * 2;
      const diskR = radius * Math.sqrt(Math.random());
      p.x = origin[0] + Math.cos(diskAngle) * diskR;
      p.y = origin[1];
      p.z = origin[2] + Math.sin(diskAngle) * diskR;
      randomConeDirection(this.dirScratch, baseDir, cfg.coneAngle ?? 0.35);
    } else if (cfg.shape === 'box') {
      const ext = cfg.boxExtents ?? [10, 1, 10];
      p.x = origin[0] + (Math.random() * 2 - 1) * ext[0];
      p.y = origin[1] + (Math.random() * 2 - 1) * ext[1];
      p.z = origin[2] + (Math.random() * 2 - 1) * ext[2];
      vec3.copy(this.dirScratch, baseDir);
    } else {
      p.x = origin[0];
      p.y = origin[1];
      p.z = origin[2];
      randomUnitVector(this.dirScratch);
    }

    const speed = randomRange(cfg.minSpeed, cfg.maxSpeed);
    p.vx = this.dirScratch[0] * speed;
    p.vy = this.dirScratch[1] * speed;
    p.vz = this.dirScratch[2] * speed;

    p.roll = cfg.initialRoll ?? Math.random() * Math.PI * 2;
    p.rollSpeed = randomRange(cfg.minRollSpeed ?? 0, cfg.maxRollSpeed ?? 0);
    p.swayPhase = cfg.horizontalSway ? Math.random() * 2 * Math.PI : 0;
    p.size = cfg.startSize;
    p.startColor = color;
    [p.r, p.g, p.b, p.a] = color;
  }

  public emitBurst(count: number, overridePos?: vec3, overrideDir?: vec3, color?: ParticleColor): void {
    const origin = overridePos ?? this.position;
    let dir = this.direction;
    if (overrideDir) {
      vec3.normalize(this.burstDir, overrideDir);
      dir = this.burstDir;
    }

    for (let i = 0; i < count; i++) {
      this.spawnParticle(origin, dir, color);
    }
  }

  public clear(): void {
    for (const p of this.particles) {
      p.active = false;
    }
    this.activeCount = 0;
    this.emissionAccumulator = 0;
  }

  public update(dt: number): void {
    const cfg = this.config;

    if (this.enabled && cfg.emissionRate > 0) {
      this.emissionAccumulator += cfg.emissionRate * dt;
      const toSpawn = Math.floor(this.emissionAccumulator);
      if (toSpawn > 0) {
        this.emissionAccumulator -= toSpawn;
        for (let i = 0; i < toSpawn; i++) {
          this.spawnParticle(this.position, this.direction);
        }
      }
    }

    const gx = cfg.gravity ? cfg.gravity[0] : 0;
    const gy = cfg.gravity ? cfg.gravity[1] : 0;
    const gz = cfg.gravity ? cfg.gravity[2] : 0;
    const dragFactor = cfg.drag && cfg.drag > 0 ? Math.exp(-cfg.drag * dt) : 1;
    const bounce = cfg.bounceFactor ?? 0;
    const turbulence = cfg.turbulence ?? 0;
    const sway = cfg.horizontalSway;
    const swayOmega = sway ? 2 * Math.PI * sway.frequencyHz : 0;
    const vortex = cfg.vortexStrength ?? 0;
    const attractor = cfg.attractorStrength ?? 0;
    const attractorPos = cfg.attractorPos ?? this.position;

    const sizeEase = cfg.sizeEasing ?? linearEase;
    const alphaEase = cfg.alphaEasing ?? linearEase;
    const ec = cfg.endColor;

    let count = 0;
    for (const p of this.particles) {
      if (!p.active) continue;

      const previousAge = p.age;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }

      // Fuerzas externas: gravedad, turbulencia y campo atractor/vórtice
      p.vx += gx * dt;
      p.vy += gy * dt;
      p.vz += gz * dt;

      if (turbulence > 0) {
        p.vx += (Math.random() * 2 - 1) * turbulence * dt;
        p.vy += (Math.random() * 2 - 1) * turbulence * dt;
        p.vz += (Math.random() * 2 - 1) * turbulence * dt;
      }

      if (vortex !== 0 || attractor !== 0) {
        const dx = attractorPos[0] - p.x;
        const dy = attractorPos[1] - p.y;
        const dz = attractorPos[2] - p.z;
        const distSq = dx * dx + dy * dy + dz * dz + 0.05;
        const invDist = 1 / Math.sqrt(distSq);

        if (attractor !== 0) {
          const pull = attractor * invDist * dt;
          p.vx += dx * pull;
          p.vy += dy * pull;
          p.vz += dz * pull;
        }
        if (vortex !== 0) {
          // Fuerza tangencial en el plano XZ alrededor del atractor
          const horizInv = 1 / (Math.hypot(dx, dz) + 0.05);
          p.vx += -dz * horizInv * vortex * dt;
          p.vz += dx * horizInv * vortex * dt;
        }
      }

      if (dragFactor !== 1) {
        p.vx *= dragFactor;
        p.vy *= dragFactor;
        p.vz *= dragFactor;
      }

      p.x += p.vx * dt;
      if (sway) {
        // Aplicar el cambio de la onda sin acumular el desplazamiento de cada frame.
        const previousPhase = p.swayPhase + swayOmega * previousAge;
        const phase = p.swayPhase + swayOmega * p.age;
        p.x += sway.amplitude * (Math.sin(phase) - Math.sin(previousPhase));
      }
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      // Rebote opcional contra el plano del suelo (y = 0)
      if (bounce > 0 && p.y < 0) {
        p.y = 0;
        p.vy = -p.vy * bounce;
        p.vx *= 0.85;
        p.vz *= 0.85;
      }

      p.roll += p.rollSpeed * dt;

      const t = p.age / p.life;
      const st = sizeEase(t);
      const at = alphaEase(t);
      const sc = p.startColor;

      p.size = cfg.startSize + (cfg.endSize - cfg.startSize) * st;
      p.r = sc[0] + (ec[0] - sc[0]) * t;
      p.g = sc[1] + (ec[1] - sc[1]) * t;
      p.b = sc[2] + (ec[2] - sc[2]) * t;
      p.a = sc[3] + (ec[3] - sc[3]) * at;

      count++;
    }

    this.activeCount = count;
  }
}

// 9 floats por vértice: x, y, z, r, g, b, a, u, v
const FLOATS_PER_VERTEX = 9;
const VERTICES_PER_QUAD = 4;
const INDICES_PER_QUAD = 6;
const STRIDE_BYTES = FLOATS_PER_VERTEX * Float32Array.BYTES_PER_ELEMENT;
const COLOR_OFFSET_BYTES = 3 * Float32Array.BYTES_PER_ELEMENT;
const UV_OFFSET_BYTES = 7 * Float32Array.BYTES_PER_ELEMENT;

interface ParticleEntry {
  p: Particle;
  distSq: number;
}

export class ParticleRenderer {
  private readonly vao: WebGLVertexArrayObject;
  private readonly vbo: WebGLBuffer;
  private readonly maxQuads: number;
  private readonly vertexData: Float32Array;
  private readonly identityMat4 = mat4.create();
  private readonly alphaScratch: ParticleEntry[] = [];

  constructor(gl: WebGL2RenderingContext, maxQuads = 4096) {
    this.maxQuads = maxQuads;
    this.vertexData = new Float32Array(maxQuads * VERTICES_PER_QUAD * FLOATS_PER_VERTEX);

    const indices = new Uint16Array(maxQuads * INDICES_PER_QUAD);
    for (let i = 0; i < maxQuads; i++) {
      const vBase = i * 4;
      const iBase = i * 6;
      indices[iBase + 0] = vBase + 0;
      indices[iBase + 1] = vBase + 1;
      indices[iBase + 2] = vBase + 2;
      indices[iBase + 3] = vBase + 0;
      indices[iBase + 4] = vBase + 2;
      indices[iBase + 5] = vBase + 3;
    }

    this.vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.vertexData.byteLength, gl.DYNAMIC_DRAW);

    const ebo = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);

    gl.enableVertexAttribArray(ATTRIB.POSITION);
    gl.vertexAttribPointer(ATTRIB.POSITION, 3, gl.FLOAT, false, STRIDE_BYTES, 0);

    gl.enableVertexAttribArray(ATTRIB.COLOR);
    gl.vertexAttribPointer(ATTRIB.COLOR, 4, gl.FLOAT, false, STRIDE_BYTES, COLOR_OFFSET_BYTES);

    gl.enableVertexAttribArray(ATTRIB.UV);
    gl.vertexAttribPointer(ATTRIB.UV, 2, gl.FLOAT, false, STRIDE_BYTES, UV_OFFSET_BYTES);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bindVertexArray(null);
  }

  private writeQuad(
    quadIndex: number,
    p: Particle,
    camRightX: number,
    camRightY: number,
    camRightZ: number,
    camUpX: number,
    camUpY: number,
    camUpZ: number
  ): void {
    const hs = p.size * 0.5;
    const cosR = Math.cos(p.roll);
    const sinR = Math.sin(p.roll);

    // Vectores del billboard esférico rotados por p.roll en el plano de la cámara
    const rx = (camRightX * cosR + camUpX * sinR) * hs;
    const ry = (camRightY * cosR + camUpY * sinR) * hs;
    const rz = (camRightZ * cosR + camUpZ * sinR) * hs;

    const ux = (-camRightX * sinR + camUpX * cosR) * hs;
    const uy = (-camRightY * sinR + camUpY * cosR) * hs;
    const uz = (-camRightZ * sinR + camUpZ * cosR) * hs;

    const base = quadIndex * VERTICES_PER_QUAD * FLOATS_PER_VERTEX;
    const v = this.vertexData;
    const { x, y, z, r, g, b, a } = p;

    // Inferior izquierda (0, 0)
    v[base + 0] = x - rx - ux;
    v[base + 1] = y - ry - uy;
    v[base + 2] = z - rz - uz;
    v[base + 3] = r;
    v[base + 4] = g;
    v[base + 5] = b;
    v[base + 6] = a;
    v[base + 7] = 0;
    v[base + 8] = 0;

    // Inferior derecha (1, 0)
    v[base + 9] = x + rx - ux;
    v[base + 10] = y + ry - uy;
    v[base + 11] = z + rz - uz;
    v[base + 12] = r;
    v[base + 13] = g;
    v[base + 14] = b;
    v[base + 15] = a;
    v[base + 16] = 1;
    v[base + 17] = 0;

    // Superior derecha (1, 1)
    v[base + 18] = x + rx + ux;
    v[base + 19] = y + ry + uy;
    v[base + 20] = z + rz + uz;
    v[base + 21] = r;
    v[base + 22] = g;
    v[base + 23] = b;
    v[base + 24] = a;
    v[base + 25] = 1;
    v[base + 26] = 1;

    // Superior izquierda (0, 1)
    v[base + 27] = x - rx + ux;
    v[base + 28] = y - ry + uy;
    v[base + 29] = z - rz + uz;
    v[base + 30] = r;
    v[base + 31] = g;
    v[base + 32] = b;
    v[base + 33] = a;
    v[base + 34] = 0;
    v[base + 35] = 1;
  }

  private flushBatch(
    gl: WebGL2RenderingContext,
    ff: FF,
    texture: WebGLTexture,
    quadCount: number
  ): void {
    if (quadCount === 0) return;

    gl.activeTexture(gl.TEXTURE0 + TEXTURE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, texture);

    const floatCount = quadCount * VERTICES_PER_QUAD * FLOATS_PER_VERTEX;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vertexData.subarray(0, floatCount));

    ff.drawElements(gl.TRIANGLES, quadCount * INDICES_PER_QUAD, gl.UNSIGNED_SHORT, 0);
  }

  public render(
    gl: WebGL2RenderingContext,
    ff: FF,
    emitters: readonly ParticleEmitter[],
    viewMatrix: mat4,
    cameraEyePos: vec3
  ): void {
    // Ejes right y up de la cámara en espacio mundial extraídos de la viewMatrix (column-major)
    const camRightX = viewMatrix[0];
    const camRightY = viewMatrix[4];
    const camRightZ = viewMatrix[8];
    const camUpX = viewMatrix[1];
    const camUpY = viewMatrix[5];
    const camUpZ = viewMatrix[9];

    // Agrupar emisores activos por textura para minimizar cambios de estado
    const alphaGroups = new Map<WebGLTexture, ParticleEmitter[]>();
    const additiveGroups = new Map<WebGLTexture, ParticleEmitter[]>();

    for (const emitter of emitters) {
      if (emitter.activeCount === 0) continue;
      const map = emitter.config.blendMode === 'additive' ? additiveGroups : alphaGroups;
      let list = map.get(emitter.config.texture);
      if (!list) {
        list = [];
        map.set(emitter.config.texture, list);
      }
      list.push(emitter);
    }

    if (alphaGroups.size === 0 && additiveGroups.size === 0) return;

    ff.disable(LIGHTING);
    ff.enable(TEXTURE_2D);
    ff.setModelMatrix(this.identityMat4);

    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.bindVertexArray(this.vao);

    // 1. Partículas con mezcla alfa estándar (ordenadas back-to-front por textura)
    if (alphaGroups.size > 0) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const ex = cameraEyePos[0];
      const ey = cameraEyePos[1];
      const ez = cameraEyePos[2];

      for (const [texture, groupEmitters] of alphaGroups) {
        this.alphaScratch.length = 0;
        for (const emitter of groupEmitters) {
          for (const p of emitter.particles) {
            if (!p.active || p.a <= 0.001 || p.size <= 0.001) continue;
            const dx = p.x - ex;
            const dy = p.y - ey;
            const dz = p.z - ez;
            this.alphaScratch.push({ p, distSq: dx * dx + dy * dy + dz * dz });
          }
        }

        if (this.alphaScratch.length === 0) continue;
        this.alphaScratch.sort((a, b) => b.distSq - a.distSq);

        let quadCount = 0;
        for (const entry of this.alphaScratch) {
          this.writeQuad(
            quadCount,
            entry.p,
            camRightX, camRightY, camRightZ,
            camUpX, camUpY, camUpZ
          );
          quadCount++;
          if (quadCount === this.maxQuads) {
            this.flushBatch(gl, ff, texture, quadCount);
            quadCount = 0;
          }
        }
        this.flushBatch(gl, ff, texture, quadCount);
      }
    }

    // 2. Partículas aditivas (sin necesidad de ordenamiento)
    if (additiveGroups.size > 0) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      for (const [texture, groupEmitters] of additiveGroups) {
        let quadCount = 0;
        for (const emitter of groupEmitters) {
          for (const p of emitter.particles) {
            if (!p.active || p.a <= 0.001 || p.size <= 0.001) continue;
            this.writeQuad(
              quadCount,
              p,
              camRightX, camRightY, camRightZ,
              camUpX, camUpY, camUpZ
            );
            quadCount++;
            if (quadCount === this.maxQuads) {
              this.flushBatch(gl, ff, texture, quadCount);
              quadCount = 0;
            }
          }
        }
        this.flushBatch(gl, ff, texture, quadCount);
      }
    }

    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.BLEND);
    ff.enable(LIGHTING);
  }
}
