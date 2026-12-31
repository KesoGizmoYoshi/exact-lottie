#!/usr/bin/env node
// Copies the Lottie player into an Exact 3 app and adds the settings it needs.
// Every check comes before the first write, so a refusal leaves the app as it was.
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const HELP = `Adds the Lottie player to an Exact 3 app, or updates it.

  bunx exact-lottie [folder]    the app's folder, or this one

  --force    replace player files that you have changed
  --help     show this`;

const home = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(readFileSync(join(home, "package.json"), "utf8"));
const MODULE = "modules/lottie";
// Remembers what was copied, so an update can tell your edits from an older version.
const RECORD = `${MODULE}/exact-lottie.json`;

class Stop extends Error {}
const stop = message => { throw new Stop(message); };
const hash = bytes => createHash("sha256").update(bytes).digest("hex");

function files(root, folder) {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap(entry => {
    const path = `${folder}/${entry.name}`;
    return entry.isDirectory() ? files(root, path) : [path];
  }).sort();
}

function parse(path, text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    return stop(`${path} is not valid JSON: ${error.message}`);
  }
}

function settings(text) {
  const app = parse("app.json", text);
  const added = [];
  app.packages ??= [];
  if (Array.isArray(app.packages)) {
    if (!app.packages.includes("local/lottie")) {
      app.packages.push("local/lottie");
      added.push("local/lottie");
    }
  } else if (!("local/lottie" in app.packages)) {
    app.packages["local/lottie"] = {};
    added.push("local/lottie");
  }
  app.assets ??= [];
  if (!Array.isArray(app.assets)) stop("assets in app.json is not a list of paths.");
  if (!app.assets.some(path => /^assets(\/lottie)?\/?$/.test(path))) {
    app.assets.push("assets/lottie");
    added.push("assets/lottie");
  }
  const indent = /^([ \t]+)"/m.exec(text)?.[1] ?? "  ";
  const missing = ["windows", "linux", "tvos", "watchos"].filter(host => app.host?.[host]);
  return { text: added.length ? `${JSON.stringify(app, null, indent)}\n` : text, added, missing };
}

/** All Swift libraries of an app share one list of versions. */
function pins(text) {
  const shipped = readFileSync(join(home, "modules/Package.resolved"), "utf8");
  if (text === undefined) return shipped;
  const path = "modules/Package.resolved";
  const app = parse(path, text);
  if (!Array.isArray(app.pins)) stop(`${path} has an old format. Update it with SwiftPM first.`);
  let changed = false;
  for (const pin of JSON.parse(shipped).pins) {
    const at = app.pins.findIndex(other => other.identity === pin.identity);
    if (at >= 0 && app.pins[at].state?.revision === pin.state.revision) continue;
    app.pins.splice(at < 0 ? app.pins.length : at, 1, pin);
    changed = true;
  }
  if (!changed) return text;
  app.pins.sort((a, b) => (a.identity < b.identity ? -1 : 1));
  return `${JSON.stringify(app, null, 2).replace(/^(\s*"[^"]+"):/gm, "$1 :")}\n`;
}

function install(app, force) {
  const at = path => join(app, path);
  const read = path => (existsSync(at(path)) ? readFileSync(at(path), "utf8") : undefined);

  const json = read("app.json") ?? stop(`No app.json in ${app}. Run this in your Exact app's folder.`);
  if (existsSync(at("exact.mjs"))) stop("This looks like an Exact 2 app, because it has exact.mjs. The player needs Exact 3.");

  const record = read(RECORD);
  const before = record === undefined ? undefined : parse(RECORD, record);
  if (existsSync(at(MODULE))) {
    if (lstatSync(at(MODULE)).isSymbolicLink()) stop(`${MODULE} is a link to another folder. Run this where that folder is.`);
    if (!before) stop(`This app already has its own ${MODULE}. Rename or remove it first.`);
    const edited = Object.keys(before.files).filter(path => existsSync(at(path)) && hash(readFileSync(at(path))) !== before.files[path]);
    if (edited.length && !force) {
      stop(`You have changed these player files:\n${edited.map(path => `  ${path}`).join("\n")}\nUse --force to replace them.`);
    }
  }

  const writes = new Map(files(home, MODULE).filter(path => path !== RECORD).map(path => [path, readFileSync(join(home, path))]));
  const shipped = Object.fromEntries([...writes].map(([path, bytes]) => [path, hash(bytes)]));
  writes.set(RECORD, `${JSON.stringify({ version, files: shipped }, null, 2)}\n`);
  const gone = Object.keys(before?.files ?? {}).filter(path => !(path in shipped));

  const notes = [
    !before ? `added    ${MODULE}` : before.version === version ? `checked  ${MODULE}` : `updated  ${MODULE} from ${before.version}`,
  ];
  const change = (path, next, why) => {
    const old = read(path);
    if (old === next) return;
    writes.set(path, next);
    notes.push(`${old === undefined ? "added  " : "changed"}  ${path}: ${why}`);
  };
  const { text, added, missing } = settings(json);
  change("app.json", text, `lists ${added.join(" and ")}`);
  change("modules/Package.resolved", pins(read("modules/Package.resolved")), "pins Airbnb's Lottie for iPhone");
  // Exact refuses a folder in `assets` that does not exist.
  const example = !existsSync(at("assets/lottie"));
  if (example) change("assets/lottie/ball.json", readFileSync(join(home, "assets/lottie/ball.json"), "utf8"), "an example animation");

  for (const path of gone) rmSync(at(path), { force: true });
  for (const [path, content] of writes) {
    mkdirSync(dirname(at(path)), { recursive: true });
    writeFileSync(at(path), content);
  }
  return { notes, missing, first: !before, source: example ? "assets/lottie/ball.json" : "assets/lottie/your-file.json" };
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { force: { type: "boolean" }, help: { type: "boolean", short: "h" } },
  });
  if (values.help) {
    console.log(HELP);
  } else {
    if (positionals.length > 1) stop("Name one app folder.");
    const { notes, missing, first, source } = install(resolve(positionals[0] ?? "."), values.force);
    console.log(`The Lottie player ${version} is in your app.\n\n${notes.map(note => `  ${note}`).join("\n")}`);
    if (missing.length) {
      console.log(`
Your app.json also lists ${missing.join(", ")}. The player does not work there yet, so exact check
refuses a lottie-view on those platforms. Its message says how to leave it out there.`);
    }
    if (first) {
      console.log(`
Show an animation in app.contract:

  use lottie-view from "local/lottie"

  component App:
    view:
      lottie-view source="${source}" paused=false loop=true speed=1 width=240 height=240

Then run: exact check`);
    }
  }
} catch (error) {
  if (!(error instanceof Stop) && !error.code?.startsWith("ERR_PARSE_ARGS")) throw error;
  console.error(`exact-lottie: ${error.message}\n\nNothing was changed.`);
  process.exitCode = 1;
}
