// The "New here?" strip's one session value (spec 04 requirement 22, 04:12.6, design revision 11,
// "The Newcomer_Strip"). This module is the only code of the page that touches sessionStorage. It
// writes only the key below, only the value "closed", and removes the key when the strip opens.
// A storage that throws reads as open and writes nothing.
export const NEWCOMER_KEY = "unghost-newcomer";
export const NEWCOMER_CLOSED = "closed";

export type SessionStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// Whether the strip is closed for this session.
export function readNewcomer(storage: Pick<Storage, "getItem"> | null): boolean {
  try {
    return storage?.getItem(NEWCOMER_KEY) === NEWCOMER_CLOSED;
  } catch {
    return false;
  }
}

// Remembers the strip's state for this session.
export function writeNewcomer(storage: Pick<Storage, "setItem" | "removeItem"> | null, closed: boolean): void {
  try {
    if (closed) storage?.setItem(NEWCOMER_KEY, NEWCOMER_CLOSED);
    else storage?.removeItem(NEWCOMER_KEY);
  } catch {
    // Blocked or full: the choice lasts for this page only.
  }
}

// Closed: data-closed on the section (the stylesheet hides the steps and the close button with
// visibility, so the box keeps its size, 04:22.5), the close button out of the accessibility
// tree, the show button shown.
function draw(section: HTMLElement, closed: boolean): { close: HTMLElement | null; show: HTMLElement | null } {
  const close = section.querySelector<HTMLElement>('[data-action="newcomer-close"]');
  const show = section.querySelector<HTMLElement>('[data-action="newcomer-show"]');
  section.toggleAttribute("data-closed", closed);
  if (close) {
    if (closed) close.setAttribute("aria-hidden", "true");
    else close.removeAttribute("aria-hidden");
  }
  if (show) show.hidden = !closed;
  return { close, show };
}

// Binds the strip's two buttons: closing hides the steps and moves focus to "Show the three
// steps", showing does the reverse, and each remembers the state. The strip starts closed when the
// stored value says so.
export function bindNewcomer(section: HTMLElement, storage: SessionStore | null): void {
  const { close, show } = draw(section, readNewcomer(storage));
  close?.addEventListener("click", () => {
    draw(section, true);
    writeNewcomer(storage, true);
    show?.focus();
  });
  show?.addEventListener("click", () => {
    draw(section, false);
    writeNewcomer(storage, false);
    close?.focus();
  });
}
