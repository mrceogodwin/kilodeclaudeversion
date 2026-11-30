import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("native Kilode mobile shell is wired into the real application", async () => {
  const [app, shell, root, nativeCss, layoutCss] = await Promise.all([
    read("../src/components/qonvo-app.tsx"),
    read("../src/components/social-first-native.tsx"),
    read("../src/routes/__root.tsx"),
    read("../src/styles-kilode-native.css"),
    read("../src/styles-kilode-layout.css"),
  ]);
  assert.ok(app.includes("import { SocialFirstNative }"));
  assert.ok(app.includes("<SocialFirstNative"));
  assert.ok(shell.includes("<SocialFirst {...props} />"));
  assert.ok(shell.includes('open("communities")'));
  assert.ok(shell.includes('open("music")'));
  assert.ok(shell.includes('aria-label="Main navigation"'));
  assert.ok(root.includes("styles-kilode-native.css"));
  assert.ok(root.includes("styles-kilode-layout.css"));
  assert.ok(nativeCss.includes("#facc15"));
  assert.ok(nativeCss.includes("#6faf82"));
  assert.ok(layoutCss.includes(".kn-dock"));
  assert.ok(layoutCss.includes(".kn-ticker"));
});
