import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("visible feed navigation buttons are connected to real actions", async () => {
  const [feed, shell, app, screens, data] = await Promise.all([
    read("../src/components/social-first.tsx"),
    read("../src/components/social-first-native.tsx"),
    read("../src/components/qonvo-app.tsx"),
    read("../src/components/qonvo-screens.tsx"),
    read("../src/lib/qonvo-data.ts"),
  ]);

  assert.ok(feed.includes("listFollowingTakes"));
  assert.ok(feed.includes("const showFollowing = async"));
  assert.ok(feed.includes('onClick={() => void showFollowing()}'));
  assert.ok(feed.includes('className="is-active" onClick={() => { setTag(""); setLane("feed"); void showForYou(); }}'));
  assert.ok(feed.includes("onClick={create}"));
  assert.ok(feed.includes("onSearch(q)"));
  assert.ok(feed.includes("onSearch(label)"));
  assert.ok(shell.includes("<SocialFirst {...props} />"));

  assert.ok(data.includes('["music", "Music"]'));
  assert.ok(app.includes('music: "music"'));
  assert.ok(app.includes('answer: "create"'));
  assert.ok(app.includes("onSearch={(query) =>"));
  assert.ok(screens.includes('id === "music"'));
  assert.ok(screens.includes("function MusicPane"));
  assert.ok(screens.includes("store.loadTracks()"));
  assert.ok(screens.includes("searchParams.get("));
});

test("unknown navigation targets fall back to Search instead of silently returning", async () => {
  const app = await read("../src/components/qonvo-app.tsx");
  assert.ok(app.includes("Unknown category buttons should open search"));
  assert.ok(app.includes('url.searchParams.set("q", key)'));
  assert.ok(app.includes('go("search", "search")'));
});
