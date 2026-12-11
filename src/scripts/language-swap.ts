// Switches the language in place: fetches the page in the other language and
// carries over only its texts, so the figure, the scroll position and everything
// already on screen stay. The links stay real links. Without JavaScript, or when
// anything here fails, they simply open the other page.

const ATTRIBUTES = ["lang", "hreflang", "href", "aria-label", "alt"];
const FONT_WAIT = 1500; // ms, then the text changes with a system font first

const pages = new Map<string, Promise<Document>>();

function load(path: string) {
  let page = pages.get(path);
  if (!page) {
    page = fetch(path).then(async (response) => {
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      return new DOMParser().parseFromString(await response.text(), "text/html");
    });
    page.catch(() => pages.delete(path)); // so the next try asks again
    pages.set(path, page);
  }
  return page;
}

/** The Chinese page brings its own fonts; have them ready before the text shows. */
async function loadFonts(next: Document) {
  const present = new Set(Array.from(document.querySelectorAll("style"), (style) => style.textContent));
  const known = new Set(document.fonts);
  for (const style of next.querySelectorAll("head style")) {
    if (style.textContent?.includes("@font-face") && !present.has(style.textContent)) {
      document.head.append(document.importNode(style, true));
    }
  }
  const added = Array.from(document.fonts).filter((font) => !known.has(font));
  await Promise.race([
    Promise.allSettled(added.map((font) => font.load())),
    new Promise((resolve) => setTimeout(resolve, FONT_WAIT)),
  ]);
}

/** The nodes both pages have. section-stops.ts adds its own lines to this one. */
const shared = (parent: Element) =>
  Array.from(parent.childNodes).filter(
    (node) =>
      node.nodeType === Node.TEXT_NODE || (node instanceof Element && !node.classList.contains("section-stop")),
  );

function translate(live: Element, next: Element) {
  for (const name of ATTRIBUTES) {
    const value = next.getAttribute(name);
    if (value !== null && value !== live.getAttribute(name)) live.setAttribute(name, value);
  }

  const before = shared(live);
  const after = shared(next);
  if (before.length !== after.length || before.some((node, i) => node.nodeName !== after[i].nodeName)) {
    // Not the same build of elements, such as a heading with fewer lines.
    if (live.querySelector("canvas")) throw new Error("the pages do not match");
    live.replaceChildren(...after);
    return;
  }
  before.forEach((node, i) => {
    if (node instanceof Element) translate(node, after[i] as Element);
    else if (node.nodeValue !== after[i].nodeValue) node.nodeValue = after[i].nodeValue;
  });
}

const BLOCKS = "body > .hero, body > section, body > footer";
const METAS = "meta[name=description], meta[property='og:title'], meta[property='og:description']";

let latest = 0;
let shown = location.pathname;

/** `anchor` keeps its place in the window while the texts around it change length. */
async function swap(path: string, anchor?: Element) {
  const turn = ++latest;
  const page = await load(path);
  await loadFonts(page);
  if (turn !== latest) return false;

  // A copy, because parts of it move into this page.
  const next = page.cloneNode(true) as Document;
  const blocks = document.querySelectorAll(BLOCKS);
  const nextBlocks = next.querySelectorAll(BLOCKS);
  if (blocks.length !== nextBlocks.length) throw new Error("the pages do not match");

  const top = anchor?.getBoundingClientRect().top ?? 0;
  document.documentElement.lang = next.documentElement.lang;
  document.title = next.title;
  const metas = next.querySelectorAll<HTMLMetaElement>(METAS);
  document.querySelectorAll<HTMLMetaElement>(METAS).forEach((meta, i) => (meta.content = metas[i].content));
  blocks.forEach((block, i) => translate(block, nextBlocks[i]));
  shown = path;
  if (anchor) window.scrollBy({ top: anchor.getBoundingClientRect().top - top, behavior: "instant" });
  return true;
}

// Both language links, in the Hero and in the footer.
const links = document.querySelectorAll<HTMLAnchorElement>("a[hreflang]");

for (const link of links) {
  // Fetched as soon as the visitor aims at the link, so the click feels instant.
  const prepare = () => void load(link.pathname).catch(() => {});
  link.addEventListener("pointerenter", prepare);
  link.addEventListener("focus", prepare);

  link.addEventListener("click", async (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const { href, pathname } = link;
    try {
      if ((await swap(pathname, link)) && location.pathname !== pathname) history.pushState(null, "", pathname);
    } catch {
      location.href = href;
    }
  });
}

// Back and forward between the languages.
window.addEventListener("popstate", () => {
  if (location.pathname !== shown) swap(location.pathname).catch(() => location.reload());
});
