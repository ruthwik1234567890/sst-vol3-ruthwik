export type ActId =
  | 'act1'
  | 'act2'
  | 'act3'
  | 'act4'
  | 'act5'
  | 'act6'
  | 'act7'
  | 'act8'
  | 'act9'
  | 'act10';

export type BubbleStyle = 'caption' | 'speech' | 'shout' | 'thought';

export type SpeakerId = 'ruthwik' | 'rohan' | 'priya' | 'daniel';

export type PreferredBubbleSide = 'left' | 'right' | 'above';

export interface DialogueBeat {
  id: string;
  actId: ActId;
  tStart: number;
  tEnd: number;
  speaker: SpeakerId;
  speakerName: string;
  style: BubbleStyle;
  text: string;
  preferredSide?: PreferredBubbleSide;
}

export interface ActLighting {
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  keyColor: string;
  keyIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
}

export interface ActDef {
  id: ActId;
  index: number;
  title: string;
  caption: string;
  tStart: number;
  tEnd: number;
  centerZ: number;
  lighting: ActLighting;
  beats: DialogueBeat[];
}

export const ACTS: ActDef[] = [
  {
    id: 'act1',
    index: 1,
    title: 'THE NEWS CHANNEL',
    caption: 'ACT I · THE NEWS CHANNEL',
    tStart: 0.0,
    tEnd: 0.1,
    centerZ: 0,
    lighting: {
      skyTop: '#060c1a',
      skyBottom: '#13223b',
      fogColor: '#0c1628',
      fogDensity: 0.014,
      keyColor: '#ffd9a8',
      keyIntensity: 2.3,
      hemiSky: '#4a6b94',
      hemiGround: '#1a1e28',
      hemiIntensity: 0.72,
      rimColor: '#5ea4ff',
      rimIntensity: 1.35,
    },
    beats: [
      {
        id: 'act1-b1',
        actId: 'act1',
        tStart: 0.015,
        tEnd: 0.055,
        speaker: 'ruthwik',
        speakerName: 'Ruthwik',
        style: 'thought',
        preferredSide: 'right',
        text: 'Millions of families watch our news channel every night.',
      },
      {
        id: 'act1-b2',
        actId: 'act1',
        tStart: 0.055,
        tEnd: 0.095,
        speaker: 'ruthwik',
        speakerName: 'Ruthwik',
        style: 'thought',
        preferredSide: 'right',
        text: 'But almost half our money comes from just one rich sponsor.',
      },
    ],
  },
  {
    id: 'act2',
    index: 2,
    title: "THE SPONSOR'S THREAT",
    caption: "ACT II · THE SPONSOR'S THREAT",
    tStart: 0.1,
    tEnd: 0.2,
    centerZ: -22,
    lighting: {
      skyTop: '#090e1c',
      skyBottom: '#1a2338',
      fogColor: '#101726',
      fogDensity: 0.014,
      keyColor: '#ffe0b2',
      keyIntensity: 2.45,
      hemiSky: '#526c92',
      hemiGround: '#1c1d26',
      hemiIntensity: 0.72,
      rimColor: '#f5b041',
      rimIntensity: 1.45,
    },
    beats: [
      {
        id: 'act2-b1',
        actId: 'act2',
        tStart: 0.115,
        tEnd: 0.155,
        speaker: 'rohan',
        speakerName: 'Rohan',
        style: 'shout',
        preferredSide: 'left',
        text: "My money keeps your channel running. Call tonight's demolition 'city development.'",
      },
      {
        id: 'act2-b2',
        actId: 'act2',
        tStart: 0.155,
        tEnd: 0.195,
        speaker: 'ruthwik',
        speakerName: 'Ruthwik',
        style: 'speech',
        preferredSide: 'right',
        text: "You want us to hide an illegal demolition? That's not right.",
      },
    ],
  },
  {
    id: 'act3',
    index: 3,
    title: 'MIDNIGHT CALL FOR HELP',
    caption: 'ACT III · MIDNIGHT CALL FOR HELP',
    tStart: 0.2,
    tEnd: 0.3,
    centerZ: -44,
    lighting: {
      skyTop: '#070a14',
      skyBottom: '#1b1d2e',
      fogColor: '#111421',
      fogDensity: 0.016,
      keyColor: '#ffc880',
      keyIntensity: 2.25,
      hemiSky: '#42567a',
      hemiGround: '#19171e',
      hemiIntensity: 0.64,
      rimColor: '#66a8ff',
      rimIntensity: 1.5,
    },
    beats: [
      {
        id: 'act3-b1',
        actId: 'act3',
        tStart: 0.215,
        tEnd: 0.255,
        speaker: 'priya',
        speakerName: 'Priya',
        style: 'speech',
        preferredSide: 'right',
        text: 'They cut off our power and brought bulldozers at midnight!',
      },
      {
        id: 'act3-b2',
        actId: 'act3',
        tStart: 0.255,
        tEnd: 0.295,
        speaker: 'daniel',
        speakerName: 'Daniel',
        style: 'speech',
        preferredSide: 'left',
        text: "Don't worry, stay with me. I'm grabbing my camera right now.",
      },
    ],
  },
  {
    id: 'act4',
    index: 4,
    title: 'BULLDOZERS BEFORE MORNING',
    caption: 'ACT IV · BULLDOZERS BEFORE MORNING',
    tStart: 0.3,
    tEnd: 0.4,
    centerZ: -66,
    lighting: {
      skyTop: '#0a0b16',
      skyBottom: '#2d1b28',
      fogColor: '#1b141f',
      fogDensity: 0.016,
      keyColor: '#ffaa5e',
      keyIntensity: 2.5,
      hemiSky: '#3b486e',
      hemiGround: '#241815',
      hemiIntensity: 0.65,
      rimColor: '#ff6f3c',
      rimIntensity: 1.65,
    },
    beats: [
      {
        id: 'act4-b1',
        actId: 'act4',
        tStart: 0.315,
        tEnd: 0.355,
        speaker: 'priya',
        speakerName: 'Priya',
        style: 'speech',
        preferredSide: 'right',
        text: "No court order, no notice! You can't just knock down a thousand homes!",
      },
      {
        id: 'act4-b2',
        actId: 'act4',
        tStart: 0.355,
        tEnd: 0.395,
        speaker: 'daniel',
        speakerName: 'Daniel',
        style: 'speech',
        preferredSide: 'left',
        text: 'Camera is rolling! Their demolition stamp is fake, and I got it all on video.',
      },
    ],
  },
  {
    id: 'act5',
    index: 5,
    title: 'TRUTH OVER MONEY',
    caption: 'ACT V · TRUTH OVER MONEY',
    tStart: 0.4,
    tEnd: 0.5,
    centerZ: -88,
    lighting: {
      skyTop: '#0c101b',
      skyBottom: '#241b1e',
      fogColor: '#15141a',
      fogDensity: 0.015,
      keyColor: '#ffe0b5',
      keyIntensity: 2.55,
      hemiSky: '#58647a',
      hemiGround: '#221c18',
      hemiIntensity: 0.68,
      rimColor: '#f5b041',
      rimIntensity: 1.5,
    },
    beats: [
      {
        id: 'act5-b1',
        actId: 'act5',
        tStart: 0.415,
        tEnd: 0.455,
        speaker: 'rohan',
        speakerName: 'Rohan',
        style: 'shout',
        preferredSide: 'right',
        text: "Show that video on TV, and I'll take back every single rupee by morning!",
      },
      {
        id: 'act5-b2',
        actId: 'act5',
        tStart: 0.455,
        tEnd: 0.495,
        speaker: 'ruthwik',
        speakerName: 'Ruthwik',
        style: 'speech',
        preferredSide: 'left',
        text: 'If we lose a sponsor, we can start again. If we lie to people, we lose their trust forever. No deal.',
      },
    ],
  },
  {
    id: 'act6',
    index: 6,
    title: 'CHECK THE FACTS',
    caption: 'ACT VI · CHECK THE FACTS',
    tStart: 0.5,
    tEnd: 0.6,
    centerZ: -110,
    lighting: {
      skyTop: '#0b131e',
      skyBottom: '#1c2a3a',
      fogColor: '#131d29',
      fogDensity: 0.014,
      keyColor: '#fff0d4',
      keyIntensity: 2.45,
      hemiSky: '#6b85a6',
      hemiGround: '#24201b',
      hemiIntensity: 0.78,
      rimColor: '#78c2ff',
      rimIntensity: 1.35,
    },
    beats: [
      {
        id: 'act6-b1',
        actId: 'act6',
        tStart: 0.515,
        tEnd: 0.555,
        speaker: 'daniel',
        speakerName: 'Daniel',
        style: 'speech',
        preferredSide: 'left',
        text: 'Step 1: I checked the RTI land papers and city office orders. Their permit is totally fake.',
      },
      {
        id: 'act6-b2',
        actId: 'act6',
        tStart: 0.555,
        tEnd: 0.595,
        speaker: 'ruthwik',
        speakerName: 'Ruthwik',
        style: 'speech',
        preferredSide: 'left',
        text: "Step 2: Let's talk to our lawyers and make sure our whole team stays safe.",
      },
    ],
  },
  {
    id: 'act7',
    index: 7,
    title: 'SAVE PROOF & SHARE',
    caption: 'ACT VII · SAVE PROOF & SHARE',
    tStart: 0.6,
    tEnd: 0.7,
    centerZ: -132,
    lighting: {
      skyTop: '#0a1422',
      skyBottom: '#192b3f',
      fogColor: '#111d2b',
      fogDensity: 0.014,
      keyColor: '#e8f3ff',
      keyIntensity: 2.5,
      hemiSky: '#6a8cb5',
      hemiGround: '#1e222a',
      hemiIntensity: 0.8,
      rimColor: '#5cb8ff',
      rimIntensity: 1.45,
    },
    beats: [
      {
        id: 'act7-b1',
        actId: 'act7',
        tStart: 0.615,
        tEnd: 0.655,
        speaker: 'daniel',
        speakerName: 'Daniel',
        style: 'speech',
        preferredSide: 'above',
        text: 'Step 3: Keep the original video with the time, plus real interviews from the people there.',
      },
      {
        id: 'act7-b2',
        actId: 'act7',
        tStart: 0.655,
        tEnd: 0.695,
        speaker: 'ruthwik',
        speakerName: 'Ruthwik',
        style: 'speech',
        preferredSide: 'right',
        text: 'Step 4: Share the full story on TV, in newspapers, and online so no sponsor can stop it.',
      },
    ],
  },
  {
    id: 'act8',
    index: 8,
    title: 'LIVE ON AIR',
    caption: 'ACT VIII · LIVE ON AIR',
    tStart: 0.7,
    tEnd: 0.8,
    centerZ: -154,
    lighting: {
      skyTop: '#0e1118',
      skyBottom: '#1e2430',
      fogColor: '#151922',
      fogDensity: 0.013,
      keyColor: '#ffffff',
      keyIntensity: 2.65,
      hemiSky: '#7d8fa8',
      hemiGround: '#1b1d24',
      hemiIntensity: 0.82,
      rimColor: '#4fa8ff',
      rimIntensity: 1.6,
    },
    beats: [
      {
        id: 'act8-b1',
        actId: 'act8',
        tStart: 0.715,
        tEnd: 0.755,
        speaker: 'ruthwik',
        speakerName: 'Ruthwik',
        style: 'speech',
        preferredSide: 'left',
        text: 'Tonight, we are showing real proof of an illegal demolition done by our own biggest sponsor.',
      },
      {
        id: 'act8-b2',
        actId: 'act8',
        tStart: 0.755,
        tEnd: 0.795,
        speaker: 'priya',
        speakerName: 'Priya',
        style: 'speech',
        preferredSide: 'right',
        text: 'Now the whole city can see what happened. Honest news finally gave our area a voice.',
      },
    ],
  },
  {
    id: 'act9',
    index: 9,
    title: "PEOPLE'S SUPPORT",
    caption: "ACT IX · PEOPLE'S SUPPORT",
    tStart: 0.8,
    tEnd: 0.9,
    centerZ: -176,
    lighting: {
      skyTop: '#16273d',
      skyBottom: '#4a5268',
      fogColor: '#283344',
      fogDensity: 0.011,
      keyColor: '#ffe8c4',
      keyIntensity: 2.7,
      hemiSky: '#98b4d4',
      hemiGround: '#2f2d2c',
      hemiIntensity: 0.88,
      rimColor: '#ffd48a',
      rimIntensity: 1.4,
    },
    beats: [
      {
        id: 'act9-b1',
        actId: 'act9',
        tStart: 0.815,
        tEnd: 0.855,
        speaker: 'daniel',
        speakerName: 'Daniel',
        style: 'speech',
        preferredSide: 'left',
        text: 'Rohan took away all his ads, but forty thousand people signed up to support us overnight!',
      },
      {
        id: 'act9-b2',
        actId: 'act9',
        tStart: 0.855,
        tEnd: 0.895,
        speaker: 'ruthwik',
        speakerName: 'Ruthwik',
        style: 'speech',
        preferredSide: 'right',
        text: 'Small payments from viewers and fair public funds mean our news channel can stay free for good.',
      },
    ],
  },
  {
    id: 'act10',
    index: 10,
    title: 'A NEW MORNING',
    caption: 'ACT X · A NEW MORNING',
    tStart: 0.9,
    tEnd: 1.0,
    centerZ: -198,
    lighting: {
      skyTop: '#2c537a',
      skyBottom: '#f4b371',
      fogColor: '#d9a473',
      fogDensity: 0.009,
      keyColor: '#ffd494',
      keyIntensity: 2.95,
      hemiSky: '#ffd9b0',
      hemiGround: '#4e3c2e',
      hemiIntensity: 0.95,
      rimColor: '#ffe8b8',
      rimIntensity: 1.4,
    },
    beats: [
      {
        id: 'act10-b1',
        actId: 'act10',
        tStart: 0.91,
        tEnd: 0.955,
        speaker: 'ruthwik',
        speakerName: 'Ruthwik',
        style: 'speech',
        preferredSide: 'left',
        text: 'The court stopped the bulldozers. Our funding is clean, and people trust us again.',
      },
      {
        id: 'act10-b2',
        actId: 'act10',
        tStart: 0.95,
        tEnd: 0.99,
        speaker: 'priya',
        speakerName: 'Priya',
        style: 'speech',
        preferredSide: 'left',
        text: 'The truth turned out stronger than money.',
      },
    ],
  },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function getActAtProgress(t: number): ActDef {
  const clamped = clamp01(t);
  for (let i = 0; i < ACTS.length; i++) {
    const act = ACTS[i];
    if (clamped >= act.tStart && (clamped < act.tEnd || i === ACTS.length - 1)) {
      return act;
    }
  }
  return ACTS[ACTS.length - 1];
}

export function getActiveBeats(
  t: number,
): Array<DialogueBeat & { opacity: number; enterScale: number }> {
  const clamped = clamp01(t);
  const fadeWindow = 0.009;
  const active: Array<DialogueBeat & { opacity: number; enterScale: number }> = [];

  for (const act of ACTS) {
    for (const beat of act.beats) {
      if (clamped < beat.tStart || clamped > beat.tEnd) continue;

      const fadeIn = smoothstep(beat.tStart, beat.tStart + fadeWindow, clamped);
      const fadeOut = 1 - smoothstep(beat.tEnd - fadeWindow, beat.tEnd, clamped);
      const opacity = Math.min(fadeIn, fadeOut);
      if (opacity <= 0.005) continue;

      const enterScale = 0.88 + 0.12 * fadeIn;
      active.push({
        ...beat,
        opacity,
        enterScale,
      });
    }
  }

  return active;
}
