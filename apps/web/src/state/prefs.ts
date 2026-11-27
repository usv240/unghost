// The visitor's two stored choices (spec 04, design "Privacy and no storage", 04:12.6): the theme
// and the Simple or Technical view. This module is the only code of the page that writes to any
// storage. It writes only these two keys of localStorage, each only when its choice changes, and
// only the values below. It never touches sessionStorage, cookies, the Cache API, IndexedDB,
// the URL or history (04:12.3, 04:12.5).
// Stub of task 3.3; task 3.4 implements it. P4.8 (properties/04-haunted-directory/privacy.test.ts)
// tests it.
import type { PageState } from "./machine.js";

export type Theme = "light" | "dark";
export type View = "simple" | "technical";

// Theme `null`: no stored choice, so the page follows prefers-color-scheme.
export interface Prefs {
  readonly theme: Theme | null;
  readonly view: View;
}

// The two keys, the whole of what the page stores.
export const PREF_KEYS = { theme: "unghost-theme", view: "unghost-view" } as const;
export const THEMES: readonly Theme[] = ["light", "dark"];
export const VIEWS: readonly View[] = ["simple", "technical"];

// Reads the stored choices. A missing or unknown value reads as no choice (theme `null`, view
// "simple", the default of design-system.md).
export function readPrefs(storage: Pick<Storage, "getItem">): Prefs {
  void storage;
  throw new Error("NotImplemented");
}

// Called after every page state transition: writes the theme key exactly when `next.theme`
// differs from `previous.theme`, and the view key exactly when `next.view` differs from
// `previous.view`. Nothing else of either state is read.
export function savePrefs(previous: PageState, next: PageState, storage: Pick<Storage, "setItem">): void {
  void previous;
  void next;
  void storage;
  throw new Error("NotImplemented");
}
