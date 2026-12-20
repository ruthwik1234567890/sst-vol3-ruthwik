import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ACTS } from '../src/story/acts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const VOICE_DIR = path.join(ROOT_DIR, 'public', 'audio', 'voice');
const ALLOWED_EXTS = ['.ogg', '.wav'];
const MAX_TOTAL_BYTES = 6 * 1024 * 1024;

test('every dialogue beat in src/story/acts.ts has a generated voice clip under 6 MB total', () => {
  const beats = ACTS.flatMap((act) => act.beats);
  assert.equal(beats.length, 20, 'Expected 20 dialogue beats across all acts');
  assert.ok(fs.existsSync(VOICE_DIR), `Missing voice directory: ${VOICE_DIR}`);

  let totalBytes = 0;

  for (const beat of beats) {
    const foundPath = ALLOWED_EXTS
      .map((ext) => path.join(VOICE_DIR, `${beat.id}${ext}`))
      .find((candidate) => fs.existsSync(candidate));

    assert.ok(
      foundPath,
      `Missing voice audio file for beat "${beat.id}" (expected .ogg or .wav in ${VOICE_DIR})`,
    );

    const stat = fs.statSync(foundPath);
    assert.ok(stat.size > 1024, `Voice clip for "${beat.id}" is unexpectedly small (${stat.size} bytes)`);
    totalBytes += stat.size;
  }

  assert.ok(
    totalBytes <= MAX_TOTAL_BYTES,
    `Total voice clips size (${totalBytes} bytes) exceeds 6 MB budget (${MAX_TOTAL_BYTES} bytes)`,
  );
});
