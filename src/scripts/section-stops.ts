// Catches a wheel or trackpad scroll at the top of each section: the page glides
// to the edge, rests there for a moment and lets the rest of that swing run out,
// so one strong swipe cannot run past a section. Nothing ever pulls the page back.
//
// CSS scroll snapping cannot do this for a wheel: it undoes small steps and still
// lets a strong swipe skip sections. Touch screens do use it, see Layout.astro;
// here they only get the part that keeps it from pulling the page back.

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

    if (!frame) current = target = window.scrollY;
    // The browser keeps its own bounce at the top.
    if (!frame && delta < 0 && current <= 0) return;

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

// Touch screens: a line in front of each section catches the page. Only the lines
// ahead of the finger do, so the page is never pulled back.
const lines = Array.from(document.querySelectorAll("section"), (section) => {
  const line = document.createElement("div");
  line.className = "section-stop";
  section.before(line);
  return line;
});
let touchY = 0;
let aim = 0;

window.addEventListener(
  "touchstart",
  (event) => {
    touchY = event.touches[0].clientY;
    aim = 0;
  },
  { passive: true },
);
window.addEventListener(
  "touchmove",
  (event) => {
    const y = event.touches[0].clientY;
    const heading = Math.sign(touchY - y);
    touchY = y;
    if (heading === 0 || heading === aim) return;
    aim = heading;
    for (const line of lines) {
      line.toggleAttribute("data-behind", line.getBoundingClientRect().top * heading <= SLACK);
    }
  },
  { passive: true },
);
