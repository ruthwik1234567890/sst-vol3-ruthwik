import { ACTS, type ActDef } from '../story/acts';
import type { LoadProgressState } from '../scene/assetLoader';

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'] as const;

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgIcon(viewBox: string, markup: string, className = 'hud-svg-icon'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', className);
  svg.innerHTML = markup;
  return svg;
}

const ICON_PLAY = '<polygon points="4,2.5 13.5,8 4,13.5" fill="currentColor" />';
const ICON_PAUSE =
  '<rect x="3.2" y="2.5" width="3.4" height="11" rx="0.9" fill="currentColor" />' +
  '<rect x="9.4" y="2.5" width="3.4" height="11" rx="0.9" fill="currentColor" />';
const ICON_VOICE_ON =
  '<path d="M2.5 6.2H5.2L8.8 3.2V12.8L5.2 9.8H2.5V6.2Z" fill="currentColor" />' +
  '<path d="M11 5.4C11.9 6.1 12.4 7 12.4 8C12.4 9 11.9 9.9 11 10.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />' +
  '<path d="M12.9 3.6C14.3 4.7 15 6.2 15 8C15 9.8 14.3 11.3 12.9 12.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />';
const ICON_VOICE_OFF =
  '<path d="M2.5 6.2H5.2L8.8 3.2V12.8L5.2 9.8H2.5V6.2Z" fill="currentColor" />' +
  '<path d="M11 5.6L14.6 10.4M14.6 5.6L11 10.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />';
const ICON_REPLAY =
  '<path d="M3.2 8A4.8 4.8 0 1 0 4.8 4.4L3 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />' +
  '<path d="M3 2.8V6H6.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />';

export interface HudOptions {
  onJumpToProgress: (targetProgress: number) => void;
  voiceEnabled?: boolean;
  onToggleVoice?: () => boolean;
  onTogglePlay?: () => boolean;
}

export class CinematicHud {
  private readonly root: HTMLDivElement;
  private readonly mastheadActEl: HTMLSpanElement;
  private readonly railButtons: HTMLButtonElement[] = [];
  private readonly scrollCue: HTMLDivElement;
  private readonly loadingVeil: HTMLDivElement;
  private readonly loadingStatusEl: HTMLSpanElement;
  private readonly loadingPercentEl: HTMLSpanElement;
  private readonly loadingBarFill: HTMLDivElement;
  private readonly finaleCard: HTMLElement;
  private readonly voiceToggleBtn: HTMLButtonElement | null = null;
  private readonly voiceToggleIcon: HTMLSpanElement | null = null;
  private readonly voiceToggleLabel: HTMLSpanElement | null = null;
  private readonly playToggleBtn: HTMLButtonElement | null = null;
  private readonly playToggleIcon: HTMLSpanElement | null = null;
  private readonly playToggleLabel: HTMLSpanElement | null = null;
  private readonly onTogglePlay?: () => boolean;

  private readonly onJumpToProgress: (targetProgress: number) => void;
  private readonly onToggleVoice?: () => boolean;
  private disposed = false;

  constructor(parent: HTMLElement, options: HudOptions) {
    this.onJumpToProgress = options.onJumpToProgress;
    this.onToggleVoice = options.onToggleVoice;
    this.onTogglePlay = options.onTogglePlay;

    this.root = document.createElement('div');
    this.root.className = 'cinematic-hud';

    // Top-left masthead
    const masthead = document.createElement('header');
    masthead.className = 'hud-masthead';

    const brand = document.createElement('div');
    brand.className = 'hud-brand';
    brand.textContent = 'THE FOURTH ESTATE';

    this.mastheadActEl = document.createElement('span');
    this.mastheadActEl.className = 'hud-act-status';
    this.mastheadActEl.textContent = `I · ${ACTS[0].title}`;

    masthead.append(brand, this.mastheadActEl);

    // Top-right Voice on/off toggle
    if (this.onToggleVoice) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-voice-toggle';
      btn.dataset.voiceToggle = 'true';

      const iconWrap = document.createElement('span');
      iconWrap.className = 'voice-toggle-icon';
      iconWrap.setAttribute('aria-hidden', 'true');

      const label = document.createElement('span');
      label.className = 'voice-toggle-label';

      btn.append(iconWrap, label);
      this.voiceToggleBtn = btn;
      this.voiceToggleIcon = iconWrap;
      this.voiceToggleLabel = label;
      this.syncVoiceToggleUi(Boolean(options.voiceEnabled));

      btn.addEventListener('click', () => {
        if (!this.onToggleVoice) return;
        const nextEnabled = this.onToggleVoice();
        this.syncVoiceToggleUi(nextEnabled);
      });
    }

    // Top-right Play/Pause (auto-advances the film in sync with dialogue + voice)
    if (this.onTogglePlay) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-voice-toggle hud-play-toggle';
      btn.dataset.playToggle = 'true';
      btn.title = 'Play / pause the film (P). Scrolling takes over.';

      const icon = document.createElement('span');
      icon.className = 'play-toggle-icon';
      icon.setAttribute('aria-hidden', 'true');

      const label = document.createElement('span');
      label.className = 'voice-toggle-label';

      btn.append(icon, label);
      this.playToggleBtn = btn;
      this.playToggleIcon = icon;
      this.playToggleLabel = label;
      this.setPlaying(false);

      btn.addEventListener('click', () => {
        if (!this.onTogglePlay) return;
        this.setPlaying(this.onTogglePlay());
      });
    }

    // Right-edge 10-Act chapter rail
    const rail = document.createElement('nav');
    rail.className = 'hud-chapter-rail';
    rail.setAttribute('aria-label', 'Story acts');

    ACTS.forEach((act, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rail-item';
      btn.dataset.actIndex = String(act.index);
      btn.setAttribute('aria-label', `Jump to Act ${ROMAN_NUMERALS[idx]}: ${act.title}`);

      const label = document.createElement('span');
      label.className = 'rail-label';
      label.textContent = `${ROMAN_NUMERALS[idx]} · ${act.title}`;

      const tick = document.createElement('span');
      tick.className = 'rail-tick';
      tick.setAttribute('aria-hidden', 'true');

      btn.append(label, tick);
      btn.addEventListener('click', () => {
        this.jumpToAct(idx);
      });

      this.railButtons.push(btn);
      rail.appendChild(btn);
    });

    // Bottom-center scroll cue
    this.scrollCue = document.createElement('div');
    this.scrollCue.className = 'hud-scroll-cue';

    const cueLine = document.createElement('span');
    cueLine.className = 'scroll-cue-line';
    cueLine.setAttribute('aria-hidden', 'true');

    const cueText = document.createElement('span');
    cueText.className = 'scroll-cue-text';
    cueText.textContent = 'Scroll to watch';

    this.scrollCue.append(cueText, cueLine);

    // Compact bottom-left finale card
    this.finaleCard = document.createElement('aside');
    this.finaleCard.className = 'hud-finale-card';
    this.finaleCard.setAttribute('aria-hidden', 'true');

    const finaleTitle = document.createElement('h2');
    finaleTitle.className = 'finale-title';
    finaleTitle.textContent = 'THE FOURTH ESTATE — Truth stays strong under pressure.';

    const finaleList = document.createElement('ul');
    finaleList.className = 'finale-bullets';
    for (const item of [
      'Chose honesty over ad money',
      'Checked every fact with RTI records',
      'Funded by everyday readers',
    ]) {
      const li = document.createElement('li');
      li.textContent = item;
      finaleList.appendChild(li);
    }

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'finale-replay-btn';
    const replayLabel = document.createElement('span');
    replayLabel.textContent = 'Replay from Act I';
    replayBtn.append(createSvgIcon('0 0 16 16', ICON_REPLAY, 'hud-svg-icon'), replayLabel);
    replayBtn.addEventListener('click', () => {
      this.onJumpToProgress(0);
    });

    this.finaleCard.append(finaleTitle, finaleList, replayBtn);

    // Dark loading veil
    this.loadingVeil = document.createElement('div');
    this.loadingVeil.className = 'hud-loading-veil';
    this.loadingVeil.setAttribute('role', 'status');
    this.loadingVeil.setAttribute('aria-live', 'polite');

    const veilInner = document.createElement('div');
    veilInner.className = 'loading-veil-inner';

    const veilTitle = document.createElement('div');
    veilTitle.className = 'loading-title';
    veilTitle.textContent = 'THE FOURTH ESTATE';

    const veilMeta = document.createElement('div');
    veilMeta.className = 'loading-meta';

    this.loadingStatusEl = document.createElement('span');
    this.loadingStatusEl.className = 'loading-status';
    this.loadingStatusEl.textContent = 'Preparing newsroom & city corridor…';

    this.loadingPercentEl = document.createElement('span');
    this.loadingPercentEl.className = 'loading-percent';
    this.loadingPercentEl.textContent = '0%';

    veilMeta.append(this.loadingStatusEl, this.loadingPercentEl);

    const barTrack = document.createElement('div');
    barTrack.className = 'loading-bar-track';

    this.loadingBarFill = document.createElement('div');
    this.loadingBarFill.className = 'loading-bar-fill';
    barTrack.appendChild(this.loadingBarFill);

    veilInner.append(veilTitle, veilMeta, barTrack);
    this.loadingVeil.appendChild(veilInner);

    this.root.append(masthead, rail, this.scrollCue, this.finaleCard, this.loadingVeil);
    if (this.playToggleBtn || this.voiceToggleBtn) {
      const controls = document.createElement('div');
      controls.className = 'hud-controls';
      if (this.playToggleBtn) controls.appendChild(this.playToggleBtn);
      if (this.voiceToggleBtn) controls.appendChild(this.voiceToggleBtn);
      this.root.insertBefore(controls, rail);
    }
    parent.appendChild(this.root);

    window.addEventListener('keydown', this.handleKeyDown);
  }

  public setLoadingState(state: LoadProgressState): void {
    const ratio = Math.max(0, Math.min(1, state.fraction));
    const pct = Math.round(ratio * 100);
    this.loadingPercentEl.textContent = `${pct}%`;
    this.loadingBarFill.style.transform = `scaleX(${ratio.toFixed(4)})`;

    if (state.phase === 'models') {
      const mb = state.loadedBytes > 0 ? ` · ${(state.loadedBytes / (1024 * 1024)).toFixed(1)} MB` : '';
      this.loadingStatusEl.textContent = `Downloading ${state.currentLabel} (${state.loadedCount} / ${state.totalCount})${mb}`;
    } else if (state.phase === 'unpacking') {
      const mb = state.loadedBytes > 0 ? ` · ${(state.loadedBytes / (1024 * 1024)).toFixed(1)} MB` : '';
      this.loadingStatusEl.textContent = `Unpacking ${state.currentLabel} (${state.loadedCount} / ${state.totalCount})${mb}`;
    } else if (state.phase === 'staging') {
      this.loadingStatusEl.textContent = 'Assembling 10-Act stage…';
    } else if (state.phase === 'compiling') {
      this.loadingStatusEl.textContent = state.currentLabel || 'Pre-compiling shaders…';
    } else {
      this.loadingStatusEl.textContent = 'Ready';
    }
  }

  public setLoadingProgress(loaded: number, total: number): void {
    const ratio = total > 0 ? Math.max(0, Math.min(1, loaded / total)) : 0;
    const pct = Math.round(ratio * 100);
    this.loadingPercentEl.textContent = `${pct}%`;
    this.loadingBarFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  public markLoaded(): void {
    this.loadingStatusEl.textContent = 'Ready';
    this.loadingPercentEl.textContent = '100%';
    this.loadingBarFill.style.transform = 'scaleX(1)';
    this.loadingVeil.classList.add('is-hidden');
  }

  public update(progress: number, act: ActDef): void {
    const roman = ROMAN_NUMERALS[act.index - 1] ?? 'I';
    this.mastheadActEl.textContent = `${roman} · ${act.title}`;

    this.railButtons.forEach((btn, idx) => {
      const isActive = idx + 1 === act.index;
      btn.classList.toggle('is-active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'step');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    const cueOpacity = progress <= 0.02 ? 1 - progress / 0.02 : 0;
    this.scrollCue.style.opacity = cueOpacity.toFixed(3);
    this.scrollCue.classList.toggle('is-hidden', progress > 0.02);

    const showFinale = progress >= 0.955;
    this.finaleCard.classList.toggle('is-visible', showFinale);
    this.finaleCard.setAttribute('aria-hidden', showFinale ? 'false' : 'true');
  }

  private jumpToAct(actArrayIndex: number): void {
    const clampedIdx = Math.max(0, Math.min(ACTS.length - 1, actArrayIndex));
    const act = ACTS[clampedIdx];
    const centerProgress = (act.tStart + act.tEnd) * 0.5;
    this.onJumpToProgress(centerProgress);
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (this.disposed) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
    ) {
      return;
    }

    if (e.key >= '1' && e.key <= '9') {
      e.preventDefault();
      this.jumpToAct(Number(e.key) - 1);
      return;
    }

    if (e.key === '0') {
      e.preventDefault();
      this.jumpToAct(9);
      return;
    }

    // Arrow / Page / Space / Home / End keep their native, user-controlled scrolling.
    if ((e.key === 'p' || e.key === 'P') && this.onTogglePlay && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      this.setPlaying(this.onTogglePlay());
    }
  };

  public setPlaying(playing: boolean): void {
    if (!this.playToggleBtn || !this.playToggleIcon || !this.playToggleLabel) return;
    this.playToggleBtn.classList.toggle('is-active', playing);
    this.playToggleBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    this.playToggleBtn.setAttribute('aria-label', playing ? 'Pause film' : 'Play film');
    this.playToggleIcon.replaceChildren(
      createSvgIcon('0 0 16 16', playing ? ICON_PAUSE : ICON_PLAY),
    );
    this.playToggleLabel.textContent = playing ? 'Pause' : 'Play';
  }

  public setVoiceEnabled(enabled: boolean): void {
    this.syncVoiceToggleUi(enabled);
  }

  private syncVoiceToggleUi(enabled: boolean): void {
    if (!this.voiceToggleBtn || !this.voiceToggleIcon || !this.voiceToggleLabel) return;
    this.voiceToggleBtn.classList.toggle('is-active', enabled);
    this.voiceToggleBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    this.voiceToggleBtn.setAttribute('aria-label', enabled ? 'Voice on' : 'Voice off');
    this.voiceToggleIcon.replaceChildren(
      createSvgIcon('0 0 16 16', enabled ? ICON_VOICE_ON : ICON_VOICE_OFF),
    );
    this.voiceToggleLabel.textContent = enabled ? 'Voice: On' : 'Voice: Off';
  }

  public dispose(): void {
    this.disposed = true;
    window.removeEventListener('keydown', this.handleKeyDown);
    this.root.remove();
  }
}
