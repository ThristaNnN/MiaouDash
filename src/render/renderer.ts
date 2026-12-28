import { groundFor } from '../core/game.js';
import type {
  CatState,
  Fish,
  GameEvent,
  GameState,
  Obstacle,
  Viewport,
} from '../core/game.js';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maximumLife: number;
  size: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

const colors = {
  ink: '#25324B',
  orange: '#F4A261',
  cream: '#FFF4D6',
  peach: '#FFD6A5',
  coral: '#E76F51',
  turquoise: '#2A9D8F',
  yellow: '#FFD166',
  white: '#FFFFFF',
};

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(Math.max(value, minimum), maximum);

const roundedRect = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) => {
  context.beginPath();
  context.roundRect(x, y, width, height, Math.min(radius, width / 2, height / 2));
};

export class Renderer {
  private readonly context: CanvasRenderingContext2D;
  private pixelRatio = 1;
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private shake = 0;
  private reducedMotion = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D non disponible');
    }
    this.context = context;
  }

  resize(viewport: Viewport, pixelRatio: number): void {
    this.pixelRatio = Math.min(pixelRatio, 2);
    this.canvas.width = Math.round(viewport.width * this.pixelRatio);
    this.canvas.height = Math.round(viewport.height * this.pixelRatio);
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.particles = [];
      this.floatingTexts = [];
      this.shake = 0;
    }
  }

  clearEffects(): void {
    this.particles = [];
    this.floatingTexts = [];
    this.shake = 0;
  }

  handleEvents(events: GameEvent[]): void {
    if (this.reducedMotion) {
      return;
    }

    for (const event of events) {
      if (event.type === 'fish') {
        this.spawnParticles(event.x, event.y, colors.yellow, 8, 95);
      } else if (event.type === 'jump') {
        this.spawnParticles(event.x - 12, event.y + 22, colors.cream, 5, 55);
      } else if (event.type === 'nearMiss' && event.value) {
        this.spawnParticles(event.x, event.y, colors.turquoise, 6, 75);
        this.floatingTexts.push({
          x: event.x,
          y: event.y,
          text: `FRÔLEMENT +${event.value}`,
          life: 1,
          color: colors.turquoise,
        });
      } else if (event.type === 'combo' && event.value) {
        this.floatingTexts.push({
          x: event.x,
          y: event.y - 20,
          text: `COMBO x${event.value}`,
          life: 0.85,
          color: colors.coral,
        });
      } else if (event.type === 'turbo') {
        this.spawnParticles(event.x, event.y, colors.yellow, 28, 190);
        this.floatingTexts.push({
          x: event.x + 40,
          y: event.y - 70,
          text: 'TURBO MIAOU !',
          life: 1.4,
          color: colors.yellow,
        });
        this.shake = 3;
      } else if (event.type === 'smash') {
        this.spawnParticles(event.x, event.y, colors.coral, 14, 150);
        this.floatingTexts.push({
          x: event.x,
          y: event.y,
          text: '+50',
          life: 0.7,
          color: colors.yellow,
        });
      } else if (event.type === 'crash') {
        this.spawnParticles(event.x, event.y, colors.cream, 20, 170);
        this.floatingTexts.push({
          x: event.x,
          y: event.y - 30,
          text: 'MIAOU !',
          life: 1,
          color: colors.cream,
        });
        this.shake = 7;
      }
    }
  }

  render(state: GameState, deltaSeconds: number, timestamp: number): void {
    const { width, height } = state.viewport;
    const context = this.context;
    const dt = Math.min(deltaSeconds, 0.05);

    context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    this.updateEffects(dt);

    context.save();
    if (this.shake > 0 && !this.reducedMotion) {
      context.translate(
        Math.sin(timestamp * 0.08) * this.shake,
        Math.cos(timestamp * 0.11) * this.shake * 0.45,
      );
    }

    this.drawBackground(state, timestamp);
    if (state.turboTime > 0) {
      this.drawTurbo(state, timestamp);
    }
    for (const fish of state.fishes) {
      this.drawFish(fish, state, timestamp);
    }
    for (const obstacle of state.obstacles) {
      this.drawObstacle(obstacle, state, timestamp);
    }
    this.drawCat(state, timestamp);
    this.drawEffects();
    context.restore();

    this.shake = Math.max(0, this.shake - dt * 18);
  }

  private drawBackground(state: GameState, timestamp: number): void {
    const context = this.context;
    const { width, height } = state.viewport;
    const ground = groundFor(state.viewport);
    const scale = state.cat.width / 62;
    const sky = context.createLinearGradient(0, 0, 0, ground);
    sky.addColorStop(0, colors.peach);
    sky.addColorStop(1, colors.cream);
    context.fillStyle = sky;
    context.fillRect(-20, -20, width + 40, height + 40);

    context.fillStyle = colors.yellow;
    context.globalAlpha = 0.72;
    context.beginPath();
    context.arc(width * 0.78, height * 0.2, 42 * scale, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;

    const cloudOffset = (state.distance * 0.055) % (width + 240);
    for (let index = -1; index < 4; index += 1) {
      const x = index * (width / 2.4) - cloudOffset + width * 0.25;
      const wrappedX = ((x + 120) % (width + 240) + width + 240) % (width + 240) - 120;
      this.drawCloud(wrappedX, height * (0.13 + (index & 1) * 0.09), scale * (0.75 + (index & 1) * 0.2));
    }

    const farOffset = (state.distance * 0.09) % 150;
    for (let index = -2; index < Math.ceil(width / 150) + 2; index += 1) {
      const x = index * 150 - farOffset;
      const buildingHeight = 45 + Math.abs(Math.sin(index * 4.17)) * 65;
      context.fillStyle = '#D99A8D';
      context.fillRect(x, ground - buildingHeight - 35, 112, buildingHeight + 35);
      context.fillStyle = colors.cream;
      context.globalAlpha = 0.35;
      for (let windowIndex = 0; windowIndex < 3; windowIndex += 1) {
        context.fillRect(x + 18 + windowIndex * 28, ground - buildingHeight - 18, 12, 16);
      }
      context.globalAlpha = 1;
    }

    const middleOffset = (state.distance * 0.18) % 210;
    for (let index = -2; index < Math.ceil(width / 210) + 2; index += 1) {
      const x = index * 210 - middleOffset;
      const roofHeight = 55 + Math.abs(Math.cos(index * 2.31)) * 45;
      context.fillStyle = '#B96F63';
      context.fillRect(x + 12, ground - roofHeight, 170, roofHeight);
      context.fillStyle = colors.ink;
      context.beginPath();
      context.moveTo(x, ground - roofHeight);
      context.lineTo(x + 95, ground - roofHeight - 28);
      context.lineTo(x + 194, ground - roofHeight);
      context.closePath();
      context.fill();
    }

    context.fillStyle = colors.ink;
    context.fillRect(-20, ground, width + 40, height - ground + 20);
    context.fillStyle = colors.cream;
    context.fillRect(-20, ground, width + 40, 8 * scale);
    context.fillStyle = colors.coral;
    context.fillRect(-20, ground + 8 * scale, width + 40, 5 * scale);

    context.strokeStyle = '#3B4A63';
    context.lineWidth = 2 * scale;
    const brickOffset = state.distance % (72 * scale);
    for (let x = -brickOffset; x < width + 80; x += 72 * scale) {
      context.beginPath();
      context.moveTo(x, ground + 18 * scale);
      context.lineTo(x - 18 * scale, height);
      context.stroke();
    }

    if (state.phase === 'ready') {
      context.fillStyle = colors.ink;
      context.globalAlpha = 0.12 + Math.sin(timestamp * 0.002) * 0.03;
      context.beginPath();
      context.ellipse(state.cat.x, ground + 4, 48 * scale, 8 * scale, 0, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
    }
  }

  private drawCloud(x: number, y: number, scale: number): void {
    const context = this.context;
    context.fillStyle = colors.cream;
    context.globalAlpha = 0.72;
    context.beginPath();
    context.arc(x, y, 20 * scale, 0, Math.PI * 2);
    context.arc(x + 24 * scale, y - 10 * scale, 27 * scale, 0, Math.PI * 2);
    context.arc(x + 54 * scale, y, 21 * scale, 0, Math.PI * 2);
    context.fill();
    context.fillRect(x, y, 54 * scale, 20 * scale);
    context.globalAlpha = 1;
  }

  private drawTurbo(state: GameState, timestamp: number): void {
    const context = this.context;
    const { width, height } = state.viewport;
    context.fillStyle = 'rgba(255, 209, 102, 0.12)';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = colors.yellow;
    context.lineWidth = 3;
    context.globalAlpha = 0.45;

    for (let index = 0; index < 9; index += 1) {
      const y = (index * 47 + timestamp * 0.35) % height;
      const x = (index * 113 + timestamp * 0.7) % (width + 180) - 90;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + 65, y);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  private drawFish(fish: Fish, state: GameState, timestamp: number): void {
    const context = this.context;
    const scale = state.cat.width / 62;
    const bob = Math.sin(timestamp * 0.006 + fish.phase) * 2 * scale;

    context.save();
    context.translate(fish.x, fish.y + bob);
    context.rotate(Math.sin(timestamp * 0.004 + fish.phase) * 0.12);
    context.scale(scale, scale);
    context.lineWidth = 2.5;
    context.strokeStyle = colors.ink;
    context.fillStyle = colors.yellow;
    context.shadowColor = colors.yellow;
    context.shadowBlur = state.turboTime > 0 ? 14 : 6;

    context.beginPath();
    context.moveTo(-15, 0);
    context.lineTo(-27, -11);
    context.lineTo(-25, 11);
    context.closePath();
    context.fill();
    context.stroke();
    context.beginPath();
    context.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;
    context.fillStyle = colors.ink;
    context.beginPath();
    context.arc(8, -3, 2.2, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = colors.cream;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(-2, -2, 8, Math.PI * 1.1, Math.PI * 1.65);
    context.stroke();
    context.restore();
  }

  private drawObstacle(obstacle: Obstacle, state: GameState, timestamp: number): void {
    if (obstacle.kind === 'bird') {
      this.drawBird(obstacle, state, timestamp);
      return;
    }
    if (obstacle.kind === 'laundry') {
      this.drawLaundry(obstacle, state);
      return;
    }

    const context = this.context;
    const scale = state.cat.width / 62;
    context.save();
    context.lineWidth = 3 * scale;
    context.strokeStyle = colors.ink;
    context.fillStyle = colors.coral;
    roundedRect(
      context,
      obstacle.x,
      obstacle.y,
      obstacle.width,
      obstacle.height,
      5 * scale,
    );
    context.fill();
    context.stroke();

    if (obstacle.kind === 'box') {
      context.fillStyle = colors.cream;
      context.globalAlpha = 0.75;
      context.fillRect(
        obstacle.x + obstacle.width * 0.43,
        obstacle.y + 3,
        obstacle.width * 0.14,
        obstacle.height - 6,
      );
      context.globalAlpha = 1;
      context.strokeStyle = colors.ink;
      context.lineWidth = 2 * scale;
      context.beginPath();
      context.moveTo(obstacle.x + 5, obstacle.y + obstacle.height * 0.55);
      context.lineTo(obstacle.x + obstacle.width - 5, obstacle.y + obstacle.height * 0.55);
      context.stroke();
    } else {
      context.fillStyle = colors.ink;
      roundedRect(
        context,
        obstacle.x - 5 * scale,
        obstacle.y - 5 * scale,
        obstacle.width + 10 * scale,
        12 * scale,
        3 * scale,
      );
      context.fill();
      context.strokeStyle = colors.cream;
      context.globalAlpha = 0.45;
      context.lineWidth = 2 * scale;
      for (let y = obstacle.y + 20 * scale; y < obstacle.y + obstacle.height; y += 20 * scale) {
        context.beginPath();
        context.moveTo(obstacle.x + 4, y);
        context.lineTo(obstacle.x + obstacle.width - 4, y);
        context.stroke();
      }
      context.globalAlpha = 1;
    }
    context.restore();
  }

  private drawBird(obstacle: Obstacle, state: GameState, timestamp: number): void {
    const context = this.context;
    const scale = state.cat.width / 62;
    const flap = Math.sin(timestamp * 0.012 + obstacle.phase) * 8 * scale;

    context.save();
    context.translate(obstacle.x + obstacle.width / 2, obstacle.y + obstacle.height / 2);
    context.scale(scale, scale);
    context.strokeStyle = colors.ink;
    context.lineWidth = 3;
    context.fillStyle = colors.coral;
    context.beginPath();
    context.moveTo(-8, 2);
    context.quadraticCurveTo(-24, -18 - flap, -34, -4);
    context.quadraticCurveTo(-22, 2, -8, 8);
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = colors.ink;
    context.beginPath();
    context.ellipse(0, 4, 24, 14, -0.1, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = colors.cream;
    context.beginPath();
    context.arc(13, 0, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = colors.ink;
    context.beginPath();
    context.arc(14, 0, 2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = colors.yellow;
    context.beginPath();
    context.moveTo(22, 3);
    context.lineTo(34, 7);
    context.lineTo(22, 10);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }

  private drawLaundry(obstacle: Obstacle, state: GameState): void {
    const context = this.context;
    const scale = state.cat.width / 62;
    context.save();
    context.strokeStyle = colors.ink;
    context.lineWidth = 3 * scale;
    context.beginPath();
    context.moveTo(obstacle.x - 18 * scale, obstacle.y);
    context.quadraticCurveTo(
      obstacle.x + obstacle.width / 2,
      obstacle.y + 12 * scale,
      obstacle.x + obstacle.width + 18 * scale,
      obstacle.y,
    );
    context.stroke();

    context.fillStyle = colors.coral;
    context.strokeStyle = colors.ink;
    context.lineWidth = 2.5 * scale;
    for (let index = 0; index < 3; index += 1) {
      const x = obstacle.x + index * obstacle.width * 0.31;
      const y = obstacle.y + 5 * scale;
      roundedRect(context, x, y, obstacle.width * 0.25, obstacle.height, 3 * scale);
      context.fill();
      context.stroke();
    }
    context.restore();
  }

  private drawCat(state: GameState, timestamp: number): void {
    const context = this.context;
    const cat = state.cat;
    const scale = cat.width / 62;
    const running = state.phase === 'running' && cat.onGround;
    const bob = running
      ? Math.sin(timestamp * 0.025) * 1.8 * scale
      : Math.sin(timestamp * 0.003) * 1.2 * scale;
    let rotation = 0;

    if (!cat.onGround) {
      rotation = clamp(cat.vy / 1500, -0.28, 0.42);
    }
    if (cat.gliding) {
      rotation = -0.08;
    }
    if (cat.diving) {
      rotation = 0.5;
    }
    if (state.phase === 'gameover') {
      rotation = 0.18;
    }

    context.save();
    context.translate(cat.x, cat.y + bob);
    context.rotate(rotation);
    context.scale(scale, scale);
    context.lineCap = 'round';
    context.lineJoin = 'round';

    if (state.turboTime > 0) {
      context.fillStyle = 'rgba(255, 209, 102, 0.28)';
      context.beginPath();
      context.arc(4, 0, 52 + Math.sin(timestamp * 0.015) * 5, 0, Math.PI * 2);
      context.fill();
      context.shadowColor = colors.yellow;
      context.shadowBlur = 22;
    }

    this.drawCatTail(timestamp, running);
    this.drawCatLegs(cat, timestamp, running);

    context.fillStyle = colors.orange;
    context.strokeStyle = colors.ink;
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(-7, 9, cat.gliding ? 31 : 27, cat.gliding ? 17 : 20, -0.08, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.fillStyle = colors.turquoise;
    context.beginPath();
    context.moveTo(2, -2);
    context.lineTo(-18 - (running ? Math.sin(timestamp * 0.02) * 5 : 0), 4);
    context.lineTo(-12, 12);
    context.lineTo(8, 5);
    context.closePath();
    context.fill();
    context.stroke();

    this.drawCatHead(cat, state, timestamp);
    context.shadowBlur = 0;
    context.restore();

    if (state.phase === 'gameover' && !this.reducedMotion) {
      this.drawCrashStars(cat, timestamp, scale);
    }
  }

  private drawCatTail(timestamp: number, running: boolean): void {
    const context = this.context;
    const wag = Math.sin(timestamp * (running ? 0.018 : 0.004)) * 7;
    context.strokeStyle = colors.ink;
    context.lineWidth = 12;
    context.beginPath();
    context.moveTo(-27, 12);
    context.quadraticCurveTo(-48, 4 + wag, -40, -14 + wag * 0.4);
    context.stroke();
    context.strokeStyle = colors.orange;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(-27, 12);
    context.quadraticCurveTo(-48, 4 + wag, -40, -14 + wag * 0.4);
    context.stroke();
  }

  private drawCatLegs(cat: CatState, timestamp: number, running: boolean): void {
    const context = this.context;
    const stride = running ? Math.sin(timestamp * 0.025) * 7 : 0;
    context.strokeStyle = colors.ink;
    context.lineWidth = 9;
    for (const [x, offset] of [[-18, stride], [8, -stride]] as const) {
      context.beginPath();
      context.moveTo(x, 20);
      context.lineTo(x + offset, cat.onGround ? 31 : 26);
      context.stroke();
    }
    context.strokeStyle = colors.orange;
    context.lineWidth = 5;
    for (const [x, offset] of [[-18, stride], [8, -stride]] as const) {
      context.beginPath();
      context.moveTo(x, 20);
      context.lineTo(x + offset, cat.onGround ? 31 : 26);
      context.stroke();
    }
  }

  private drawCatHead(cat: CatState, state: GameState, timestamp: number): void {
    const context = this.context;
    const earSpread = cat.gliding ? 8 : 0;
    const blink = Math.sin(timestamp * 0.0017) > 0.985;

    context.fillStyle = colors.orange;
    context.strokeStyle = colors.ink;
    context.lineWidth = 3;

    context.beginPath();
    context.moveTo(-2 - earSpread, -25);
    context.lineTo(-8 - earSpread, -49 - earSpread);
    context.lineTo(14, -32);
    context.closePath();
    context.fill();
    context.stroke();
    context.beginPath();
    context.moveTo(24, -32);
    context.lineTo(39 + earSpread, -48 - earSpread);
    context.lineTo(43 + earSpread, -22);
    context.closePath();
    context.fill();
    context.stroke();

    context.fillStyle = colors.cream;
    context.beginPath();
    context.moveTo(1 - earSpread, -31);
    context.lineTo(0 - earSpread, -42 - earSpread);
    context.lineTo(9, -33);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(31, -33);
    context.lineTo(37 + earSpread, -41 - earSpread);
    context.lineTo(38 + earSpread, -28);
    context.closePath();
    context.fill();

    context.fillStyle = colors.orange;
    context.strokeStyle = colors.ink;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(19, -14, 25, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.strokeStyle = colors.ink;
    context.lineWidth = 3;
    for (const x of [8, 18, 28]) {
      context.beginPath();
      context.moveTo(x, -36);
      context.lineTo(x + 2, -28);
      context.stroke();
    }

    context.fillStyle = colors.cream;
    context.beginPath();
    context.ellipse(29, -5, 15, 11, 0, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = colors.ink;
    context.fillStyle = colors.ink;
    context.lineWidth = 2.5;
    if (state.phase === 'gameover') {
      for (const x of [10, 27]) {
        context.beginPath();
        context.moveTo(x - 3, -19);
        context.lineTo(x + 3, -13);
        context.moveTo(x + 3, -19);
        context.lineTo(x - 3, -13);
        context.stroke();
      }
    } else if (blink) {
      context.beginPath();
      context.moveTo(7, -16);
      context.lineTo(13, -16);
      context.moveTo(24, -16);
      context.lineTo(30, -16);
      context.stroke();
    } else {
      context.beginPath();
      context.arc(10, -16, 3, 0, Math.PI * 2);
      context.arc(27, -16, 3, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = colors.white;
      context.beginPath();
      context.arc(11, -17, 1, 0, Math.PI * 2);
      context.arc(28, -17, 1, 0, Math.PI * 2);
      context.fill();
    }

    context.fillStyle = colors.coral;
    context.beginPath();
    context.moveTo(32, -8);
    context.lineTo(38, -8);
    context.lineTo(35, -4);
    context.closePath();
    context.fill();
    context.strokeStyle = colors.ink;
    context.lineWidth = 1.8;
    context.beginPath();
    context.moveTo(35, -4);
    context.quadraticCurveTo(31, 1, 27, -1);
    context.moveTo(35, -4);
    context.quadraticCurveTo(39, 1, 43, -2);
    context.moveTo(30, -5);
    context.lineTo(14, -7);
    context.moveTo(31, -1);
    context.lineTo(14, 2);
    context.stroke();
  }

  private drawCrashStars(cat: CatState, timestamp: number, scale: number): void {
    const context = this.context;
    context.save();
    context.translate(cat.x, cat.y - 48 * scale);
    context.fillStyle = colors.yellow;
    context.strokeStyle = colors.ink;
    context.lineWidth = 2;
    for (let index = 0; index < 3; index += 1) {
      const angle = timestamp * 0.004 + index * Math.PI * 2 / 3;
      const x = Math.cos(angle) * 34 * scale;
      const y = Math.sin(angle) * 9 * scale;
      context.beginPath();
      for (let point = 0; point < 10; point += 1) {
        const radius = (point & 1 ? 3 : 7) * scale;
        const pointAngle = point * Math.PI / 5 - Math.PI / 2;
        const px = x + Math.cos(pointAngle) * radius;
        const py = y + Math.sin(pointAngle) * radius;
        if (point === 0) {
          context.moveTo(px, py);
        } else {
          context.lineTo(px, py);
        }
      }
      context.closePath();
      context.fill();
      context.stroke();
    }
    context.restore();
  }

  private spawnParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
  ): void {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.PI * 2 * index / count + Math.random() * 0.35;
      const velocity = speed * (0.45 + Math.random() * 0.55);
      const life = 0.45 + Math.random() * 0.45;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 35,
        life,
        maximumLife: life,
        size: 2.5 + Math.random() * 4,
        color,
      });
    }
  }

  private updateEffects(dt: number): void {
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 240 * dt;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);

    for (const text of this.floatingTexts) {
      text.life -= dt;
      text.y -= 35 * dt;
    }
    this.floatingTexts = this.floatingTexts.filter((text) => text.life > 0);
  }

  private drawEffects(): void {
    const context = this.context;
    for (const particle of this.particles) {
      context.globalAlpha = clamp(particle.life / particle.maximumLife, 0, 1);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '900 18px Nunito, system-ui, sans-serif';
    context.lineWidth = 4;
    context.strokeStyle = colors.ink;
    for (const text of this.floatingTexts) {
      context.globalAlpha = clamp(text.life * 2, 0, 1);
      context.strokeText(text.text, text.x, text.y);
      context.fillStyle = text.color;
      context.fillText(text.text, text.x, text.y);
    }
    context.globalAlpha = 1;
  }
}
