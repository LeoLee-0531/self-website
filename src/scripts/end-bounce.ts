// The browser's own bounce can only show the background color below the page.
// This one pulls the whole page up at its end and uncovers the foot of the name
// in the footer, then lets it settle back.

const root = document.documentElement;
const page = document.body;
const wordmark = document.querySelector<HTMLElement>(".wordmark");
const letters = wordmark?.querySelector<HTMLElement>("span");

// Layout.astro turns the browser's bounce off. Give it back near the top, where
// it hides nothing and touch devices need it for pull-to-refresh.
const allowTopBounce = () => {
  root.style.overscrollBehaviorY = window.scrollY < window.innerHeight ? "auto" : "";
};
allowTopBounce();
window.addEventListener("scroll", allowTopBounce, { passive: true });

if (wordmark && letters) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const RELEASE = 100; // ms, how fast the pull fades once the input stops
  const FOLLOW = 37; // ms, how closely the page follows the pull

  let pull = 0; // px asked for by the wheel or finger
  let offset = 0; // px the page is moved by
  let held = false; // a finger is holding the page
  let touchY = 0;
  let last = 0;
  let frame = 0;

  const atEnd = () => window.scrollY + window.innerHeight >= root.scrollHeight - 2;

  const draw = () => {
    const moving = offset > 0;
    // The box grows by what the page moves up, so the page keeps its height.
    page.style.transform = moving ? `translate3d(0, ${-offset}px, 0)` : "";
    wordmark.style.setProperty("--pull", `${offset}px`);
    // The taller box would set the scroll-driven rise back a little.
    letters.style.animation = moving ? "none" : "";
  };

  const step = (now: number) => {
    // A frame can carry a time from just before the input that asked for it.
    const dt = Math.min(Math.max(now - last, 0), 50);
    last = now;
    if (!held) pull *= Math.exp(-dt / RELEASE);

    // Enough to show the whole name with some room below, and harder to pull
    // the further it goes.
    const limit = letters.offsetHeight * 0.45;
    const target = limit * (1 - Math.exp(-pull / limit));
    offset += (target - offset) * (1 - Math.exp(-dt / FOLLOW));

    const settled = !held && pull < 0.5 && offset < 0.3;
    if (settled) pull = offset = 0;
    draw();
    frame = settled ? 0 : requestAnimationFrame(step);
  };

  const add = (delta: number) => {
    if (reducedMotion.matches || (delta > 0 && !atEnd())) return;
    if (delta <= 0 && pull === 0) return;
    pull = Math.max(0, pull + delta);
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  };

  // A trackpad keeps sending ever smaller steps long after the fingers lift.
  // Weighing each step against the strongest one lets that tail fade sooner, so
  // it does not hold the page up.
  let strongest = 0;
  let lastWheel = 0;

  window.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey) return; // zoom
      const delta = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1);
      if (event.timeStamp - lastWheel > 150 || !atEnd()) strongest = 0;
      lastWheel = event.timeStamp;
      strongest = Math.max(strongest, Math.abs(delta));
      if (strongest) add(delta * 0.5 * (Math.abs(delta) / strongest) ** 0.4);
    },
    { passive: true },
  );

  window.addEventListener(
    "touchstart",
    (event) => {
      held = event.touches.length === 1;
      touchY = event.touches[0].clientY;
    },
    { passive: true },
  );
  window.addEventListener(
    "touchmove",
    (event) => {
      if (!held) return;
      const y = event.touches[0].clientY;
      add((touchY - y) * 0.5);
      touchY = y;
    },
    { passive: true },
  );
  const release = () => {
    held = false;
  };
  window.addEventListener("touchend", release, { passive: true });
  window.addEventListener("touchcancel", release, { passive: true });
}
