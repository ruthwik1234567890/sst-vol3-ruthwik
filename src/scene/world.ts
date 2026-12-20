import * as THREE from 'three';
import { ACTS, getActAtProgress, type ActDef, type ActId, type SpeakerId } from '../story/acts';
import { preloadAllModels, TOTAL_MODEL_COUNT, type LoadProgressState } from './assetLoader';
import { ChoreographyController } from './choreography';
import { buildEnvironment, type EnvironmentRefs } from './environment';
import { EnvironmentLighting } from './lighting';

export interface ScreenProjection {
  x: number;
  y: number;
  visible: boolean;
}

export interface SceneStats {
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  jsHeapMB: number | null;
  ramLimitMB: number;
  modelCount: number;
  activeAct: ActId;
}

export interface SceneDebugApi {
  setProgress: (t: number, immediate?: boolean) => void;
  getProgress: () => number;
  getAct: () => ActDef;
  getStats: () => SceneStats;
}

declare global {
  interface Window {
    __SCENE_DEBUG__?: SceneDebugApi;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function mapProgressToCurveT(t: number): number {
  const clamped = clamp01(t);
  const actCount = ACTS.length;
  const maxSeg = actCount * 2 - 1; // 19 for 20 control points

  for (let i = 0; i < actCount; i++) {
    const act = ACTS[i];
    if (clamped <= act.tEnd || i === actCount - 1) {
      const local = clamp01((clamped - act.tStart) / Math.max(1e-6, act.tEnd - act.tStart));
      const p0 = (i * 2) / maxSeg;
      const p1 = (i * 2 + 1) / maxSeg;
      const prevMid = i === 0 ? 0 : (i * 2 - 0.5) / maxSeg;
      const nextMid = i === actCount - 1 ? 1 : (i * 2 + 1.5) / maxSeg;

      if (local < 0.15) {
        const u = local / 0.15;
        const smooth = u * u * (3 - 2 * u);
        return THREE.MathUtils.lerp(prevMid, p0, smooth);
      }
      if (local <= 0.85) {
        const u = (local - 0.15) / 0.7;
        return THREE.MathUtils.lerp(p0, p1, u);
      }
      const u = (local - 0.85) / 0.15;
      const smooth = u * u * (3 - 2 * u);
      return THREE.MathUtils.lerp(p1, nextMid, smooth);
    }
  }
  return 1;
}

function yieldPaint(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

export class ScrollWorld {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;

  private readonly container: HTMLElement;
  private readonly lighting: EnvironmentLighting;
  private readonly camPosCurve: THREE.CatmullRomCurve3;
  private readonly camLookCurve: THREE.CatmullRomCurve3;

  private envRefs: EnvironmentRefs | null = null;
  private choreography: ChoreographyController | null = null;

  private targetProgress = 0;
  private currentProgress = 0;
  private readonly currentCamPos = new THREE.Vector3();
  private readonly currentLookAt = new THREE.Vector3();
  private readonly targetCamPos = new THREE.Vector3();
  private readonly targetLookAt = new THREE.Vector3();
  private readonly projScratch = new THREE.Vector3();

  private rafId: number | null = null;
  private startTime = performance.now();
  private lastFrameTime = performance.now();
  private lastStatsPublish = 0;
  private disposed = false;

  private onFrameCallback?: (progress: number, act: ActDef) => void;

  constructor(container: HTMLElement, onFrame?: (progress: number, act: ActDef) => void) {
    this.container = container;
    this.onFrameCallback = onFrame;

    this.scene = new THREE.Scene();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 220);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.lighting = new EnvironmentLighting(this.scene);

    // 20-point CatmullRom splines (2 waypoints per Act across z = 0, -22, ..., -198)
    this.camPosCurve = new THREE.CatmullRomCurve3(
      [
        // Act 1 (z = 0)
        new THREE.Vector3(-0.2, 2.02, 6.2),
        new THREE.Vector3(0.05, 1.95, 5.75),
        // Act 2 (z = -22)
        new THREE.Vector3(0.25, 2.0, -15.8),
        new THREE.Vector3(-0.15, 1.92, -16.3),
        // Act 3 (z = -44)
        new THREE.Vector3(0.1, 1.95, -37.8),
        new THREE.Vector3(-0.25, 1.88, -38.4),
        // Act 4 (z = -66)
        new THREE.Vector3(-0.65, 1.95, -60.4),
        new THREE.Vector3(0.2, 1.78, -61.15),
        // Act 5 (z = -88)
        new THREE.Vector3(0.25, 2.0, -82.2),
        new THREE.Vector3(0.85, 2.02, -82.7),
        // Act 6 (z = -110)
        new THREE.Vector3(-0.35, 2.15, -104.4),
        new THREE.Vector3(0.2, 2.05, -105.1),
        // Act 7 (z = -132)
        new THREE.Vector3(-0.2, 2.1, -126.3),
        new THREE.Vector3(0.35, 2.0, -127.0),
        // Act 8 (z = -154)
        new THREE.Vector3(0.2, 2.0, -148.5),
        new THREE.Vector3(-0.15, 2.1, -149.25),
        // Act 9 (z = -176)
        new THREE.Vector3(-0.25, 2.1, -170.2),
        new THREE.Vector3(0.2, 2.05, -170.8),
        // Act 10 (z = -198) — cranes up & pulls back in golden dawn
        new THREE.Vector3(-0.35, 2.15, -192.2),
        new THREE.Vector3(-0.45, 3.65, -189.8),
      ],
      false,
      'catmullrom',
      0.45,
    );

    this.camLookCurve = new THREE.CatmullRomCurve3(
      [
        // Act 1
        new THREE.Vector3(-0.45, 1.35, 0.0),
        new THREE.Vector3(-0.35, 1.35, 0.0),
        // Act 2
        new THREE.Vector3(0.0, 1.32, -22.0),
        new THREE.Vector3(0.05, 1.32, -22.0),
        // Act 3
        new THREE.Vector3(0.15, 1.32, -44.0),
        new THREE.Vector3(0.0, 1.3, -44.1),
        // Act 4
        new THREE.Vector3(-0.35, 1.25, -66.1),
        new THREE.Vector3(-0.15, 1.2, -66.3),
        // Act 5
        new THREE.Vector3(-0.05, 1.38, -88.1),
        new THREE.Vector3(0.55, 1.4, -88.25),
        // Act 6
        new THREE.Vector3(-0.05, 1.42, -110.4),
        new THREE.Vector3(0.1, 1.4, -110.5),
        // Act 7
        new THREE.Vector3(0.0, 1.38, -132.3),
        new THREE.Vector3(0.2, 1.38, -132.4),
        // Act 8
        new THREE.Vector3(0.2, 1.48, -154.8),
        new THREE.Vector3(0.35, 1.45, -154.8),
        // Act 9
        new THREE.Vector3(0.0, 1.42, -176.3),
        new THREE.Vector3(0.1, 1.42, -176.3),
        // Act 10
        new THREE.Vector3(-0.4, 1.45, -198.0),
        new THREE.Vector3(-0.15, 1.5, -198.4),
      ],
      false,
      'catmullrom',
      0.45,
    );

    window.addEventListener('resize', this.handleResize);

    window.__SCENE_DEBUG__ = {
      setProgress: (t: number, immediate = true) => this.setProgress(t, immediate),
      getProgress: () => this.currentProgress,
      getAct: () => getActAtProgress(this.currentProgress),
      getStats: () => this.getStats(),
    };
  }

  public async init(onProgress?: (state: LoadProgressState) => void): Promise<void> {
    await preloadAllModels(onProgress);
    if (this.disposed) return;

    onProgress?.({
      fraction: 0.89,
      loadedCount: TOTAL_MODEL_COUNT,
      totalCount: TOTAL_MODEL_COUNT,
      loadedBytes: 0,
      totalBytes: 0,
      currentLabel: 'Assembling 10-Act stage…',
      phase: 'staging',
    });
    await yieldPaint();

    const [envRefs, choreography] = await Promise.all([
      buildEnvironment(this.scene),
      ChoreographyController.create(this.scene),
    ]);
    if (this.disposed) return;

    this.envRefs = envRefs;
    this.choreography = choreography;

    // Pre-compile shaders with all 10 act groups temporarily visible to eliminate transition stutter
    onProgress?.({
      fraction: 0.91,
      loadedCount: TOTAL_MODEL_COUNT,
      totalCount: TOTAL_MODEL_COUNT,
      loadedBytes: 0,
      totalBytes: 0,
      currentLabel: 'Pre-compiling shaders…',
      phase: 'compiling',
    });
    await yieldPaint();

    for (const g of envRefs.actGroups) g.visible = true;
    for (const g of choreography.actGroups) g.visible = true;
    this.renderer.compile(this.scene, this.camera);

    // Warm up GPU buffers, textures, and shadow maps across the entire 10-Act scroll path
    const warmupSteps = ACTS.length * 2;
    for (let i = 0; i <= warmupSteps; i++) {
      if (this.disposed) return;
      const t = i / warmupSteps;
      const activeAct = getActAtProgress(t);
      const activeIndex = activeAct.index - 1;

      onProgress?.({
        fraction: 0.92 + (i / warmupSteps) * 0.07,
        loadedCount: TOTAL_MODEL_COUNT,
        totalCount: TOTAL_MODEL_COUNT,
        loadedBytes: 0,
        totalBytes: 0,
        currentLabel: `Warming up Act ${activeAct.index} / ${ACTS.length}…`,
        phase: 'compiling',
      });

      const u = mapProgressToCurveT(t);
      this.camPosCurve.getPoint(u, this.currentCamPos);
      this.camLookCurve.getPoint(u, this.currentLookAt);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);

      this.lighting.update(t, this.currentCamPos, this.currentLookAt, 0);
      envRefs.setActiveAct(activeIndex);
      envRefs.update(0, 0.016);
      choreography.update(t, 0, envRefs, activeIndex, 0.016, true);
      this.renderer.render(this.scene, this.camera);

      if (i % 2 === 0 || i === warmupSteps) {
        await yieldPaint();
      }
    }

    const activeIndex = getActAtProgress(this.currentProgress).index - 1;
    envRefs.setActiveAct(activeIndex);
    choreography.setActiveActVisibility(activeIndex);

    this.lastFrameTime = performance.now();
    this.applyProgressImmediate(this.currentProgress);

    onProgress?.({
      fraction: 1,
      loadedCount: TOTAL_MODEL_COUNT,
      totalCount: TOTAL_MODEL_COUNT,
      loadedBytes: 0,
      totalBytes: 0,
      currentLabel: 'Ready',
      phase: 'ready',
    });

    this.startLoop();
  }

  public setProgress(t: number, immediate = false): void {
    const clamped = clamp01(t);
    this.targetProgress = clamped;
    if (immediate) {
      this.currentProgress = clamped;
      this.applyProgressImmediate(clamped);
    }
    this.publishStats(true);
  }

  private publishStats(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastStatsPublish < 500) return;
    this.lastStatsPublish = now;
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.sceneStats = JSON.stringify(this.getStats());
    }
  }

  public getProgress(): number {
    return this.currentProgress;
  }

  public getStats(): SceneStats {
    const perfWithMem = performance as Performance & {
      memory?: { usedJSHeapSize: number };
    };
    const jsHeapMB = perfWithMem.memory
      ? Math.round((perfWithMem.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10
      : null;
    const activeAct = getActAtProgress(this.currentProgress);
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      jsHeapMB,
      ramLimitMB: 384,
      modelCount: TOTAL_MODEL_COUNT,
      activeAct: activeAct.id,
    };
  }

  public getSpeakerAnchorWorld(
    speakerKey: SpeakerId,
    actId: ActId,
    outVec3: THREE.Vector3,
  ): THREE.Vector3 {
    if (this.choreography) {
      return this.choreography.getSpeakerAnchorWorld(speakerKey, actId, outVec3);
    }
    const act = ACTS.find((a) => a.id === actId) ?? ACTS[0];
    return outVec3.set(0, 1.9, act.centerZ);
  }

  public projectToScreen(worldPos: THREE.Vector3): ScreenProjection {
    this.camera.updateMatrixWorld();
    this.projScratch.copy(worldPos).project(this.camera);

    const visible =
      this.projScratch.z >= -1 &&
      this.projScratch.z <= 1 &&
      this.projScratch.x >= -1.15 &&
      this.projScratch.x <= 1.15 &&
      this.projScratch.y >= -1.15 &&
      this.projScratch.y <= 1.15;

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    return {
      x: (this.projScratch.x * 0.5 + 0.5) * width,
      y: (-this.projScratch.y * 0.5 + 0.5) * height,
      visible,
    };
  }

  private applyProgressImmediate(t: number): void {
    const u = mapProgressToCurveT(t);
    this.camPosCurve.getPoint(u, this.targetCamPos);
    this.camLookCurve.getPoint(u, this.targetLookAt);
    this.currentCamPos.copy(this.targetCamPos);
    this.currentLookAt.copy(this.targetLookAt);

    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);

    const elapsed = (performance.now() - this.startTime) * 0.001;
    const activeAct = getActAtProgress(t);
    const activeIndex = activeAct.index - 1;

    this.lighting.update(t, this.currentCamPos, this.currentLookAt, elapsed);
    if (this.envRefs) {
      this.envRefs.setActiveAct(activeIndex);
      this.envRefs.update(elapsed, 0.016);
      if (this.choreography) {
        this.choreography.update(t, elapsed, this.envRefs, activeIndex, 0.016, true);
      }
    }
    this.renderer.render(this.scene, this.camera);
    this.publishStats(true);
    if (this.onFrameCallback) {
      this.onFrameCallback(this.currentProgress, activeAct);
    }
  }

  private startLoop(): void {
    const tick = (now: number): void => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) * 0.001));
      this.lastFrameTime = now;
      const elapsed = (now - this.startTime) * 0.001;

      const progressDamp = 1 - Math.exp(-10 * dt);
      this.currentProgress = THREE.MathUtils.lerp(
        this.currentProgress,
        this.targetProgress,
        progressDamp,
      );
      if (Math.abs(this.currentProgress - this.targetProgress) < 1e-5) {
        this.currentProgress = this.targetProgress;
      }

      const u = mapProgressToCurveT(this.currentProgress);
      this.camPosCurve.getPoint(u, this.targetCamPos);
      this.camLookCurve.getPoint(u, this.targetLookAt);

      const camDamp = 1 - Math.exp(-14 * dt);
      this.currentCamPos.lerp(this.targetCamPos, camDamp);
      this.currentLookAt.lerp(this.targetLookAt, camDamp);

      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);

      const activeAct = getActAtProgress(this.currentProgress);
      const activeIndex = activeAct.index - 1;

      this.lighting.update(this.currentProgress, this.currentCamPos, this.currentLookAt, elapsed);
      if (this.envRefs) {
        this.envRefs.setActiveAct(activeIndex);
        this.envRefs.update(elapsed, dt);
        if (this.choreography) {
          this.choreography.update(
            this.currentProgress,
            elapsed,
            this.envRefs,
            activeIndex,
            dt,
            false,
          );
        }
      }

      this.renderer.render(this.scene, this.camera);
      this.publishStats(false);
      if (this.onFrameCallback) {
        this.onFrameCallback(this.currentProgress, activeAct);
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private readonly handleResize = (): void => {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    if (window.__SCENE_DEBUG__) {
      delete window.__SCENE_DEBUG__;
    }
    this.lighting.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
