// The visitor's two stored choices (spec 04, design "Privacy and no storage", 04:12.6): the theme
// and the Simple or Technical view. This module is the only code of the page that writes to
// localStorage. It writes only these two keys, each only when its choice changes, and only the
// values below. It never touches sessionStorage (src/state/newcomer.ts holds the one session value
// of 04:22.4), cookies, the Cache API, IndexedDB, the URL or history (04:12.3, 04:12.5).
// Task 3.3 wrote the stub; task 3.4 implements it. P4.8
// (properties/04-haunted-directory/privacy.test.ts) tests it.
import type { PageState } from "./machine.js";

export type Theme = "light" | "dark";
export type View = "simple" | "technical";

// Theme `null`: no stored choice, so the page is light.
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
// A storage that cannot be read (blocked by the browser) reads as no choice too.
export function readPrefs(storage: Pick<Storage, "getItem">): Prefs {
  let theme: string | null = null;
  let view: string | null = null;
  try {
    theme = storage.getItem(PREF_KEYS.theme);
    view = storage.getItem(PREF_KEYS.view);
  } catch {
    // Keep the defaults.
  }
  return {
    theme: THEMES.find((t) => t === theme) ?? null,
    view: VIEWS.find((v) => v === view) ?? "simple",
  };
}

// Task 16.4 (04:12.10): the theme a visit starts with, the stored choice or light, whatever the
// system setting.
export function initialTheme(stored: Prefs): Theme {
  return stored.theme ?? "light";
}

// Called after every page state transition: writes the theme key exactly when `next.theme`
// differs from `previous.theme`, and the view key exactly when `next.view` differs from
// `previous.view`. Nothing else of either state is read. A write the browser refuses is dropped:
// the choice then lasts for this visit only.
export function savePrefs(previous: PageState, next: PageState, storage: Pick<Storage, "setItem">): void {
  if (next.theme !== previous.theme) write(storage, PREF_KEYS.theme, next.theme);
  if (next.view !== previous.view) write(storage, PREF_KEYS.view, next.view);
}

function write(storage: Pick<Storage, "setItem">, key: string, value: Theme | View): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Storage full or blocked: nothing else is tried.
  }
}
