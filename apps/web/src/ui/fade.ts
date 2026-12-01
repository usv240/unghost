// The signature move's queue (spec 04 task 6.4, design "Listing card and the signature moment",
// 04:4.11, 04:4.17). A GHOST card whose verdict lands after "Check the directory" fades from solid
// to its end state, one card at a time, in the order the verdicts land. The card's data-fade
// attribute says where it is: "pending" while an earlier card fades, "running" while its own fade
// runs (the ghost-fade animation of styles.css on .card::before), "done" after. Under reduced
// motion a card goes to "done" at once and nothing fades. Holds no visitor text.
export const FADE_MS = 400;
// The fade ends on animationend; this timer ends it too, so a missed event never stops the queue.
const FADE_GUARD_MS = FADE_MS + 60;

export interface FadeTimers {
  set(run: () => void, ms: number): number;
}

export interface FadeQueue {
  add(card: HTMLElement): void;
}

export function createFadeQueue(timers: FadeTimers, reducedMotion: () => boolean): FadeQueue {
  const waiting: HTMLElement[] = [];
  let busy = false;

  const next = (): void => {
    const card = waiting.shift();
    if (card === undefined) {
      busy = false;
      return;
    }
    // A card redrawn while it waited is no longer on the page; the new one shows its end state.
    if (!card.isConnected) {
      next();
      return;
    }
    busy = true;
    let finished = false;
    const finish = (): void => {
      if (finished) return;
      finished = true;
      card.removeEventListener("animationend", onEnd);
      card.setAttribute("data-fade", "done");
      next();
    };
    const onEnd = (event: Event): void => {
      if ((event as AnimationEvent).animationName === "ghost-fade") finish();
    };
    card.addEventListener("animationend", onEnd);
    card.setAttribute("data-fade", "running");
    timers.set(finish, FADE_GUARD_MS);
  };

  return {
    add(card: HTMLElement): void {
      if (reducedMotion()) {
        card.setAttribute("data-fade", "done");
        return;
      }
      card.setAttribute("data-fade", "pending");
      waiting.push(card);
      if (!busy) next();
    },
  };
}
