import * as THREE from 'three';
import { loadPropModel } from './characterRig';
import {
  createConcreteSidewalkTextures,
  createCourtBarricadeTexture,
  createEditBayScreenTexture,
  createEvidenceBoardTexture,
  createFundingBoardTexture,
  createMallBillboardTexture,
  createSignPlaqueTexture,
  createSkyscraperFacadeTexture,
  createStudioLedTexture,
  createWeatheredAsphaltTextures,
} from './textures';

export interface BulldozerRef {
  root: THREE.Object3D;
  bladeAssembly: THREE.Object3D | null;
  beaconRotor: THREE.Object3D | null;
  exhaustFlap: THREE.Object3D | null;
  baseZ: number;
  baseY: number;
}

export interface CameraRigRef {
  root: THREE.Object3D;
  tallyMaterials: THREE.MeshStandardMaterial[];
  focusRing: THREE.Object3D | null;
  tripodHead: THREE.Object3D | null;
  baseRotY: number;
  tripodBaseRotY: number;
  focusBaseRotZ: number;
}

export interface AnchorDeskRef {
  root: THREE.Object3D;
  broadcastAccentMats: THREE.MeshStandardMaterial[];
}

export interface CraneRef {
  root: THREE.Object3D;
  jib: THREE.Object3D | null;
  hook: THREE.Object3D | null;
  baseJibRotY: number;
  baseHookRotZ: number;
}

export interface StreetlampRef {
  root: THREE.Object3D;
  lampGlowMats: THREE.MeshStandardMaterial[];
}

export interface BarricadeRef {
  root: THREE.Object3D;
  beacon: THREE.Object3D | null;
}

export interface EnvironmentRefs {
  root: THREE.Group;
  actGroups: THREE.Group[];
  act4Bulldozer: BulldozerRef;
  act8CameraRig: CameraRigRef;
  act8AnchorDesk: AnchorDeskRef;
  act10Bulldozer: BulldozerRef;
  act4Crane: CraneRef;
  act10Crane: CraneRef;
  act3Streetlamp: StreetlampRef;
  act10Barricade: BarricadeRef;
  executiveDeskGlowMats: THREE.MeshStandardMaterial[];
  editConsoleLedMats: THREE.MeshStandardMaterial[];
  shelterInteriorGlowMats: THREE.MeshStandardMaterial[];
  podiumAccentMats: THREE.MeshStandardMaterial[];
  setActiveAct: (activeIndex: number) => void;
  update: (elapsed: number, dt?: number) => void;
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function collectStandardMaterialsByNames(
  root: THREE.Object3D,
  names: readonly string[],
): THREE.MeshStandardMaterial[] {
  const mats: THREE.MeshStandardMaterial[] = [];
  const seen = new Set<THREE.MeshStandardMaterial>();
  for (const name of names) {
    const node = root.getObjectByName(name);
    if (!node) continue;
    node.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of list) {
          if (m instanceof THREE.MeshStandardMaterial && !seen.has(m)) {
            seen.add(m);
            mats.push(m);
          }
        }
      }
    });
  }
  return mats;
}

function buildSkyscraperTower(
  tw: number,
  th: number,
  td: number,
  facadeMat: THREE.Material,
  steelMat: THREE.Material,
  beaconMat: THREE.Material,
): THREE.Group {
  const tower = new THREE.Group();
  const baseH = th * 0.72;
  const base = new THREE.Mesh(new THREE.BoxGeometry(tw, baseH, td), facadeMat);
  base.position.y = baseH * 0.5;
  tower.add(base);

  const ledge1 = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.14, 0.16, td + 0.14), steelMat);
  ledge1.position.y = baseH;
  tower.add(ledge1);

  const upperH = th * 0.28;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.78, upperH, td * 0.78), facadeMat);
  upper.position.y = baseH + upperH * 0.5;
  tower.add(upper);

  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(tw * 0.82, 0.22, td * 0.82),
    steelMat,
  );
  parapet.position.y = th + 0.08;
  tower.add(parapet);

  // Rooftop mechanical penthouse
  const mech = new THREE.Mesh(
    new THREE.BoxGeometry(tw * 0.36, 0.9, td * 0.36),
    steelMat,
  );
  mech.position.set(tw * 0.1, th + 0.58, -td * 0.08);
  tower.add(mech);

  // Aviation spire + red warning beacon
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.06, 2.2, 8), steelMat);
  spire.position.set(-tw * 0.14, th + 1.25, td * 0.08);
  tower.add(spire);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), beaconMat);
  beacon.position.set(-tw * 0.14, th + 2.38, td * 0.08);
  tower.add(beacon);

  return tower;
}

export async function buildEnvironment(scene: THREE.Scene): Promise<EnvironmentRefs> {
  const root = new THREE.Group();
  scene.add(root);

  // Clone preloaded GLB environment props (share materials except studio camera tally light)
  const [
    act4BulldozerModel,
    act10BulldozerModel,
    anchorDeskModel,
    studioCameraModel,
    execDesk1,
    execDesk2,
    execDesk9,
    streetlampModel,
    act4CraneModel,
    act10CraneModel,
    editConsoleModel,
    studioTripodModel,
    courtBarricadeModel,
    shelter4A,
    shelter4B,
    shelter10A,
    shelter10B,
    studioPodiumModel,
  ] = await Promise.all([
    loadPropModel('./models/bulldozer.glb', false),
    loadPropModel('./models/bulldozer.glb', false),
    loadPropModel('./models/anchor_desk.glb', false),
    loadPropModel('./models/camera_rig.glb', true),
    loadPropModel('./models/executive_desk.glb', false),
    loadPropModel('./models/executive_desk.glb', false),
    loadPropModel('./models/executive_desk.glb', false),
    loadPropModel('./models/streetlamp.glb', false),
    loadPropModel('./models/tower_crane.glb', false),
    loadPropModel('./models/tower_crane.glb', false),
    loadPropModel('./models/edit_console.glb', false),
    loadPropModel('./models/studio_tripod.glb', false),
    loadPropModel('./models/court_barricade.glb', false),
    loadPropModel('./models/tin_shelter.glb', false),
    loadPropModel('./models/tin_shelter.glb', false),
    loadPropModel('./models/tin_shelter.glb', false),
    loadPropModel('./models/tin_shelter.glb', false),
    loadPropModel('./models/studio_podium.glb', false),
  ]);

  // Ultra-lean procedural textures
  const coolFacadeTex = createSkyscraperFacadeTexture('cool');
  const warmFacadeTex = createSkyscraperFacadeTexture('warm');
  const asphaltTex = createWeatheredAsphaltTextures(1, 28);
  const sidewalkTex = createConcreteSidewalkTextures(1, 38);
  const mallTex = createMallBillboardTexture();
  const evidenceTex = createEvidenceBoardTexture();
  const editScreenTex = createEditBayScreenTexture();
  const studioLedTex = createStudioLedTexture();
  const fundingTex = createFundingBoardTexture();
  const barricadeTex = createCourtBarricadeTexture();
  const plaqueTex = createSignPlaqueTexture('THE FOURTH ESTATE', 'INDEPENDENT BROADCAST NETWORK');

  // Shared materials
  const spineMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.018,
    roughnessMap: asphaltTex.roughnessMap,
    roughness: 0.88,
    metalness: 0.08,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex.map,
    bumpMap: sidewalkTex.bumpMap,
    bumpScale: 0.016,
    roughness: 0.82,
    metalness: 0.06,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: '#1e232c',
    roughness: 0.42,
    metalness: 0.78,
  });
  const warmWoodMat = new THREE.MeshStandardMaterial({
    color: '#3c2a1e',
    roughness: 0.7,
    metalness: 0.08,
  });
  const glassDeskMat = new THREE.MeshStandardMaterial({
    color: '#7eaad0',
    roughness: 0.14,
    metalness: 0.55,
    transparent: true,
    opacity: 0.52,
  });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: '#88b6e0',
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  const officeFloorMat = new THREE.MeshStandardMaterial({
    color: '#1b2230',
    roughness: 0.32,
    metalness: 0.25,
  });
  const coolTowerMat = new THREE.MeshStandardMaterial({
    map: coolFacadeTex,
    emissiveMap: coolFacadeTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.48,
    roughness: 0.28,
    metalness: 0.55,
  });
  const warmTowerMat = new THREE.MeshStandardMaterial({
    map: warmFacadeTex,
    emissiveMap: warmFacadeTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.48,
    roughness: 0.28,
    metalness: 0.55,
  });
  const roofBeaconMat = new THREE.MeshStandardMaterial({
    color: '#ff2b2b',
    emissive: '#ff1f1f',
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });

  // Continuous architectural ground plane & weathered asphalt spine road (z = +16 to -214, center = -99)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 240),
    new THREE.MeshStandardMaterial({
      color: '#11141c',
      roughness: 0.94,
      metalness: 0.04,
    }),
  );
  ground.rotation.x = -Math.PI * 0.5;
  ground.position.set(0, -0.01, -99);
  ground.receiveShadow = true;
  root.add(ground);

  const spineRibbon = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.04, 230), spineMat);
  spineRibbon.position.set(0, 0.0, -99);
  spineRibbon.receiveShadow = true;
  root.add(spineRibbon);

  const curbGeo = new THREE.BoxGeometry(0.42, 0.11, 230);
  for (const side of [-3.81, 3.81]) {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(side, 0.055, -99);
    curb.receiveShadow = true;
    curb.castShadow = true;
    root.add(curb);
  }

  const actGroups: THREE.Group[] = [];
  const createActGroup = (centerZ: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(0, 0, centerZ);
    root.add(g);
    actGroups.push(g);
    return g;
  };

  // ---------------------------------------------------------------------------
  // ACT 1 (z = 0): THE MEDIA HOUSE
  // ---------------------------------------------------------------------------
  const act1 = createActGroup(0);

  const officeFloor1 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.06, 8.2), officeFloorMat);
  officeFloor1.position.set(0, 0.03, -0.5);
  officeFloor1.receiveShadow = true;
  act1.add(officeFloor1);

  execDesk1.position.set(0.35, 0.06, -0.55);
  enableShadows(execDesk1, true, true);
  act1.add(execDesk1);

  const windowFrame1 = new THREE.Group();
  windowFrame1.position.set(-3.6, 0, -2.5);
  windowFrame1.rotation.y = 0.45;
  for (const mx of [-1.8, 0, 1.8]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.2, 0.18), darkSteelMat);
    mullion.position.set(mx, 2.1, 0);
    windowFrame1.add(mullion);
  }
  const transom1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.09, 0.16), darkSteelMat);
  transom1.position.set(0, 2.8, 0);
  windowFrame1.add(transom1);
  const sill1 = new THREE.Mesh(new THREE.BoxGeometry(3.88, 0.18, 0.28), darkSteelMat);
  sill1.position.set(0, 0.1, 0);
  windowFrame1.add(sill1);
  const header1 = new THREE.Mesh(new THREE.BoxGeometry(3.88, 0.18, 0.28), darkSteelMat);
  header1.position.set(0, 4.15, 0);
  windowFrame1.add(header1);
  const glassPane1 = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.92), windowGlassMat);
  glassPane1.position.set(0, 2.12, 0);
  windowFrame1.add(glassPane1);
  act1.add(windowFrame1);

  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.8, 0.1),
    new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.4, metalness: 0.2 }),
  );
  plaque.position.set(3.2, 2.1, -2.6);
  plaque.rotation.y = -0.45;
  act1.add(plaque);

  const towerSpecs: Array<[number, number, number, number, number, 'cool' | 'warm']> = [
    [-7.5, -7.5, 2.6, 12, 2.6, 'cool'],
    [-4.6, -9.2, 2.4, 16, 2.4, 'warm'],
    [5.8, -8.5, 2.8, 14, 2.8, 'cool'],
    [8.2, -6.5, 2.3, 10, 2.3, 'warm'],
  ];
  for (const [tx, tz, tw, th, td, variant] of towerSpecs) {
    const tower = buildSkyscraperTower(
      tw,
      th,
      td,
      variant === 'cool' ? coolTowerMat : warmTowerMat,
      darkSteelMat,
      roofBeaconMat,
    );
    tower.position.set(tx, 0, tz);
    act1.add(tower);
  }

  // ---------------------------------------------------------------------------
  // ACT 2 (z = -22): THE SPONSOR'S ULTIMATUM
  // ---------------------------------------------------------------------------
  const act2 = createActGroup(-22);

  const officeFloor2 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.06, 8.2), officeFloorMat);
  officeFloor2.position.set(0, 0.03, -0.5);
  officeFloor2.receiveShadow = true;
  act2.add(officeFloor2);

  execDesk2.position.set(0.15, 0.06, -0.6);
  enableShadows(execDesk2, true, true);
  act2.add(execDesk2);

  // Corporate glass partition & gold accent columns
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#e6b14a',
    emissive: '#b57b1c',
    emissiveIntensity: 0.4,
    roughness: 0.25,
    metalness: 0.85,
  });
  for (const px of [-3.2, 3.2]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.45), darkSteelMat);
    col.position.set(px, 2.1, -3.2);
    col.castShadow = true;
    act2.add(col);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.8, 0.08), goldTrimMat);
    trim.position.set(px > 0 ? px - 0.24 : px + 0.24, 2.1, -3.0);
    act2.add(trim);
  }
  const glassBack = new THREE.Mesh(new THREE.BoxGeometry(6.0, 3.4, 0.08), glassDeskMat);
  glassBack.position.set(0, 1.8, -3.25);
  act2.add(glassBack);

  for (const [tx, tz, tw, th, td, variant] of [
    [-6.5, -8.5, 2.5, 13, 2.5, 'warm'],
    [6.5, -8.5, 2.5, 15, 2.5, 'cool'],
  ] as const) {
    const tower = buildSkyscraperTower(
      tw,
      th,
      td,
      variant === 'cool' ? coolTowerMat : warmTowerMat,
      darkSteelMat,
      roofBeaconMat,
    );
    tower.position.set(tx, 0, tz);
    act2.add(tower);
  }

  // ---------------------------------------------------------------------------
  // ACT 3 (z = -44): MIDNIGHT TIP-OFF
  // ---------------------------------------------------------------------------
  const act3 = createActGroup(-44);

  // Iron press gate & alley brick wall
  const brickMat = new THREE.MeshStandardMaterial({ color: '#272024', roughness: 0.88, metalness: 0.08 });
  const gateWall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.6, 0.45), brickMat);
  gateWall.position.set(-3.4, 1.8, -2.2);
  gateWall.rotation.y = 0.25;
  gateWall.castShadow = true;
  gateWall.receiveShadow = true;
  act3.add(gateWall);

  // Iron press gate bars
  const gateFrame = new THREE.Group();
  gateFrame.position.set(2.4, 0, -2.6);
  gateFrame.rotation.y = -0.25;
  for (let gx = -1.2; gx <= 1.2; gx += 0.4) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.0, 0.06), darkSteelMat);
    bar.position.set(gx, 1.5, 0);
    gateFrame.add(bar);
  }
  const gateTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.12), darkSteelMat);
  gateTop.position.set(0, 3.0, 0);
  gateFrame.add(gateTop);
  enableShadows(gateFrame, true, false);
  act3.add(gateFrame);

  // Sculta streetlamp on left curb
  streetlampModel.position.set(-3.3, 0, 0.2);
  enableShadows(streetlampModel, true, false);
  act3.add(streetlampModel);

  const alleyLight = new THREE.PointLight('#ffc880', 2.0, 8.0);
  alleyLight.position.set(-2.8, 3.8, 0.2);
  act3.add(alleyLight);

  // ---------------------------------------------------------------------------
  // ACT 4 (z = -66): BULLDOZERS BEFORE DAWN
  // ---------------------------------------------------------------------------
  const act4 = createActGroup(-66);

  shelter4A.position.set(-4.2, 0, -0.4);
  enableShadows(shelter4A, true, true);
  act4.add(shelter4A);

  shelter4B.position.set(-4.4, 0, 2.4);
  shelter4B.rotation.y = 0.12;
  enableShadows(shelter4B, true, true);
  act4.add(shelter4B);

  const slumWarmLight = new THREE.PointLight('#ff9e44', 2.1, 7.5);
  slumWarmLight.position.set(-2.5, 1.4, -0.3);
  act4.add(slumWarmLight);

  const billboardPostL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.8, 0.18), darkSteelMat);
  billboardPostL.position.set(3.8, 2.4, -3.5);
  act4.add(billboardPostL);
  const billboardPostR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.8, 0.18), darkSteelMat);
  billboardPostR.position.set(6.8, 2.4, -1.8);
  act4.add(billboardPostR);

  const billboard = new THREE.Mesh(
    new THREE.BoxGeometry(4.0, 2.0, 0.16),
    new THREE.MeshStandardMaterial({
      map: mallTex,
      emissiveMap: mallTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.22,
      roughness: 0.45,
    }),
  );
  billboard.position.set(5.3, 3.6, -2.65);
  billboard.rotation.y = -0.52;
  act4.add(billboard);

  act4CraneModel.position.set(6.8, 0, -5.2);
  enableShadows(act4CraneModel, true, false);
  act4.add(act4CraneModel);

  const act4BulldozerBaseZ = -2.2;
  act4BulldozerModel.position.set(1.35, 0, act4BulldozerBaseZ);
  act4BulldozerModel.rotation.y = -0.38;
  enableShadows(act4BulldozerModel, true, true);
  act4.add(act4BulldozerModel);

  // ---------------------------------------------------------------------------
  // ACT 5 (z = -88): ETHICS OVER FUNDING
  // ---------------------------------------------------------------------------
  const act5 = createActGroup(-88);

  const pillarMat = new THREE.MeshStandardMaterial({
    color: '#2d241b',
    roughness: 0.35,
    metalness: 0.6,
  });
  for (const pz of [1.6, -0.4, -2.4]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.4, 0.55), pillarMat);
    pillar.position.set(-3.6, 2.2, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    act5.add(pillar);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.8, 0.14), goldTrimMat);
    strip.position.set(-3.3, 2.1, pz);
    act5.add(strip);
  }

  const archGroup = new THREE.Group();
  archGroup.position.set(3.2, 0, -1.2);
  archGroup.rotation.y = -0.45;
  const archMat = new THREE.MeshStandardMaterial({ color: '#d8dee8', roughness: 0.5, metalness: 0.2 });
  const postA = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.6, 0.45), archMat);
  postA.position.set(-1.1, 1.8, 0);
  const postB = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.6, 0.45), archMat);
  postB.position.set(1.1, 1.8, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 0.5), archMat);
  lintel.position.set(0, 3.65, 0);
  const tungstenStrip = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.08, 0.12),
    new THREE.MeshBasicMaterial({ color: '#ffe3a3' }),
  );
  tungstenStrip.position.set(0, 3.44, 0);
  archGroup.add(postA, postB, lintel, tungstenStrip);
  enableShadows(archGroup, true, true);
  act5.add(archGroup);

  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.92, 0.65), darkSteelMat);
  pedestal.position.set(-0.2, 0.46, -0.35);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  act5.add(pedestal);
  const contractDoc = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.03, 0.44),
    new THREE.MeshStandardMaterial({ color: '#f3efe2', roughness: 0.8 }),
  );
  contractDoc.position.set(-0.2, 0.94, -0.35);
  contractDoc.rotation.y = 0.2;
  act5.add(contractDoc);

  // ---------------------------------------------------------------------------
  // ACT 6 (z = -110): VERIFY & PROTECT
  // ---------------------------------------------------------------------------
  const act6 = createActGroup(-110);

  const evidenceBoard = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 2.4, 0.12),
    new THREE.MeshStandardMaterial({
      map: evidenceTex,
      emissiveMap: evidenceTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.28,
      roughness: 0.45,
    }),
  );
  evidenceBoard.position.set(0, 2.0, -3.2);
  evidenceBoard.castShadow = true;
  act6.add(evidenceBoard);

  const warTable = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 1.25), warmWoodMat);
  warTable.position.set(0, 0.78, -0.9);
  warTable.castShadow = true;
  warTable.receiveShadow = true;
  act6.add(warTable);
  for (const lx of [-1.2, 1.2]) {
    for (const lz of [-0.45, -1.35]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.08), darkSteelMat);
      leg.position.set(lx, 0.38, lz);
      act6.add(leg);
    }
  }

  const binderColors = ['#9c2727', '#2c4c7e', '#c5922e'];
  binderColors.forEach((col, i) => {
    const binder = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.4),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }),
    );
    binder.position.set(-0.75 + i * 0.04, 0.86 + i * 0.08, -0.85);
    binder.rotation.y = (i - 1) * 0.12;
    binder.castShadow = true;
    act6.add(binder);
  });

  const deskLampLight = new THREE.PointLight('#ffd28a', 1.8, 6.5);
  deskLampLight.position.set(0.6, 1.45, -0.9);
  act6.add(deskLampLight);

  // ---------------------------------------------------------------------------
  // ACT 7 (z = -132): DOCUMENT & PUBLISH
  // ---------------------------------------------------------------------------
  const act7 = createActGroup(-132);

  editConsoleModel.position.set(0, 0, -0.9);
  enableShadows(editConsoleModel, true, true);
  act7.add(editConsoleModel);

  const editScreenMat = new THREE.MeshStandardMaterial({
    map: editScreenTex,
    emissiveMap: editScreenTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  for (const [sx, ry] of [
    [-0.7, 0.14],
    [0.7, -0.14],
  ] as const) {
    const monitorScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.6), editScreenMat);
    monitorScreen.position.set(sx, 1.28, -1.11);
    monitorScreen.rotation.y = ry;
    act7.add(monitorScreen);
  }

  const editBayLight = new THREE.PointLight('#66b8ff', 1.7, 6.5);
  editBayLight.position.set(0, 2.2, -1.0);
  act7.add(editBayLight);

  // ---------------------------------------------------------------------------
  // ACT 8 (z = -154): LIVE TO THE PUBLIC
  // ---------------------------------------------------------------------------
  const act8 = createActGroup(-154);

  const studioRiser = new THREE.Mesh(
    new THREE.BoxGeometry(7.0, 0.12, 6.4),
    new THREE.MeshStandardMaterial({ color: '#141923', roughness: 0.28, metalness: 0.35 }),
  );
  studioRiser.position.set(0, 0.06, -0.8);
  studioRiser.receiveShadow = true;
  act8.add(studioRiser);

  const ledWall = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 3.2, 0.16),
    new THREE.MeshStandardMaterial({
      map: studioLedTex,
      emissiveMap: studioLedTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.42,
      roughness: 0.3,
    }),
  );
  ledWall.position.set(0, 2.1, -3.7);
  act8.add(ledWall);

  anchorDeskModel.position.set(-0.35, 0.12, -0.5);
  enableShadows(anchorDeskModel, true, true);
  act8.add(anchorDeskModel);

  studioPodiumModel.position.set(2.05, 0.12, -0.35);
  studioPodiumModel.rotation.y = -0.35;
  enableShadows(studioPodiumModel, true, true);
  act8.add(studioPodiumModel);

  const truss = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.18, 0.18), darkSteelMat);
  truss.position.set(0, 4.4, -1.2);
  act8.add(truss);
  const studioCanMat = new THREE.MeshStandardMaterial({
    color: '#11141a',
    emissive: '#6cb8ff',
    emissiveIntensity: 0.5,
  });
  for (const sx of [-2.2, 0, 2.2]) {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.32, 10), studioCanMat);
    can.position.set(sx, 4.18, -1.2);
    can.rotation.x = 0.35;
    act8.add(can);
  }

  // Sculta studio tripod beneath studioCameraModel (camera sits flush at y = 1.26)
  studioTripodModel.position.set(1.75, 0, 2.4);
  studioTripodModel.rotation.y = Math.PI - 0.35;
  enableShadows(studioTripodModel, true, true);
  act8.add(studioTripodModel);

  const cameraBaseRotY = Math.PI - 0.35;
  studioCameraModel.position.set(1.75, 1.26, 2.4);
  studioCameraModel.rotation.y = cameraBaseRotY;
  enableShadows(studioCameraModel, true, false);
  act8.add(studioCameraModel);

  // ---------------------------------------------------------------------------
  // ACT 9 (z = -176): INDEPENDENT FUNDING
  // ---------------------------------------------------------------------------
  const act9 = createActGroup(-176);

  const officeFloor9 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.06, 8.2), officeFloorMat);
  officeFloor9.position.set(0, 0.03, -0.5);
  officeFloor9.receiveShadow = true;
  act9.add(officeFloor9);

  const fundingBoard = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 2.4, 0.12),
    new THREE.MeshStandardMaterial({
      map: fundingTex,
      emissiveMap: fundingTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.34,
      roughness: 0.38,
    }),
  );
  fundingBoard.position.set(0, 2.0, -3.1);
  fundingBoard.castShadow = true;
  act9.add(fundingBoard);

  execDesk9.position.set(0.2, 0.06, -0.8);
  enableShadows(execDesk9, true, true);
  act9.add(execDesk9);

  // ---------------------------------------------------------------------------
  // ACT 10 (z = -198): DAWN & ACCOUNTABILITY
  // ---------------------------------------------------------------------------
  const act10 = createActGroup(-198);

  shelter10A.position.set(-4.1, 0, -0.4);
  enableShadows(shelter10A, true, true);
  act10.add(shelter10A);

  shelter10B.position.set(-4.3, 0, 2.5);
  shelter10B.rotation.y = -0.1;
  enableShadows(shelter10B, true, true);
  act10.add(shelter10B);

  // Unobstructed Court Stay Order barricade at x = 2.45 (Sculta steel frame + textured sign board)
  const barricadeGroup = new THREE.Group();
  barricadeGroup.position.set(2.45, 0, -0.6);
  barricadeGroup.rotation.y = -0.22;
  enableShadows(courtBarricadeModel, true, true);
  barricadeGroup.add(courtBarricadeModel);

  const barricadeBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.68, 0.05),
    new THREE.MeshStandardMaterial({ map: barricadeTex, roughness: 0.4 }),
  );
  barricadeBoard.position.set(0, 0.78, 0.045);
  barricadeBoard.castShadow = true;
  barricadeBoard.receiveShadow = true;
  barricadeGroup.add(barricadeBoard);
  act10.add(barricadeGroup);

  // Halted bulldozer at x = 2.95 behind the barricade
  const act10BulldozerBaseZ = -2.9;
  act10BulldozerModel.position.set(2.95, 0, act10BulldozerBaseZ);
  act10BulldozerModel.rotation.y = -0.28;
  enableShadows(act10BulldozerModel, true, true);
  act10.add(act10BulldozerModel);

  act10CraneModel.position.set(6.8, 0, -8.5);
  enableShadows(act10CraneModel, true, false);
  act10.add(act10CraneModel);

  // ---------------------------------------------------------------------------
  // Lean floating dust particles across the 10-act corridor (220 points)
  // ---------------------------------------------------------------------------
  const particleCount = 220;
  const positions = new Float32Array(particleCount * 3);
  let seed = 7711;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3 + 0] = (rand() - 0.5) * 14;
    positions[i * 3 + 1] = 0.3 + rand() * 4.5;
    positions[i * 3 + 2] = 8 - rand() * 216;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: '#ffe4c4',
    size: 0.055,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  root.add(particles);

  // Wire up null-safe articulated handles
  const act4Bulldozer: BulldozerRef = {
    root: act4BulldozerModel,
    bladeAssembly: act4BulldozerModel.getObjectByName('blade_assembly') ?? null,
    beaconRotor: act4BulldozerModel.getObjectByName('beacon_rotor') ?? null,
    exhaustFlap: act4BulldozerModel.getObjectByName('exhaust_flap') ?? null,
    baseZ: act4BulldozerBaseZ,
    baseY: 0,
  };

  const act10Bulldozer: BulldozerRef = {
    root: act10BulldozerModel,
    bladeAssembly: act10BulldozerModel.getObjectByName('blade_assembly') ?? null,
    beaconRotor: act10BulldozerModel.getObjectByName('beacon_rotor') ?? null,
    exhaustFlap: act10BulldozerModel.getObjectByName('exhaust_flap') ?? null,
    baseZ: act10BulldozerBaseZ,
    baseY: 0,
  };

  const focusRing = studioCameraModel.getObjectByName('focus_ring') ?? null;
  const tripodHead = studioTripodModel.getObjectByName('tripod_head') ?? null;
  const act8CameraRig: CameraRigRef = {
    root: studioCameraModel,
    tallyMaterials: collectStandardMaterialsByNames(studioCameraModel, ['tally_light', 'tally_bulb']),
    focusRing,
    tripodHead,
    baseRotY: cameraBaseRotY,
    tripodBaseRotY: tripodHead ? tripodHead.rotation.y : 0,
    focusBaseRotZ: focusRing ? focusRing.rotation.z : 0,
  };

  const act8AnchorDesk: AnchorDeskRef = {
    root: anchorDeskModel,
    broadcastAccentMats: collectStandardMaterialsByNames(anchorDeskModel, ['broadcast_accent']),
  };

  const act4CraneJib = act4CraneModel.getObjectByName('crane_jib') ?? null;
  const act4CraneHook = act4CraneModel.getObjectByName('crane_hook') ?? null;
  const act4Crane: CraneRef = {
    root: act4CraneModel,
    jib: act4CraneJib,
    hook: act4CraneHook,
    baseJibRotY: act4CraneJib ? act4CraneJib.rotation.y : 0,
    baseHookRotZ: act4CraneHook ? act4CraneHook.rotation.z : 0,
  };

  const act10CraneJib = act10CraneModel.getObjectByName('crane_jib') ?? null;
  const act10CraneHook = act10CraneModel.getObjectByName('crane_hook') ?? null;
  const act10Crane: CraneRef = {
    root: act10CraneModel,
    jib: act10CraneJib,
    hook: act10CraneHook,
    baseJibRotY: act10CraneJib ? act10CraneJib.rotation.y : 0,
    baseHookRotZ: act10CraneHook ? act10CraneHook.rotation.z : 0,
  };

  const act3Streetlamp: StreetlampRef = {
    root: streetlampModel,
    lampGlowMats: collectStandardMaterialsByNames(streetlampModel, ['lamp_glow']),
  };

  const act10Barricade: BarricadeRef = {
    root: courtBarricadeModel,
    beacon: courtBarricadeModel.getObjectByName('barricade_beacon') ?? null,
  };

  const executiveDeskGlowMats = collectStandardMaterialsByNames(execDesk1, ['desk_lamp_glow']);
  const editConsoleLedMats = collectStandardMaterialsByNames(editConsoleModel, ['console_leds']);
  const shelterInteriorGlowMats = collectStandardMaterialsByNames(shelter4A, ['shelter_interior_glow']);
  const podiumAccentMats = collectStandardMaterialsByNames(studioPodiumModel, ['podium_accent']);

  const setActiveAct = (activeIndex: number): void => {
    for (let i = 0; i < actGroups.length; i++) {
      actGroups[i].visible = Math.abs(i - activeIndex) <= 1;
    }
  };
  setActiveAct(0);

  let beaconAngle = 0;

  const update = (elapsed: number, dt = 0.016): void => {
    const safeDt = Math.max(0, Math.min(0.05, dt));
    beaconAngle += safeDt * 5.2;

    // Floating dust drift
    particles.position.y = Math.sin(elapsed * 0.45) * 0.08;
    particles.position.x = Math.cos(elapsed * 0.25) * 0.06;

    // Slow wind slewing on crane jibs & damped pendulum hook sway
    if (act4Crane.jib) {
      act4Crane.jib.rotation.y = act4Crane.baseJibRotY + Math.sin(elapsed * 0.14) * 0.16;
    }
    if (act4Crane.hook) {
      act4Crane.hook.rotation.z = act4Crane.baseHookRotZ + Math.sin(elapsed * 0.65) * 0.045;
      act4Crane.hook.rotation.x = Math.cos(elapsed * 0.52) * 0.028;
    }
    if (act10Crane.jib) {
      act10Crane.jib.rotation.y = act10Crane.baseJibRotY + Math.sin(elapsed * 0.12 + 1.4) * 0.12;
    }
    if (act10Crane.hook) {
      act10Crane.hook.rotation.z = act10Crane.baseHookRotZ + Math.sin(elapsed * 0.58 + 0.9) * 0.038;
      act10Crane.hook.rotation.x = Math.cos(elapsed * 0.46 + 0.5) * 0.022;
    }

    // Rotating amber beacons on bulldozers & court barricade
    if (act4Bulldozer.beaconRotor) {
      act4Bulldozer.beaconRotor.rotation.y = beaconAngle;
    }
    if (act10Bulldozer.beaconRotor) {
      act10Bulldozer.beaconRotor.rotation.y = beaconAngle * 0.55;
    }
    if (act10Barricade.beacon) {
      act10Barricade.beacon.rotation.y = beaconAngle * 0.85;
    }

    // Idling diesel vibration & exhaust flap rattle on Act 4 bulldozer
    act4Bulldozer.root.position.y =
      act4Bulldozer.baseY + (Math.sin(elapsed * 38) * 0.0022 + Math.sin(elapsed * 19) * 0.0014);
    if (act4Bulldozer.exhaustFlap) {
      act4Bulldozer.exhaustFlap.rotation.x =
        0.18 + Math.abs(Math.sin(elapsed * 22)) * 0.12 + Math.sin(elapsed * 47) * 0.03;
    }

    // Gentle broadcast accent glow on anchor desk
    const broadcastPulse = 0.85 + Math.sin(elapsed * 1.4) * 0.2;
    for (const mat of act8AnchorDesk.broadcastAccentMats) {
      mat.emissiveIntensity = broadcastPulse;
    }

    // Subtle warm pulse on streetlamp sodium vapor core
    const lampPulse = 0.92 + Math.sin(elapsed * 2.1) * 0.08 + Math.sin(elapsed * 11.3) * 0.02;
    alleyLight.intensity = 1.95 + Math.sin(elapsed * 2.1) * 0.1;
    for (const mat of act3Streetlamp.lampGlowMats) {
      mat.emissiveIntensity = lampPulse * 1.25;
    }

    // Subtle warm breathing on executive desk lamps
    const deskLampPulse = 0.92 + Math.sin(elapsed * 0.95) * 0.12;
    for (const mat of executiveDeskGlowMats) {
      mat.emissiveIntensity = deskLampPulse * 1.1;
    }

    // Subtle cyan/amber VU pulse on edit console LEDs
    const consoleLedPulse = 0.8 + Math.sin(elapsed * 3.4) * 0.22 + Math.cos(elapsed * 7.1) * 0.08;
    for (const mat of editConsoleLedMats) {
      mat.emissiveIntensity = consoleLedPulse;
    }

    // Warm lived-in interior flicker inside corrugated shelters
    const shelterFlicker = 0.92 + Math.sin(elapsed * 2.6) * 0.08 + Math.sin(elapsed * 9.7) * 0.03;
    for (const mat of shelterInteriorGlowMats) {
      mat.emissiveIntensity = shelterFlicker * 1.15;
    }

    // Gentle amber broadcast glow on Act 8 studio podium
    const podiumGlow = 0.88 + Math.sin(elapsed * 1.6 + 0.7) * 0.16;
    for (const mat of podiumAccentMats) {
      mat.emissiveIntensity = podiumGlow;
    }

    // Subtle rooftop aviation beacon pulse
    roofBeaconMat.emissiveIntensity = 1.0 + Math.pow(0.5 + 0.5 * Math.sin(elapsed * 2.4), 4) * 1.4;
  };

  return {
    root,
    actGroups,
    act4Bulldozer,
    act8CameraRig,
    act8AnchorDesk,
    act10Bulldozer,
    act4Crane,
    act10Crane,
    act3Streetlamp,
    act10Barricade,
    executiveDeskGlowMats,
    editConsoleLedMats,
    shelterInteriorGlowMats,
    podiumAccentMats,
    setActiveAct,
    update,
  };
}
