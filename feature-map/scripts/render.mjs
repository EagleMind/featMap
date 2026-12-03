#!/usr/bin/env node
// Render a feature-map.json into the interactive editor page.
// Usage: node render.mjs <feature-map.json> [out.html] [--standalone]
// Default output: feature-map.html next to the JSON file.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const standalone = args.includes("--standalone");
const [input, outArg] = args.filter((a) => !a.startsWith("--"));
if (!input) { console.error("Usage: node render.mjs <feature-map.json> [out.html] [--standalone]"); process.exit(1); }

const here = dirname(fileURLToPath(import.meta.url));
const template = readFileSync(join(here, "..", "assets", "app.html"), "utf8");
const map = JSON.parse(readFileSync(resolve(input), "utf8"));

// Light validation so mistakes surface here, not as a blank page.
const problems = [];
const ids = new Map();
const lists = { steps: "S", components: "C", logic: "L", machines: "M", useCases: "U", data: "D", concerns: "X", gaps: "G", buildPlan: "B" };
for (const [list, prefix] of Object.entries(lists)) {
  for (const it of map[list] ?? []) {
    if (!it.id) problems.push(`${list}: item without id (${it.name || it.title || it.question || "?"})`);
    else if (ids.has(it.id)) problems.push(`duplicate id ${it.id} (${ids.get(it.id)} and ${list})`);
    else ids.set(it.id, list);
    if (it.id && !it.id.startsWith(prefix)) problems.push(`${it.id} in ${list} should start with ${prefix}`);
    if (list !== "gaps" && list !== "buildPlan" && !["stated", "inferred", "decided"].includes(it.origin)) problems.push(`${it.id}: origin must be stated | inferred | decided`);
  }
}
for (const [list] of Object.entries(lists)) {
  for (const it of map[list] ?? []) {
    for (const k of ["parent", "owner", "touches", "relates", "items", "next", "path", "atStep"]) {
      for (const ref of [].concat(it[k] ?? [])) if (ref && !ids.has(ref)) problems.push(`${it.id}.${k} points to unknown id ${ref}`);
    }
  }
}
for (const u of map.uiStates ?? []) if (!ids.has(u.component)) problems.push(`uiStates: unknown component ${u.component}`);
// Journey: every step needs a known actor; paths and atStep must point at steps.
const actorIds = new Set();
for (const a of map.actors ?? []) {
  if (!a.id) problems.push(`actors: actor without id (${a.name || "?"})`);
  else if (actorIds.has(a.id)) problems.push(`duplicate actor id ${a.id}`);
  else actorIds.add(a.id);
}
for (const st of map.steps ?? []) {
  if (!actorIds.has(st.actor)) problems.push(`${st.id}.actor is ${st.actor ?? "missing"}; it must be one of actors[].id`);
  for (const n of st.next ?? []) if (ids.get(n) && ids.get(n) !== "steps") problems.push(`${st.id}.next points to ${n}, which is not a step`);
}
for (const it of [...(map.useCases ?? []), ...(map.gaps ?? [])]) {
  for (const ref of [].concat(it.path ?? [], it.atStep ?? [])) if (ids.get(ref) && ids.get(ref) !== "steps") problems.push(`${it.id} path/atStep points to ${ref}, which is not a step`);
}
const warnings = [];
if ((map.steps ?? []).length) {
  const placed = (it) => it.atStep || (it.path ?? []).length;
  const loose = [...(map.useCases ?? []), ...(map.gaps ?? []).filter((g) => !g.resolution)].filter((it) => !placed(it)).map((it) => it.id);
  if (loose.length) warnings.push(`not tied to a journey step (no path or atStep): ${loose.join(", ")}`);
} else warnings.push("no journey (actors + steps): the app will open on the Structure view");
if (problems.length) { console.error("feature-map.json has problems:\n- " + problems.join("\n- ")); process.exit(2); }
if (warnings.length) console.warn("Warnings:\n- " + warnings.join("\n- "));

map.feature ??= {};
if (typeof map.feature.rev !== "number") map.feature.rev = 0;

const json = JSON.stringify(map).replace(/</g, "\u003c");
const title = `${map.feature.name || "Feature"} map`.replace(/[<>&]/g, "");
let html = template.replace("__TITLE__", title).replace("__FEATURE_MAP_JSON__", () => json);
// --standalone wraps the page in a full document for opening locally in a browser
// (the Artifact tool adds this skeleton itself, so publish the default output).
if (standalone) html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body style="margin:0">' + html + "</body></html>";
const out = resolve(outArg || join(dirname(resolve(input)), "feature-map.html"));
writeFileSync(out, html);
console.log(`Rendered ${out} (${(html.length / 1024).toFixed(1)} KB, rev ${map.feature.rev}, ${ids.size} items)`);
