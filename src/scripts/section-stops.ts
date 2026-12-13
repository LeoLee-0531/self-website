// Catches a wheel or trackpad scroll down at the top of each section: the page
// glides to the edge, rests there for a moment and lets the rest of that swing
// run out, so one strong swipe cannot run past a section. Scrolling up is the
// browser's own, with no stops or glides. Nothing ever pulls the page back.
//
// CSS scroll snapping cannot do this for a wheel: it undoes small steps and still
// lets a strong swipe skip sections. Touch screens scroll freely: with snapping,
// Safari on iPhone jumped to another section, or to the end, on a mere tap.

const REST = 550; // ms, shortest stop at a section
const LONGEST_REST = 1400; // ms, then a finger still dragging slowly moves on
const DRAG = 10; // px a step, more than the tail of any swing after that long
const PAUSE = 100; // ms without input that ends a swing
const STILL_PUSHING = 0.7; // of the step that was caught; a fading swing is far below it
const FOLLOW = 75; // ms, how closely the page follows the input
const NEAR = 0.18; // of the window: a scroll that ends this close glides the rest

// Between these sections the figure is on its way from one place to the next,
// so the page never rests there: a scroll that ends in between glides on to the
// section ahead, or back to the one behind when scrolling up.
const PASSAGES = [
  { from: ".hero-screen", to: "#tech-stack" },
  { from: "#tech-stack", to: "#about" },
  { from: "#about", to: "#projects" },
];
const GLIDE = { shortest: 700, longest: 1500, perPixel: 1.2 }; // ms
const LAUNCH = { least: 1.3, most: 2.5 }; // of the glide's average speed, at its start
const TRIGGER = 0.1; // of the window: how far into a passage a scroll must go to set the glide off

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
let glide: { from: number; to: number; start: number; time: number; launch: number; back: boolean } | null = null;
let speed = 0; // px a ms, of the page right now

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

/**
 * Where a scroll inside a passage goes on to: the far end once it is TRIGGER
 * into the passage. Short of that it is left alone while it moves, and goes
 * back where it came from once it rests. A section taller than the window
 * stays readable to its end; the passage starts there.
 */
function passageEnd(at: number, way: number, resting: boolean) {
  const origin = document.body.getBoundingClientRect().top;
  for (const { from, to } of PASSAGES) {
    const first = document.querySelector(from);
    const next = document.querySelector(to);
    if (!first || !next) continue;
    const end = Math.min(Math.round(next.getBoundingClientRect().top - origin), limit());
    const top = Math.round(first.getBoundingClientRect().top - origin);
    // A section only a little taller than the window counts as one screen.
    const readable = Math.max(top, end - window.innerHeight);
    const start = Math.min(readable - top < window.innerHeight * NEAR ? top : readable, end);
    if (at <= start + SLACK || at >= end - SLACK) continue;
    const gone = way > 0 ? at - start : end - at;
    if (gone >= window.innerHeight * TRIGGER) return way > 0 ? end : start;
    if (resting) return way > 0 ? start : end;
  }
  return null;
}

// While the page moves, the tiles in TechStack.astro ignore the pointer.
function setFrame(next: number) {
  frame = next;
  document.documentElement.toggleAttribute("data-gliding", next !== 0);
}

function stop() {
  glide = null;
  speed = 0;
  cancelAnimationFrame(frame);
  setFrame(0);
}

function startGlide(to: number, now: number, back = false) {
  const time = Math.min(Math.max(Math.abs(to - current) * GLIDE.perPixel, GLIDE.shortest), GLIDE.longest);
  // The glide takes over at the speed the page already has, and never starts
  // slower than a little above its own average, so there is no beat of waiting.
  const way = Math.sign(to - current);
  const carried = Math.max(0, speed * way) * time;
  const launch = way * Math.min(Math.max(carried, LAUNCH.least * Math.abs(to - current)), LAUNCH.most * Math.abs(to - current));
  glide = { from: current, to, start: now, time, launch, back };
}

function follow(now: number) {
  // Something else moved the page, such as the scrollbar or a key.
  if (Math.abs(window.scrollY - current) > SLACK) return stop();

  if (!caught && !glide && now - lastWheel > PAUSE) {
    const passage = direction === 0 ? null : passageEnd(target, direction, true);
    const edge = passage ?? edgeBetween(target, target + direction * window.innerHeight * NEAR);
    if (edge !== null) {
      // A passage is long: it gets an eased glide of its own, from where the page is now.
      // Too short a push goes back where it came from, and the next push may
      // come at once: nothing holds the page there.
      const back = passage !== null && (edge - target) * direction < 0;
      if (passage !== null) startGlide(edge, now, back);
      target = edge;
      // The swing may only have stuttered; its tail must not run on from here.
      if (!back) caught = { at: now, step: lastStep };
    }
  }

  const dt = Math.min(Math.max(now - lastFrame, 0), 50);
  lastFrame = now;
  const before = current;
  if (glide) {
    const u = Math.min(1, Math.max(0, (now - glide.start) / glide.time));
    // From the launch speed to a soft landing.
    current = glide.from + glide.launch * (u - 2 * u * u + u * u * u) + (glide.to - glide.from) * (3 * u * u - 2 * u * u * u);
    if (u === 1) {
      glide = null;
      // The stop at the section counts from the arrival.
      if (caught) caught.at = now;
    }
  } else {
    current += (target - current) * (1 - Math.exp(-dt / FOLLOW));
  }
  if (dt > 0) speed = (current - before) / dt;
  const arrived = !glide && Math.abs(target - current) < 0.5;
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
    if (document.querySelector("dialog[open]")) return; // the wheel scrolls the dialog, not the page
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.deltaY === 0) return;

    const unit = [1, 36, window.innerHeight][event.deltaMode];
    const delta = event.deltaY * unit;
    const now = event.timeStamp; // of the input itself, so a slow frame is not a pause
    const pause = now - lastWheel;

    // Up is the browser's own scrolling, from wherever the page is now: no
    // stops and no glides, even in a passage.
    if (delta < 0) {
      stop();
      caught = null;
      return;
    }
    if (!frame) {
      current = target = window.scrollY;
      speed = 0;
    }

    event.preventDefault();
    lastWheel = now;
    const step = Math.abs(delta);
    lastStep = step;

    // A passage glide already goes where a push the same way would; a push the
    // other way takes over from where the page is.
    if (glide) {
      if (!glide.back && Math.sign(delta) === direction) return;
      glide = null;
      caught = null;
      target = current;
    }
    if (caught) {
      const held = now - caught.at;
      const pushing = step >= caught.step * STILL_PUSHING || (held > LONGEST_REST && step >= DRAG);
      const turned = Math.sign(delta) !== direction;
      if (!turned && !(held > REST && (pause > PAUSE || pushing))) return;
      caught = null;
    }

    direction = Math.sign(delta);
    const next = Math.min(Math.max(target + delta, 0), limit());
    // Far enough into a passage: go all the way in one move, without waiting
    // for the swing to end.
    const passage = passageEnd(next, direction, false);
    const edge = passage ?? edgeBetween(target, next);
    target = edge ?? next;
    if (edge !== null) caught = { at: now, step };
    if (passage !== null) startGlide(passage, performance.now());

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
