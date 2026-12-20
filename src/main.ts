import './styles.css';
import { VoicePlayer } from './audio/voicePlayer';
import { ScrollWorld } from './scene/world';
import { ComicOverlay } from './ui/comicOverlay';
import { AutoPlayController } from './ui/autoPlay';
import { CinematicHud } from './ui/hud';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function getMaxScroll(): number {
  return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
}

const app = document.querySelector<HTMLDivElement>('#app');

if (app) {
  const stage = document.createElement('div');
  stage.className = 'webgl-stage';

  const overlayRoot = document.createElement('div');
  overlayRoot.className = 'ui-overlay-root';

  const scrollSpacer = document.createElement('div');
  scrollSpacer.className = 'scroll-spacer';
  scrollSpacer.setAttribute('aria-hidden', 'true');

  app.append(stage, overlayRoot, scrollSpacer);

  let world!: ScrollWorld;
  const voicePlayer = new VoicePlayer();
  const comicOverlay = new ComicOverlay(overlayRoot, voicePlayer);

  const setScrollProgress = (t: number): number => {
    const top = Math.round(clamp01(t) * getMaxScroll());
    window.scrollTo({ top, behavior: 'instant' });
    return top;
  };

  // eslint-disable-next-line prefer-const
  let hud!: CinematicHud;
  const autoPlay = new AutoPlayController({
    getProgress: () => clamp01(window.scrollY / getMaxScroll()),
    setProgress: setScrollProgress,
    isBeatSpeaking: (beatId) => voicePlayer.isSpeaking(beatId),
    onStateChange: (playing) => hud?.setPlaying(playing),
  });

  hud = new CinematicHud(overlayRoot, {
    voiceEnabled: voicePlayer.isEnabled(),
    onToggleVoice: () => voicePlayer.toggle(),
    onTogglePlay: () => autoPlay.toggle(),
    onJumpToProgress: (targetProgress: number) => {
      const clamped = clamp01(targetProgress);
      if (autoPlay.isPlaying()) {
        autoPlay.seek(clamped);
        return;
      }
      const targetY = clamped * getMaxScroll();
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({
        top: targetY,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
  });

  // Remove the instant HTML boot veil seamlessly after the interactive HUD loading veil is mounted
  document.getElementById('boot-veil')?.remove();

  world = new ScrollWorld(stage, (progress, act) => {
    comicOverlay.update(progress, act, world);
    hud.update(progress, act);
  });

  const syncFromScroll = (): void => {
    autoPlay.noteScroll(window.scrollY);
    const t = clamp01(window.scrollY / getMaxScroll());
    world.setProgress(t, false);
  };

  // Any direct user scroll input hands control back to the user immediately
  const takeOver = (): void => autoPlay.pause();
  window.addEventListener('wheel', takeOver, { passive: true });
  window.addEventListener('touchstart', takeOver, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) takeOver();
  });

  window.addEventListener('scroll', syncFromScroll, { passive: true });
  window.addEventListener('resize', syncFromScroll, { passive: true });

  void world
    .init((state) => {
      hud.setLoadingState(state);
    })
    .then(() => {
      hud.markLoaded();
      syncFromScroll();
    });
}
