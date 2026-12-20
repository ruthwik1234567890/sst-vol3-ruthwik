import { ACTS, type DialogueBeat } from '../story/acts';

export interface AutoPlayOptions {
  /** Current scroll progress in [0, 1]. */
  getProgress: () => number;
  /** Move the page to a progress value instantly. Returns the scrollY it set. */
  setProgress: (t: number) => number;
  /** True while the voice clip for this beat is still audibly playing. */
  isBeatSpeaking: (beatId: string) => boolean;
  onStateChange: (playing: boolean) => void;
}

/** Progress per second while travelling between dialogue beats (~2 s per act gap). */
const GAP_RATE = 0.008;
/** Hold just before the bubble starts fading out while the line is still being spoken. */
const HOLD_MARGIN = 0.011;
/** Scroll drift (px) that counts as the user taking over. */
const USER_DRIFT_PX = 4;

const BEATS: readonly DialogueBeat[] = ACTS.flatMap((a) => a.beats).sort(
  (a, b) => a.tStart - b.tStart,
);

function readingSeconds(beat: DialogueBeat): number {
  const words = beat.text.trim().split(/\s+/).length;
  return Math.max(2.4, words * 0.36 + 1.2);
}

/**
 * Drives the scroll position like a video player. Each dialogue beat lasts as long as
 * its line takes to read, and never ends while its voice clip is still playing, so
 * camera, choreography, bubbles and audio stay in step. Any manual scroll pauses it.
 */
export class AutoPlayController {
  private readonly opts: AutoPlayOptions;
  private playing = false;
  private rafId: number | null = null;
  private lastTime = 0;
  private pos = 0;
  private expectedScrollY: number | null = null;

  constructor(options: AutoPlayOptions) {
    this.opts = options;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public toggle(): boolean {
    if (this.playing) this.pause();
    else this.play();
    return this.playing;
  }

  public play(): void {
    if (this.playing) return;
    let start = this.opts.getProgress();
    if (start >= 0.999) start = 0;
    this.pos = start;
    this.expectedScrollY = this.opts.setProgress(start);
    this.playing = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
    this.opts.onStateChange(true);
  }

  public pause(): void {
    if (!this.playing) return;
    this.playing = false;
    this.expectedScrollY = null;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.opts.onStateChange(false);
  }

  /** Continue playback from a new spot (chapter rail / number keys while playing). */
  public seek(t: number): void {
    this.pos = Math.max(0, Math.min(1, t));
    this.expectedScrollY = this.opts.setProgress(this.pos);
  }

  /** Call from the scroll listener: pauses when the scroll was not caused by playback. */
  public noteScroll(scrollY: number): void {
    if (!this.playing || this.expectedScrollY === null) return;
    if (Math.abs(scrollY - this.expectedScrollY) > USER_DRIFT_PX) this.pause();
  }

  private readonly tick = (now: number): void => {
    if (!this.playing) return;
    const dt = Math.min(0.1, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;

    const beat = BEATS.find((b) => this.pos >= b.tStart && this.pos < b.tEnd);
    let next: number;
    if (beat) {
      const span = beat.tEnd - beat.tStart;
      next = this.pos + (span / readingSeconds(beat)) * dt;
      const holdAt = beat.tEnd - HOLD_MARGIN;
      if (next > holdAt && this.opts.isBeatSpeaking(beat.id)) {
        next = Math.max(this.pos, holdAt);
      }
    } else {
      next = this.pos + GAP_RATE * dt;
    }

    this.pos = Math.min(1, next);
    this.expectedScrollY = this.opts.setProgress(this.pos);

    if (this.pos >= 1) {
      this.pause();
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };
}
