/*
 * Where the page stands, and where each scene is on it. Asking the browser for a
 * box has it style and lay out the whole page first, and with every frame that
 * happened after each of those that had just moved something. So boxes are
 * measured once, and only again when the page has another size.
 */

interface Box {
  top: number;
  height: number;
}
let boxes = new Map<Element, Box>();
let y = 0;
let tall = 0;
let users = 0;
let sizes: ResizeObserver | null = null;

const scrolled = () => void (y = window.scrollY);
const resized = () => {
  boxes = new Map();
  tall = window.innerHeight;
  scrolled();
};

/** Keeps the measures for as long as something asks for them. Call what it gives once that is over. */
export function measures() {
  if (!users++) {
    resized();
    // It is told before any frame is drawn, so all that is drawn in one frame agrees.
    window.addEventListener("scroll", scrolled, { passive: true, capture: true });
    window.addEventListener("resize", resized);
    sizes = new ResizeObserver(resized);
    sizes.observe(document.body);
  }
  return () => {
    if (--users) return;
    window.removeEventListener("scroll", scrolled, { capture: true });
    window.removeEventListener("resize", resized);
    sizes?.disconnect();
    boxes = new Map();
  };
}

/** How high the window is, and how far down the page it stands. */
export const standing = () => ({ y, tall });

/** Where an element is in the window, for one that stays where it is on the page. */
export function boxOf(el: Element): Box {
  let box = boxes.get(el);
  if (!box) {
    const now = el.getBoundingClientRect();
    box = { top: now.top + window.scrollY, height: now.height };
    boxes.set(el, box);
  }
  return { top: box.top - y, height: box.height };
}
