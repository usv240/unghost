// P9.7 and P9.8: the letter cites the law and sends nothing; the reliance record's hash is its text's
// (spec 09, component 4). Results come from the spec 04 strategies; the template is the real one,
// read from services/letters/templates/ with its front matter removed, as the build does.
import { createHash, webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import { expect, test, vi } from "vitest";
import { buildLetter, findings, relianceRecord, type LetterWords } from "../../apps/web/src/letter/letter.ts";
import { fcParams } from "../04-haunted-directory/fc-settings.ts";
import { renderWorldArb } from "../04-haunted-directory/strategies.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const raw = readFileSync(join(ROOT, "services/letters/templates/directory-reliance.md"), "utf8").replace(/\r\n/g, "\n");
const TEMPLATE = /^---\n[\s\S]*?\n---\n([\s\S]*)$/.exec(raw)![1]!;
const WORDS: LetterWords = {
  ...(JSON.parse(readFileSync(join(ROOT, "content/haunted-directory/letter.json"), "utf8")) as Omit<LetterWords, "labels">),
  labels: JSON.parse(readFileSync(join(ROOT, "content/haunted-directory/labels.json"), "utf8")) as Record<string, string>,
};
const QUOTE_90 = '"not less frequently than once every 90 days"';
const QUOTE_B = '"shall not impose on such participant, beneficiary, or enrollee a cost-sharing amount for such item or service so furnished that is greater than the cost-sharing amount that would apply under such plan or coverage had such item or service been furnished by a participating provider"';
const typedText = fc.string({ maxLength: 40 });

test("P9.7 | Validates: 09:4.1, 09:4.2, 09:4.3 | the letter quotes both statutes and both routes, keeps every typed field, and calls no network function", async () => {
  const fetchSpy = vi.fn();
  vi.stubGlobal("fetch", fetchSpy);
  try {
    await fc.assert(
      fc.asyncProperty(renderWorldArb(), fc.constantFrom("GHOST", "LIKELY_GHOST"), typedText, typedText, typedText, typedText, typedText,
        async (w, label, name, address, phone, plan, reliedOn) => {
          const result = { ...w.result, label } as typeof w.result;
          const { text } = await buildLetter(TEMPLATE, result, { name, address, phone }, { plan, reliedOn, signature: "", today: "Dec 4, 2026" },
            WORDS, null, webcrypto.subtle as unknown as SubtleCrypto);
          for (const s of ["42 U.S.C. 300gg-115(a)(2)(A)", "42 U.S.C. 300gg-115(b)(1)(A)", QUOTE_90, QUOTE_B,
            "https://www.healthcare.gov/how-can-i-get-consumer-help-if-i-have-insurance/", "1-800-985-3059",
            "https://www.cms.gov/initiatives/your-patient-rights/medical-bill-rights/get-help",
            "This is a template, not legal advice. Unghost is not a law firm. Check the facts and the plan documents before you send it."]) {
            expect(text).toContain(s);
          }
          for (const v of [name, address, phone, plan, reliedOn]) expect(text).toContain(v);
        }),
      { ...fcParams, numRuns: Math.min(fcParams.numRuns, 100) },
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

test("P9.8 | Validates: 09:4.4 | the reliance record's SHA-256 is the SHA-256 of the record's text, and the same inputs give the same text", async () => {
  await fc.assert(
    fc.asyncProperty(renderWorldArb(), typedText, typedText, typedText, async (w, name, address, phone) => {
      const typed = { name, address, phone };
      const record = relianceRecord(w.result, typed, WORDS, findings(w.result, null));
      expect(relianceRecord(w.result, typed, WORDS, findings(w.result, null))).toBe(record);
      const { text, sha } = await buildLetter(TEMPLATE, w.result, typed, { plan: "p", reliedOn: "d", signature: "", today: "t" }, WORDS, null,
        webcrypto.subtle as unknown as SubtleCrypto);
      expect(sha).toBe(createHash("sha256").update(record, "utf8").digest("hex"));
      expect(text).toContain(`${record}\n`);
      expect(text).toContain(sha);
    }),
    { ...fcParams, numRuns: Math.min(fcParams.numRuns, 100) },
  );
});
