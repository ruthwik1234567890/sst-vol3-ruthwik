export interface ActiveBeatRef {
  id: string;
}

export interface VoicePlayerOptions {
  basePath?: string;
  ext?: string;
  storageKey?: string;
}

const DEFAULT_STORAGE_KEY = 'fourth-estate:voice-enabled';
const DEFAULT_BASE_PATH = './audio/voice';
const DEFAULT_EXT = 'ogg';

function readSavedEnabled(storageKey: string): boolean {
  try {
    return window.localStorage.getItem(storageKey) === 'true';
  } catch {
    return false;
  }
}

function writeSavedEnabled(storageKey: string, enabled: boolean): void {
  try {
    window.localStorage.setItem(storageKey, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage failures (e.g. restricted browsing modes)
  }
}

export class VoicePlayer {
  private readonly audio: HTMLAudioElement;
  private readonly basePath: string;
  private readonly ext: string;
  private readonly storageKey: string;
  private readonly playedWhileActive = new Set<string>();
  private readonly missingBeatIds = new Set<string>();

  private lastActiveIds: string[] = [];
  private playingBeatId: string | null = null;
  private enabled: boolean;
  private disposed = false;

  constructor(options: VoicePlayerOptions = {}) {
    this.basePath = (options.basePath ?? DEFAULT_BASE_PATH).replace(/\/+$/, '');
    this.ext = (options.ext ?? DEFAULT_EXT).replace(/^\./, '');
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
    this.enabled = readSavedEnabled(this.storageKey);

    this.audio = document.createElement('audio');
    this.audio.preload = 'auto';
    this.audio.style.display = 'none';
    this.audio.setAttribute('aria-hidden', 'true');
    this.audio.dataset.voicePlayer = 'true';
    this.audio.addEventListener('ended', this.handleAudioEnded);
    this.audio.addEventListener('error', this.handleAudioError);
    document.body.appendChild(this.audio);
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): boolean {
    if (this.disposed) return this.enabled;
    const normalized = Boolean(next);
    if (this.enabled === normalized) return this.enabled;

    this.enabled = normalized;
    writeSavedEnabled(this.storageKey, normalized);

    if (!normalized) {
      this.stopCurrent();
      this.playedWhileActive.clear();
    } else {
      this.syncActiveIds(this.lastActiveIds);
    }

    return this.enabled;
  }

  public toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  /** True while this beat's clip is audibly playing (used to keep Play mode in sync). */
  public isSpeaking(beatId: string): boolean {
    return this.enabled && this.playingBeatId === beatId && !this.audio.paused && !this.audio.ended;
  }

  public syncActiveBeats(beats: readonly ActiveBeatRef[]): void {
    if (this.disposed) return;
    this.syncActiveIds(beats.map((b) => b.id));
  }

  public getClipUrl(beatId: string): string {
    return `${this.basePath}/${encodeURIComponent(beatId)}.${this.ext}`;
  }

  public dispose(): void {
    this.disposed = true;
    this.stopCurrent();
    this.audio.removeEventListener('ended', this.handleAudioEnded);
    this.audio.removeEventListener('error', this.handleAudioError);
    this.audio.remove();
    this.playedWhileActive.clear();
  }

  private syncActiveIds(activeIds: string[]): void {
    this.lastActiveIds = activeIds;
    const activeSet = new Set(activeIds);

    for (const id of this.playedWhileActive) {
      if (!activeSet.has(id)) {
        this.playedWhileActive.delete(id);
      }
    }

    if (this.playingBeatId !== null && !activeSet.has(this.playingBeatId)) {
      this.stopCurrent();
    }

    if (!this.enabled) {
      return;
    }

    let nextBeatId: string | null = null;
    for (const id of activeIds) {
      if (!this.playedWhileActive.has(id)) {
        nextBeatId = id;
      }
    }

    if (nextBeatId !== null) {
      this.playBeat(nextBeatId);
    }
  }

  private playBeat(beatId: string): void {
    this.playedWhileActive.add(beatId);
    if (this.missingBeatIds.has(beatId)) {
      this.stopCurrent();
      return;
    }

    this.stopCurrent();
    this.playingBeatId = beatId;
    this.audio.src = this.getClipUrl(beatId);
    this.audio.currentTime = 0;

    try {
      const playPromise = this.audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        void playPromise.catch(() => {
          // Ignore autoplay restriction or aborted load gracefully
          if (this.playingBeatId === beatId && this.audio.paused) {
            this.playingBeatId = null;
          }
        });
      }
    } catch {
      this.playingBeatId = null;
    }
  }

  private stopCurrent(): void {
    this.playingBeatId = null;
    try {
      if (!this.audio.paused) {
        this.audio.pause();
      }
      if (this.audio.currentTime !== 0) {
        this.audio.currentTime = 0;
      }
    } catch {
      // Ignore media state errors when resetting
    }
  }

  private readonly handleAudioEnded = (): void => {
    this.playingBeatId = null;
  };

  private readonly handleAudioError = (): void => {
    if (this.playingBeatId !== null) {
      this.missingBeatIds.add(this.playingBeatId);
      this.playingBeatId = null;
    }
  };
}
