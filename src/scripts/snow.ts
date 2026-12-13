/**
 * Snow over the whole page, in December only (see season.ts).
 *
 * One fixed canvas above the content that never takes a click. Each flake has
 * a depth from 0 (far) to 1 (near): near flakes are bigger, brighter, softer
 * at the edge and fall faster. Scrolling carries the snow with the page, near
 * flakes the whole way and far ones a little less, so it falls in front of
 * the site rather than on the glass.
 */

// Flakes per million square pixels of window, and the most there can be.
const DENSITY = 110;
const MAX_FLAKES = 170;
// Radius in CSS pixels, and fall speed in pixels per second, far to near.
const SIZE = { far: 0.7, near: 2.6 };
const FALL = { far: 22, near: 68 };
const OPACITY = { far: 0.35, near: 0.85 };
// Side-to-side drift: pixels at the nearest depth, and a slow wind on top.
const SWAY = 14;
const WIND = 10;
// How far a flake moves with a scroll, as a share of the scroll, far to near.
const SCROLL = { far: 0.8, near: 1 };
// How far past the window's top and bottom a flake goes before it wraps, in
// pixels: enough for the biggest flake's soft edge.
const EDGE = 10;
const DPR_CAP = 2;

type Flake = { x: number; y: number; depth: number; phase: number; rate: number };

/** A soft round dot, drawn once and scaled for every flake. */
function flakeSprite(size: number) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const g = sprite.getContext("2d")!;
  const glow = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  glow.addColorStop(0, "rgba(255, 255, 255, 1)");
  glow.addColorStop(0.45, "rgba(255, 255, 255, 0.85)");
  glow.addColorStop(1, "rgba(255, 255, 255, 0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, size, size);
  return sprite;
}

export function startSnow() {
  const canvas = document.createElement("canvas");
  canvas.className = "snow";
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    // Over the page, under the loading screen.
    zIndex: "50",
  });
  document.body.append(canvas);
  const g = canvas.getContext("2d")!;
  const sprite = flakeSprite(64);

  let width = 0;
  let height = 0;
  let flakes: Flake[] = [];
  let lastScroll = window.scrollY;
  let lastTime = 0;
  let elapsed = 0;
  let frameId = 0;

  const newFlake = (y: number): Flake => ({
    x: Math.random() * width,
    y,
    // Most flakes are far away.
    depth: Math.random() ** 1.6,
    phase: Math.random() * Math.PI * 2,
    rate: 0.4 + Math.random() * 0.8,
  });

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(MAX_FLAKES, Math.round((width * height * DENSITY) / 1e6));
    flakes = flakes.slice(0, count);
    while (flakes.length < count) flakes.push(newFlake(Math.random() * height));
  }

  function frame(now: number) {
    const dt = Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 0.016);
    lastTime = now;
    elapsed += dt;
    const scrolled = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    const wind = WIND * (Math.sin(elapsed * 0.13) + 0.5 * Math.sin(elapsed * 0.31 + 1));

    g.clearRect(0, 0, width, height);
    for (const flake of flakes) {
      const { depth } = flake;
      const size = SIZE.far + (SIZE.near - SIZE.far) * depth;
      flake.y += (FALL.far + (FALL.near - FALL.far) * depth) * flake.rate * dt - scrolled * (SCROLL.far + (SCROLL.near - SCROLL.far) * depth);
      flake.x += wind * (0.3 + depth) * dt;
      const x = flake.x + Math.sin(elapsed * flake.rate + flake.phase) * SWAY * (0.3 + depth);
      // Off one edge, back in at the other by the same distance, as a fresh
      // flake. A long jump (a link to a section) wraps many times over, so the
      // snow stays spread out instead of piling up along one edge.
      if (flake.y > height + EDGE || flake.y < -EDGE) {
        const span = height + EDGE * 2;
        Object.assign(flake, newFlake((((flake.y + EDGE) % span) + span) % span - EDGE));
      }
      if (flake.x > width + SWAY * 2) flake.x -= width + SWAY * 4;
      else if (flake.x < -SWAY * 2) flake.x += width + SWAY * 4;
      g.globalAlpha = OPACITY.far + (OPACITY.near - OPACITY.far) * depth;
      // The sprite fades out at its edge, so it is drawn larger than the flake.
      g.drawImage(sprite, x - size * 1.6, flake.y - size * 1.6, size * 3.2, size * 3.2);
    }
    frameId = requestAnimationFrame(frame);
  }

  function play() {
    if (frameId || document.hidden) return;
    lastTime = 0;
    lastScroll = window.scrollY;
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
