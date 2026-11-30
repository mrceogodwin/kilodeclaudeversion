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
  assert.match(app, /import \\{ SocialFirstNative \\}/);
  assert.match(app, /<SocialFirstNative[\\s\\S]*?onNeedAuth=/);
  assert.match(shell, /<SocialFirst \\.?\\{/);
  assert.match(shell, /onOpen\\(\"communities\"\\)/);
  assert.match(shell, /onOpen\\(\"music\"\\)/);
  assert.match(shell, /aria-label=\"Main navigation\"/);
  assert.match(root, /styles-kilode-native\\.css/);
  assert.match(root, /styles-kilode-layout\\.css/);
  assert.match(nativeCss, /#facc15/);
  assert.match(nativeCss, /#6faf82/);
  assert.match(layoutCss, /\.kn-dock/);
  assert.match(layoutCss, /\.kn-ticker/);
});
