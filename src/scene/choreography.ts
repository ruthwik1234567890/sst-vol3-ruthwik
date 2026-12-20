import * as THREE from 'three';
import { ACTS, getActiveBeats, type ActId, type SpeakerId } from '../story/acts';
import { CharacterInstance, loadPropModel, type JointPose } from './characterRig';
import type { EnvironmentRefs } from './environment';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

interface AttachedPropHandles {
  briefcase2: THREE.Group;
  briefcase2BaseRot: THREE.Euler;
  briefcase5: THREE.Group;
  briefcase5BaseRot: THREE.Euler;
  petition3: THREE.Group;
  petition3BaseRot: THREE.Euler;
  petition3Bow: THREE.Object3D | null;
  petition4: THREE.Group;
  petition4BaseRot: THREE.Euler;
  petition4Bow: THREE.Object3D | null;
  danielCam4: THREE.Group;
  danielCam4BaseRot: THREE.Euler;
  danielCam4FocusRing: THREE.Object3D | null;
  dossier6: THREE.Group;
  dossier6FrontCover: THREE.Object3D | null;
  dossier6CoverBaseRotY: number;
}

export interface ActorRigSet {
  act1: { ruthwik: CharacterInstance };
  act2: { rohan: CharacterInstance; ruthwik: CharacterInstance };
  act3: { priya: CharacterInstance; daniel: CharacterInstance };
  act4: { priya: CharacterInstance; daniel: CharacterInstance };
  act5: { rohan: CharacterInstance; ruthwik: CharacterInstance };
  act6: { daniel: CharacterInstance; ruthwik: CharacterInstance };
  act7: { daniel: CharacterInstance; priya: CharacterInstance; ruthwik: CharacterInstance };
  act8: { ruthwik: CharacterInstance; priya: CharacterInstance };
  act9: { daniel: CharacterInstance; ruthwik: CharacterInstance };
  act10: {
    ruthwik: CharacterInstance;
    priya: CharacterInstance;
    daniel: CharacterInstance;
  };
}

export class ChoreographyController {
  private readonly rigs: ActorRigSet;
  public readonly actGroups: THREE.Group[];
  private readonly props: AttachedPropHandles;
  private readonly speakerLookup = new Map<string, CharacterInstance>();
  private readonly speakingMap = new Map<string, number>();

  private constructor(
    rigs: ActorRigSet,
    actGroups: THREE.Group[],
    props: AttachedPropHandles,
  ) {
    this.rigs = rigs;
    this.actGroups = actGroups;
    this.props = props;

    this.register('act1', 'ruthwik', rigs.act1.ruthwik);

    this.register('act2', 'rohan', rigs.act2.rohan);
    this.register('act2', 'ruthwik', rigs.act2.ruthwik);

    this.register('act3', 'priya', rigs.act3.priya);
    this.register('act3', 'daniel', rigs.act3.daniel);

    this.register('act4', 'priya', rigs.act4.priya);
    this.register('act4', 'daniel', rigs.act4.daniel);

    this.register('act5', 'rohan', rigs.act5.rohan);
    this.register('act5', 'ruthwik', rigs.act5.ruthwik);

    this.register('act6', 'daniel', rigs.act6.daniel);
    this.register('act6', 'ruthwik', rigs.act6.ruthwik);

    this.register('act7', 'daniel', rigs.act7.daniel);
    this.register('act7', 'priya', rigs.act7.priya);
    this.register('act7', 'ruthwik', rigs.act7.ruthwik);

    this.register('act8', 'ruthwik', rigs.act8.ruthwik);
    this.register('act8', 'priya', rigs.act8.priya);

    this.register('act9', 'daniel', rigs.act9.daniel);
    this.register('act9', 'ruthwik', rigs.act9.ruthwik);

    this.register('act10', 'ruthwik', rigs.act10.ruthwik);
    this.register('act10', 'priya', rigs.act10.priya);
    this.register('act10', 'daniel', rigs.act10.daniel);
  }

  private register(actId: ActId, speaker: SpeakerId, instance: CharacterInstance): void {
    this.speakerLookup.set(`${actId}:${speaker}`, instance);
  }

  public static async create(scene: THREE.Scene): Promise<ChoreographyController> {
    const [
      a1Ruthwik,
      a2Rohan,
      a2Ruthwik,
      a3Priya,
      a3Daniel,
      a4Priya,
      a4Daniel,
      a5Rohan,
      a5Ruthwik,
      a6Daniel,
      a6Ruthwik,
      a7Daniel,
      a7Priya,
      a7Ruthwik,
      a8Ruthwik,
      a8Priya,
      a9Daniel,
      a9Ruthwik,
      a10Ruthwik,
      a10Priya,
      a10Daniel,
      briefcase2,
      briefcase5,
      petition3,
      petition4,
      danielCam4,
      dossier6,
    ] = await Promise.all([
      CharacterInstance.create('./models/ruthwik.glb'),
      CharacterInstance.create('./models/rohan.glb'),
      CharacterInstance.create('./models/ruthwik.glb'),
      CharacterInstance.create('./models/priya.glb'),
      CharacterInstance.create('./models/daniel.glb'),
      CharacterInstance.create('./models/priya.glb'),
      CharacterInstance.create('./models/daniel.glb'),
      CharacterInstance.create('./models/rohan.glb'),
      CharacterInstance.create('./models/ruthwik.glb'),
      CharacterInstance.create('./models/daniel.glb'),
      CharacterInstance.create('./models/ruthwik.glb'),
      CharacterInstance.create('./models/daniel.glb'),
      CharacterInstance.create('./models/priya.glb'),
      CharacterInstance.create('./models/ruthwik.glb'),
      CharacterInstance.create('./models/ruthwik.glb'),
      CharacterInstance.create('./models/priya.glb'),
      CharacterInstance.create('./models/daniel.glb'),
      CharacterInstance.create('./models/ruthwik.glb'),
      CharacterInstance.create('./models/ruthwik.glb'),
      CharacterInstance.create('./models/priya.glb'),
      CharacterInstance.create('./models/daniel.glb'),
      loadPropModel('./models/briefcase.glb'),
      loadPropModel('./models/briefcase.glb'),
      loadPropModel('./models/petition_scroll.glb'),
      loadPropModel('./models/petition_scroll.glb'),
      loadPropModel('./models/camera_rig.glb'),
      loadPropModel('./models/dossier.glb'),
    ]);

    // Attach Act-specific Sculta props (forward z tuned for 0.25m-deep blocky arms)
    a2Rohan.attachProp('forearm_R', briefcase2, [0, -0.24, 0.15], [0, Math.PI * 0.5, 0]);
    a3Priya.attachProp('forearm_R', petition3, [0, -0.22, 0.15], [0.4, 0, 0]);
    a4Priya.attachProp('forearm_R', petition4, [0, -0.22, 0.15], [0.4, 0, 0]);
    danielCam4.scale.setScalar(0.52);
    a4Daniel.attachProp('forearm_R', danielCam4, [0.05, -0.26, 0.16], [1.65, 0, 0]);
    a5Rohan.attachProp('forearm_R', briefcase5, [0, -0.24, 0.15], [0, Math.PI * 0.5, 0]);
    a6Daniel.attachProp('forearm_R', dossier6, [0, -0.2, 0.16], [0.55, 0, 0]);

    const dossier6FrontCover = dossier6.getObjectByName('front_cover') ?? null;
    const props: AttachedPropHandles = {
      briefcase2,
      briefcase2BaseRot: briefcase2.rotation.clone(),
      briefcase5,
      briefcase5BaseRot: briefcase5.rotation.clone(),
      petition3,
      petition3BaseRot: petition3.rotation.clone(),
      petition3Bow: petition3.getObjectByName('ribbon_bow') ?? null,
      petition4,
      petition4BaseRot: petition4.rotation.clone(),
      petition4Bow: petition4.getObjectByName('ribbon_bow') ?? null,
      danielCam4,
      danielCam4BaseRot: danielCam4.rotation.clone(),
      danielCam4FocusRing: danielCam4.getObjectByName('focus_ring') ?? null,
      dossier6,
      dossier6FrontCover,
      dossier6CoverBaseRotY: dossier6FrontCover ? dossier6FrontCover.rotation.y : 0,
    };

    const rigs: ActorRigSet = {
      act1: { ruthwik: a1Ruthwik },
      act2: { rohan: a2Rohan, ruthwik: a2Ruthwik },
      act3: { priya: a3Priya, daniel: a3Daniel },
      act4: { priya: a4Priya, daniel: a4Daniel },
      act5: { rohan: a5Rohan, ruthwik: a5Ruthwik },
      act6: { daniel: a6Daniel, ruthwik: a6Ruthwik },
      act7: { daniel: a7Daniel, priya: a7Priya, ruthwik: a7Ruthwik },
      act8: { ruthwik: a8Ruthwik, priya: a8Priya },
      act9: { daniel: a9Daniel, ruthwik: a9Ruthwik },
      act10: { ruthwik: a10Ruthwik, priya: a10Priya, daniel: a10Daniel },
    };

    const actGroups: THREE.Group[] = [];
    const addActGroup = (instances: CharacterInstance[]): void => {
      const g = new THREE.Group();
      for (const inst of instances) {
        g.add(inst.root);
      }
      scene.add(g);
      actGroups.push(g);
    };

    addActGroup([a1Ruthwik]);
    addActGroup([a2Rohan, a2Ruthwik]);
    addActGroup([a3Priya, a3Daniel]);
    addActGroup([a4Priya, a4Daniel]);
    addActGroup([a5Rohan, a5Ruthwik]);
    addActGroup([a6Daniel, a6Ruthwik]);
    addActGroup([a7Daniel, a7Priya, a7Ruthwik]);
    addActGroup([a8Ruthwik, a8Priya]);
    addActGroup([a9Daniel, a9Ruthwik]);
    addActGroup([a10Ruthwik, a10Priya, a10Daniel]);

    const controller = new ChoreographyController(rigs, actGroups, props);
    controller.setActiveActVisibility(0);
    return controller;
  }

  public setActiveActVisibility(activeActIndex: number): void {
    for (let i = 0; i < this.actGroups.length; i++) {
      this.actGroups[i].visible = Math.abs(i - activeActIndex) <= 1;
    }
  }

  private actLocalProgress(t: number, actIndex: number): number {
    const act = ACTS[actIndex];
    return clamp01((t - act.tStart) / Math.max(1e-6, act.tEnd - act.tStart));
  }

  private getSpeaking(actId: ActId, speaker: SpeakerId): number {
    return this.speakingMap.get(`${actId}:${speaker}`) ?? 0;
  }

  public update(
    t: number,
    elapsed: number,
    envRefs: EnvironmentRefs,
    activeActIndex: number,
    dt = 0.016,
    immediate = false,
  ): void {
    this.setActiveActVisibility(activeActIndex);

    // Determine active speaking intensity from dialogue beats
    this.speakingMap.clear();
    const activeBeats = getActiveBeats(t);
    for (const beat of activeBeats) {
      if (beat.style === 'thought') continue;
      const key = `${beat.actId}:${beat.speaker}`;
      const boost = beat.style === 'shout' ? 1.0 : 0.72;
      const intensity = beat.opacity * boost;
      const prev = this.speakingMap.get(key) ?? 0;
      if (intensity > prev) {
        this.speakingMap.set(key, intensity);
      }
    }

    if (Math.abs(0 - activeActIndex) <= 1) {
      this.updateAct1(this.actLocalProgress(t, 0), elapsed, dt, immediate);
    }
    if (Math.abs(1 - activeActIndex) <= 1) {
      this.updateAct2(this.actLocalProgress(t, 1), elapsed, dt, immediate);
    }
    if (Math.abs(2 - activeActIndex) <= 1) {
      this.updateAct3(this.actLocalProgress(t, 2), elapsed, dt, immediate);
    }
    if (Math.abs(3 - activeActIndex) <= 1) {
      this.updateAct4(this.actLocalProgress(t, 3), elapsed, envRefs, dt, immediate);
    }
    if (Math.abs(4 - activeActIndex) <= 1) {
      this.updateAct5(t, elapsed, dt, immediate);
    }
    if (Math.abs(5 - activeActIndex) <= 1) {
      this.updateAct6(this.actLocalProgress(t, 5), elapsed, dt, immediate);
    }
    if (Math.abs(6 - activeActIndex) <= 1) {
      this.updateAct7(this.actLocalProgress(t, 6), elapsed, dt, immediate);
    }
    if (Math.abs(7 - activeActIndex) <= 1) {
      this.updateAct8(this.actLocalProgress(t, 7), elapsed, envRefs, dt, immediate);
    }
    if (Math.abs(8 - activeActIndex) <= 1) {
      this.updateAct9(this.actLocalProgress(t, 8), elapsed, dt, immediate);
    }
    if (Math.abs(9 - activeActIndex) <= 1) {
      this.updateAct10(this.actLocalProgress(t, 9), elapsed, dt, immediate);
    }
  }

  private updateAct1(localT: number, elapsed: number, dt: number, immediate: boolean): void {
    const turn = smoothstep(0.15, 0.75, localT);
    this.rigs.act1.ruthwik.setTransform(-0.85, 0.06, 0.15, lerp(-1.12, -0.32, turn));
    this.rigs.act1.ruthwik.applyPose(
      {
        hips: [0, lerp(-0.08, 0.04, turn), 0.022],
        torso: [0.025, lerp(-0.16, 0.09, turn), -0.018],
        head: [0.02, lerp(-0.22, 0.1, turn), -0.01],
        arm_L: [-0.14, 0.08, 0.06],
        forearm_L: [-0.46, 0, -0.06],
        arm_R: [-0.1, -0.06, -0.05],
        forearm_R: [-0.38, 0, 0.05],
        leg_L: [-0.04, 0.06, 0.02],
        shin_L: [0.06, 0, 0],
        leg_R: [0.04, -0.06, -0.02],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act1', 'ruthwik'),
      immediate,
    );
  }

  private updateAct2(localT: number, elapsed: number, dt: number, immediate: boolean): void {
    const thrust = smoothstep(0.1, 0.55, localT);
    const raise = smoothstep(0.45, 0.85, localT);

    this.rigs.act2.rohan.setTransform(-1.02, 0.06, -22.05, 0.78);
    this.rigs.act2.rohan.applyPose(
      {
        hips: [0, 0.04, -0.02],
        torso: [lerp(0.02, 0.15, thrust), 0.08, 0.015],
        head: [-0.03, 0.12, 0],
        arm_R: [lerp(-0.16, -0.78, thrust), -0.06, -0.06],
        forearm_R: [lerp(-0.38, -0.52, thrust), 0, 0],
        arm_L: [-0.16, 0.08, 0.07],
        forearm_L: [-0.48, 0, -0.05],
        leg_L: [-0.04, 0.05, 0.015],
        leg_R: [0.04, -0.05, -0.015],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act2', 'rohan'),
      immediate,
    );

    // Briefcase inertial pendulum lag as Rohan thrusts it forward
    this.props.briefcase2.rotation.x =
      this.props.briefcase2BaseRot.x + Math.sin(elapsed * 2.1) * 0.04 + Math.sin(thrust * Math.PI) * 0.12;
    this.props.briefcase2.rotation.z =
      this.props.briefcase2BaseRot.z + Math.cos(elapsed * 1.6) * 0.03;

    this.rigs.act2.ruthwik.setTransform(0.95, 0.06, -21.9, -0.68);
    this.rigs.act2.ruthwik.applyPose(
      {
        hips: [0, -0.03, 0.02],
        torso: [0.02, -0.1, -0.015],
        head: [0.02, -0.14, 0.01],
        arm_L: [lerp(-0.12, -0.56, raise), 0.08, 0.08],
        forearm_L: [lerp(-0.36, -0.78, raise), 0, -0.06],
        arm_R: [-0.1, -0.06, -0.05],
        forearm_R: [-0.4, 0, 0.04],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act2', 'ruthwik'),
      immediate,
    );
  }

  private updateAct3(localT: number, elapsed: number, dt: number, immediate: boolean): void {
    const rush = smoothstep(0.08, 0.65, localT);
    const react = smoothstep(0.4, 0.9, localT);

    this.rigs.act3.priya.setTransform(1.25 - rush * 0.45, 0, -43.9, -0.58);
    this.rigs.act3.priya.applyPose(
      {
        torso: [0.06, -0.06, 0],
        head: [-0.03, -0.08, 0],
        arm_R: [lerp(-0.22, -0.96, rush), -0.06, -0.06],
        forearm_R: [lerp(-0.42, -0.62, rush), 0, 0],
        arm_L: [-0.14, 0.08, 0.06],
        forearm_L: [-0.46, 0, -0.04],
      },
      elapsed,
      rush > 0.04 && rush < 0.96 ? rush * Math.PI * 2.5 : 0,
      dt,
      this.getSpeaking('act3', 'priya'),
      immediate,
    );

    // Petition scroll emphatic tilt & ribbon bow flutter
    this.props.petition3.rotation.x =
      this.props.petition3BaseRot.x + Math.sin(elapsed * 2.8) * 0.06 + rush * 0.14;
    if (this.props.petition3Bow) {
      this.props.petition3Bow.rotation.z = Math.sin(elapsed * 6.5) * 0.08;
    }

    this.rigs.act3.daniel.setTransform(-0.85, 0, -44.2, 0.52);
    this.rigs.act3.daniel.applyPose(
      {
        hips: [0, 0.03, 0.018],
        torso: [lerp(0.03, 0.12, react), 0.08, -0.015],
        head: [-0.02, 0.1, 0],
        arm_L: [-0.26, 0.08, 0.06],
        forearm_L: [-0.54, 0, -0.05],
        arm_R: [lerp(-0.18, -0.68, react), -0.06, -0.05],
        forearm_R: [-0.52, 0, 0],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act3', 'daniel'),
      immediate,
    );
  }

  private updateAct4(
    localT: number,
    elapsed: number,
    envRefs: EnvironmentRefs,
    dt: number,
    immediate: boolean,
  ): void {
    const roll = smoothstep(0.05, 0.85, localT);
    envRefs.act4Bulldozer.root.position.z = envRefs.act4Bulldozer.baseZ + roll * 1.4;
    if (envRefs.act4Bulldozer.bladeAssembly) {
      envRefs.act4Bulldozer.bladeAssembly.rotation.x = lerp(0.05, 0.28, roll);
    }

    const step = smoothstep(0.12, 0.65, localT);
    this.rigs.act4.priya.setTransform(-1.5, 0, -65.85 + step * 0.55, 0.45);
    const priyaPose: JointPose = {
      torso: [0.06, 0.08, 0],
      head: [-0.05, 0.1, 0],
      arm_R: [lerp(-0.35, -1.45, step), 0, -0.15],
      forearm_R: [lerp(-0.4, -0.65, step), 0, 0],
      arm_L: [-0.2, 0, 0.18],
      forearm_L: [-0.35, 0, 0],
    };
    this.rigs.act4.priya.applyPose(
      priyaPose,
      elapsed,
      step > 0.05 && step < 0.95 ? step * Math.PI * 2 : 0,
      dt,
      this.getSpeaking('act4', 'priya'),
      immediate,
    );

    // Petition scroll emphatic raised tilt & bow flutter in pre-dawn wind
    this.props.petition4.rotation.x =
      this.props.petition4BaseRot.x + Math.sin(elapsed * 3.4) * 0.07 + step * 0.18;
    if (this.props.petition4Bow) {
      this.props.petition4Bow.rotation.z = Math.sin(elapsed * 7.8) * 0.12;
      this.props.petition4Bow.rotation.x = Math.cos(elapsed * 5.2) * 0.05;
    }

    const crouch = smoothstep(0.25, 0.78, localT);
    this.rigs.act4.daniel.setTransform(0.35, 0, -64.85, -0.38);
    this.rigs.act4.daniel.applyPose(
      {
        // Matched to bent-knee height loss (~0.105m) so boots stay planted at y=0
        hipsYOffset: lerp(0, -0.105, crouch),
        torso: [lerp(0.06, 0.22, crouch), 0.04, 0],
        head: [-0.12, 0.06, 0],
        leg_L: [lerp(-0.04, -0.58, crouch), 0.05, 0],
        shin_L: [lerp(0.04, 0.94, crouch), 0, 0],
        leg_R: [lerp(0.04, -0.5, crouch), -0.05, 0],
        shin_R: [lerp(0.04, 0.84, crouch), 0, 0],
        arm_R: [-0.88, 0.12, -0.05],
        forearm_R: [-0.82, 0, 0],
        arm_L: [-0.68, -0.18, 0.06],
        forearm_L: [-0.74, 0, 0],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act4', 'daniel'),
      immediate,
    );

    // Subtle handheld stabilization & focus-ring pull on Daniel's camera
    this.props.danielCam4.rotation.x =
      this.props.danielCam4BaseRot.x + Math.sin(elapsed * 1.9) * 0.018;
    this.props.danielCam4.rotation.y =
      this.props.danielCam4BaseRot.y + Math.cos(elapsed * 1.35) * 0.022;
    if (this.props.danielCam4FocusRing) {
      this.props.danielCam4FocusRing.rotation.z = Math.sin(elapsed * 0.9) * 0.22;
    }
  }

  private updateAct5(t: number, elapsed: number, dt: number, immediate: boolean): void {
    const threaten = smoothstep(0.41, 0.455, t);
    const recoil = smoothstep(0.465, 0.498, t);

    this.rigs.act5.rohan.setTransform(-1.35 - recoil * 0.22, 0, -88.0, 0.88);
    this.rigs.act5.rohan.applyPose(
      {
        hips: [0, 0.04, -0.02],
        torso: [lerp(0.14, -0.07, recoil), lerp(0.1, -0.18, recoil), 0.015],
        head: [lerp(-0.03, 0.07, recoil), 0.12, 0],
        arm_R: [lerp(-0.14, -0.92, threaten) + recoil * 0.48, -0.06, -0.06],
        forearm_R: [lerp(-0.38, -0.44, threaten), 0, 0],
        arm_L: [-0.22, 0.08, 0.08],
        forearm_L: [-0.56, 0, -0.06],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act5', 'rohan'),
      immediate,
    );

    // Briefcase inertial swing on recoil
    this.props.briefcase5.rotation.x =
      this.props.briefcase5BaseRot.x +
      Math.sin(elapsed * 2.4) * 0.045 -
      Math.sin(recoil * Math.PI) * 0.18;
    this.props.briefcase5.rotation.z =
      this.props.briefcase5BaseRot.z + Math.cos(elapsed * 1.9) * 0.035;

    const pivot = smoothstep(0.43, 0.465, t);
    const stride = smoothstep(0.45, 0.495, t);
    const ruthwikX = lerp(0.65, 2.25, stride);
    const ruthwikZ = lerp(-88.0, -88.75, stride);
    const ruthwikRotY = lerp(-0.88, 1.22, pivot);
    this.rigs.act5.ruthwik.setTransform(ruthwikX, 0, ruthwikZ, ruthwikRotY);

    const walkPhase = stride > 0.02 && stride < 0.98 ? stride * Math.PI * 4.5 : 0;
    this.rigs.act5.ruthwik.applyPose(
      {
        torso: [0.06, lerp(0, -0.12, pivot), 0],
        head: [0, lerp(-0.1, 0.14, pivot), 0],
        arm_L: [-0.28, 0, 0.14],
        forearm_L: [-0.48, 0, 0],
        arm_R: [-0.22, 0, -0.14],
        forearm_R: [-0.4, 0, 0],
      },
      elapsed,
      walkPhase,
      dt,
      this.getSpeaking('act5', 'ruthwik'),
      immediate,
    );
  }

  private updateAct6(localT: number, elapsed: number, dt: number, immediate: boolean): void {
    const inspect = smoothstep(0.1, 0.58, localT);
    const nod = smoothstep(0.5, 0.9, localT);

    this.rigs.act6.daniel.setTransform(-1.05, 0, -110.05, 0.36);
    this.rigs.act6.daniel.applyPose(
      {
        hips: [0, 0.03, 0.02],
        torso: [0.04, 0.08, -0.015],
        head: [-0.03, 0.1, 0],
        arm_R: [lerp(-0.2, -0.96, inspect), -0.06, -0.06],
        forearm_R: [lerp(-0.42, -0.68, inspect), 0, 0],
        arm_L: [-0.24, 0.08, 0.06],
        forearm_L: [-0.52, 0, -0.05],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act6', 'daniel'),
      immediate,
    );

    // Subtle RTI dossier cover opening / presentation motion
    if (this.props.dossier6FrontCover) {
      this.props.dossier6FrontCover.rotation.y =
        this.props.dossier6CoverBaseRotY - (inspect * 0.28 + Math.sin(elapsed * 1.1) * 0.03);
    }

    this.rigs.act6.ruthwik.setTransform(1.05, 0, -110.1, -0.42);
    this.rigs.act6.ruthwik.applyPose(
      {
        hips: [0, -0.03, -0.018],
        torso: [lerp(0.06, 0.02, nod), -0.1, 0.015],
        head: [lerp(0.05, -0.02, nod), -0.12, 0],
        arm_L: [-0.46, 0.12, 0.06],
        forearm_L: [-0.62, 0, -0.05],
        arm_R: [-0.18, -0.06, -0.05],
        forearm_R: [-0.42, 0, 0.04],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act6', 'ruthwik'),
      immediate,
    );
  }

  private updateAct7(localT: number, elapsed: number, dt: number, immediate: boolean): void {
    const point = smoothstep(0.45, 0.88, localT);

    this.rigs.act7.daniel.setTransform(-1.05, 0, -132.1, 0.34);
    this.rigs.act7.daniel.applyPose(
      {
        torso: [0.1, 0.1, 0],
        head: [0.02, 0.08, 0],
        arm_L: [-0.72, 0.15, 0.1],
        forearm_L: [-0.55, 0, 0],
        arm_R: [-0.55, 0, -0.1],
        forearm_R: [-0.6, 0, 0],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act7', 'daniel'),
      immediate,
    );

    this.rigs.act7.priya.setTransform(0.05, 0, -132.25, 0.05);
    this.rigs.act7.priya.applyPose(
      {
        torso: [0.04, -0.05, 0],
        head: [-0.02, 0.06, 0],
        arm_L: [-0.32, 0, 0.14],
        forearm_L: [-0.48, 0, 0],
        arm_R: [-0.28, 0, -0.12],
        forearm_R: [-0.42, 0, 0],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act7', 'priya'),
      immediate,
    );

    this.rigs.act7.ruthwik.setTransform(1.25, 0, -131.9 - point * 0.4, -0.36);
    this.rigs.act7.ruthwik.applyPose(
      {
        torso: [0.04, lerp(0, -0.15, point), 0],
        head: [0, lerp(-0.08, 0.1, point), 0],
        arm_R: [lerp(-0.25, -1.25, point), 0, -0.12],
        forearm_R: [lerp(-0.45, -0.18, point), 0, 0],
        arm_L: [-0.25, 0, 0.14],
        forearm_L: [-0.45, 0, 0],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act7', 'ruthwik'),
      immediate,
    );
  }

  private updateAct8(
    localT: number,
    elapsed: number,
    envRefs: EnvironmentRefs,
    dt: number,
    immediate: boolean,
  ): void {
    const gesture = Math.sin(elapsed * 2.4) * 0.12 + smoothstep(0.1, 0.7, localT) * 0.18;
    this.rigs.act8.ruthwik.setTransform(-0.35, 0.12, -154.75, 0);
    this.rigs.act8.ruthwik.applyPose(
      {
        hipsYOffset: -0.16,
        torso: [0.05, 0, 0],
        head: [0.02, Math.sin(localT * Math.PI) * 0.12, 0],
        arm_L: [-0.68 - gesture * 0.5, 0.15, 0.12],
        forearm_L: [-0.88, 0, 0],
        arm_R: [-0.72 + gesture * 0.6, -0.15, -0.12],
        forearm_R: [-0.85, 0, 0],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act8', 'ruthwik'),
      immediate,
    );

    const priyaWave = smoothstep(0.45, 0.85, localT);
    this.rigs.act8.priya.setTransform(2.05, 0.12, -154.65, -0.32);
    this.rigs.act8.priya.applyPose(
      {
        torso: [0.04, -0.1, 0],
        head: [0, -0.12, 0],
        arm_L: [lerp(-0.25, -0.82, priyaWave), 0, 0.16],
        forearm_L: [lerp(-0.35, -0.75, priyaWave), 0, 0],
        arm_R: [-0.25, 0, -0.12],
        forearm_R: [-0.45, 0, 0],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act8', 'priya'),
      immediate,
    );

    // Smooth camera pan in lockstep with studio tripod fluid head
    const panOffset = Math.sin(elapsed * 0.75) * 0.14;
    envRefs.act8CameraRig.root.rotation.y = envRefs.act8CameraRig.baseRotY + panOffset;
    if (envRefs.act8CameraRig.tripodHead) {
      envRefs.act8CameraRig.tripodHead.rotation.y =
        envRefs.act8CameraRig.tripodBaseRotY + panOffset;
    }
    if (envRefs.act8CameraRig.focusRing) {
      envRefs.act8CameraRig.focusRing.rotation.z =
        envRefs.act8CameraRig.focusBaseRotZ + Math.sin(elapsed * 1.15) * 0.12;
    }

    const pulse = 1.3 + Math.sin(elapsed * 4.5) * 0.35;
    for (const mat of envRefs.act8CameraRig.tallyMaterials) {
      mat.emissive.set('#ff1e1e');
      mat.emissiveIntensity = pulse;
    }
  }

  private updateAct9(localT: number, elapsed: number, dt: number, immediate: boolean): void {
    const chartPoint = smoothstep(0.12, 0.6, localT);

    this.rigs.act9.daniel.setTransform(-0.95, 0.06, -176.2, 0.42);
    this.rigs.act9.daniel.applyPose(
      {
        hips: [0, 0.03, 0.02],
        torso: [0.02, 0.12, -0.016],
        head: [-0.03, 0.14, 0],
        arm_L: [lerp(-0.18, -0.92, chartPoint), 0.06, 0.07],
        forearm_L: [lerp(-0.38, -0.32, chartPoint), 0, -0.04],
        arm_R: [-0.12, -0.06, -0.05],
        forearm_R: [-0.4, 0, 0.05],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act9', 'daniel'),
      immediate,
    );

    this.rigs.act9.ruthwik.setTransform(1.05, 0.06, -176.0, -0.36);
    this.rigs.act9.ruthwik.applyPose(
      {
        hips: [0, -0.03, -0.018],
        torso: [0.02, -0.08, 0.015],
        head: [-0.02, -0.1, 0],
        arm_L: [-0.14, 0.06, 0.05],
        forearm_L: [-0.44, 0, -0.04],
        arm_R: [-0.18, -0.08, -0.06],
        forearm_R: [-0.48, 0, 0.06],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act9', 'ruthwik'),
      immediate,
    );
  }

  private updateAct10(localT: number, elapsed: number, dt: number, immediate: boolean): void {
    const settle = smoothstep(0.1, 0.7, localT);

    // 3-character sunrise shot cleanly clear of the x = 2.45 Stay Order barricade
    // Natural asymmetric contrapposto stances (no stiff A-pose)
    this.rigs.act10.priya.setTransform(-1.68, 0, -197.7, 0.34);
    this.rigs.act10.priya.applyPose(
      {
        hips: [0, 0.04, 0.024],
        torso: [-0.02, 0.06, -0.02],
        head: [-0.03, 0.11, 0.012],
        arm_L: [-0.14, 0.08, 0.05],
        forearm_L: [-0.52, 0, -0.08],
        arm_R: [-0.08, -0.06, -0.04],
        forearm_R: [-0.36, 0, 0.05],
        leg_L: [-0.04, 0.04, 0.015],
        shin_L: [0.06, 0, 0],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act10', 'priya'),
      immediate,
    );

    this.rigs.act10.ruthwik.setTransform(-0.56, 0, -197.4, 0.12);
    this.rigs.act10.ruthwik.applyPose(
      {
        hips: [0, -0.03, -0.02],
        torso: [-0.015, 0.05, 0.018],
        head: [-0.035, 0.06, -0.01],
        arm_L: [-0.1, 0.06, 0.04],
        forearm_L: [-0.38, 0, -0.05],
        arm_R: [lerp(-0.16, -0.44, settle), -0.08, -0.06],
        forearm_R: [lerp(-0.42, -0.58, settle), 0, 0.06],
        leg_R: [-0.03, -0.05, -0.015],
        shin_R: [0.05, 0, 0],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act10', 'ruthwik'),
      immediate,
    );

    this.rigs.act10.daniel.setTransform(0.56, 0, -197.8, -0.18);
    this.rigs.act10.daniel.applyPose(
      {
        hips: [0, 0.03, 0.02],
        torso: [0.01, -0.05, -0.016],
        head: [-0.025, -0.09, 0.01],
        arm_L: [-0.18, 0.1, 0.06],
        forearm_L: [-0.54, 0, -0.08],
        arm_R: [-0.12, -0.06, -0.04],
        forearm_R: [-0.42, 0, 0.06],
        leg_L: [0.03, 0.04, 0.01],
        leg_R: [-0.04, -0.05, -0.015],
      },
      elapsed,
      undefined,
      dt,
      this.getSpeaking('act10', 'daniel'),
      immediate,
    );
  }

  public getSpeakerAnchorWorld(
    speakerKey: SpeakerId,
    actId: ActId,
    outVec3: THREE.Vector3,
  ): THREE.Vector3 {
    const inst = this.speakerLookup.get(`${actId}:${speakerKey}`);
    if (inst) {
      return inst.getHeadWorldPos(outVec3);
    }
    const act = ACTS.find((a) => a.id === actId) ?? ACTS[0];
    return outVec3.set(0, 1.9, act.centerZ);
  }
}
