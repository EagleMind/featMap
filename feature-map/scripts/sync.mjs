#!/usr/bin/env node
// Move a feature map between the repo file and the artifact database document (maps/current).
//
//   node sync.mjs pack <feature-map.json> <out-doc.json>
//       Writes {map, rev, savedAt} for ArtifactData "set"/"update" (file_path).
//
//   node sync.mjs pull <downloaded-doc.json> <feature-map.json>
//       Takes the document saved by ArtifactData "get" (out_dir), writes its map into the repo file,
//       and prints what the user changed since the repo copy.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const [, , cmd, a, b] = process.argv;
const read = (p) => JSON.parse(readFileSync(resolve(p), "utf8"));
const LISTS = ["steps", "components", "logic", "machines", "useCases", "data", "concerns", "gaps", "buildPlan"];
// Key-order-independent JSON, so the database's key ordering doesn't read as a change.
const stable = (v) => Array.isArray(v) ? "[" + v.map(stable).join(",") + "]"
  : v && typeof v === "object" ? "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}"
  : JSON.stringify(v);
const label = (it) => it.name || it.title || it.question || it.description || it.id;

if (cmd === "pack" && a && b) {
  const map = read(a);
  map.feature ??= {};
  if (typeof map.feature.rev !== "number") map.feature.rev = 0;
  const doc = { map, rev: map.feature.rev, savedAt: new Date().toISOString() };
  const size = JSON.stringify(doc).length;
  if (size > 250000) { console.error(`Map is ${size} bytes; the database document limit is 256 KiB. Trim changelog or split the feature.`); process.exit(2); }
  writeFileSync(resolve(b), JSON.stringify(doc));
  console.log(`Packed rev ${map.feature.rev} (${(size / 1024).toFixed(1)} KB) -> ${b}`);
} else if (cmd === "pull" && a && b) {
  let doc = read(a);
  // ArtifactData may wrap the body; accept {map}, {data:{map}} or {fields:{map}}.
  const map = doc.map || doc.data?.map || doc.fields?.map;
  if (!map) { console.error("No `map` field in the downloaded document."); process.exit(2); }
  const old = existsSync(resolve(b)) ? read(b) : { feature: { rev: -1 } };
  const oldRev = old.feature?.rev ?? -1;
  const out = [];
  out.push(`Database rev ${map.feature?.rev ?? "?"} · repo rev ${oldRev}`);
  if ((map.feature?.rev ?? 0) <= oldRev) out.push("No newer edits in the app.");
  else {
    const idx = (m) => { const r = new Map(); for (const l of LISTS) for (const it of m[l] ?? []) r.set(it.id, { it, l }); return r; };
    const A = idx(old), B = idx(map);
    const added = [...B.keys()].filter((k) => !A.has(k));
    const removed = [...A.keys()].filter((k) => !B.has(k));
    const changed = [...B.keys()].filter((k) => A.has(k) && stable(A.get(k).it) !== stable(B.get(k).it));
    if (old.feature?.phase !== map.feature?.phase) out.push(`Phase: ${old.feature?.phase} -> ${map.feature?.phase}`);
    if (stable(old.actors ?? []) !== stable(map.actors ?? [])) out.push("Actors: " + (map.actors ?? []).map((x) => `${x.id} (${x.name})`).join(", "));
    if (added.length) out.push("Added:\n" + added.map((k) => `  + ${k} ${label(B.get(k).it)} (${B.get(k).l})`).join("\n"));
    if (removed.length) out.push("Removed:\n" + removed.map((k) => `  - ${k} ${label(A.get(k).it)} (${A.get(k).l})`).join("\n"));
    if (changed.length) out.push("Changed:\n" + changed.map((k) => {
      const x = A.get(k).it, y = B.get(k).it;
      const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((f) => stable(x[f]) !== stable(y[f]));
      const detail = keys.map((f) => f === "resolution" ? `answered: ${y.resolution}` : f === "origin" ? `origin ${x.origin}->${y.origin}` : f === "notes" ? `note: ${y.notes}` : f === "atStep" ? `moved to step ${y.atStep}` : f).join("; ");
      return `  ~ ${k} ${label(y)}: ${detail}`;
    }).join("\n"));
    const log = (map.changelog ?? []).filter((e) => (e.rev ?? 0) > oldRev);
    if (log.length) out.push("App changelog since repo copy:\n" + log.map((e) => `  [${e.rev}] ${e.change}`).join("\n"));
    const open = (map.gaps ?? []).filter((g) => !g.resolution);
    out.push(`Open questions: ${open.length}` + (open.length ? "\n" + open.map((g) => `  ? ${g.id} [${g.severity}]${g.atStep ? " at " + g.atStep : ""} ${g.question}`).join("\n") : ""));
    writeFileSync(resolve(b), JSON.stringify(map, null, 2) + "\n");
    out.push(`Wrote ${b}`);
  }
  console.log(out.join("\n"));
} else {
  console.error("Usage:\n  node sync.mjs pack <feature-map.json> <out-doc.json>\n  node sync.mjs pull <downloaded-doc.json> <feature-map.json>");
  process.exit(1);
}
