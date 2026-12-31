// Runs the setup command on small apps in a temporary folder: `bun test tests/setup`.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const command = join(import.meta.dir, "../../bin/exact-lottie.mjs");
const PLAIN = `{\n  "app": { "name": "Tiny", "id": "org.example.tiny" }\n}\n`;
let app;
beforeEach(() => { app = mkdtempSync(join(tmpdir(), "exact-lottie-")); });
afterEach(() => rmSync(app, { recursive: true }));

const read = path => readFileSync(join(app, path), "utf8");
const json = path => JSON.parse(read(path));
function write(path, text) {
  mkdirSync(dirname(join(app, path)), { recursive: true });
  writeFileSync(join(app, path), text);
}
function run(...args) {
  const { exitCode, stdout, stderr } = Bun.spawnSync([process.execPath, command, ...args], { cwd: app });
  return { exitCode, out: `${stdout}${stderr}` };
}
/** Every file with its text, to see that a refusal changed nothing. */
const snapshot = () => Object.fromEntries(readdirSync(app, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name)).sort()
  .map(path => [path, readFileSync(path, "utf8")]));
function refused(...args) {
  const before = snapshot();
  const { exitCode, out } = run(...args);
  expect(exitCode).toBe(1);
  expect(out).toContain("Nothing was changed.");
  expect(snapshot()).toEqual(before);
  return out;
}

test("adds everything to a new app", () => {
  write("app.json", PLAIN);
  const { exitCode, out } = run();
  expect(exitCode).toBe(0);
  expect(out).toContain('use lottie-view from "local/lottie"');
  expect(json("app.json")).toEqual({
    app: { name: "Tiny", id: "org.example.tiny" }, packages: ["local/lottie"], assets: ["assets/lottie"],
  });
  for (const path of ["module.contract", "apple/Lottie.swift", "macos/SDK/LottieKit/LICENSE-lottie-ios", "android/Lottie.kt", "android/lottie-6.7.1.jar", "android/LICENSE-lottie-android", "web/index.mjs"]) {
    expect(existsSync(join(app, "modules/lottie", path))).toBe(true);
  }
  expect(existsSync(join(app, "android"))).toBe(false);
  expect(json("modules/Package.resolved").pins.map(pin => pin.identity)).toEqual(["lottie-spm"]);
  expect(json("assets/lottie/ball.json").layers.length).toBeGreaterThan(0);
});

test("says which of the app's platforms have no player", () => {
  write("app.json", '{ "host": { "macos": {}, "windows": {} } }');
  expect(run().out).toContain("also lists windows.");
  write("app.json", '{ "host": { "ios": {}, "macos": {}, "web": {}, "android": {} } }');
  expect(run().out).not.toContain("also lists");
});

test("a second run changes nothing", () => {
  write("app.json", PLAIN);
  run();
  const before = snapshot();
  expect(run().exitCode).toBe(0);
  expect(snapshot()).toEqual(before);
});

test("keeps what the app already has", () => {
  write("app.json", `{\n    "packages": {"@exact/clipboard": {"a": 1}},\n    "assets": ["assets/pics"]\n}\n`);
  write("assets/lottie/mine.json", "{}");
  write("modules/Package.resolved", JSON.stringify({
    originHash: "x", version: 3, pins: [{ identity: "a-kit", state: { revision: "1" } }, { identity: "z-kit", state: { revision: "2" } }],
  }));
  expect(run().exitCode).toBe(0);
  expect(json("app.json")).toEqual({
    packages: { "@exact/clipboard": { a: 1 }, "local/lottie": {} }, assets: ["assets/pics", "assets/lottie"],
  });
  expect(read("app.json")).toContain('\n    "packages"');
  expect(existsSync(join(app, "assets/lottie/ball.json"))).toBe(false);
  expect(json("modules/Package.resolved").pins.map(pin => pin.identity)).toEqual(["a-kit", "lottie-spm", "z-kit"]);
});

test("an update replaces an older version and removes files that are gone", () => {
  write("app.json", PLAIN);
  run();
  const record = json("modules/lottie/exact-lottie.json");
  write("modules/lottie/web/old.mjs", "old");
  write("modules/lottie/web/index.mjs", "old");
  const hash = new Bun.CryptoHasher("sha256").update("old").digest("hex");
  Object.assign(record.files, { "modules/lottie/web/old.mjs": hash, "modules/lottie/web/index.mjs": hash });
  write("modules/lottie/exact-lottie.json", JSON.stringify({ ...record, version: "0.0.9" }));
  write("modules/lottie/notes.txt", "mine");
  expect(run().out).toContain("from 0.0.9");
  expect(existsSync(join(app, "modules/lottie/web/old.mjs"))).toBe(false);
  expect(read("modules/lottie/web/index.mjs")).toContain("lottie-view");
  expect(read("modules/lottie/notes.txt")).toBe("mine");
});

test("does not replace player files that you changed, unless told to", () => {
  write("app.json", PLAIN);
  run();
  write("modules/lottie/web/index.mjs", "my own");
  expect(refused()).toContain("modules/lottie/web/index.mjs");
  expect(run("--force").exitCode).toBe(0);
  expect(read("modules/lottie/web/index.mjs")).toContain("lottie-view");
});

test("refuses where it cannot help, and changes nothing", () => {
  expect(refused()).toContain("No app.json");
  write("app.json", "{");
  expect(refused()).toContain("not valid JSON");
  write("app.json", PLAIN);
  expect(refused("--nonsense")).toContain("--nonsense");
  write("modules/lottie/module.contract", "mine");
  expect(refused()).toContain("already has its own modules/lottie");
  rmSync(join(app, "modules"), { recursive: true });
  write("exact.mjs", "");
  expect(refused()).toContain("Exact 2");
});
