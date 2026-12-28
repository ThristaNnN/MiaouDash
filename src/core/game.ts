export type GamePhase = 'ready' | 'running' | 'gameover';
export type ObstacleKind = 'box' | 'double' | 'chimney' | 'bird' | 'laundry';
export type GameEventType =
  | 'jump'
  | 'dive'
  | 'fish'
  | 'combo'
  | 'nearMiss'
  | 'turbo'
  | 'smash'
  | 'crash';

export interface Viewport {
  width: number;
  height: number;
}

export interface CatState {
  x: number;
  y: number;
  width: number;
  height: number;
  vy: number;
  onGround: boolean;
  holding: boolean;
  holdTime: number;
  gliding: boolean;
  diving: boolean;
}

export interface Obstacle {
  id: number;
  kind: Exclude<ObstacleKind, 'double'>;
  x: number;
  y: number;
  baseY: number;
  width: number;
  height: number;
  phase: number;
  passed: boolean;
  defeated: boolean;
  clearance?: number;
}

export interface Fish {
  id: number;
  x: number;
  y: number;
  baseY: number;
  phase: number;
  collected: boolean;
}

export interface GameEvent {
  type: GameEventType;
  x: number;
  y: number;
  value?: number;
}

export interface GameState {
  phase: GamePhase;
  viewport: Viewport;
  time: number;
  distance: number;
  score: number;
  fish: number;
  combo: number;
  comboTime: number;
  turboMeter: number;
  turboTime: number;
  speed: number;
  cat: CatState;
  obstacles: Obstacle[];
  fishes: Fish[];
  spawnIn: number;
  fishSpawnIn: number;
  nextId: number;
  randomState: number;
}

export const DEFAULT_VIEWPORT: Viewport = { width: 800, height: 360 };

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(Math.max(value, minimum), maximum);

const scaleFor = (viewport: Viewport) =>
  clamp(Math.min(viewport.width / 700, viewport.height / 400), 0.82, 1.25);

export const groundFor = (viewport: Viewport) =>
  viewport.height * (viewport.width < 600 && viewport.height > viewport.width ? 0.8 : 0.78);

const createCat = (viewport: Viewport): CatState => {
  const scale = scaleFor(viewport);
  const height = 54 * scale;

  return {
    x: Math.max(58 * scale, viewport.width * 0.16),
    y: groundFor(viewport) - height / 2,
    width: 62 * scale,
    height,
    vy: 0,
    onGround: true,
    holding: false,
    holdTime: 0,
    gliding: false,
    diving: false,
  };
};

const createState = (seed: number, viewport: Viewport): GameState => ({
  phase: 'ready',
  viewport: { ...viewport },
  time: 0,
  distance: 0,
  score: 0,
  fish: 0,
  combo: 0,
  comboTime: 0,
  turboMeter: 0,
  turboTime: 0,
  speed: 0,
  cat: createCat(viewport),
  obstacles: [],
  fishes: [],
  spawnIn: 1.6,
  fishSpawnIn: 0.7,
  nextId: 1,
  randomState: seed >>> 0,
});

const overlaps = (cat: CatState, obstacle: Obstacle) => {
  const catLeft = cat.x - cat.width * 0.32;
  const catRight = cat.x + cat.width * 0.34;
  const catTop = cat.y - cat.height * 0.4;
  const catBottom = cat.y + cat.height * 0.44;
  const inset = Math.min(5, obstacle.width * 0.15);

  return (
    catRight > obstacle.x + inset &&
    catLeft < obstacle.x + obstacle.width - inset &&
    catBottom > obstacle.y + inset &&
    catTop < obstacle.y + obstacle.height - inset
  );
};

export class GameEngine {
  private state: GameState;
  private readonly initialSeed: number;
  private run = 0;

  constructor(seed = 1, viewport: Viewport = DEFAULT_VIEWPORT) {
    this.initialSeed = seed >>> 0;
    this.state = createState(this.initialSeed, viewport);
  }

  get snapshot(): GameState {
    return this.state;
  }

  get meters(): number {
    return Math.floor(this.state.distance / 45);
  }

  start(): void {
    this.run += 1;
    const seed = (this.initialSeed + this.run * 0x9e3779b9) >>> 0;
    this.state = createState(seed, this.state.viewport);
    this.state.phase = 'running';
    this.state.speed = this.currentSpeed();
  }

  home(): void {
    this.run += 1;
    const seed = (this.initialSeed + this.run * 0x9e3779b9) >>> 0;
    this.state = createState(seed, this.state.viewport);
  }

  resize(viewport: Viewport): void {
    const nextViewport = {
      width: Math.max(1, viewport.width),
      height: Math.max(1, viewport.height),
    };
    const previousGround = groundFor(this.state.viewport);
    const wasOnGround = this.state.cat.onGround;
    const heightAboveGround = previousGround - this.state.cat.y;

    this.state.viewport = nextViewport;
    const scale = scaleFor(nextViewport);
    this.state.cat.width = 62 * scale;
    this.state.cat.height = 54 * scale;
    this.state.cat.x = Math.max(58 * scale, nextViewport.width * 0.16);

    if (wasOnGround) {
      this.state.cat.y = groundFor(nextViewport) - this.state.cat.height / 2;
    } else {
      this.state.cat.y = groundFor(nextViewport) - heightAboveGround;
    }

    this.state.cat.y = Math.min(
      this.state.cat.y,
      groundFor(nextViewport) - this.state.cat.height / 2,
    );
    this.state.speed = this.currentSpeed();
  }

  press(): GameEvent[] {
    const cat = this.state.cat;
    if (this.state.phase !== 'running' || cat.holding) {
      return [];
    }

    cat.holding = true;
    cat.holdTime = 0;
    cat.diving = false;
    cat.gliding = false;

    if (cat.onGround) {
      cat.onGround = false;
      cat.vy = -620 * scaleFor(this.state.viewport);
      return [this.event('jump')];
    }

    return [];
  }

  release(): GameEvent[] {
    const cat = this.state.cat;
    if (!cat.holding) {
      return [];
    }

    cat.holding = false;
    cat.gliding = false;

    if (this.state.phase === 'running' && !cat.onGround && cat.holdTime >= 0.12) {
      const scale = scaleFor(this.state.viewport);
      cat.diving = true;
      cat.vy = Math.max(cat.vy, 360 * scale);
      return [this.event('dive')];
    }

    return [];
  }

  update(deltaSeconds: number, viewport = this.state.viewport): GameEvent[] {
    if (
      viewport.width !== this.state.viewport.width ||
      viewport.height !== this.state.viewport.height
    ) {
      this.resize(viewport);
    }

    if (this.state.phase !== 'running') {
      return [];
    }

    const dt = clamp(deltaSeconds, 0, 0.05);
    const events: GameEvent[] = [];
    this.state.time += dt;
    this.state.speed = this.currentSpeed();

    const distanceDelta = this.state.speed * dt * (this.state.turboTime > 0 ? 1.2 : 1);
    this.state.distance += distanceDelta;
    this.state.score += dt * (this.state.turboTime > 0 ? 24 : 12);

    this.updateCat(dt);
    this.updateSpawners(dt);
    if (this.updateObstacles(dt, events)) {
      return events;
    }

    this.updateFish(dt, events);
    this.state.comboTime = Math.max(0, this.state.comboTime - dt);
    if (this.state.comboTime === 0) {
      this.state.combo = 0;
    }
    this.state.turboTime = Math.max(0, this.state.turboTime - dt);

    return events;
  }

  private currentSpeed(): number {
    const scale = scaleFor(this.state.viewport);
    const base = 225 + Math.min(this.state.time * 5, 175);
    return base * scale * (this.state.turboTime > 0 ? 1.18 : 1);
  }

  private updateCat(dt: number): void {
    const cat = this.state.cat;
    const scale = scaleFor(this.state.viewport);

    if (cat.holding) {
      cat.holdTime += dt;
    }

    if (!cat.onGround) {
      cat.gliding = cat.holding && cat.holdTime >= 0.12 && !cat.diving;

      if (cat.gliding && cat.vy > 0) {
        cat.vy = Math.min(cat.vy + 380 * scale * dt, 130 * scale);
      } else {
        const gravity = cat.diving ? 2400 : 1750;
        cat.vy = Math.min(cat.vy + gravity * scale * dt, 950 * scale);
      }

      cat.y += cat.vy * dt;
    }

    const groundY = groundFor(this.state.viewport) - cat.height / 2;
    if (cat.y >= groundY) {
      cat.y = groundY;
      cat.vy = 0;
      cat.onGround = true;
      cat.gliding = false;
      cat.diving = false;
      cat.holdTime = 0;
    }
  }

  private updateSpawners(dt: number): void {
    this.state.spawnIn -= dt;
    this.state.fishSpawnIn -= dt;

    if (this.state.spawnIn <= 0) {
      this.spawnObstaclePattern();
      const interval = clamp(1.35 - this.state.time * 0.008, 0.72, 1.35);
      this.state.spawnIn = interval * (0.88 + this.random() * 0.28);
    }

    if (this.state.fishSpawnIn <= 0) {
      this.spawnFishPattern();
      this.state.fishSpawnIn = 0.85 + this.random() * 0.65;
    }
  }

  private spawnObstaclePattern(): void {
    const roll = this.random();
    const scale = scaleFor(this.state.viewport);
    const x = this.state.viewport.width + 80 * scale;
    const ground = groundFor(this.state.viewport);

    if (roll < 0.28) {
      this.addObstacle('box', x, ground);
    } else if (roll < 0.48 && this.state.time > 8) {
      this.addObstacle('box', x, ground);
      this.addObstacle('box', x + 82 * scale, ground);
    } else if (roll < 0.68) {
      this.addObstacle('chimney', x, ground);
    } else if (roll < 0.86) {
      const y = ground - (145 + this.random() * 70) * scale;
      this.addObstacle('bird', x, y);
    } else {
      this.addObstacle('laundry', x, ground - 82 * scale);
    }
  }

  private addObstacle(
    kind: Obstacle['kind'],
    x: number,
    y: number,
  ): void {
    const scale = scaleFor(this.state.viewport);
    const dimensions = {
      box: { width: 44 * scale, height: 38 * scale },
      chimney: { width: 48 * scale, height: 78 * scale },
      bird: { width: 52 * scale, height: 30 * scale },
      laundry: { width: 96 * scale, height: 22 * scale },
    }[kind];
    const groundY = kind === 'box' || kind === 'chimney'
      ? y - dimensions.height
      : y;

    this.state.obstacles.push({
      id: this.state.nextId++,
      kind,
      x,
      y: groundY,
      baseY: groundY,
      width: dimensions.width,
      height: dimensions.height,
      phase: this.random() * Math.PI * 2,
      passed: false,
      defeated: false,
    });
  }

  private spawnFishPattern(): void {
    const scale = scaleFor(this.state.viewport);
    const count = this.random() > 0.55 ? 5 : 3;
    const startX = this.state.viewport.width + 70 * scale;
    const ground = groundFor(this.state.viewport);
    const baseY = ground - (85 + this.random() * 125) * scale;
    const arc = 35 + this.random() * 35;

    for (let index = 0; index < count; index += 1) {
      const progress = index / (count - 1);
      const y = baseY - Math.sin(progress * Math.PI) * arc * scale;
      this.state.fishes.push({
        id: this.state.nextId++,
        x: startX + index * 36 * scale,
        y,
        baseY: y,
        phase: this.random() * Math.PI * 2,
        collected: false,
      });
    }
  }

  private updateObstacles(dt: number, events: GameEvent[]): boolean {
    const scale = scaleFor(this.state.viewport);
    const cat = this.state.cat;
    const catLeft = cat.x - cat.width * 0.32;
    const catRight = cat.x + cat.width * 0.34;
    const catTop = cat.y - cat.height * 0.4;
    const catBottom = cat.y + cat.height * 0.44;

    for (const obstacle of this.state.obstacles) {
      obstacle.x -= this.state.speed * dt;
      if (obstacle.kind === 'bird') {
        obstacle.y = obstacle.baseY + Math.sin(this.state.time * 4 + obstacle.phase) * 10 * scale;
      }

      if (!obstacle.defeated && overlaps(cat, obstacle)) {
        if (this.state.turboTime > 0) {
          obstacle.defeated = true;
          this.state.score += 50;
          events.push(this.event('smash', obstacle.x, obstacle.y, 50));
          continue;
        }

        this.state.phase = 'gameover';
        events.push(this.event('crash', obstacle.x, obstacle.y));
        return true;
      }

      if (catRight > obstacle.x && catLeft < obstacle.x + obstacle.width) {
        const verticalGap = Math.max(
          obstacle.y - catBottom,
          catTop - (obstacle.y + obstacle.height),
          0,
        );
        obstacle.clearance = Math.min(obstacle.clearance ?? Infinity, verticalGap);
      }

      if (!obstacle.passed && obstacle.x + obstacle.width < cat.x - cat.width * 0.4) {
        obstacle.passed = true;
        this.registerCombo(events, obstacle.x, obstacle.y);
        this.state.score += 20 * this.state.combo;

        if ((obstacle.clearance ?? Infinity) <= 10 * scale) {
          const bonus = 30 * this.state.combo;
          this.state.score += bonus;
          events.push(this.event('nearMiss', cat.x + 30, cat.y - cat.height, bonus));
        }
      }
    }

    this.state.obstacles = this.state.obstacles.filter(
      (obstacle) => !obstacle.defeated && obstacle.x + obstacle.width > -100 * scale,
    );
    return false;
  }

  private updateFish(dt: number, events: GameEvent[]): void {
    const scale = scaleFor(this.state.viewport);
    const cat = this.state.cat;

    for (const fish of this.state.fishes) {
      fish.x -= this.state.speed * dt;
      fish.y = fish.baseY + Math.sin(this.state.time * 3 + fish.phase) * 6 * scale;

      const deltaX = cat.x - fish.x;
      const deltaY = cat.y - fish.y;
      const distance = Math.hypot(deltaX, deltaY);

      if (this.state.turboTime > 0 && distance < 150 * scale) {
        const attraction = Math.min(1, dt * 9);
        fish.x += deltaX * attraction;
        fish.y += deltaY * attraction;
        fish.baseY = fish.y;
      }

      if (
        !fish.collected &&
        Math.abs(cat.x - fish.x) < cat.width * 0.62 &&
        Math.abs(cat.y - fish.y) < cat.height * 0.72
      ) {
        fish.collected = true;
        this.state.fish += 1;
        this.registerCombo(events, fish.x, fish.y);
        this.state.score += 15 * (1 + this.state.combo * 0.25) * (this.state.turboTime > 0 ? 2 : 1);
        this.state.turboMeter = Math.min(1, this.state.turboMeter + 0.09);
        events.push(this.event('fish', fish.x, fish.y));

        if (this.state.turboMeter >= 1 && this.state.turboTime <= 0) {
          this.state.turboMeter = 0;
          this.state.turboTime = 4;
          events.push(this.event('turbo', cat.x, cat.y));
        }
      }
    }

    this.state.fishes = this.state.fishes.filter(
      (fish) => !fish.collected && fish.x > -80 * scale,
    );
  }

  private registerCombo(events: GameEvent[], x: number, y: number): void {
    this.state.combo = this.state.comboTime > 0 ? this.state.combo + 1 : 1;
    this.state.comboTime = 2.4;
    if (this.state.combo > 1) {
      events.push(this.event('combo', x, y, this.state.combo));
    }
  }

  private random(): number {
    this.state.randomState = (
      this.state.randomState * 1664525 + 1013904223
    ) >>> 0;
    return this.state.randomState / 4294967296;
  }

  private event(
    type: GameEventType,
    x = this.state.cat.x,
    y = this.state.cat.y,
    value?: number,
  ): GameEvent {
    return { type, x, y, value };
  }
}
