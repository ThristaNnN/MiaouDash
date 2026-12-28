import './style.css';
import { SoundManager } from './audio.js';
import { GameEngine } from './core/game.js';
import type { GameEvent, Viewport } from './core/game.js';
import { Renderer } from './render/renderer.js';

const byId = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Élément introuvable : ${id}`);
  }
  return element as T;
};

const setText = (element: HTMLElement, value: string | number): void => {
  const nextValue = String(value);
  if (element.textContent !== nextValue) {
    element.textContent = nextValue;
  }
};

const readStorage = (key: string, fallback: string): string => {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};

const writeStorage = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
};

const app = byId<HTMLElement>('app');
const shell = byId<HTMLElement>('game-shell');
const canvas = byId<HTMLCanvasElement>('game-canvas');
const hud = byId<HTMLElement>('hud');
const scoreValue = byId<HTMLElement>('score-value');
const distanceValue = byId<HTMLElement>('distance-value');
const fishValue = byId<HTMLElement>('fish-value');
const comboBadge = byId<HTMLElement>('combo-badge');
const comboValue = byId<HTMLElement>('combo-value');
const turboWrapper = byId<HTMLElement>('turbo-wrapper');
const turboFill = byId<HTMLElement>('turbo-fill');
const turboLabel = byId<HTMLElement>('turbo-label');
const tutorial = byId<HTMLElement>('tutorial');
const tutorialLabel = byId<HTMLElement>('tutorial-label');
const startScreen = byId<HTMLElement>('start-screen');
const gameoverScreen = byId<HTMLElement>('gameover-screen');
const pauseScreen = byId<HTMLElement>('pause-screen');
const bestStart = byId<HTMLElement>('best-start');
const finalScore = byId<HTMLElement>('final-score');
const finalDistance = byId<HTMLElement>('final-distance');
const finalFish = byId<HTMLElement>('final-fish');
const recordMessage = byId<HTMLElement>('record-message');
const soundToggle = byId<HTMLButtonElement>('sound-toggle');
const soundHud = byId<HTMLButtonElement>('sound-hud');
const motionToggle = byId<HTMLButtonElement>('motion-toggle');

const currentViewport = (): Viewport => {
  const bounds = shell.getBoundingClientRect();
  return {
    width: Math.max(1, bounds.width),
    height: Math.max(1, bounds.height),
  };
};

const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
const engine = new GameEngine(seed, currentViewport());
const renderer = new Renderer(canvas);
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let best = Number.parseInt(readStorage('miaou-dash-best', '0'), 10) || 0;
let soundEnabled = readStorage('miaou-dash-sound', 'on') === 'on';
let reducedMotion = readStorage(
  'miaou-dash-motion',
  prefersReducedMotion ? 'reduced' : 'full',
) === 'reduced';
const sound = new SoundManager(soundEnabled);

type ScreenName = 'start' | 'game' | 'gameover' | 'pause';
let activeScreen: ScreenName = 'start';
let paused = false;
let tutorialTime = 0;
let tutorialDiveAt: number | undefined;
let activePointer: number | undefined;
let keyboardHolding = false;
let lastTime = performance.now();

const showScreen = (name: ScreenName): void => {
  activeScreen = name;
  startScreen.classList.toggle('hidden', name !== 'start');
  gameoverScreen.classList.toggle('hidden', name !== 'gameover');
  pauseScreen.classList.toggle('hidden', name !== 'pause');
  hud.classList.toggle('hidden', name === 'start');
  turboWrapper.classList.toggle('hidden', name === 'start');
  if (name !== 'game') {
    tutorial.classList.add('hidden');
  }
};

const updateHud = (): void => {
  const state = engine.snapshot;
  setText(scoreValue, Math.floor(state.score));
  setText(distanceValue, engine.meters);
  setText(fishValue, state.fish);
  setText(comboValue, `x${state.combo}`);
  comboBadge.classList.toggle(
    'hidden',
    state.combo < 2 || activeScreen === 'start' || activeScreen === 'gameover',
  );

  const turboActive = state.turboTime > 0;
  const progress = turboActive ? state.turboTime / 4 : state.turboMeter;
  const turboVisible = activeScreen !== 'start' && (turboActive || state.turboMeter > 0);
  turboFill.style.transform = `scaleX(${progress})`;
  turboWrapper.classList.toggle('hidden', !turboVisible);
  turboWrapper.classList.toggle('active', turboActive);
  setText(turboLabel, turboActive ? `TURBO ${state.turboTime.toFixed(1)} s` : 'TURBO MIAOU');
};

const updateSettings = (): void => {
  setText(soundToggle, `Son : ${soundEnabled ? 'oui' : 'non'}`);
  setText(soundHud, soundEnabled ? '🔊' : '🔇');
  soundHud.setAttribute('aria-label', soundEnabled ? 'Couper le son' : 'Activer le son');
  soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  setText(motionToggle, `Animations : ${reducedMotion ? 'réduites' : 'oui'}`);
  motionToggle.setAttribute('aria-pressed', String(!reducedMotion));
  app.classList.toggle('reduce-motion', reducedMotion);
  renderer.setReducedMotion(reducedMotion);
};

const unlockSound = (): void => {
  void sound.unlock().catch(() => undefined);
};

const handleEvents = (events: GameEvent[]): void => {
  renderer.handleEvents(events);
  for (const event of events) {
    if (event.type === 'dive' && tutorialDiveAt === undefined) {
      tutorialDiveAt = tutorialTime;
    }
    sound.play(event.type);
  }
};

const startGame = (): void => {
  unlockSound();
  engine.start();
  renderer.clearEffects();
  paused = false;
  tutorialTime = 0;
  tutorialDiveAt = undefined;
  setText(tutorialLabel, 'Touche pour sauter');
  activePointer = undefined;
  keyboardHolding = false;
  showScreen('game');
  tutorial.classList.remove('hidden');
  updateHud();
  canvas.focus({ preventScroll: true });
};

const goHome = (): void => {
  engine.home();
  engine.release();
  renderer.clearEffects();
  paused = false;
  activePointer = undefined;
  keyboardHolding = false;
  setText(bestStart, best);
  showScreen('start');
  updateHud();
};

const finishGame = (): void => {
  if (activeScreen === 'gameover') {
    return;
  }

  const state = engine.snapshot;
  const score = Math.floor(state.score);
  const previousBest = best;
  if (score > best) {
    best = score;
    writeStorage('miaou-dash-best', String(best));
  }

  engine.release();
  setText(finalScore, score);
  setText(finalDistance, `${engine.meters} m`);
  setText(finalFish, state.fish);
  setText(bestStart, best);
  setText(
    recordMessage,
    score > previousBest && score > 0 ? 'Nouveau record !' : `Record : ${best}`,
  );
  paused = false;
  showScreen('gameover');
  updateHud();
};

const updateTutorial = (): void => {
  const state = engine.snapshot;
  if (tutorialDiveAt !== undefined) {
    tutorial.classList.toggle('hidden', tutorialTime - tutorialDiveAt >= 0.8);
    return;
  }
  if (tutorialTime >= 8 || state.fish > 0) {
    tutorial.classList.add('hidden');
    return;
  }

  tutorial.classList.remove('hidden');
  if (state.cat.gliding) {
    setText(tutorialLabel, 'Relâche pour plonger');
  } else if (!state.cat.onGround) {
    setText(tutorialLabel, 'Maintiens pour planer');
  } else {
    setText(tutorialLabel, state.cat.holding ? 'Relâche puis touche' : 'Touche pour sauter');
  }
};

const togglePause = (force?: boolean): void => {
  if (engine.snapshot.phase !== 'running' || activeScreen === 'start' || activeScreen === 'gameover') {
    return;
  }

  paused = force ?? !paused;
  if (paused) {
    handleEvents(engine.release());
    activePointer = undefined;
    keyboardHolding = false;
    showScreen('pause');
  } else {
    showScreen('game');
    updateTutorial();
    lastTime = performance.now();
  }
};

const resize = (): void => {
  const viewport = currentViewport();
  engine.resize(viewport);
  renderer.resize(viewport, window.devicePixelRatio || 1);
};

const isPlaying = (): boolean =>
  engine.snapshot.phase === 'running' && activeScreen === 'game' && !paused;

const frame = (timestamp: number): void => {
  const delta = Math.min(Math.max((timestamp - lastTime) / 1000, 0), 0.05);
  lastTime = timestamp;

  if (!paused) {
    handleEvents(engine.update(delta));
    if (engine.snapshot.phase === 'running' && activeScreen === 'game') {
      tutorialTime += delta;
      updateTutorial();
    }
    if (engine.snapshot.phase === 'gameover' && activeScreen === 'game') {
      finishGame();
    }
  }

  renderer.render(engine.snapshot, paused ? 0 : delta, timestamp);
  updateHud();
  window.requestAnimationFrame(frame);
};

byId<HTMLButtonElement>('play-button').addEventListener('click', startGame);
byId<HTMLButtonElement>('replay-button').addEventListener('click', startGame);
byId<HTMLButtonElement>('gameover-home-button').addEventListener('click', goHome);
byId<HTMLButtonElement>('pause-home-button').addEventListener('click', goHome);
byId<HTMLButtonElement>('pause-button').addEventListener('click', () => togglePause(true));
byId<HTMLButtonElement>('resume-button').addEventListener('click', () => {
  unlockSound();
  togglePause(false);
});

const toggleSound = (): void => {
  soundEnabled = !soundEnabled;
  sound.setEnabled(soundEnabled);
  writeStorage('miaou-dash-sound', soundEnabled ? 'on' : 'off');
  updateSettings();
  if (soundEnabled) {
    unlockSound();
  }
};

soundToggle.addEventListener('click', toggleSound);
soundHud.addEventListener('click', toggleSound);
motionToggle.addEventListener('click', () => {
  reducedMotion = !reducedMotion;
  writeStorage('miaou-dash-motion', reducedMotion ? 'reduced' : 'full');
  updateSettings();
});

canvas.addEventListener('pointerdown', (event) => {
  if (!isPlaying() || activePointer !== undefined) {
    return;
  }
  event.preventDefault();
  activePointer = event.pointerId;
  canvas.setPointerCapture(event.pointerId);
  unlockSound();
  handleEvents(engine.press());
});

const releasePointer = (event: PointerEvent): void => {
  if (event.pointerId !== activePointer) {
    return;
  }
  activePointer = undefined;
  if (!keyboardHolding) {
    handleEvents(engine.release());
  }
};

canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', (event) => {
  if (event.code !== 'Space' && event.code !== 'ArrowUp') {
    return;
  }
  if (event.target instanceof HTMLButtonElement) {
    return;
  }

  event.preventDefault();
  if (event.repeat) {
    return;
  }

  unlockSound();
  if (activeScreen === 'start' || activeScreen === 'gameover') {
    startGame();
    return;
  }
  if (activeScreen === 'pause') {
    togglePause(false);
    return;
  }
  if (isPlaying() && !keyboardHolding) {
    keyboardHolding = true;
    handleEvents(engine.press());
  }
});

window.addEventListener('keyup', (event) => {
  if (event.code !== 'Space' && event.code !== 'ArrowUp') {
    return;
  }
  if (!keyboardHolding) {
    return;
  }

  keyboardHolding = false;
  if (activePointer === undefined) {
    handleEvents(engine.release());
  }
});

window.addEventListener('resize', resize);
window.addEventListener('blur', () => {
  if (isPlaying()) {
    togglePause(true);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && isPlaying()) {
    togglePause(true);
  }
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

resize();
updateSettings();
setText(bestStart, best);
showScreen('start');
updateHud();
window.requestAnimationFrame(frame);
