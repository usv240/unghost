// What the first screen's script (main.ts) hands to the later part (later.ts) of the page split
// at the first screen (spec 04 task 16.12, decision 0004, 04:16.11). Types only.
export interface Handoff {
  // Whether "Check the directory" was pressed before the later part took the press over.
  asked: boolean;
  // Set by the later part: what a press of "Check the directory" does from then on.
  check: (() => void) | null;
}
