import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Run with `vitest --run` only; never watch mode in agents (testing.md).
// JUnit XML goes to reports/junit/vitest.xml at the repository root, read by the
// pbt-failure-to-evidence hook (04:15.4).
const junitFile = fileURLToPath(new URL("../../reports/junit/vitest.xml", import.meta.url));

export default defineConfig({
  test: {
    include: ["../../properties/04-haunted-directory/**/*.test.ts", "../../properties/08-full-kiro-toolbox/**/*.test.ts", "../../properties/09-real-records/**/*.test.ts", "test/**/*.test.ts"],
    environment: "node",
    watch: false,
    reporters: ["default", ["junit", { outputFile: junitFile }]],
  },
});
