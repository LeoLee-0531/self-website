import type { Holiday } from "./holidays";

/**
 * Something falling over the whole page for the holiday in season (see
 * holidays.ts): snow, red envelopes and gold confetti, autumn leaves, or
 * osmanthus flowers.
 *
 * One fixed canvas above the content that never takes a click. Each piece has
 * a depth from 0 (far) to 1 (near): near pieces are bigger, brighter and fall
 * faster. Scrolling carries them with the page, near ones the whole way and
 * far ones a little less, so they fall in front of the site rather than on
 * the glass. Flat things (paper, leaves, petals) also turn and tumble.
 */

type Sprite = { image: HTMLCanvasElement; weight: number };
type Kind = {
  /** Pieces per million square pixels of window, and the most there can be. */
  density: number;
  most: number;
  /** Half the height of a piece in CSS pixels, far to near. */
  size: { far: number; near: number };
  /** Pixels per second, far to near. */
  fall: { far: number; near: number };
  opacity: { far: number; near: number };
  /** Side-to-side drift in pixels at the nearest depth. */
  sway: number;
  /** Turns per second at most, and whether pieces flip over as they fall. */
  spin: number;
  tumble: boolean;
  sprites: () => Sprite[];
};

// How far a piece moves with a scroll, as a share of the scroll, far to near.
const SCROLL = { far: 0.8, near: 1 };
// A slow wind on top of each piece's own drift, pixels per second.
const WIND = 10;
// How far past the window's top and bottom a piece goes before it wraps.
const EDGE = 24;
const DPR_CAP = 2;

function canvas(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void) {
  const image = document.createElement("canvas");
  image.width = width;
  image.height = height;
  draw(image.getContext("2d")!);
  return image;
}

/** A soft round dot. */
const snowflake = () =>
  canvas(64, 64, (g) => {
    const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255, 255, 255, 1)");
    glow.addColorStop(0.45, "rgba(255, 255, 255, 0.85)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, 64, 64);
  });

/** A red envelope: gold edge, the flap's fold and a gold seal. */
const redEnvelope = () =>
  canvas(44, 64, (g) => {
    g.fillStyle = "#c8152d";
    g.beginPath();
    g.roundRect(2, 2, 40, 60, 4);
    g.fill();
    g.strokeStyle = "#e9bd55";
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(6, 6, 32, 52, 2);
    g.stroke();
    g.fillStyle = "#a90f24";
    g.beginPath();
    g.moveTo(2, 4);
    g.lineTo(22, 22);
    g.lineTo(42, 4);
    g.closePath();
    g.fill();
    g.fillStyle = "#f0c65c";
    g.beginPath();
    g.arc(22, 24, 7, 0, Math.PI * 2);
    g.fill();
  });

/** A strip of foil confetti. */
const confetti = (color: string) =>
  canvas(16, 40, (g) => {
    g.fillStyle = color;
    g.fillRect(2, 2, 12, 36);
    g.fillStyle = "rgba(255, 255, 255, 0.35)";
    g.fillRect(2, 2, 4, 36);
  });

/** A five-lobed autumn leaf with its veins. */
const leaf = (color: string, vein: string) =>
  canvas(64, 64, (g) => {
    g.translate(32, 34);
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i <= 200; i++) {
      const a = (i / 200) * Math.PI * 2 - Math.PI / 2;
      // Five pointed lobes, the top one longest, narrowing to the stem.
      const lobes = 0.62 + 0.38 * Math.abs(Math.cos((5 * (a + Math.PI / 2)) / 2)) ** 0.6;
      const r = 27 * lobes * (1 - 0.25 * Math.max(0, Math.sin(a)));
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
    g.strokeStyle = vein;
    g.lineWidth = 1.6;
    g.beginPath();
    for (const a of [-90, -36, -144, 18, 162]) {
      g.moveTo(0, 4);
      g.lineTo(Math.cos((a * Math.PI) / 180) * 20, Math.sin((a * Math.PI) / 180) * 20);
    }
    g.moveTo(0, 4);
    g.lineTo(0, 28);
    g.stroke();
  });

/** A tiny four-petal osmanthus flower. */
const osmanthus = (petal: string, heart: string) =>
  canvas(32, 32, (g) => {
    g.translate(16, 16);
    g.fillStyle = petal;
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      g.beginPath();
      g.ellipse(0, -7, 5.5, 7.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = heart;
    g.beginPath();
    g.arc(0, 0, 3, 0, Math.PI * 2);
    g.fill();
  });

const KINDS: Record<Holiday, Kind> = {
  christmas: {
    density: 110,
    most: 170,
    // The dot fades out at its edge, so it is drawn larger than the flake.
    size: { far: 0.7 * 1.6, near: 2.6 * 1.6 },
    fall: { far: 22, near: 68 },
    opacity: { far: 0.35, near: 0.85 },
    sway: 14,
    spin: 0,
    tumble: false,
    sprites: () => [{ image: snowflake(), weight: 1 }],
  },
  "lunar-new-year": {
    density: 80,
    most: 130,
    size: { far: 4, near: 9 },
    fall: { far: 35, near: 85 },
    opacity: { far: 0.6, near: 1 },
    sway: 16,
    spin: 0.6,
    tumble: true,
    sprites: () => [
      { image: redEnvelope(), weight: 1.3 },
      { image: confetti("#e7b94c"), weight: 2.5 },
      { image: confetti("#d42a3a"), weight: 1.5 },
    ],
  },
  halloween: {
    density: 36,
    most: 60,
    size: { far: 6, near: 13 },
    fall: { far: 22, near: 55 },
    opacity: { far: 0.55, near: 0.95 },
    sway: 34,
    spin: 0.35,
    tumble: true,
    sprites: () => [
      { image: leaf("#d2691e", "#9c4614"), weight: 1 },
      { image: leaf("#b4441f", "#7c2c12"), weight: 1 },
      { image: leaf("#d39a2c", "#986a17"), weight: 1 },
      { image: leaf("#7c4a26", "#553018"), weight: 0.6 },
    ],
  },
  "mid-autumn": {
    density: 95,
    most: 150,
    size: { far: 2.4, near: 5 },
    fall: { far: 14, near: 40 },
    opacity: { far: 0.55, near: 0.95 },
    sway: 18,
    spin: 0.25,
    tumble: false,
    sprites: () => [
      { image: osmanthus("#f1a93a", "#c7741c"), weight: 2 },
      { image: osmanthus("#f6c64f", "#d58d23"), weight: 1 },
    ],
  },
};

type Piece = {
  x: number;
  y: number;
  depth: number;
  phase: number;
  rate: number;
  sprite: HTMLCanvasElement;
  turn: number;
  spin: number;
  flip: number;
};

export function startFalling(holiday: Holiday) {
  const kind = KINDS[holiday];
  const sprites = kind.sprites();
  const totalWeight = sprites.reduce((sum, { weight }) => sum + weight, 0);
  const pickSprite = () => {
    let left = Math.random() * totalWeight;
    for (const { image, weight } of sprites) if ((left -= weight) <= 0) return image;
    return sprites[0].image;
  };

  const canvasElement = document.createElement("canvas");
  canvasElement.className = "falling";
  canvasElement.setAttribute("aria-hidden", "true");
  Object.assign(canvasElement.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    // Over the page, under the loading screen.
    zIndex: "50",
  });
  // On the root, not in the body: end-bounce.ts moves the body with a
  // transform at the end of the page, and a fixed element inside a transformed
  // one is fixed to that element instead of the window, so it would leave.
  document.documentElement.append(canvasElement);
  const g = canvasElement.getContext("2d")!;

  let dpr = 1;
  let width = 0;
  let height = 0;
  let pieces: Piece[] = [];
  // How far the page has moved: the scroll, plus how far end-bounce.ts pulls
  // the body up past the end, so the pieces move with that pull too.
  const pageAt = () => {
    const pulled = /translate3d\(0(?:px)?, (-?[\d.]+)px/.exec(document.body.style.transform);
    return window.scrollY - (pulled ? Number(pulled[1]) : 0);
  };
  let lastScroll = pageAt();
  let lastTime = 0;
  let elapsed = 0;
  let frameId = 0;
  const between = (range: { far: number; near: number }, depth: number) => range.far + (range.near - range.far) * depth;

  const newPiece = (y: number): Piece => ({
    x: Math.random() * width,
    y,
    // Most pieces are far away.
    depth: Math.random() ** 1.6,
    phase: Math.random() * Math.PI * 2,
    rate: 0.4 + Math.random() * 0.8,
    sprite: pickSprite(),
    turn: Math.random() * Math.PI * 2,
    spin: (Math.random() * 2 - 1) * kind.spin * Math.PI * 2,
    flip: Math.random() * Math.PI * 2,
  });

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    width = window.innerWidth;
    height = window.innerHeight;
    canvasElement.width = Math.round(width * dpr);
    canvasElement.height = Math.round(height * dpr);
    const count = Math.min(kind.most, Math.round((width * height * kind.density) / 1e6));
    pieces = pieces.slice(0, count);
    while (pieces.length < count) pieces.push(newPiece(Math.random() * height));
  }

  function frame(now: number) {
    const dt = Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 0.016);
    lastTime = now;
    elapsed += dt;
    const at = pageAt();
    const scrolled = at - lastScroll;
    lastScroll = at;
    const wind = WIND * (Math.sin(elapsed * 0.13) + 0.5 * Math.sin(elapsed * 0.31 + 1));

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvasElement.width, canvasElement.height);
    for (const piece of pieces) {
      const { depth } = piece;
      const size = between(kind.size, depth);
      piece.y += between(kind.fall, depth) * piece.rate * dt - scrolled * between(SCROLL, depth);
      piece.x += wind * (0.3 + depth) * dt;
      piece.turn += piece.spin * dt;
      piece.flip += piece.rate * 3 * dt;
      // Off one edge, back in at the other by the same distance, as a fresh
      // piece. A long jump (a link to a section) wraps many times over, so
      // they stay spread out instead of piling up along one edge.
      if (piece.y > height + EDGE || piece.y < -EDGE) {
        const span = height + EDGE * 2;
        Object.assign(piece, newPiece((((piece.y + EDGE) % span) + span) % span - EDGE));
      }
      if (piece.x > width + kind.sway * 2) piece.x -= width + kind.sway * 4;
      else if (piece.x < -kind.sway * 2) piece.x += width + kind.sway * 4;

      const x = piece.x + Math.sin(elapsed * piece.rate + piece.phase) * kind.sway * (0.3 + depth);
      const h = size * 2;
      const w = (h * piece.sprite.width) / piece.sprite.height;
      // Tumbling paper and leaves show their edge now and then.
      const flat = kind.tumble ? Math.cos(piece.flip) : 1;
      const cos = Math.cos(piece.turn) * dpr;
      const sin = Math.sin(piece.turn) * dpr;
      g.setTransform(cos, sin, -sin * flat, cos * flat, x * dpr, piece.y * dpr);
      g.globalAlpha = between(kind.opacity, depth);
      g.drawImage(piece.sprite, -w / 2, -h / 2, w, h);
    }
    frameId = requestAnimationFrame(frame);
  }

  function play() {
    if (frameId || document.hidden) return;
    lastTime = 0;
    lastScroll = pageAt();
    frameId = requestAnimationFrame(frame);
  }

  function pause() {
    cancelAnimationFrame(frameId);
    frameId = 0;
  }

  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => (document.hidden ? pause() : play()));
  play();
}
