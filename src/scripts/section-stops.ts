// Catches a wheel or trackpad scroll down at the top of each section: the page
// glides to the edge, rests there for a moment and lets the rest of that swing
// run out, so one strong swipe cannot run past a section. Scrolling up is left
// to the browser, and nothing ever pulls the page back.
//
// CSS scroll snapping cannot do this for a wheel: it undoes small steps and still
// lets a strong swipe skip sections. Touch screens get no CSS snapping either:
// Safari on iPhone jumped to another section, or to the end, on a mere tap. They
// get a gentler version below, only on the way down.

const REST = 550; // ms, shortest stop at a section
const LONGEST_REST = 1400; // ms, then a finger still dragging slowly moves on
const DRAG = 10; // px a step, more than the tail of any swing after that long
const PAUSE = 100; // ms without input that ends a swing
const STILL_PUSHING = 0.7; // of the step that was caught; a fading swing is far below it
const FOLLOW = 75; // ms, how closely the page follows the input
const NEAR = 0.18; // of the window: a scroll that ends this close glides the rest

const SLACK = 2; // px, rounding between our position and the browser's

const touch = window.matchMedia("(hover: none) and (pointer: coarse)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let current = 0;
let target = 0;
let direction = 0;
let lastStep = 0;
let frame = 0;
let lastFrame = 0;
let lastWheel = 0;
let caught: { at: number; step: number } | null = null;

const limit = () => document.documentElement.scrollHeight - window.innerHeight;

/**
 * The first section edge on the way from one position to another. Ending just
 * short of an edge counts as reaching it, or the next step would jump over it.
 */
function edgeBetween(from: number, to: number) {
  // Measured against the body, which end-bounce.ts moves at the end of the page.
  const origin = document.body.getBoundingClientRect().top;
  const down = to > from;
  let found: number | null = null;
  for (const section of document.querySelectorAll("section")) {
    const edge = Math.round(section.getBoundingClientRect().top - origin);
    if (edge > limit()) continue;
    if (down ? edge > from + SLACK && edge <= to + SLACK : edge < from - SLACK && edge >= to - SLACK) {
      if (found === null || (down ? edge < found : edge > found)) found = edge;
    }
  }
  return found;
}

// While the page moves, the tiles in TechStack.astro ignore the pointer.
function setFrame(next: number) {
  frame = next;
  document.documentElement.toggleAttribute("data-gliding", next !== 0);
}

function stop() {
  cancelAnimationFrame(frame);
  setFrame(0);
}

function follow(now: number) {
  // Something else moved the page, such as the scrollbar or a key.
  if (Math.abs(window.scrollY - current) > SLACK) return stop();

  if (!caught && now - lastWheel > PAUSE) {
    const edge = edgeBetween(target, target + direction * window.innerHeight * NEAR);
    if (edge !== null) {
      target = edge;
      // The swing may only have stuttered; its tail must not run on from here.
      caught = { at: now, step: lastStep };
    }
  }

  const dt = Math.min(Math.max(now - lastFrame, 0), 50);
  lastFrame = now;
  current += (target - current) * (1 - Math.exp(-dt / FOLLOW));
  const arrived = Math.abs(target - current) < 0.5;
  if (arrived) current = target;
  window.scrollTo({ top: current, behavior: "instant" });
  current = arrived ? window.scrollY : current;

  // Stay awake until the swing is over, so the last short glide can still start.
  setFrame(arrived && now - lastWheel > PAUSE ? 0 : requestAnimationFrame(follow));
}

window.addEventListener(
  "wheel",
  (event) => {
    if (touch.matches || reducedMotion.matches || !event.cancelable || event.defaultPrevented) return;
    if (event.ctrlKey || event.shiftKey) return; // zoom, sideways
    if (document.documentElement.classList.contains("is-loading")) return; // LoadingScreen.astro
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.deltaY === 0) return;

    const unit = [1, 36, window.innerHeight][event.deltaMode];
    const delta = event.deltaY * unit;
    const now = event.timeStamp; // of the input itself, so a slow frame is not a pause
    const pause = now - lastWheel;

    // Up is the browser's own scrolling, from wherever the page is now.
    if (delta < 0) {
      stop();
      caught = null;
      return;
    }
    if (!frame) current = target = window.scrollY;

    event.preventDefault();
    lastWheel = now;
    const step = Math.abs(delta);
    lastStep = step;

    if (caught) {
      const held = now - caught.at;
      const pushing = step >= caught.step * STILL_PUSHING || (held > LONGEST_REST && step >= DRAG);
      const turned = Math.sign(delta) !== direction;
      if (!turned && !(held > REST && (pause > PAUSE || pushing))) return;
      caught = null;
    }

    direction = Math.sign(delta);
    const next = Math.min(Math.max(target + delta, 0), limit());
    const edge = edgeBetween(target, next);
    target = edge ?? next;
    if (edge !== null) caught = { at: now, step };

    if (!frame) {
      lastFrame = performance.now();
      setFrame(requestAnimationFrame(follow));
    }
  },
  { passive: false },
);

// Links, keys and the scrollbar take over at once.
window.addEventListener("pointerdown", stop);
window.addEventListener("keydown", stop);

// Touch screens: once a downward scroll has come to rest with the next section
// just in view, the page glides on to its top. Only after a finger has moved the
// page: not on the way up, not after a tap or a link, not while a finger is down.
const TOUCH_NEAR = 0.3; // of the window, below its top edge
const SETTLED = 150; // ms without scrolling that counts as at rest
let fingers = 0;
let startY = 0;
let dragged = false; // the page moved under the current or last finger
let gliding = false;
let restTimer = 0;

function glideOn() {
  const y = window.scrollY;
  if (fingers > 0 || gliding || !dragged || y <= startY + SLACK) return;
  dragged = false; // one glide per swipe
  const edge = edgeBetween(y, y + window.innerHeight * TOUCH_NEAR);
  if (edge === null || edge <= y + SLACK) return;
  gliding = true;
  window.scrollTo({ top: edge, behavior: "smooth" });
}

window.addEventListener(
  "touchstart",
  (event) => {
    fingers = event.touches.length;
    startY = window.scrollY;
    dragged = false;
    gliding = false;
  },
  { passive: true },
);
const lift = (event: TouchEvent) => {
  fingers = event.touches.length;
};
window.addEventListener("touchend", lift, { passive: true });
window.addEventListener("touchcancel", lift, { passive: true });

window.addEventListener(
  "scroll",
  () => {
    if (!touch.matches || reducedMotion.matches) return;
    if (fingers > 0) dragged = true;
    clearTimeout(restTimer);
    restTimer = window.setTimeout(() => {
      if (gliding) gliding = false;
      else glideOn();
    }, SETTLED);
  },
  { passive: true },
);
