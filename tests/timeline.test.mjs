import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ACTS, getActAtProgress, getActiveBeats } from '../src/story/acts.ts';
import {
  BUBBLE_VIEWPORT_MARGINS,
  computeBubblePosition,
  overlapsFaceExclusion,
} from '../src/ui/bubbleLayout.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MODELS_DIR = path.join(ROOT_DIR, 'public', 'models');

const ALL_GLB_FILES = [
  'ruthwik.glb',
  'rohan.glb',
  'priya.glb',
  'daniel.glb',
  'anchor_desk.glb',
  'briefcase.glb',
  'bulldozer.glb',
  'camera_rig.glb',
  'dossier.glb',
  'petition_scroll.glb',
  'executive_desk.glb',
  'tower_crane.glb',
  'streetlamp.glb',
  'studio_tripod.glb',
  'edit_console.glb',
  'court_barricade.glb',
  'tin_shelter.glb',
  'studio_podium.glb',
];

const CHARACTER_GLB_FILES = [
  'ruthwik.glb',
  'rohan.glb',
  'priya.glb',
  'daniel.glb',
];

const REQUIRED_CHARACTER_JOINTS = [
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

test('ACTS cover [0, 1] contiguously with 20 valid non-empty dialogue beats', () => {
  assert.equal(ACTS.length, 10);
  assert.equal(ACTS[0].tStart, 0);
  assert.equal(ACTS[ACTS.length - 1].tEnd, 1);

  let totalBeats = 0;
  for (let i = 0; i < ACTS.length; i++) {
    const act = ACTS[i];
    assert.equal(act.index, i + 1);
    assert.ok(act.tStart < act.tEnd, `${act.id} tStart must be < tEnd`);
    assert.ok(act.caption.trim().length > 0, `${act.id} caption must be non-empty`);
    assert.ok(act.beats.length > 0, `${act.id} must have at least one beat`);

    if (i > 0) {
      assert.equal(
        act.tStart,
        ACTS[i - 1].tEnd,
        `${act.id} tStart must match previous act tEnd`,
      );
    }

    for (const beat of act.beats) {
      totalBeats += 1;
      assert.equal(beat.actId, act.id);
      assert.ok(beat.tStart >= act.tStart, `${beat.id} tStart >= act.tStart`);
      assert.ok(beat.tEnd <= act.tEnd, `${beat.id} tEnd <= act.tEnd`);
      assert.ok(beat.tStart < beat.tEnd, `${beat.id} tStart < tEnd`);
      assert.ok(beat.text.trim().length > 0, `${beat.id} text must be non-empty`);
    }
  }

  assert.equal(totalBeats, 20);
});

test('getActAtProgress and getActiveBeats return monotonic, bounded outputs across [0, 1]', () => {
  let prevIndex = 0;
  for (let step = 0; step <= 100; step++) {
    const t = step / 100;
    const act = getActAtProgress(t);
    assert.ok(act.index >= 1 && act.index <= 10);
    assert.ok(act.index >= prevIndex, `Act index regressed at t=${t}`);
    prevIndex = act.index;

    const beats = getActiveBeats(t);
    for (const beat of beats) {
      assert.ok(beat.opacity > 0 && beat.opacity <= 1, `${beat.id} opacity out of bounds`);
      assert.ok(
        beat.enterScale >= 0.88 && beat.enterScale <= 1,
        `${beat.id} enterScale out of bounds`,
      );
    }
  }

  assert.equal(getActAtProgress(-0.5).index, 1);
  assert.equal(getActAtProgress(1.5).index, 10);
});

test('computeBubblePosition keeps bubbles inside safe margins and outside face exclusion zone', () => {
  const viewports = [
    { name: 'desktop', w: 1440, h: 900 },
    { name: 'laptop', w: 1280, h: 720 },
  ];
  const bubbleW = 304;
  const bubbleH = 120;

  for (const vp of viewports) {
    const minLeft = BUBBLE_VIEWPORT_MARGINS.marginX;
    const maxRight = vp.w - BUBBLE_VIEWPORT_MARGINS.rightRailReserve;
    const minTop = BUBBLE_VIEWPORT_MARGINS.topMargin;
    const maxBottom = vp.h - BUBBLE_VIEWPORT_MARGINS.bottomMargin;

    for (let ax = 120; ax <= vp.w - 180; ax += 160) {
      for (let ay = 160; ay <= vp.h - 180; ay += 140) {
        for (let idx = 0; idx < 3; idx++) {
          const pos = computeBubblePosition(ax, ay, bubbleW, bubbleH, vp.w, vp.h, idx);

          assert.ok(
            pos.left >= minLeft,
            `${vp.name} left=${pos.left} < ${minLeft} for anchor (${ax},${ay})`,
          );
          assert.ok(
            pos.left + bubbleW <= maxRight,
            `${vp.name} right=${pos.left + bubbleW} > ${maxRight} for anchor (${ax},${ay})`,
          );
          assert.ok(
            pos.top >= minTop,
            `${vp.name} top=${pos.top} < ${minTop} for anchor (${ax},${ay})`,
          );
          assert.ok(
            pos.top + bubbleH <= maxBottom,
            `${vp.name} bottom=${pos.top + bubbleH} > ${maxBottom} for anchor (${ax},${ay})`,
          );

          assert.equal(
            overlapsFaceExclusion(pos.left, pos.top, bubbleW, bubbleH, ax, ay),
            false,
            `${vp.name} bubble overlapped face exclusion at anchor (${ax},${ay})`,
          );
          assert.ok(['left', 'right', 'bottom'].includes(pos.tailSide));
        }
      }
    }
  }
});

test('all 18 GLB files exist, start with glTF, stay within triangle budgets, and character GLBs contain all 11 required joints', () => {
  assert.equal(ALL_GLB_FILES.length, 18);

  for (const filename of ALL_GLB_FILES) {
    const filePath = path.join(MODELS_DIR, filename);
    assert.ok(fs.existsSync(filePath), `Missing GLB file: ${filename}`);

    const buf = fs.readFileSync(filePath);
    assert.ok(buf.length > 20, `GLB file is too small: ${filename}`);

    const magic = buf.subarray(0, 4).toString('ascii');
    assert.equal(magic, 'glTF', `${filename} missing glTF magic header`);

    const jsonChunkLength = buf.readUInt32LE(12);
    const jsonChunkType = buf.subarray(16, 20).toString('ascii');
    assert.equal(jsonChunkType, 'JSON', `${filename} first chunk must be JSON`);

    const gltfJson = JSON.parse(buf.subarray(20, 20 + jsonChunkLength).toString('utf8'));

    let uniqueTris = 0;
    for (const mesh of gltfJson.meshes ?? []) {
      for (const prim of mesh.primitives ?? []) {
        if (prim.indices !== undefined) {
          uniqueTris += gltfJson.accessors[prim.indices].count / 3;
        }
      }
    }
    uniqueTris = Math.round(uniqueTris);
    const isChar = CHARACTER_GLB_FILES.includes(filename);
    const minTris = isChar ? 1000 : 20000;
    assert.ok(
      uniqueTris > minTris,
      `${filename} has ${uniqueTris} unique tris; must be strictly > ${minTris.toLocaleString()}`,
    );
    assert.ok(
      uniqueTris < 65000,
      `${filename} has ${uniqueTris} unique tris; exceeds 65,000 RAM sanity cap`,
    );

    if (isChar) {
      const nodeNames = new Set((gltfJson.nodes ?? []).map((n) => n.name).filter(Boolean));

      for (const joint of REQUIRED_CHARACTER_JOINTS) {
        assert.ok(nodeNames.has(joint), `${filename} missing required joint node: ${joint}`);
      }
    }
  }
});

test('performance regression: no MeshPhysicalMaterial/transmission, no RoomEnvironment/PMREMGenerator, no layout reads in ComicOverlay.update', () => {
  const envSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'scene', 'environment.ts'), 'utf8');
  assert.equal(envSrc.includes('MeshPhysicalMaterial'), false, 'environment.ts must not use MeshPhysicalMaterial');
  assert.equal(envSrc.includes('transmission'), false, 'environment.ts must not use transmission');

  const lightingSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'scene', 'lighting.ts'), 'utf8');
  assert.equal(lightingSrc.includes('RoomEnvironment'), false, 'lighting.ts must not use RoomEnvironment');
  assert.equal(lightingSrc.includes('PMREMGenerator'), false, 'lighting.ts must not use PMREMGenerator');

  const overlaySrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'ui', 'comicOverlay.ts'), 'utf8');
  const updateStart = overlaySrc.indexOf('public update(');
  assert.ok(updateStart !== -1, 'ComicOverlay.update must exist');
  const updateEnd = overlaySrc.indexOf('private mountBubbleNode(', updateStart);
  assert.ok(updateEnd !== -1, 'ComicOverlay.mountBubbleNode must follow update');
  const updateSlice = overlaySrc.slice(updateStart, updateEnd);
  assert.equal(updateSlice.includes('offsetWidth'), false, 'ComicOverlay.update must not read offsetWidth');
  assert.equal(updateSlice.includes('offsetHeight'), false, 'ComicOverlay.update must not read offsetHeight');
});

test('source files have clean UTF-8 without BOM or mojibake sequences', () => {
  const mojibakePattern = /(Â·|â€”|â€¦|â–¶|â š)/;
  const targets = [path.join(ROOT_DIR, 'index.html')];

  const collect = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) collect(fullPath);
      else if (entry.name.endsWith('.ts') || entry.name.endsWith('.css')) targets.push(fullPath);
    }
  };
  collect(path.join(ROOT_DIR, 'src'));

  for (const filePath of targets) {
    const content = fs.readFileSync(filePath, 'utf8');
    const rel = path.relative(ROOT_DIR, filePath);
    assert.equal(content.startsWith('\uFEFF'), false, `${rel} must not contain a UTF-8 BOM`);
    assert.equal(
      mojibakePattern.test(content),
      false,
      `${rel} contains mojibake characters`,
    );
  }
});
