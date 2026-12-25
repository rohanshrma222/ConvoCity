type Point = { x: number; y: number };
type Pulse = Point & { age: number };
type Rgb = readonly [number, number, number];

// Block footprint, as half the width of its diamond. Same viewing angle as the footer blocks.
const HALF_WIDTH = 58;
const HALF_WIDTH_SMALL = 38;
const VIEW_SQUASH = 0.67;
const GAP = 4;
// 0 is a sharp diamond; higher is rounder.
const ROUNDING = 0.14;

const DEPTH = 16;
// How much resting heights differ from block to block.
const UNEVEN = 9;
const PRESS = 7;
const LIFT = 22;
const PULSE_SPEED = 520;
const PULSE_WIDTH = 70;
const PULSE_LIFE = 1.5;
const MAX_PULSES = 6;
const STEP_FADE = 1.6;

const LIGHT: Rgb = [238, 246, 255];
const DARK: Rgb = [174, 209, 255];
const ACTIVE: Rgb = [96, 159, 242];

export type Floor = {
  resize: () => void;
  pulse: (at: Point) => void;
  draw: (now: number, dt: number, feet: Point | null) => void;
};

/** A diamond centred on the origin, with its corners rounded off. */
function diamond(halfWidth: number, halfHeight: number): Path2D {
  const corners = [
    [0, -halfHeight],
    [halfWidth, 0],
    [0, halfHeight],
    [-halfWidth, 0],
  ] as const;
  const path = new Path2D();
  corners.forEach(([x, y], i) => {
    const [fromX, fromY] = corners[(i + 3) % 4]!;
    const [toX, toY] = corners[(i + 1) % 4]!;
    const startX = x + (fromX - x) * ROUNDING;
    const startY = y + (fromY - y) * ROUNDING;
    if (i === 0) path.moveTo(startX, startY);
    else path.lineTo(startX, startY);
    path.quadraticCurveTo(x, y, x + (toX - x) * ROUNDING, y + (toY - y) * ROUNDING);
  });
  path.closePath();
  return path;
}

/**
 * The floor of 3D blocks under the hero avatars. Blocks sink and colour where the player walks,
 * and rise as pulses pass through them. Points are in stage coordinates; `offsetY` is how far
 * the canvas starts above the stage.
 */
export function createFloor(canvas: HTMLCanvasElement, offsetY: number): Floor | null {
  const context = canvas.getContext("2d");
  if (!context) return null;

  let ratio = 1;
  let width = 0;
  let height = 0;
  let halfWidth = HALF_WIDTH;
  let halfHeight = 0;
  let columns = 0;
  let rows = 0;
  let faceWidth = 0;
  let faceHeight = 0;
  let face = new Path2D();
  let sideShade: CanvasGradient | string = "transparent";
  let glow = new Float32Array(0);
  let pulses: Pulse[] = [];

  // The two visible sides, from the front edges of the face down to the ground at y = 0.
  const traceSides = (side: number) => {
    const reach = faceWidth * (1 - ROUNDING / 2);
    const inner = faceWidth * (1 - ROUNDING);
    const near = faceWidth * ROUNDING;
    const bend = faceHeight * ROUNDING;
    context.beginPath();
    context.moveTo(-reach, -side);
    context.lineTo(-reach, 0);
    context.quadraticCurveTo(-reach, bend / 2, -inner, bend);
    context.lineTo(-near, faceHeight - bend);
    context.quadraticCurveTo(0, faceHeight, near, faceHeight - bend);
    context.lineTo(inner, bend);
    context.quadraticCurveTo(reach, bend / 2, reach, 0);
    context.lineTo(reach, -side);
    context.closePath();
  };

  return {
    resize() {
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      halfWidth = width < 768 ? HALF_WIDTH_SMALL : HALF_WIDTH;
      halfHeight = halfWidth * VIEW_SQUASH;
      columns = Math.ceil(width / (halfWidth * 2)) + 2;
      rows = Math.ceil(height / halfHeight) + 2;
      glow = new Float32Array(columns * rows);

      faceWidth = halfWidth - GAP;
      faceHeight = faceWidth * VIEW_SQUASH;
      face = diamond(faceWidth, faceHeight);
      // The left side catches more light than the right, as in the footer.
      const shade = context.createLinearGradient(-3, 0, 3, 0);
      shade.addColorStop(0, "rgba(47, 100, 200, 0.16)");
      shade.addColorStop(1, "rgba(38, 80, 175, 0.34)");
      sideShade = shade;
    },

    pulse(at) {
      pulses = [...pulses, { x: at.x, y: at.y + offsetY, age: 0 }].slice(-MAX_PULSES);
    },

    draw(now, dt, feet) {
      const time = now / 1000;
      for (const pulse of pulses) pulse.age += dt;
      pulses = pulses.filter((pulse) => pulse.age < PULSE_LIFE);
      const fade = Math.exp((-dt * 3) / STEP_FADE);

      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.lineWidth = 1;
      context.strokeStyle = "rgba(255, 255, 255, 0.45)";

      // Back to front, so raised blocks cover the ones behind them.
      for (let row = 0; row < rows; row++) {
        const y = row * halfHeight;
        for (let column = 0; column < columns; column++) {
          const x = (column * 2 + (row % 2) - 0.5) * halfWidth;
          const index = row * columns + column;

          const underfoot =
            feet !== null &&
            Math.abs(feet.x - x) / halfWidth + Math.abs(feet.y + offsetY - y) / halfHeight < 1;
          const step = underfoot ? Math.min(glow[index]! + dt * 8, 1) : glow[index]! * fade;
          glow[index] = step;

          let wave = 0;
          for (const pulse of pulses) {
            const distance = Math.hypot(x - pulse.x, (y - pulse.y) / VIEW_SQUASH);
            const offset = (distance - pulse.age * PULSE_SPEED) / PULSE_WIDTH;
            wave += Math.exp(-offset * offset) * (1 - pulse.age / PULSE_LIFE);
          }
          wave = Math.min(wave, 1);

          // Slow drifting patches, plus a fixed per-block variation so the floor never looks flat.
          const drift =
            Math.sin(x * 0.0075 + time * 0.35) * Math.cos(y * 0.0098 - time * 0.27) +
            Math.sin((x + y) * 0.0055 - time * 0.22) * 0.6;
          const grain = (((column * 73 + row * 151) ^ (column * row * 7)) % 17) / 17 - 0.5;
          const shade = Math.min(Math.max(0.45 + drift * 0.25 + grain * 0.6, 0), 1);
          const active = Math.min(step * 0.75 + wave * 0.4, 0.85);
          const channel = (i: 0 | 1 | 2) => {
            const base = LIGHT[i] + (DARK[i] - LIGHT[i]) * shade;
            return Math.round(base + (ACTIVE[i] - base) * active);
          };
          const color = `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;

          // The ground is DEPTH below the resting top; a block's sides run from there to its face.
          const top = PRESS * step - LIFT * wave - UNEVEN * (0.5 - grain) * (1 - step);
          const side = DEPTH - top;
          context.setTransform(ratio, 0, 0, ratio, x * ratio, (y + DEPTH) * ratio);
          traceSides(side);
          context.fillStyle = color;
          context.fill();
          context.fillStyle = sideShade;
          context.fill();
          context.setTransform(ratio, 0, 0, ratio, x * ratio, (y + top) * ratio);
          context.fillStyle = color;
          context.fill(face);
          context.stroke(face);
        }
      }
    },
  };
}
