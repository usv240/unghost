// fast-check run settings for spec 04, mirroring the Hypothesis profiles of
// .kiro/steering/testing.md and the root conftest.py: "ci" runs 200 examples, "dev" runs 50.
//
// How the profile is chosen, first match wins:
//   1. FAST_CHECK_PROFILE, "ci" or "dev".
//   2. HYPOTHESIS_PROFILE, "ci" or "dev", so a CI job that sets it for pytest sets it here too.
//   3. "ci" when CI is set to anything but "", "0" or "false" (GitHub Actions sets CI=true).
//   4. "dev".
// Any other value of FAST_CHECK_PROFILE or HYPOTHESIS_PROFILE stops the run with its name,
// so a typo never runs fewer examples without saying so.
//
// Replaying a failure: fast-check prints the seed and path of a failing run in the error
// message, which Vitest writes to reports/junit/vitest.xml. Set FC_SEED (and FC_PATH) to rerun
// exactly that case. The shrunk counterexample then goes into the test's `examples`.

type Profile = "ci" | "dev";

const NUM_RUNS: Readonly<Record<Profile, number>> = { ci: 200, dev: 50 };

function readProfile(name: string): Profile | null {
  const value = process.env[name];
  if (value === undefined || value === "") return null;
  if (value === "ci" || value === "dev") return value;
  throw new Error(`${name} is "${value}"; use "ci" or "dev".`);
}

function chooseProfile(): Profile {
  const explicit = readProfile("FAST_CHECK_PROFILE") ?? readProfile("HYPOTHESIS_PROFILE");
  if (explicit !== null) return explicit;
  const ci = process.env.CI;
  if (ci !== undefined && ci !== "" && ci !== "0" && ci.toLowerCase() !== "false") return "ci";
  return "dev";
}

export const profile: Profile = chooseProfile();

function readSeed(): { seed: number; path?: string } | Record<string, never> {
  const seed = process.env.FC_SEED;
  if (seed === undefined || seed === "") return {};
  const parsed = Number(seed);
  if (!Number.isInteger(parsed)) throw new Error(`FC_SEED is "${seed}"; use the integer seed fast-check printed.`);
  const path = process.env.FC_PATH;
  return path === undefined || path === "" ? { seed: parsed } : { seed: parsed, path };
}

// Spread into the parameters of fc.assert.
export const fcParams = { numRuns: NUM_RUNS[profile], ...readSeed() };
