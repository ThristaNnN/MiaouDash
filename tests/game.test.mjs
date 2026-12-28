import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../.test-dist/core/game.js';

const viewport = { width: 800, height: 360 };

const advance = (game, seconds) => {
  const events = [];
  const frames = Math.ceil(seconds * 60);
  for (let frame = 0; frame < frames; frame += 1) {
    events.push(...game.update(1 / 60));
  }
  return events;
};

const addObstacleAtCat = (game) => {
  const { cat } = game.snapshot;
  game.snapshot.obstacles.push({
    id: 9999,
    kind: 'box',
    x: cat.x - 10,
    y: cat.y - 10,
    baseY: cat.y - 10,
    width: 44,
    height: 38,
    phase: 0,
    passed: false,
    defeated: false,
  });
};

test('une partie démarre avec Momo au sol', () => {
  const game = new GameEngine(123, viewport);
  assert.equal(game.snapshot.phase, 'ready');
  game.start();
  assert.equal(game.snapshot.phase, 'running');
  assert.equal(game.snapshot.cat.onGround, true);
  assert.equal(game.snapshot.score, 0);
});

test('toucher fait sauter Momo', () => {
  const game = new GameEngine(123, viewport);
  game.start();
  game.snapshot.spawnIn = 999;
  game.snapshot.fishSpawnIn = 999;
  const initialY = game.snapshot.cat.y;
  const events = game.press();
  advance(game, 0.15);
  assert.equal(events[0].type, 'jump');
  assert.equal(game.snapshot.cat.onGround, false);
  assert.ok(game.snapshot.cat.y < initialY);
});

test('un appui long active le planeur et le relâchement plonge', () => {
  const game = new GameEngine(123, viewport);
  game.start();
  game.snapshot.spawnIn = 999;
  game.snapshot.fishSpawnIn = 999;
  game.press();
  advance(game, 0.2);
  assert.equal(game.snapshot.cat.gliding, true);
  const events = game.release();
  assert.equal(events[0].type, 'dive');
  assert.equal(game.snapshot.cat.diving, true);
  assert.equal(game.snapshot.cat.gliding, false);
});

test('un toucher bref reste un saut normal', () => {
  const game = new GameEngine(123, viewport);
  game.start();
  game.snapshot.spawnIn = 999;
  game.snapshot.fishSpawnIn = 999;
  game.press();
  advance(game, 0.05);
  const events = game.release();
  assert.deepEqual(events, []);
  assert.equal(game.snapshot.cat.diving, false);
});

test('une collision sans Turbo termine la partie', () => {
  const game = new GameEngine(123, viewport);
  game.start();
  game.snapshot.spawnIn = 999;
  game.snapshot.fishSpawnIn = 999;
  addObstacleAtCat(game);
  const events = game.update(1 / 60);
  assert.equal(game.snapshot.phase, 'gameover');
  assert.ok(events.some((event) => event.type === 'crash'));
});

test('le Turbo détruit un obstacle au lieu de terminer la partie', () => {
  const game = new GameEngine(123, viewport);
  game.start();
  game.snapshot.spawnIn = 999;
  game.snapshot.fishSpawnIn = 999;
  game.snapshot.turboTime = 2;
  addObstacleAtCat(game);
  const events = game.update(1 / 60);
  assert.equal(game.snapshot.phase, 'running');
  assert.equal(game.snapshot.obstacles.length, 0);
  assert.ok(events.some((event) => event.type === 'smash'));
});

test('les poissons remplissent la jauge et déclenchent le Turbo', () => {
  const game = new GameEngine(123, viewport);
  game.start();
  game.snapshot.spawnIn = 999;
  game.snapshot.fishSpawnIn = 999;
  game.snapshot.turboMeter = 0.95;
  const { cat } = game.snapshot;
  game.snapshot.fishes.push({
    id: 9999,
    x: cat.x,
    y: cat.y,
    baseY: cat.y,
    phase: 0,
    collected: false,
  });
  const events = game.update(1 / 60);
  assert.equal(game.snapshot.fish, 1);
  assert.ok(game.snapshot.turboTime > 0);
  assert.ok(events.some((event) => event.type === 'fish'));
  assert.ok(events.some((event) => event.type === 'turbo'));
});

test('la même graine produit le même parcours', () => {
  const first = new GameEngine(456, viewport);
  const second = new GameEngine(456, viewport);
  first.start();
  second.start();
  advance(first, 3);
  advance(second, 3);
  assert.deepEqual(first.snapshot.obstacles, second.snapshot.obstacles);
  assert.deepEqual(first.snapshot.fishes, second.snapshot.fishes);
  assert.equal(first.snapshot.distance, second.snapshot.distance);
});

test('le redimensionnement portrait garde Momo sur le toit', () => {
  const game = new GameEngine(123, viewport);
  game.resize({ width: 390, height: 844 });
  assert.equal(game.snapshot.cat.onGround, true);
  assert.ok(game.snapshot.cat.width > 50);
  assert.equal(
    game.snapshot.cat.y + game.snapshot.cat.height / 2,
    844 * 0.8,
  );
});

test('seul un obstacle réellement frôlé donne un bonus', () => {
  const createGame = (clearance) => {
    const game = new GameEngine(123, viewport);
    game.start();
    game.snapshot.spawnIn = 999;
    game.snapshot.fishSpawnIn = 999;
    const { cat } = game.snapshot;
    game.snapshot.obstacles.push({
      id: 9998,
      kind: 'box',
      x: cat.x - 100,
      y: cat.y - 120,
      baseY: cat.y - 120,
      width: 44,
      height: 38,
      phase: 0,
      passed: false,
      defeated: false,
      clearance,
    });
    return game;
  };

  const closeGame = createGame(5);
  const closeEvents = closeGame.update(1 / 60);
  const nearMiss = closeEvents.find((event) => event.type === 'nearMiss');
  assert.equal(nearMiss.value, 30);

  const farGame = createGame(50);
  const farEvents = farGame.update(1 / 60);
  assert.equal(farEvents.some((event) => event.type === 'nearMiss'), false);
});
