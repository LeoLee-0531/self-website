// The Tech Stack board is wider than a phone. A finger drags it sideways (up
// and down still scrolls the page, see touch-action in TechStack.astro), and a
// tap lights a tool the way a mouse over it does on a desktop.

import { animate, spring } from "motion";

// How far a finger moves before a touch is a drag and not a tap, in pixels.
const DRAG = 8;
// Room between the outermost tools and the card's sides, in pixels; it also
// takes in the tiles' thickness below and to the left.
const MARGIN = 16;
// Past either end the board follows the finger this much, then springs back.
const STRETCH = 0.35;
// A released board coasts on for this many seconds of its speed.
const THROW = 0.3;
// A tapped tool stays lit this long, in seconds.
const LIT = 1.2;
// After this much dragging, in pixels, the hint has done its job.
const HINT_DONE = 120;
// A board that overflows by less than this, in pixels, is not worth dragging.
const NEARLY_FITS = 48;

const card = document.querySelector<HTMLElement>("#tech-stack .grid-container");
const board = card?.querySelector<HTMLElement>(".iso-wrapper");
if (card && board) setUp(card, board);

function setUp(card: HTMLElement, board: HTMLElement) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const hint = card.querySelector<HTMLElement>("[data-hint]");
  let pan = 0;
  // The pan that shows the first tools (max) and the last ones (min).
  let range = { min: 0, max: 0 };
  let measured = false;
  let glide: { stop(): void } | null = null;
  let travelled = 0;

  const setPan = (x: number) => {
    pan = x;
    board.style.setProperty("--pan", `${x}px`);
  };
  const clamp = (x: number) => Math.min(range.max, Math.max(range.min, x));
  const stretch = (x: number) =>
    x > range.max ? range.max + (x - range.max) * STRETCH : x < range.min ? range.min + (x - range.min) * STRETCH : x;

  /**
   * Where the outermost tools sit, from the tiles around them: those never
   * move, so the measure holds while the tools are still dropping in
   * (section-reveals.ts) or one of them is lit.
   */
  function measure() {
    // The phone and tablet layouts are laid out for dragging; the desktop fits.
    const grid = Array.from(card.querySelectorAll<HTMLElement>(".mobile-grid, .tablet-grid")).find(
      (each) => getComputedStyle(each).display !== "none",
    );
    if (!grid) {
      range = { min: 0, max: 0 };
      if (hint) hint.hidden = true;
      setPan(0);
      measured = false;
      return;
    }
    const tiles = Array.from(grid.querySelectorAll<HTMLElement>(".skill-icon"));
    const plain = tiles.filter((tile) => !tile.classList.contains("active"));
    const spot = (tile: HTMLElement) => ({ left: parseFloat(tile.style.left), top: parseFloat(tile.style.top) });
    const centre = (tile: HTMLElement) => {
      const box = tile.getBoundingClientRect();
      return { x: box.left + box.width / 2, half: box.width / 2 };
    };
    // Three plain tiles give the grid's sideways step along a row and down a column.
    const origin = plain[0];
    if (!origin) return;
    const o = spot(origin);
    const alongRow = plain.find((tile) => spot(tile).top === o.top && spot(tile).left !== o.left);
    const downCol = plain.find((tile) => spot(tile).left === o.left && spot(tile).top !== o.top);
    if (!alongRow || !downCol) return;
    const c0 = centre(origin);
    const perLeft = (centre(alongRow).x - c0.x) / (spot(alongRow).left - o.left);
    const perTop = (centre(downCol).x - c0.x) / (spot(downCol).top - o.top);
    const xs = tiles
      .filter((tile) => tile.classList.contains("active"))
      .map((tile) => c0.x + perLeft * (spot(tile).left - o.left) + perTop * (spot(tile).top - o.top));
    if (!xs.length) return;

    // As they would lie with no pan, relative to the card.
    const box = card.getBoundingClientRect();
    const left = Math.min(...xs) - c0.half - box.left - pan;
    const right = Math.max(...xs) + c0.half - box.left - pan;
    const max = MARGIN - left;
    const min = box.width - MARGIN - right;
    // A board that (nearly) fits is centred and not dragged.
    range = max - min > NEARLY_FITS ? { min, max } : { min: (min + max) / 2, max: (min + max) / 2 };
    if (hint) hint.hidden = range.min === range.max;
    // It opens on the first tools; afterwards it only keeps inside the ends.
    setPan(measured ? clamp(pan) : range.max);
    measured = true;
  }

  // ---- dragging ------------------------------------------------------------
  type Drag = { id: number; x: number; from: number; moving: boolean; path: { t: number; x: number }[] };
  let drag: Drag | null = null;

  card.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    glide?.stop();
    glide = null;
    drag = { id: event.pointerId, x: event.clientX, from: pan, moving: false, path: [{ t: event.timeStamp, x: event.clientX }] };
  });

  card.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (!drag.moving) {
      if (range.min === range.max || Math.abs(dx) < DRAG) return;
      drag.moving = true;
      card.setPointerCapture(event.pointerId);
      card.setAttribute("data-dragging", "");
      unlight();
    }
    const before = pan;
    setPan(stretch(drag.from + dx));
    travelled += Math.abs(pan - before);
    if (travelled > HINT_DONE) hint?.setAttribute("data-done", "");
    drag.path.push({ t: event.timeStamp, x: event.clientX });
    if (drag.path.length > 8) drag.path.shift();
  });

  /** Lets the board coast to a stop, inside its ends. */
  function release(speed: number) {
    const to = clamp(pan + speed * THROW);
    if (reducedMotion.matches) {
      setPan(to);
      return;
    }
    glide = animate(pan, to, { type: spring, bounce: 0, duration: 0.7, velocity: speed, onUpdate: setPan });
  }

  card.addEventListener("pointerup", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const { moving, path } = drag;
    drag = null;
    if (moving) {
      card.removeAttribute("data-dragging");
      // The speed over the last tenth of a second or so, in pixels a second.
      const recent = path.filter((point) => event.timeStamp - point.t < 120);
      const first = recent[0] ?? path[path.length - 1];
      const time = (event.timeStamp - first.t) / 1000;
      release(time > 0 ? (event.clientX - first.x) / time : 0);
      return;
    }
    // A mouse already lights a tool by hovering over it.
    if (event.pointerType === "mouse") return;
    const tool = (event.target as Element).closest<HTMLElement>(".skill-icon.active");
    if (tool) light(tool);
    else unlight();
  });

  card.addEventListener("pointercancel", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const { moving } = drag;
    drag = null;
    if (moving) {
      card.removeAttribute("data-dragging");
      release(0);
    }
  });

  // ---- lighting a tool by tapping it --------------------------------------
  let lit: HTMLElement | null = null;
  let dim = 0;

  function light(tool: HTMLElement) {
    window.clearTimeout(dim);
    if (lit !== tool) lit?.classList.remove("lit");
    lit = tool;
    tool.classList.add("lit");
    dim = window.setTimeout(unlight, LIT * 1000);
  }

  function unlight() {
    window.clearTimeout(dim);
    lit?.classList.remove("lit");
    lit = null;
  }

  // The grid for each screen size, and so the board's reach, follows the width.
  new ResizeObserver(measure).observe(card);
}
