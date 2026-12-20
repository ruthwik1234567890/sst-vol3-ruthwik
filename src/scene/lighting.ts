import * as THREE from 'three';
import { ACTS, type ActLighting } from '../story/acts';

interface BlendedLighting {
  skyTop: THREE.Color;
  skyBottom: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uBottomColor;
  uniform float uTime;
  uniform float uDawnMix;
  varying vec3 vLocalPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.06 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vLocalPos);
    float h = clamp(dir.y * 0.85 + 0.18, 0.0, 1.0);
    vec3 col = mix(uBottomColor, uTopColor, smoothstep(0.0, 1.0, h));

    // Soft horizon glow band
    float horizon = exp(-abs(dir.y) * 5.2);
    vec3 hazeCol = mix(vec3(0.24, 0.36, 0.58), vec3(1.0, 0.68, 0.36), uDawnMix);
    col += hazeCol * horizon * mix(0.26, 0.55, uDawnMix);

    // Multi-octave atmospheric clouds drifting gently
    if (dir.y > -0.05) {
      vec2 cloudUv = dir.xz / (max(dir.y, 0.0) + 0.24) * 1.45 + vec2(uTime * 0.006, -uTime * 0.003);
      float c = fbm(cloudUv);
      float cloudMask = smoothstep(0.46, 0.82, c) * smoothstep(-0.02, 0.18, dir.y);
      vec3 cloudCol = mix(vec3(0.22, 0.30, 0.44), vec3(1.0, 0.82, 0.60), uDawnMix);
      col = mix(col, cloudCol, cloudMask * mix(0.24, 0.42, uDawnMix));
    }

    // Golden dawn sun disc & warm halo in Act 10
    vec3 sunDir = normalize(vec3(-0.26, 0.19, -0.94));
    float sunDot = max(dot(dir, sunDir), 0.0);
    float sunGlow = pow(sunDot, 12.0) * 0.48 + pow(sunDot, 96.0) * 0.85;
    float sunDisc = smoothstep(0.9965, 0.9985, sunDot);
    col += vec3(1.0, 0.72, 0.38) * sunGlow * uDawnMix;
    col += vec3(1.0, 0.94, 0.80) * sunDisc * 1.35 * uDawnMix;

    // Cool moonlit haze glow in night acts (1-5)
    float nightMix = 1.0 - smoothstep(0.0, 0.7, uDawnMix);
    vec3 moonDir = normalize(vec3(0.38, 0.34, -0.86));
    float moonDot = max(dot(dir, moonDir), 0.0);
    col += vec3(0.55, 0.72, 1.0) * (pow(moonDot, 18.0) * 0.22 + smoothstep(0.9982, 0.9994, moonDot) * 0.65) * nightMix;

    // Subtle twinkling stars in dark upper sky
    if (dir.y > 0.12 && nightMix > 0.05) {
      vec2 starUv = floor(dir.xz / (dir.y + 0.35) * 95.0);
      float s = hash21(starUv);
      if (s > 0.992) {
        float twinkle = 0.55 + 0.45 * sin(uTime * (2.0 + s * 6.0) + s * 40.0);
        float starFade = smoothstep(0.12, 0.55, dir.y);
        col += vec3(0.85, 0.92, 1.0) * twinkle * starFade * nightMix * 0.7;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function buildProceduralEnvCubeTexture(): THREE.CubeTexture {
  const size = 128;
  const faces: HTMLCanvasElement[] = [];

  // Order: +X, -X, +Y (sky), -Y (ground), +Z (front), -Z (back)
  const makeFace = (draw: (ctx: CanvasRenderingContext2D, s: number) => void): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) draw(ctx, size);
    return canvas;
  };

  const paintHorizon = (
    ctx: CanvasRenderingContext2D,
    s: number,
    skyTop: string,
    horizon: string,
    ground: string,
    softbox?: { x: number; y: number; r: number; col: string },
  ): void => {
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0.0, skyTop);
    grad.addColorStop(0.48, horizon);
    grad.addColorStop(0.56, ground);
    grad.addColorStop(1.0, '#0a0d12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    if (softbox) {
      const rg = ctx.createRadialGradient(softbox.x, softbox.y, 4, softbox.x, softbox.y, softbox.r);
      rg.addColorStop(0, softbox.col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, s, s);
    }
  };

  // +X: Warm studio key softbox reflection
  faces.push(
    makeFace((ctx, s) =>
      paintHorizon(ctx, s, '#263a5c', '#6e5c4a', '#1b1d24', {
        x: s * 0.58,
        y: s * 0.28,
        r: s * 0.44,
        col: 'rgba(255, 224, 172, 0.92)',
      }),
    ),
  );
  // -X: Cool sky fill softbox reflection
  faces.push(
    makeFace((ctx, s) =>
      paintHorizon(ctx, s, '#1e3559', '#3f628a', '#171c26', {
        x: s * 0.45,
        y: s * 0.30,
        r: s * 0.46,
        col: 'rgba(138, 188, 255, 0.85)',
      }),
    ),
  );
  // +Y: Overhead cool zenith with soft overhead studio ring
  faces.push(
    makeFace((ctx, s) => {
      ctx.fillStyle = '#1b2b47';
      ctx.fillRect(0, 0, s, s);
      const rg = ctx.createRadialGradient(s * 0.5, s * 0.5, 6, s * 0.5, s * 0.5, s * 0.52);
      rg.addColorStop(0, 'rgba(218, 232, 255, 0.72)');
      rg.addColorStop(0.6, 'rgba(92, 128, 176, 0.35)');
      rg.addColorStop(1, 'rgba(18, 28, 46, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, s, s);
    }),
  );
  // -Y: Dark ground bounce
  faces.push(
    makeFace((ctx, s) => {
      const grad = ctx.createRadialGradient(s * 0.5, s * 0.5, 4, s * 0.5, s * 0.5, s * 0.7);
      grad.addColorStop(0, '#1e222b');
      grad.addColorStop(1, '#090c11');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
    }),
  );
  // +Z: Front balanced bounce
  faces.push(
    makeFace((ctx, s) =>
      paintHorizon(ctx, s, '#1f3252', '#4a5d78', '#151921', {
        x: s * 0.5,
        y: s * 0.34,
        r: s * 0.38,
        col: 'rgba(215, 228, 248, 0.58)',
      }),
    ),
  );
  // -Z: Back warm/cool rim horizon
  faces.push(
    makeFace((ctx, s) =>
      paintHorizon(ctx, s, '#1b2d4a', '#596173', '#151820', {
        x: s * 0.38,
        y: s * 0.36,
        r: s * 0.42,
        col: 'rgba(255, 200, 140, 0.65)',
      }),
    ),
  );

  const cubeTex = new THREE.CubeTexture(faces);
  cubeTex.colorSpace = THREE.SRGBColorSpace;
  cubeTex.needsUpdate = true;
  return cubeTex;
}

export class EnvironmentLighting {
  private readonly scene: THREE.Scene;
  private readonly envCubeTex: THREE.CubeTexture;
  private readonly skyDome: THREE.Mesh;
  private readonly skyUniforms: {
    uTopColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
    uTime: { value: number };
    uDawnMix: { value: number };
  };
  private readonly fog: THREE.FogExp2;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;

  private readonly keyOffset = new THREE.Vector3(7, 13, 8);
  private readonly rimOffset = new THREE.Vector3(-8, 6.5, -9);
  private readonly fillOffset = new THREE.Vector3(-4, 4.5, 9);

  private readonly scratchA = new THREE.Color();
  private readonly scratchB = new THREE.Color();
  private readonly blended: BlendedLighting = {
    skyTop: new THREE.Color(),
    skyBottom: new THREE.Color(),
    fogColor: new THREE.Color(),
    fogDensity: 0.014,
    keyColor: new THREE.Color(),
    keyIntensity: 2.3,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 0.7,
    rimColor: new THREE.Color(),
    rimIntensity: 1.4,
  };

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Lightweight procedural CubeTexture IBL for realistic suit, leather & metal reflections
    this.envCubeTex = buildProceduralEnvCubeTexture();
    this.scene.environment = this.envCubeTex;
    this.scene.environmentIntensity = 0.85;

    // Atmospheric gradient sky dome with clouds, dawn sun & stars
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(ACTS[0].lighting.skyTop) },
      uBottomColor: { value: new THREE.Color(ACTS[0].lighting.skyBottom) },
      uTime: { value: 0 },
      uDawnMix: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(165, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.frustumCulled = false;
    scene.add(this.skyDome);

    // Exponential fog
    this.fog = new THREE.FogExp2(ACTS[0].lighting.fogColor, ACTS[0].lighting.fogDensity);
    scene.fog = this.fog;

    // 1. Hemisphere fill light
    this.hemiLight = new THREE.HemisphereLight(
      ACTS[0].lighting.hemiSky,
      ACTS[0].lighting.hemiGround,
      ACTS[0].lighting.hemiIntensity,
    );
    scene.add(this.hemiLight);

    // 2. Key directional light with 1536x1536 soft shadow map & tight ±11m frustum
    this.keyLight = new THREE.DirectionalLight(
      ACTS[0].lighting.keyColor,
      ACTS[0].lighting.keyIntensity,
    );
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1536, 1536);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 42;
    this.keyLight.shadow.camera.left = -11;
    this.keyLight.shadow.camera.right = 11;
    this.keyLight.shadow.camera.top = 11;
    this.keyLight.shadow.camera.bottom = -11;
    this.keyLight.shadow.bias = -0.00035;
    this.keyLight.shadow.normalBias = 0.02;
    scene.add(this.keyLight);
    scene.add(this.keyLight.target);

    // 3. Back rim directional light for crisp character silhouettes
    this.rimLight = new THREE.DirectionalLight(
      ACTS[0].lighting.rimColor,
      ACTS[0].lighting.rimIntensity,
    );
    scene.add(this.rimLight);
    scene.add(this.rimLight.target);

    // 4. Subtle cool front-fill directional light (no shadow) for clean metallic/suit highlights
    this.fillLight = new THREE.DirectionalLight('#b8d4ff', 0.48);
    scene.add(this.fillLight);
    scene.add(this.fillLight.target);
  }

  private sampleLighting(t: number): void {
    const clamped = clamp01(t);

    let idxA = 0;
    let idxB = 0;
    let alpha = 0;

    for (let i = 0; i < ACTS.length; i++) {
      const currMid = (ACTS[i].tStart + ACTS[i].tEnd) * 0.5;
      if (i === 0 && clamped <= currMid) {
        idxA = 0;
        idxB = 0;
        alpha = 0;
        break;
      }
      if (i === ACTS.length - 1) {
        idxA = i;
        idxB = i;
        alpha = 0;
        break;
      }
      const nextMid = (ACTS[i + 1].tStart + ACTS[i + 1].tEnd) * 0.5;
      if (clamped >= currMid && clamped <= nextMid) {
        idxA = i;
        idxB = i + 1;
        alpha = smoothstep((clamped - currMid) / Math.max(1e-6, nextMid - currMid));
        break;
      }
    }

    const a: ActLighting = ACTS[idxA].lighting;
    const b: ActLighting = ACTS[idxB].lighting;

    const lerpColor = (out: THREE.Color, hexA: string, hexB: string): void => {
      this.scratchA.set(hexA);
      this.scratchB.set(hexB);
      out.copy(this.scratchA).lerp(this.scratchB, alpha);
    };

    lerpColor(this.blended.skyTop, a.skyTop, b.skyTop);
    lerpColor(this.blended.skyBottom, a.skyBottom, b.skyBottom);
    lerpColor(this.blended.fogColor, a.fogColor, b.fogColor);
    lerpColor(this.blended.keyColor, a.keyColor, b.keyColor);
    lerpColor(this.blended.hemiSky, a.hemiSky, b.hemiSky);
    lerpColor(this.blended.hemiGround, a.hemiGround, b.hemiGround);
    lerpColor(this.blended.rimColor, a.rimColor, b.rimColor);

    this.blended.fogDensity = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, alpha);
    this.blended.keyIntensity = THREE.MathUtils.lerp(a.keyIntensity, b.keyIntensity, alpha);
    this.blended.hemiIntensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, alpha);
    this.blended.rimIntensity = THREE.MathUtils.lerp(a.rimIntensity, b.rimIntensity, alpha);
  }

  public update(t: number, cameraPos: THREE.Vector3, lookAtPos: THREE.Vector3, elapsed = 0): void {
    this.sampleLighting(t);

    this.skyDome.position.copy(cameraPos);
    this.skyUniforms.uTopColor.value.copy(this.blended.skyTop);
    this.skyUniforms.uBottomColor.value.copy(this.blended.skyBottom);
    this.skyUniforms.uTime.value = elapsed;
    this.skyUniforms.uDawnMix.value = smoothstep((t - 0.84) / 0.14);

    this.fog.color.copy(this.blended.fogColor);
    this.fog.density = this.blended.fogDensity;

    this.hemiLight.color.copy(this.blended.hemiSky);
    this.hemiLight.groundColor.copy(this.blended.hemiGround);
    this.hemiLight.intensity = this.blended.hemiIntensity;

    this.keyLight.color.copy(this.blended.keyColor);
    this.keyLight.intensity = this.blended.keyIntensity;
    this.keyLight.position.copy(lookAtPos).add(this.keyOffset);
    this.keyLight.target.position.copy(lookAtPos);
    this.keyLight.target.updateMatrixWorld();

    this.rimLight.color.copy(this.blended.rimColor);
    this.rimLight.intensity = this.blended.rimIntensity;
    this.rimLight.position.copy(lookAtPos).add(this.rimOffset);
    this.rimLight.target.position.copy(lookAtPos);
    this.rimLight.target.updateMatrixWorld();

    this.fillLight.position.copy(lookAtPos).add(this.fillOffset);
    this.fillLight.target.position.copy(lookAtPos);
    this.fillLight.target.updateMatrixWorld();
  }

  public dispose(): void {
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.scene.environment = null;
    this.envCubeTex.dispose();
    this.scene.fog = null;
  }
}
