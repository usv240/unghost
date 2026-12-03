// The "New here?" strip's one session value (spec 04 requirement 22, 04:12.6, design revision 11,
// "The Newcomer_Strip"). This module is the only code of the page that touches sessionStorage. It
// writes only the key below, only the value "closed", and removes the key when the strip opens.
// A storage that throws reads as open and writes nothing.
export const NEWCOMER_KEY = "unghost-newcomer";
export const NEWCOMER_CLOSED = "closed";

export type SessionStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// Whether the strip is closed for this session.
export function readNewcomer(_storage: Pick<Storage, "getItem"> | null): boolean {
  throw new Error("NotImplemented");
}

// Remembers the strip's state for this session.
export function writeNewcomer(_storage: Pick<Storage, "setItem" | "removeItem"> | null, _closed: boolean): void {
  throw new Error("NotImplemented");
}

// Binds the strip's two buttons: closing hides the steps and moves focus to "Show the three
// steps", showing does the reverse, and each remembers the state. The strip starts closed when the
// stored value says so.
export function bindNewcomer(_section: HTMLElement, _storage: SessionStore | null): void {
  throw new Error("NotImplemented");
}
