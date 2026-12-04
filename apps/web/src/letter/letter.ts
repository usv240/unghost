// "What you can do" (spec 09, component 4, requirement 4): a member's letter to their plan about a listing
// the records show to be wrong, and the reliance record under it. Built in the browser from the template
// services/letters/templates/directory-reliance.md (front matter removed at build time), the check's result
// and what the visitor types. Nothing is sent or stored: the visitor copies or downloads the text.
// Validates: 09:4.1 to 09:4.4. Every word of the box comes from content/haunted-directory/letter.json.
import type { CheckResult } from "../engine/protocol.js";
import { el } from "../ui/reason-panel.js";

export interface LetterWords {
  readonly heading: string;
  readonly intro: string;
  readonly disclaimerLong: string;
  readonly planLabel: string;
  readonly reliedOnLabel: string;
  readonly signatureLabel: string;
  readonly write: string;
  readonly copy: string;
  readonly copied: string;
  readonly download: string;
  readonly fileName: string;
  readonly missing: string;     // "{field}" when a field the letter needs is empty
  readonly recordHeading: string;
  readonly recordChecked: string; // "{when}"
  readonly recordListing: string;
  readonly recordResult: string;  // "{label}"
  readonly recordSources: string;
  readonly recordHash: string;    // "{sha}"
  readonly labels: Readonly<Record<string, string>>;
}

export interface LetterInput {
  readonly plan: string;
  readonly reliedOn: string;
  readonly signature: string;
  readonly today: string;
}

export interface Typed {
  readonly name: string;
  readonly address: string;
  readonly phone: string;
}

const fill = (template: string, values: Readonly<Record<string, string>>): string =>
  template.replace(/\{([a-zA-Z]+)\}/g, (m, key: string) => (Object.prototype.hasOwnProperty.call(values, key) ? values[key]! : m));

// Placeholders are filled in one pass, so a typed value that looks like a placeholder stays as typed.
export function fillOnce(template: string, values: Readonly<Record<string, string>>): string {
  return fill(template, values);
}

// A listing is offered the letter when the check calls it a ghost or a likely ghost, or when the
// Deactivation File lists its NPI (the forwarder's answer, decision 0007).
export function letterOffered(result: CheckResult, deactivatedOn: string | null): boolean {
  return result.label === "GHOST" || result.label === "LIKELY_GHOST" || deactivatedOn !== null;
}

// The findings, in the checker's own words: the fired reasons' details, then the Deactivation File line.
export function findings(result: CheckResult, deactivationLine: string | null): string {
  const fired = result.reasons.filter((r) => r.status === "fired").map((r) => r.detail);
  return [...fired, ...(deactivationLine ? [deactivationLine] : [])].join(" ");
}

// P9.8: the reliance record's text, without its hash line. Same inputs, same text.
export function relianceRecord(result: CheckResult, typed: Typed, words: LetterWords, finding: string): string {
  const npi = result.npi ?? "";
  const sources = result.source_versions.map((s) => `${s.url} sha256=${s.sha256} fetched ${s.fetched_at}`);
  return [
    words.recordHeading,
    fill(words.recordChecked, { when: result.checked_at }),
    words.recordListing,
    `  ${typed.name}`,
    `  NPI ${npi}`,
    `  ${typed.address}`,
    `  ${typed.phone}`,
    fill(words.recordResult, { label: words.labels[result.label] ?? result.label }),
    `  ${finding}`,
    words.recordSources,
    ...sources.map((s) => `  ${s}`),
    `  check ${result.check_id}`,
  ].join("\n");
}

export async function sha256Hex(text: string, subtle: SubtleCrypto = globalThis.crypto.subtle): Promise<string> {
  const digest = await subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// P9.7: the whole letter: the template with its placeholders filled, then the reliance record and its hash.
export async function buildLetter(template: string, result: CheckResult, typed: Typed, input: LetterInput, words: LetterWords,
  deactivationLine: string | null, subtle?: SubtleCrypto): Promise<{ text: string; sha: string }> {
  const finding = findings(result, deactivationLine);
  const body = fillOnce(template, {
    plan: input.plan, today: input.today, reliedOn: input.reliedOn, name: typed.name, npi: result.npi ?? "",
    address: typed.address, phone: typed.phone, finding, signature: input.signature,
  });
  const record = relianceRecord(result, typed, words, finding);
  const sha = await sha256Hex(record, subtle);
  return { text: `${body.trimEnd()}\n\n${record}\n${fill(words.recordHash, { sha })}\n`, sha };
}

export interface LetterBoxOptions {
  readonly words: LetterWords;
  readonly template: string;
  readonly result: CheckResult;
  readonly typed: Typed;
  readonly deactivationLine: string | null;
  readonly doc: Document;
  readonly today: string;
}

export function renderLetterBox(o: LetterBoxOptions): HTMLElement {
  const { words, doc } = o;
  const box = el(doc, "section");
  box.className = "letter-box";
  box.setAttribute("data-field", "letter-box");
  const heading = el(doc, "h3", words.heading);
  heading.id = "letter-heading";
  box.setAttribute("aria-labelledby", heading.id);
  const field = (id: string, label: string, value: string): HTMLInputElement => {
    const wrap = el(doc, "p");
    wrap.className = "npi-field";
    const lab = el(doc, "label", label);
    lab.setAttribute("for", `letter-${id}`);
    const input = el(doc, "input");
    input.id = `letter-${id}`;
    input.type = "text";
    input.autocomplete = "off";
    input.value = value;
    wrap.append(lab, input);
    box.append(wrap);
    return input;
  };
  box.append(heading, el(doc, "p", words.intro));
  const plan = field("plan", words.planLabel, "");
  const reliedOn = field("relied-on", words.reliedOnLabel, o.today);
  const signature = field("signature", words.signatureLabel, "");
  const write = el(doc, "button", words.write);
  write.type = "button";
  write.setAttribute("data-action", "write-letter");
  const status = el(doc, "p");
  status.setAttribute("role", "status");
  const output = el(doc, "textarea");
  output.readOnly = true;
  output.rows = 16;
  output.hidden = true;
  output.setAttribute("aria-label", words.heading);
  output.setAttribute("data-field", "letter-text");
  const copy = el(doc, "button", words.copy);
  copy.type = "button";
  copy.hidden = true;
  const download = el(doc, "a", words.download);
  download.hidden = true;
  download.setAttribute("download", words.fileName);
  download.className = "letter-download";
  const disclaimer = el(doc, "p", words.disclaimerLong);
  disclaimer.className = "letter-disclaimer";
  box.append(write, status, output, copy, download, disclaimer);

  write.addEventListener("click", () => {
    const missing = [[plan, words.planLabel], [reliedOn, words.reliedOnLabel]].find(([i]) => (i as HTMLInputElement).value.trim() === "");
    if (missing) {
      status.textContent = fill(words.missing, { field: missing[1] as string });
      return;
    }
    void buildLetter(o.template, o.result, o.typed,
      { plan: plan.value.trim(), reliedOn: reliedOn.value.trim(), signature: signature.value.trim(), today: o.today },
      words, o.deactivationLine).then(({ text }) => {
      output.value = text;
      output.hidden = false;
      copy.hidden = false;
      const view = doc.defaultView;
      if (view && typeof view.URL?.createObjectURL === "function") {
        const old = download.getAttribute("href");
        if (old) view.URL.revokeObjectURL(old);
        download.setAttribute("href", view.URL.createObjectURL(new view.Blob([text], { type: "text/plain;charset=utf-8" })));
        download.hidden = false;
      }
      status.textContent = "";
    });
  });
  copy.addEventListener("click", () => {
    const clip = doc.defaultView?.navigator.clipboard;
    if (clip) void clip.writeText(output.value).then(() => { status.textContent = words.copied; }, () => { output.select(); });
    else output.select();
  });
  return box;
}
