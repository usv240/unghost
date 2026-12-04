// Spec 09 (09:5.8): on a phone (600 px wide or less) the page loads the engine only when a check is
// wanted. A test that needs the engine ready before it presses anything wants it the way a visitor
// does: by reaching the paste box. Wider pages load the engine on their own, so this does nothing there.
import type { Page } from "@playwright/test";

export async function wantEngine(page: Page): Promise<void> {
  const width = page.viewportSize()?.width ?? 1280;
  if (width > 600) return;
  const input = page.locator(".paste input, .paste textarea").first();
  await input.waitFor({ state: "attached", timeout: 30_000 });
  await input.focus();
}