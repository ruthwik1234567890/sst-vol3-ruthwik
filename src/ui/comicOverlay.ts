import * as THREE from 'three';
import {
  getActiveBeats,
  type ActDef,
  type DialogueBeat,
  type SpeakerId,
} from '../story/acts';
import type { ScrollWorld } from '../scene/world';
import type { VoicePlayer } from '../audio/voicePlayer';
import { computeBubblePosition, type TailSide } from './bubbleLayout';

const SPEAKER_META: Record<SpeakerId, { pill: string; roleClass: string }> = {
  rohan: { pill: 'ROHAN · SPONSOR', roleClass: 'speaker-rohan' },
  ruthwik: { pill: 'RUTHWIK · OWNER', roleClass: 'speaker-ruthwik' },
  priya: { pill: 'PRIYA · RESIDENT', roleClass: 'speaker-priya' },
  daniel: { pill: 'DANIEL · REPORTER', roleClass: 'speaker-daniel' },
};

interface BubbleNode {
  root: HTMLDivElement;
  tailSide: TailSide;
  measuredW: number;
  measuredH: number;
  lastLeft: number;
  lastTop: number;
  lastOpacity: number;
  lastScale: number;
}

export class ComicOverlay {
  private readonly container: HTMLDivElement;
  private readonly captionBanner: HTMLDivElement;
  private readonly captionText: HTMLSpanElement;
  private readonly bubblesLayer: HTMLDivElement;
  private readonly bubbleNodes = new Map<string, BubbleNode>();
  private readonly anchorScratch = new THREE.Vector3();
  private readonly voicePlayer?: VoicePlayer;
  private lastActId: string | null = null;

  constructor(parent: HTMLElement, voicePlayer?: VoicePlayer) {
    this.voicePlayer = voicePlayer;
    this.container = document.createElement('div');
    this.container.className = 'comic-overlay';
    this.container.setAttribute('aria-live', 'polite');

    this.captionBanner = document.createElement('div');
    this.captionBanner.className = 'act-caption-banner';

    const captionRule = document.createElement('span');
    captionRule.className = 'act-caption-rule';
    captionRule.setAttribute('aria-hidden', 'true');

    this.captionText = document.createElement('span');
    this.captionText.className = 'act-caption-text';

    this.captionBanner.append(captionRule, this.captionText);

    this.bubblesLayer = document.createElement('div');
    this.bubblesLayer.className = 'comic-bubbles-layer';

    this.container.append(this.captionBanner, this.bubblesLayer);
    parent.appendChild(this.container);
    window.addEventListener('resize', this.handleResize);
  }

  private readonly handleResize = (): void => {
    for (const node of this.bubbleNodes.values()) {
      node.measuredW = node.root.offsetWidth || 304;
      node.measuredH = node.root.offsetHeight || 112;
      node.lastLeft = Number.NaN;
      node.lastTop = Number.NaN;
    }
  };

  public update(progress: number, act: ActDef, world: ScrollWorld): void {
    if (this.lastActId !== act.id) {
      this.captionText.textContent = act.caption;
      this.lastActId = act.id;
    }

    const activeBeats = getActiveBeats(progress);
    this.voicePlayer?.syncActiveBeats(activeBeats);
    const activeIds = new Set(activeBeats.map((b) => b.id));

    for (const [id, node] of this.bubbleNodes.entries()) {
      if (!activeIds.has(id)) {
        node.root.remove();
        this.bubbleNodes.delete(id);
      }
    }

    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    activeBeats.forEach((beat, indexInAct) => {
      let node = this.bubbleNodes.get(beat.id);
      if (!node) {
        node = this.mountBubbleNode(beat);
        this.bubbleNodes.set(beat.id, node);
      }

      world.getSpeakerAnchorWorld(beat.speaker, beat.actId, this.anchorScratch);
      const proj = world.projectToScreen(this.anchorScratch);

      if (!proj.visible) {
        if (node.lastOpacity !== 0) {
          node.root.style.opacity = '0';
          node.lastOpacity = 0;
        }
        return;
      }

      const pos = computeBubblePosition(
        proj.x,
        proj.y,
        node.measuredW,
        node.measuredH,
        viewportW,
        viewportH,
        indexInAct,
        beat.preferredSide,
      );

      if (node.tailSide !== pos.tailSide) {
        node.root.dataset.tail = pos.tailSide;
        node.tailSide = pos.tailSide;
      }

      if (
        Math.abs(pos.left - node.lastLeft) < 0.25 &&
        Math.abs(pos.top - node.lastTop) < 0.25 &&
        Math.abs(beat.opacity - node.lastOpacity) < 0.004 &&
        Math.abs(beat.enterScale - node.lastScale) < 0.002
      ) {
        return;
      }

      node.root.style.opacity = beat.opacity.toFixed(3);
      node.root.style.transform = `translate3d(${pos.left.toFixed(2)}px, ${pos.top.toFixed(2)}px, 0) scale(${beat.enterScale.toFixed(4)})`;
      node.lastLeft = pos.left;
      node.lastTop = pos.top;
      node.lastOpacity = beat.opacity;
      node.lastScale = beat.enterScale;
    });
  }

  private mountBubbleNode(beat: DialogueBeat): BubbleNode {
    const node = this.createBubbleNode(beat);
    this.bubblesLayer.appendChild(node.root);
    node.measuredW = node.root.offsetWidth || 304;
    node.measuredH = node.root.offsetHeight || 112;
    return node;
  }

  private createBubbleNode(beat: DialogueBeat): BubbleNode {
    const root = document.createElement('div');
    root.className = `comic-bubble comic-style-${beat.style}`;
    root.dataset.tail = 'bottom';
    root.dataset.beatId = beat.id;

    if (beat.style === 'shout') {
      const stressFrame = document.createElement('div');
      stressFrame.className = 'comic-shout-frame';
      stressFrame.setAttribute('aria-hidden', 'true');
      root.appendChild(stressFrame);
    }

    const header = document.createElement('div');
    header.className = 'comic-bubble-header';

    const meta = SPEAKER_META[beat.speaker];
    const pill = document.createElement('span');
    pill.className = `speaker-pill ${meta.roleClass}`;
    pill.textContent = meta.pill;
    header.appendChild(pill);

    if (beat.style === 'shout' && beat.speaker === 'rohan') {
      const badge = document.createElement('span');
      badge.className = 'threat-badge';
      badge.textContent = 'THREAT';
      header.appendChild(badge);
    } else if (beat.style === 'thought') {
      const badge = document.createElement('span');
      badge.className = 'thought-badge';
      badge.textContent = 'THOUGHT';
      header.appendChild(badge);
    }

    const body = document.createElement('p');
    body.className = 'comic-bubble-text';
    body.textContent = beat.text;

    root.append(header, body);

    if (beat.style === 'thought') {
      const dots = document.createElement('div');
      dots.className = 'thought-trail';
      dots.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 3; i++) {
        const dot = document.createElement('span');
        dot.className = `thought-dot thought-dot-${i + 1}`;
        dots.appendChild(dot);
      }
      root.appendChild(dots);
    } else {
      const tail = document.createElement('div');
      tail.className = 'comic-tail';
      tail.setAttribute('aria-hidden', 'true');
      root.appendChild(tail);
    }

    return {
      root,
      tailSide: 'bottom',
      measuredW: 304,
      measuredH: 112,
      lastLeft: Number.NaN,
      lastTop: Number.NaN,
      lastOpacity: -1,
      lastScale: -1,
    };
  }

  public dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.bubbleNodes.clear();
    this.container.remove();
  }
}
