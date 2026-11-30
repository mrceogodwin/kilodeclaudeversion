import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("Kilode home uses one integrated mobile shell and native bottom dock", async () => {
  const [app, shell, feed, root, nativeCss, layoutCss] = await Promise.all([
    read("../src/components/qonvo-app.tsx"),
    read("../src/components/social-first-native.tsx"),
    read("../src/components/social-first.tsx"),
    read("../src/routes/__root.tsx"),
    read("../src/styles-kilode-native.css"),
    read("../src/styles-kilode-layout.css"),
  ]);
  assert.ok(app.includes("import { SocialFirstNative }"));
  assert.ok(app.includes("<SocialFirstNative"));
  assert.ok(shell.includes("return <SocialFirst {...props} />"));
  assert.ok(feed.includes('aria-label="Open menu"'));
  assert.ok(feed.includes('aria-label="Kilode live ticker"'));
  assert.ok(feed.includes('aria-label="Explore Kilode"'));
  assert.ok(feed.includes('aria-label="Main navigation"'));
  assert.ok(feed.includes('open("communities")'));
  assert.ok(feed.includes('open("music")'));
  assert.ok(root.includes("styles-kilode-native.css"));
  assert.ok(root.includes("styles-kilode-layout.css"));
  assert.ok(nativeCss.includes("#facc15"));
  assert.ok(nativeCss.includes("#6faf82"));
  assert.ok(layoutCss.includes(".kq-live-ticker"));
  assert.ok(layoutCss.includes(".kq-hubs"));
  assert.ok(layoutCss.includes(".kq-mobile-bottom"));
});
