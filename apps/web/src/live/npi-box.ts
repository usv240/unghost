// "Check a real NPI" (spec 08, component 4, requirement 6). A small form inside "Check a real
// listing": the NPI, and the name, address and phone as the directory shows them. On press, and
// only then, a valid NPI (10 digits passing the check digit) goes to the NPI forwarder, a Lambda
// function URL that asks the federal registry (NPPES) and returns its JSON unchanged. The reply is
// checked by the same Python check in the page's worker, as a live check, and drawn as a card.
// Nothing is stored: the NPI stays in this page's memory, and is not written to storage or the URL.
// Every word comes from content/haunted-directory/real-npi.json; every value enters as text.
// Validates: 08:6.5, 08:6.6, 08:6.7.
import type { CheckOutcome } from "../engine/client.js";
import type { CheckResult } from "../engine/protocol.js";
import { el } from "../ui/reason-panel.js";

export interface NpiBoxWords {
  readonly heading: string;
  readonly intro: string;
  readonly privacy: string;
  readonly npiLabel: string;
  readonly nameLabel: string;
  readonly addressLabel: string;
  readonly phoneLabel: string;
  readonly button: string;
  readonly invalid: string;
  readonly needEngine: string;
  readonly asking: string;
  readonly checking: string;
  readonly limited: string;
  readonly upstream: string;
  readonly unreachable: string;
  readonly checkFailed: string;
  readonly done: string;
  readonly limits: string;
  // Spec 09 (09:3.3, decision 0007): the Deactivation File's answer, from the forwarder's headers.
  readonly deactListed?: string;      // "{file}", "{date}"
  readonly deactNone?: string;        // "{file}"
  readonly deactUnavailable?: string;
}

export interface NpiBoxOptions {
  readonly words: NpiBoxWords;
  readonly url: string;
  readonly doc: Document;
  readonly fetchImpl: (input: string, init: RequestInit) => Promise<Response>;
  readonly engineReady: () => boolean;
  readonly runLive: (npi: string, reply: string, listing: Readonly<Record<string, string>>) => Promise<CheckOutcome>;
  readonly drawCard: (result: CheckResult, listing: Readonly<Record<string, string>>) => HTMLElement;
  readonly formatDate?: (iso: string) => string;
  // Spec 09 (requirement 4): the letter under a result that looks like a ghost, or null for none.
  readonly letterFor?: (result: CheckResult, typed: { name: string; address: string; phone: string }, deactivationLine: string | null,
    deactivatedOn: string | null) => HTMLElement | null;
}

// Spec 09 (09:3.3): the sentence for the forwarder's x-unghost-deactivated-on and x-unghost-deactivation-file
// headers, or null when the reply carries neither (an older forwarder). The file is named by its name only.
export function deactivationLine(on: string | null, file: string | null, words: NpiBoxWords, formatDate: (iso: string) => string = (d) => d): string | null {
  if (on === null) return null;
  const name = (file ?? "").split(";")[0]!.trim();
  if (on === "unavailable") return words.deactUnavailable ?? null;
  if (on === "none") return words.deactNone ? words.deactNone.split("{file}").join(name) : null;
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(on)) return null;
  return words.deactListed ? words.deactListed.split("{file}").join(name).split("{date}").join(formatDate(on)) : null;
}

// 10 ASCII digits whose last digit is the Luhn check digit over 80840 and the first nine (02:1.2).
export function npiIsValid(text: string): boolean {
  if (!/^[0-9]{10}$/.test(text)) return false;
  let total = 0;
  const digits = `80840${text.slice(0, 9)}`;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    total += d;
  }
  return text[9] === String((10 - (total % 10)) % 10);
}

// The one request the box sends for a typed NPI, or null when the trimmed text is not a valid NPI.
export function forwarderRequest(text: string, url: string): { url: string; init: RequestInit; npi: string } | null {
  const npi = text.trim();
  if (!npiIsValid(npi)) return null;
  return {
    url,
    npi,
    init: {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ npi }),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    },
  };
}

function field(doc: Document, name: string, label: string, inputMode: string | null): { wrap: HTMLElement; input: HTMLInputElement } {
  const wrap = el(doc, "p");
  wrap.className = "npi-field";
  const id = `real-npi-${name}`;
  const lab = el(doc, "label", label);
  lab.setAttribute("for", id);
  const input = el(doc, "input");
  input.id = id;
  input.name = name;
  input.type = "text";
  input.autocomplete = "off";
  input.spellcheck = false;
  if (inputMode) input.inputMode = inputMode;
  wrap.append(lab, input);
  return { wrap, input };
}

export function renderNpiBox(options: NpiBoxOptions): HTMLElement {
  const { words, doc } = options;
  const box = el(doc, "div");
  box.className = "real-npi";
  box.setAttribute("data-field", "real-npi");
  const heading = el(doc, "h3", words.heading);
  heading.id = "real-npi-heading";
  box.setAttribute("role", "group");
  box.setAttribute("aria-labelledby", heading.id);
  const intro = el(doc, "p", words.intro);
  const privacy = el(doc, "p", words.privacy);
  privacy.className = "real-npi-privacy";
  const npi = field(doc, "npi", words.npiLabel, "numeric");
  npi.input.maxLength = 14;
  const name = field(doc, "name", words.nameLabel, null);
  const address = field(doc, "address", words.addressLabel, null);
  const phone = field(doc, "phone", words.phoneLabel, "tel");
  const button = el(doc, "button", words.button);
  button.type = "button";
  button.setAttribute("data-action", "check-real-npi");
  const status = el(doc, "p");
  status.setAttribute("data-field", "npi-status");
  status.setAttribute("role", "status");
  const limits = el(doc, "p", words.limits);
  limits.className = "real-npi-limits";
  const slot = el(doc, "div");
  slot.className = "real-npi-card";
  box.append(heading, intro, privacy, npi.wrap, name.wrap, address.wrap, phone.wrap, button, status, limits, slot);

  let running = false;
  button.addEventListener("click", () => {
    if (running) return;
    const request = forwarderRequest(npi.input.value, options.url);
    if (request === null) {
      status.textContent = words.invalid;
      npi.input.setAttribute("aria-invalid", "true");
      return;
    }
    npi.input.removeAttribute("aria-invalid");
    if (!options.engineReady()) {
      status.textContent = words.needEngine;
      return;
    }
    const shown = { name: name.input.value, address: address.input.value, phone: phone.input.value };
    running = true;
    button.disabled = true;
    status.textContent = words.asking;
    slot.replaceChildren();
    void (async () => {
      try {
        let response: Response;
        try {
          response = await options.fetchImpl(request.url, request.init);
        } catch {
          status.textContent = words.unreachable;
          return;
        }
        if (response.status === 429) {
          const seconds = Number(response.headers.get("retry-after")) || 60;
          status.textContent = words.limited.split("{seconds}").join(String(seconds));
          return;
        }
        if (!response.ok) {
          status.textContent = words.upstream;
          return;
        }
        const reply = await response.text();
        const deact = deactivationLine(response.headers.get("x-unghost-deactivated-on"), response.headers.get("x-unghost-deactivation-file"), words, options.formatDate);
        status.textContent = words.checking;
        const outcome = await options.runLive(request.npi, reply, shown);
        if (outcome.type !== "result") {
          status.textContent = words.checkFailed;
          return;
        }
        status.textContent = words.done;
        if (deact !== null) {
          const line = el(doc, "p", deact);
          line.className = "real-npi-deactivation";
          line.setAttribute("data-field", "npi-deactivation");
          slot.append(line);
        }
        slot.append(options.drawCard(outcome.result, outcome.result.listing as Readonly<Record<string, string>>));
        const on = response.headers.get("x-unghost-deactivated-on");
        const letter = options.letterFor?.(outcome.result, shown, deact, on !== null && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(on) ? on : null);
        if (letter) slot.append(letter);
      } finally {
        running = false;
        button.disabled = false;
      }
    })();
  });
  return box;
}
