import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { enrichGltfMaterials } from './pbrEnricher';

export interface ModelManifestEntry {
  url: string;
  label: string;
}

export type LoadPhase = 'models' | 'unpacking' | 'staging' | 'compiling' | 'ready';

export interface LoadProgressState {
  fraction: number;
  loadedCount: number;
  totalCount: number;
  loadedBytes: number;
  totalBytes: number;
  currentLabel: string;
  phase: LoadPhase;
}

export const MODEL_MANIFEST: readonly ModelManifestEntry[] = [
  { url: './models/ruthwik.glb', label: 'Ruthwik' },
  { url: './models/rohan.glb', label: 'Rohan' },
  { url: './models/priya.glb', label: 'Priya' },
  { url: './models/daniel.glb', label: 'Daniel' },
  { url: './models/bulldozer.glb', label: 'Bulldozer' },
  { url: './models/anchor_desk.glb', label: 'Anchor Desk' },
  { url: './models/camera_rig.glb', label: 'Cinema Camera Rig' },
  { url: './models/briefcase.glb', label: 'Briefcase' },
  { url: './models/dossier.glb', label: 'RTI Dossier' },
  { url: './models/petition_scroll.glb', label: 'Petition Scroll' },
  { url: './models/executive_desk.glb', label: 'Executive Desk' },
  { url: './models/tower_crane.glb', label: 'Tower Crane' },
  { url: './models/streetlamp.glb', label: 'Streetlamp' },
  { url: './models/studio_tripod.glb', label: 'Studio Tripod' },
  { url: './models/edit_console.glb', label: 'Edit Console' },
  { url: './models/court_barricade.glb', label: 'Court Barricade' },
  { url: './models/tin_shelter.glb', label: 'Corrugated Shelter' },
  { url: './models/studio_podium.glb', label: 'Studio Podium' },
] as const;

export const TOTAL_MODEL_COUNT = MODEL_MANIFEST.length;

const BATCH_CONCURRENCY = 4;
const DOWNLOAD_PROGRESS_CEILING = 0.42;
const MODELS_PROGRESS_CEILING = 0.86;

const loader = new GLTFLoader();
// Stores ONLY parsed THREE.Group templates (shared BufferGeometry + Material; no raw ArrayBuffers)
const templateCache = new Map<string, THREE.Group>();
const inFlightCache = new Map<string, Promise<THREE.Group>>();
let preloadPromise: Promise<void> | null = null;

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

export function cloneSceneShared(source: THREE.Object3D, cloneMaterials = false): THREE.Group {
  const clone = source.clone(true) as THREE.Group;
  clone.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (cloneMaterials) {
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => m.clone());
        } else if (mesh.material) {
          mesh.material = mesh.material.clone();
        }
      }
    }
  });
  return clone;
}

export function hasCachedModel(url: string): boolean {
  return templateCache.has(url);
}

export function getCachedModelClone(url: string, cloneMaterials = false): THREE.Group {
  const template = templateCache.get(url);
  if (!template) {
    throw new Error(`Model not preloaded in cache: ${url}`);
  }
  return cloneSceneShared(template, cloneMaterials);
}

function loadSingleModel(
  url: string,
  onByteProgress?: (loaded: number, total: number, computable: boolean) => void,
): Promise<THREE.Group> {
  const existing = templateCache.get(url);
  if (existing) {
    return Promise.resolve(existing);
  }
  const pending = inFlightCache.get(url);
  if (pending) {
    return pending;
  }

  const promise = new Promise<THREE.Group>((resolve, reject) => {
    // No timeout: loads patiently until complete
    loader.load(
      url,
      (gltf: GLTF) => {
        const template = gltf.scene;
        enrichGltfMaterials(template);
        templateCache.set(url, template);
        inFlightCache.delete(url);
        resolve(template);
      },
      (event: ProgressEvent<EventTarget>) => {
        if (onByteProgress) {
          const computable = Boolean(event && event.lengthComputable && event.total > 0);
          onByteProgress(event?.loaded ?? 0, computable ? event.total : 0, computable);
        }
      },
      (err: unknown) => {
        inFlightCache.delete(url);
        reject(err instanceof Error ? err : new Error(`Failed to load model: ${url}`));
      },
    );
  });

  inFlightCache.set(url, promise);
  return promise;
}

export async function loadModelCloneLazy(url: string, cloneMaterials = false): Promise<THREE.Group> {
  const template = await loadSingleModel(url);
  return cloneSceneShared(template, cloneMaterials);
}

function downloadArrayBuffer(
  url: string,
  onByteProgress?: (loaded: number, total: number, computable: boolean) => void,
): Promise<ArrayBuffer> {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.responseType = 'arraybuffer';
    xhr.onprogress = (event) => {
      if (onByteProgress) {
        const computable = Boolean(event.lengthComputable && event.total > 0);
        onByteProgress(event.loaded ?? 0, computable ? event.total : 0, computable);
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.response as ArrayBuffer);
      } else {
        reject(new Error(`Failed to fetch model (${xhr.status}): ${url}`));
      }
    };
    xhr.onerror = () => {
      reject(new Error(`Network error loading model: ${url}`));
    };
    xhr.send();
  });
}

function parseGlbBuffer(url: string, buffer: ArrayBuffer): Promise<THREE.Group> {
  return new Promise<THREE.Group>((resolve, reject) => {
    loader.parse(
      buffer,
      '',
      (gltf: GLTF) => resolve(gltf.scene),
      (err: unknown) => {
        reject(err instanceof Error ? err : new Error(`Failed to parse model: ${url}`));
      },
    );
  });
}

export function preloadAllModels(
  onProgress?: (state: LoadProgressState) => void,
): Promise<void> {
  if (preloadPromise) {
    return preloadPromise;
  }

  const totalCount = MODEL_MANIFEST.length;
  const perAssetDownload = new Float64Array(totalCount);
  const perAssetLoadedBytes = new Float64Array(totalCount);
  const perAssetTotalBytes = new Float64Array(totalCount);
  const buffers: Array<ArrayBuffer | null> = new Array(totalCount).fill(null);

  let downloadedCount = 0;
  let unpackedCount = 0;
  let phase: LoadPhase = 'models';
  let currentLabel = MODEL_MANIFEST[0]?.label ?? 'Assets';

  const emitProgress = (): void => {
    if (!onProgress) return;
    let sumDownload = 0;
    let loadedBytes = 0;
    let totalBytes = 0;
    for (let i = 0; i < totalCount; i++) {
      sumDownload += perAssetDownload[i];
      loadedBytes += perAssetLoadedBytes[i];
      totalBytes += perAssetTotalBytes[i];
    }
    const dlFraction = totalCount > 0 ? Math.min(1, sumDownload / totalCount) : 1;
    const unpackFraction = totalCount > 0 ? Math.min(1, unpackedCount / totalCount) : 1;
    const fraction =
      dlFraction * DOWNLOAD_PROGRESS_CEILING +
      unpackFraction * (MODELS_PROGRESS_CEILING - DOWNLOAD_PROGRESS_CEILING);

    onProgress({
      fraction,
      loadedCount: phase === 'unpacking' ? unpackedCount : downloadedCount,
      totalCount,
      loadedBytes,
      totalBytes,
      currentLabel,
      phase,
    });
  };

  preloadPromise = (async () => {
    emitProgress();
    let nextDownloadIdx = 0;
    let nextUnpackIdx = 0;
    let unpackActive = false;

    const tryUnpackQueue = async (): Promise<void> => {
      if (unpackActive) return;
      unpackActive = true;
      try {
        while (nextUnpackIdx < totalCount) {
          const idx = nextUnpackIdx;
          const buf = buffers[idx];
          if (!buf) break;
          buffers[idx] = null; // Free reference immediately as we begin parsing

          const entry = MODEL_MANIFEST[idx];
          phase = 'unpacking';
          currentLabel = entry.label;
          emitProgress();
          await yieldFrame();

          let template = templateCache.get(entry.url);
          if (!template) {
            template = await parseGlbBuffer(entry.url, buf);
            await yieldFrame();
            enrichGltfMaterials(template);
            templateCache.set(entry.url, template);
          }

          unpackedCount += 1;
          nextUnpackIdx += 1;
          currentLabel = entry.label;
          emitProgress();
          await yieldFrame();
        }
      } finally {
        unpackActive = false;
      }
    };

    const downloadWorker = async (): Promise<void> => {
      while (nextDownloadIdx < totalCount) {
        const idx = nextDownloadIdx++;
        const entry = MODEL_MANIFEST[idx];
        if (!templateCache.has(entry.url)) {
          const buf = await downloadArrayBuffer(entry.url, (loaded, total, computable) => {
            perAssetLoadedBytes[idx] = loaded;
            if (computable) {
              perAssetTotalBytes[idx] = total;
              perAssetDownload[idx] = Math.min(0.99, loaded / total);
            } else if (perAssetDownload[idx] < 0.5) {
              perAssetDownload[idx] = 0.5;
            }
            emitProgress();
          });
          buffers[idx] = buf;
          perAssetLoadedBytes[idx] = buf.byteLength;
          perAssetTotalBytes[idx] = buf.byteLength;
        }
        perAssetDownload[idx] = 1;
        downloadedCount += 1;
        if (phase === 'models') {
          currentLabel = entry.label;
        }
        emitProgress();

        // Trigger sequential unpack of ready GLBs while remaining downloads continue in parallel
        void tryUnpackQueue();
      }
    };

    const workers: Promise<void>[] = [];
    const workerCount = Math.min(BATCH_CONCURRENCY, totalCount);
    for (let i = 0; i < workerCount; i++) {
      workers.push(downloadWorker());
    }
    await Promise.all(workers);

    // Ensure every remaining downloaded GLB finishes unpacking in order
    while (nextUnpackIdx < totalCount) {
      await tryUnpackQueue();
      if (nextUnpackIdx < totalCount) {
        await yieldFrame();
      }
    }
  })();

  return preloadPromise;
}
