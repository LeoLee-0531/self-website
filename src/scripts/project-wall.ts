// The wall of screens beside the featured project. It is much larger than its
// window: near an edge of the window the wall slides that way, so the pointer
// walks across every screen, and a finger or the mouse can drag it too. A screen
// lifts under the pointer (CSS), and a click takes that sheet off the wall and
// turns it to face the visitor, at full size.
// Without this script the wall is a picture and nothing else is missing.

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const OPEN = 560; // ms, off the wall
const CLOSE = 320; // ms, back onto it
const STEP = 260; // ms, from one screen to the next
const SWIPE = 48; // px sideways that turns to the next screen

const EDGE = 0.28; // of the window's width and height: the band along each edge that moves the wall
const SPEED = 900; // px a second, with the pointer on the very edge
const EASING = 6; // a second: how quickly the wall takes up and gives up speed
const DRAG = 8; // px before a press counts as dragging the wall

const wall = document.querySelector<HTMLElement>("[data-wall]");
const plane = wall?.querySelector<HTMLElement>(".plane");
const viewer = document.querySelector<HTMLDialogElement>("[data-viewer]");
const frame = viewer?.querySelector<HTMLElement>("[data-frame]");

if (wall && plane && viewer && frame) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");

  const tiles = Array.from(wall.querySelectorAll<HTMLButtonElement>(".tile"));
  // Looked up when needed, because language-swap.ts may replace the texts.
  const shots = () => Array.from(viewer.querySelectorAll<HTMLImageElement>("[data-shot]"));
  const titles = () => Array.from(viewer.querySelectorAll<HTMLElement>("[data-title]"));

  let shown = 0;
  let away: HTMLElement | null = null;
  let closing = false;

  // ---- moving the wall ----------------------------------------------------

  // The wall slides along itself: (u, v) is measured on the wall, across and
  // down its tiles. `tilt` turns that into what the screen shows, `flat` back.
  const tilt = new DOMMatrixReadOnly(getComputedStyle(plane).transform);
  const determinant = tilt.m11 * tilt.m22 - tilt.m12 * tilt.m21;
  const flat = (x: number, y: number) => ({
    u: (tilt.m22 * x - tilt.m21 * y) / determinant,
    v: (tilt.m11 * y - tilt.m12 * x) / determinant,
  });

  let u = 0;
  let v = 0;

  /** How far the wall may slide: until the outermost screens stand in the middle of the window. */
  function reach() {
    const tile = tiles[0];
    const half = (tile.offsetWidth + parseFloat(getComputedStyle(plane!).columnGap)) / 2;
    const across = (plane!.offsetWidth - tile.offsetWidth) / 2;
    const down = (plane!.offsetHeight - tile.offsetHeight) / 2;
    // Every other row starts half a tile to the left, so that side reaches half a tile further.
    return { u: [-across, across + half], v: [-down, down] };
  }

  function slideTo(nextU: number, nextV: number) {
    const limits = reach();
    u = Math.min(limits.u[1], Math.max(limits.u[0], nextU));
    v = Math.min(limits.v[1], Math.max(limits.v[0], nextV));
    plane!.style.setProperty("--u", `${u.toFixed(1)}px`);
    plane!.style.setProperty("--v", `${v.toFixed(1)}px`);
  }

  /** Brings a screen to the middle of the window, as far as the rim allows. */
  function centre(screen: number) {
    const tile = tiles[screen];
    if (!tile) return;
    const shift = tile.classList.contains("shifted")
      ? (tile.offsetWidth + parseFloat(getComputedStyle(plane!).columnGap)) / 2
      : 0;
    slideTo(
      plane!.offsetWidth / 2 - (tile.offsetLeft - shift + tile.offsetWidth / 2),
      plane!.offsetHeight / 2 - (tile.offsetTop + tile.offsetHeight / 2),
    );
  }

  // Lazy pictures far out on the wall would arrive late; fetch them all once
  // the visitor starts to look around.
  let fetched = false;
  function fetchAll() {
    if (fetched) return;
    fetched = true;
    for (const picture of wall!.querySelectorAll("img")) picture.loading = "eager";
  }

  // The pictures in the wall's window load before the page gets there: the
  // scroll glides in from the section above in about a second, too fast for
  // lazy loading, and the sheets would still be blank.
  // Checked on scroll: an observer's margin does not reach past the page's own
  // clipping here.
  function approach() {
    const box = wall!.getBoundingClientRect();
    if (box.top > window.innerHeight * 2.5 || box.bottom < -window.innerHeight * 1.5) return;
    window.removeEventListener("scroll", approach);
    for (const picture of wall!.querySelectorAll("img")) {
      const sheet = picture.getBoundingClientRect();
      const inWindow = sheet.right > box.left && sheet.left < box.right && sheet.bottom > box.top && sheet.top < box.bottom;
      if (inWindow) picture.loading = "eager";
    }
  }
  window.addEventListener("scroll", approach, { passive: true });

  const hint = wall.querySelector<HTMLElement>("[data-hint]");
  if (hint) hint.hidden = false;
  let travelled = 0;
  function moved(distance: number) {
    travelled += distance;
    if (travelled > 240) hint?.setAttribute("data-done", "");
  }

  // Near an edge: the deeper into the band, the faster.
  const aim = { x: 0, y: 0 }; // px a second on screen, where the pointer asks the view to go
  const speed = { x: 0, y: 0 };
  let gliding = 0;
  let last = 0;

  function glide(now: number) {
    const elapsed = Math.min((now - last) / 1000, 0.05);
    last = now;
    const blend = 1 - Math.exp(-EASING * elapsed);
    speed.x += (aim.x - speed.x) * blend;
    speed.y += (aim.y - speed.y) * blend;
    if (Math.hypot(speed.x, speed.y) < 2 && !aim.x && !aim.y) {
      speed.x = speed.y = 0;
      gliding = 0;
      return;
    }
    // The view goes towards the pointer, so the wall goes the other way.
    const step = flat(-speed.x * elapsed, -speed.y * elapsed);
    const before = { u, v };
    slideTo(u + step.u, v + step.v);
    moved(Math.hypot(u - before.u, v - before.v));
    gliding = requestAnimationFrame(glide);
  }

  function steer(x: number, y: number) {
    aim.x = x;
    aim.y = y;
    if (!gliding && (x || y)) {
      last = performance.now();
      gliding = requestAnimationFrame(glide);
    }
  }

  /** 0 in the middle of the window, rising to 1 (or -1) on its edge. */
  const band = (at: number) => {
    const depth = Math.max(0, Math.abs(at - 0.5) - (0.5 - EDGE)) / EDGE;
    return Math.sign(at - 0.5) * Math.min(1, depth) ** 2;
  };

  let drag: { id: number; x: number; y: number; u: number; v: number; touch: boolean; moving: boolean } | null = null;
  let dragged = false;

  wall.addEventListener("pointerenter", fetchAll);
  wall.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    fetchAll();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, u, v, touch: event.pointerType !== "mouse", moving: false };
    dragged = false;
  });
  wall.addEventListener("pointermove", (event) => {
    if (drag && drag.id === event.pointerId) {
      const x = event.clientX - drag.x;
      // A finger moves the wall sideways only: up and down scrolls the page.
      const y = drag.touch ? 0 : event.clientY - drag.y;
      if (!drag.moving && Math.hypot(x, y) > DRAG) {
        drag.moving = true;
        dragged = true;
        wall.setPointerCapture(event.pointerId);
        wall.setAttribute("data-dragging", "");
        steer(0, 0);
      }
      if (drag.moving) {
        const offset = flat(x, y);
        const before = { u, v };
        slideTo(drag.u + offset.u, drag.v + offset.v);
        moved(Math.hypot(u - before.u, v - before.v));
        return;
      }
    }
    if (!mouse.matches || reducedMotion.matches || event.pointerType !== "mouse") return;
    const box = wall.getBoundingClientRect();
    steer(
      SPEED * band((event.clientX - box.left) / box.width),
      SPEED * band((event.clientY - box.top) / box.height),
    );
  });
  const release = () => {
    drag = null;
    wall.removeAttribute("data-dragging");
  };
  wall.addEventListener("pointerup", release);
  wall.addEventListener("pointercancel", release);
  wall.addEventListener("pointerleave", () => steer(0, 0));
  // The click that ends a drag is not a wish to open a screen.
  wall.addEventListener(
    "click",
    (event) => {
      if (dragged) event.stopPropagation();
      dragged = false;
    },
    true,
  );
  window.addEventListener("resize", () => slideTo(u, v));
  slideTo(0, 0);

  // ---- the viewer ----------------------------------------------------------

  function show(index: number) {
    const all = shots();
    shown = (index + all.length) % all.length;
    all.forEach((shot, i) => {
      shot.hidden = i !== shown;
      // The one on screen and its neighbours, so a step never shows a blank.
      const near = Math.min(Math.abs(i - shown), all.length - Math.abs(i - shown)) <= 1;
      if (near && !shot.src && shot.dataset.src) shot.src = shot.dataset.src;
    });
    titles().forEach((title, i) => (title.hidden = i !== shown));
    const current = viewer!.querySelector("[data-current]");
    if (current) current.textContent = String(shown + 1);
    return all[shown];
  }

  /** The sheet of a screen, when its middle is inside the window. */
  function tileFor(screen: number) {
    const sheet = tiles[screen]?.firstElementChild as HTMLElement | undefined;
    if (!sheet) return null;
    const box = wall!.getBoundingClientRect();
    const at = sheet.getBoundingClientRect();
    const x = at.left + at.width / 2;
    const y = at.top + at.height / 2;
    return x < box.left || x > box.right || y < box.top || y > box.bottom ? null : sheet;
  }

  /** Where a sheet lies on screen, written as a transform of the picture in the viewer. */
  function lying(sheet: HTMLElement, shot: HTMLElement) {
    const from = sheet.getBoundingClientRect();
    const to = shot.getBoundingClientRect();
    const scale = sheet.offsetWidth / to.width;
    const x = from.left + from.width / 2 - (to.left + to.width / 2);
    const y = from.top + from.height / 2 - (to.top + to.height / 2);
    return `matrix(${tilt.m11 * scale}, ${tilt.m12 * scale}, ${tilt.m21 * scale}, ${tilt.m22 * scale}, ${x}, ${y})`;
  }

  function setAway(sheet: HTMLElement | null) {
    away?.parentElement?.removeAttribute("data-away");
    away = sheet;
    away?.parentElement?.setAttribute("data-away", "");
  }

  function open(screen: number, sheet: HTMLElement | null) {
    if (viewer!.open) return;
    steer(0, 0);
    // The picture on the wall stands in until the large one has arrived.
    const small = sheet?.querySelector("img")?.currentSrc;
    const shot = show(screen);
    if (small) shot.style.backgroundImage = `url("${small}")`;

    // Keeps the page still behind the viewer, without a jump where scrollbars take room.
    const root = document.documentElement;
    root.style.paddingRight = `${window.innerWidth - root.clientWidth}px`;
    root.style.overflow = "hidden";
    viewer!.showModal();

    if (reducedMotion.matches) {
      viewer!.animate({ opacity: [0, 1] }, { duration: 200, easing: "ease-out" });
      return;
    }
    const chrome = viewer!.querySelectorAll(".viewer-button, .viewer-caption");
    for (const part of chrome) part.animate({ opacity: [0, 1] }, { duration: 300, delay: 220, fill: "backwards" });
    if (!sheet) {
      shot.animate(
        { opacity: [0, 1], transform: ["scale(0.96)", "none"] },
        { duration: OPEN * 0.6, easing: EASE },
      );
      return;
    }
    const start = lying(sheet, shot);
    setAway(sheet);
    shot.animate(
      { transform: [start, "none"], borderRadius: ["8px", "12px"] },
      { duration: OPEN, easing: EASE },
    );
  }

  async function close() {
    if (!viewer!.open || closing) return;
    closing = true;
    const shot = shots()[shown];
    const sheet = tileFor(shown);
    viewer!.setAttribute("data-leaving", "");
    const chrome = viewer!.querySelectorAll(".viewer-button, .viewer-caption");
    for (const part of chrome) part.animate({ opacity: [1, 0] }, { duration: 120, fill: "forwards" });

    let leaving: Animation;
    if (reducedMotion.matches || !sheet) {
      leaving = shot.animate({ opacity: [1, 0] }, { duration: 160, easing: "ease-out", fill: "forwards" });
    } else {
      setAway(sheet);
      leaving = shot.animate(
        { transform: ["none", lying(sheet, shot)] },
        { duration: CLOSE, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" },
      );
    }
    await leaving.finished.catch(() => {});

    viewer!.close();
    viewer!.removeAttribute("data-leaving");
    for (const animation of viewer!.getAnimations({ subtree: true })) animation.cancel();
    setAway(null);
    const root = document.documentElement;
    root.style.removeProperty("overflow");
    root.style.removeProperty("padding-right");
    closing = false;
  }

  function step(by: number) {
    if (closing) return;
    const from = shots()[shown];
    const to = show(shown + by);
    if (to === from) return;
    // The wall follows behind, so the sheet has its place to go back to.
    centre(shown);
    setAway(tileFor(shown));
    if (reducedMotion.matches) {
      to.animate({ opacity: [0, 1] }, { duration: 150 });
      return;
    }
    to.animate(
      { opacity: [0, 1], transform: [`translateX(${by * 3}rem)`, "none"] },
      { duration: STEP, easing: EASE },
    );
  }

  for (const tile of tiles) {
    tile.addEventListener("click", () => open(Number(tile.dataset.screen), tile.firstElementChild as HTMLElement));
  }
  document.querySelector("[data-open-screens]")?.addEventListener("click", () => {
    centre(0);
    open(0, tileFor(0));
  });

  viewer.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const button = target.closest<HTMLElement>("[data-step]");
    if (button) step(Number(button.dataset.step));
    // The picture, the close button and the dark around them all put it back.
    else if (!target.closest(".viewer-caption")) close();
  });
  // Escape: the same way back as the button.
  viewer.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  viewer.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") step(1);
    if (event.key === "ArrowLeft") step(-1);
  });

  // A sideways swipe on the picture turns to the next screen.
  let swipe: { x: number; y: number } | null = null;
  let swiped = false;
  frame.addEventListener("pointerdown", (event) => {
    swipe = { x: event.clientX, y: event.clientY };
    swiped = false;
  });
  frame.addEventListener("pointerup", (event) => {
    if (!swipe) return;
    const x = event.clientX - swipe.x;
    const y = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(x) < SWIPE || Math.abs(x) < Math.abs(y)) return;
    swiped = true;
    step(x < 0 ? 1 : -1);
  });
  frame.addEventListener("pointercancel", () => (swipe = null));
  // The click that ends a swipe is not a wish to close.
  frame.addEventListener(
    "click",
    (event) => {
      if (swiped) event.stopPropagation();
      swiped = false;
    },
    true,
  );
}
