import * as THREE from 'three';
import {
  cloneSceneShared,
  getCachedModelClone,
  hasCachedModel,
  loadModelCloneLazy,
} from './assetLoader';

export { cloneSceneShared };

export type JointName =
  | 'hips'
  | 'torso'
  | 'head'
  | 'arm_L'
  | 'forearm_L'
  | 'arm_R'
  | 'forearm_R'
  | 'leg_L'
  | 'shin_L'
  | 'leg_R'
  | 'shin_R';

export type Vec3Tuple = [number, number, number];

export interface JointPose {
  hips?: Vec3Tuple;
  torso?: Vec3Tuple;
  head?: Vec3Tuple;
  arm_L?: Vec3Tuple;
  forearm_L?: Vec3Tuple;
  arm_R?: Vec3Tuple;
  forearm_R?: Vec3Tuple;
  leg_L?: Vec3Tuple;
  shin_L?: Vec3Tuple;
  leg_R?: Vec3Tuple;
  shin_R?: Vec3Tuple;
  hipsYOffset?: number;
}

const JOINT_NAMES: JointName[] = [
  'hips',
  'torso',
  'head',
  'arm_L',
  'forearm_L',
  'arm_R',
  'forearm_R',
  'leg_L',
  'shin_L',
  'leg_R',
  'shin_R',
];

let nextInstanceId = 1;

export async function loadPropModel(url: string, cloneMaterials = false): Promise<THREE.Group> {
  if (hasCachedModel(url)) {
    return getCachedModelClone(url, cloneMaterials);
  }
  return loadModelCloneLazy(url, cloneMaterials);
}

interface RestTransform {
  rot: THREE.Euler;
  pos: THREE.Vector3;
}

function lerpAngle(current: number, target: number, alpha: number): number {
  return current + (target - current) * alpha;
}

export class CharacterInstance {
  public readonly root: THREE.Group;
  public readonly phaseOffset: number;
  private readonly joints: Partial<Record<JointName, THREE.Object3D>> = {};
  private readonly rest: Partial<Record<JointName, RestTransform>> = {};
  private readonly targetRot: Partial<Record<JointName, Vec3Tuple>> = {};
  private readonly worldHeadScratch = new THREE.Vector3();
  private hasAppliedPose = false;

  constructor(root: THREE.Group, phaseOffset?: number) {
    this.root = root;
    // Deterministic per-instance phase offset using golden-angle spacing
    const idx = nextInstanceId++;
    this.phaseOffset = phaseOffset !== undefined ? phaseOffset : (idx * 2.3999632297) % (Math.PI * 2);

    for (const name of JOINT_NAMES) {
      const node = this.root.getObjectByName(name);
      if (node) {
        this.joints[name] = node;
        this.rest[name] = {
          rot: node.rotation.clone(),
          pos: node.position.clone(),
        };
        this.targetRot[name] = [node.rotation.x, node.rotation.y, node.rotation.z];
      }
    }
  }

  public static async create(
    url: string,
    cloneMaterials = false,
    phaseOffset?: number,
  ): Promise<CharacterInstance> {
    const cloned = hasCachedModel(url)
      ? getCachedModelClone(url, cloneMaterials)
      : await loadModelCloneLazy(url, cloneMaterials);
    return new CharacterInstance(cloned, phaseOffset);
  }

  public setTransform(x: number, y: number, z: number, rotY: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, rotY, 0);
  }

  public applyPose(
    pose: JointPose,
    elapsed: number,
    walkPhase?: number,
    dt = 0.016,
    speaking = 0,
    immediate = false,
  ): void {
    const phase = elapsed + this.phaseOffset;
    const isWalking = walkPhase !== undefined && Math.abs(walkPhase) > 1e-4;
    const speakAmt = Math.max(0, Math.min(1, speaking));

    // Seed target rotations from rest pose + requested deltas
    for (const name of JOINT_NAMES) {
      const base = this.rest[name];
      const target = this.targetRot[name];
      if (!base || !target) continue;

      target[0] = base.rot.x;
      target[1] = base.rot.y;
      target[2] = base.rot.z;

      const delta = pose[name];
      if (delta) {
        target[0] += delta[0];
        target[1] += delta[1];
        target[2] += delta[2];
      }
    }

    // Subtle idle breathing, weight-shift hip sway, and shoulder/collar follow-through
    const breath = Math.sin(phase * 1.65);
    const sway = Math.sin(phase * 0.58) * (isWalking ? 0.35 : 1.0);
    const headSlow = Math.sin(phase * 0.78);
    const headMicro = Math.cos(phase * 1.24);

    // Speaking emphasis (subtle head nod + torso lean + expressive forearm cadence)
    const speakBeat = speakAmt > 0.01 ? Math.sin(elapsed * 6.2 + this.phaseOffset * 1.3) * speakAmt : 0;
    const speakNod = speakAmt > 0.01 ? Math.sin(elapsed * 4.1 + this.phaseOffset) * speakAmt : 0;

    if (this.targetRot.hips) {
      this.targetRot.hips[2] += sway * 0.018;
      this.targetRot.hips[1] += Math.sin(phase * 0.37) * 0.016;
    }

    if (this.targetRot.torso) {
      this.targetRot.torso[0] += breath * 0.018 + speakAmt * 0.022 + speakBeat * 0.01;
      this.targetRot.torso[2] -= sway * 0.014;
      this.targetRot.torso[1] += Math.sin(phase * 0.44) * 0.015;
    }

    if (this.targetRot.head) {
      this.targetRot.head[0] += headMicro * 0.014 - breath * 0.008 + speakNod * 0.042;
      this.targetRot.head[1] += headSlow * 0.028 + speakBeat * 0.028;
      this.targetRot.head[2] += sway * 0.012 + speakBeat * 0.015;
    }

    // Shoulder/collar follow-through with breathing and speaking
    if (this.targetRot.arm_L) {
      this.targetRot.arm_L[2] += breath * 0.012;
      this.targetRot.arm_L[0] += breath * 0.008 - speakBeat * 0.032;
    }
    if (this.targetRot.arm_R) {
      this.targetRot.arm_R[2] -= breath * 0.012;
      this.targetRot.arm_R[0] += breath * 0.008 + speakBeat * 0.038;
    }
    if (this.targetRot.forearm_L && speakAmt > 0.01) {
      this.targetRot.forearm_L[0] -= speakAmt * 0.04 + speakBeat * 0.045;
    }
    if (this.targetRot.forearm_R && speakAmt > 0.01) {
      this.targetRot.forearm_R[0] -= speakAmt * 0.05 - speakBeat * 0.055;
    }

    let hipsTargetX = this.rest.hips ? this.rest.hips.pos.x + sway * 0.016 : 0;
    let hipsTargetY = this.rest.hips
      ? this.rest.hips.pos.y + (pose.hipsYOffset ?? 0) + breath * 0.004
      : 0;
    const hipsTargetZ = this.rest.hips ? this.rest.hips.pos.z : 0;

    // Smooth natural walk stride cycle with knee lag & arm counter-swing
    if (isWalking && walkPhase !== undefined) {
      const stride = Math.sin(walkPhase);
      const halfStride = Math.sin(walkPhase - 0.35);
      const kneeL = Math.pow(Math.max(0, -Math.cos(walkPhase - 0.25)), 1.15) * 0.52;
      const kneeR = Math.pow(Math.max(0, Math.cos(walkPhase - 0.25)), 1.15) * 0.52;

      if (this.targetRot.leg_L) this.targetRot.leg_L[0] += stride * 0.44;
      if (this.targetRot.leg_R) this.targetRot.leg_R[0] -= stride * 0.44;
      if (this.targetRot.shin_L) this.targetRot.shin_L[0] += kneeL;
      if (this.targetRot.shin_R) this.targetRot.shin_R[0] += kneeR;
      if (this.targetRot.arm_L) this.targetRot.arm_L[0] -= halfStride * 0.31;
      if (this.targetRot.arm_R) this.targetRot.arm_R[0] += halfStride * 0.31;
      if (this.targetRot.forearm_L) this.targetRot.forearm_L[0] -= Math.max(0, -halfStride) * 0.18;
      if (this.targetRot.forearm_R) this.targetRot.forearm_R[0] -= Math.max(0, halfStride) * 0.18;
      if (this.targetRot.hips) {
        this.targetRot.hips[1] += stride * 0.045;
        this.targetRot.hips[2] += Math.cos(walkPhase) * 0.024;
      }
      if (this.targetRot.torso) {
        this.targetRot.torso[1] -= stride * 0.04;
      }

      hipsTargetY += Math.abs(Math.cos(walkPhase)) * 0.036;
      hipsTargetX += Math.sin(walkPhase) * 0.012;
    }

    const alpha = immediate || !this.hasAppliedPose ? 1 : 1 - Math.exp(-12 * Math.max(0.001, dt));
    this.hasAppliedPose = true;

    for (const name of JOINT_NAMES) {
      const node = this.joints[name];
      const target = this.targetRot[name];
      if (!node || !target) continue;

      if (alpha >= 0.999) {
        node.rotation.x = target[0];
        node.rotation.y = target[1];
        node.rotation.z = target[2];
      } else {
        node.rotation.x = lerpAngle(node.rotation.x, target[0], alpha);
        node.rotation.y = lerpAngle(node.rotation.y, target[1], alpha);
        node.rotation.z = lerpAngle(node.rotation.z, target[2], alpha);
      }
    }

    const hips = this.joints.hips;
    if (hips && this.rest.hips) {
      if (alpha >= 0.999) {
        hips.position.set(hipsTargetX, hipsTargetY, hipsTargetZ);
      } else {
        hips.position.x = lerpAngle(hips.position.x, hipsTargetX, alpha);
        hips.position.y = lerpAngle(hips.position.y, hipsTargetY, alpha);
        hips.position.z = lerpAngle(hips.position.z, hipsTargetZ, alpha);
      }
    }
  }

  public attachProp(
    jointName: 'forearm_L' | 'forearm_R',
    prop: THREE.Object3D,
    offset: Vec3Tuple = [0, -0.22, 0.15],
    rot: Vec3Tuple = [0, 0, 0],
  ): void {
    const joint = this.joints[jointName] ?? this.root;
    prop.position.set(offset[0], offset[1], offset[2]);
    prop.rotation.set(rot[0], rot[1], rot[2]);
    joint.add(prop);
  }

  public getHeadWorldPos(out: THREE.Vector3): THREE.Vector3 {
    const head = this.joints.head;
    if (head) {
      head.getWorldPosition(this.worldHeadScratch);
      out.copy(this.worldHeadScratch);
      out.y += 0.56;
      return out;
    }
    this.root.getWorldPosition(out);
    out.y += 2.04;
    return out;
  }
}
