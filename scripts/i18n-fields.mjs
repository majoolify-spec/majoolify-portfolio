#!/usr/bin/env node
// Extract or merge the localized { en, fr, ... } fields in content/site.json and case-study meta.json files.
//   node scripts/i18n-fields.mjs extract <out.json>          -> { "<file>#<path>": { en, fr } }
//   node scripts/i18n-fields.mjs merge <locale> <in.json>     -> writes <locale> into every matching field
//   node scripts/i18n-fields.mjs missing <locale>             -> lists fields without <locale>
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "content");
const files = [
  "site.json",
  ...readdirSync(join(ROOT, "case-studies"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `case-studies/${entry.name}/meta.json`),
];

const isLocalized = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value) && typeof value.en === "string" && typeof value.fr === "string";

function walk(value, path, visit) {
  if (isLocalized(value)) return visit(value, path);
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) walk(child, path ? `${path}.${key}` : key, visit);
  }
}

const [mode, a, b] = process.argv.slice(2);
const read = (file) => JSON.parse(readFileSync(join(ROOT, file), "utf8"));
const write = (file, data) => writeFileSync(join(ROOT, file), `${JSON.stringify(data, null, 2)}\n`);

if (mode === "extract") {
  const out = {};
  for (const file of files) walk(read(file), "", (field, path) => (out[`${file}#${path}`] = { en: field.en, fr: field.fr }));
  writeFileSync(a, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`${Object.keys(out).length} fields -> ${a}`);
} else if (mode === "merge") {
  const translations = JSON.parse(readFileSync(b, "utf8"));
  let merged = 0;
  for (const file of files) {
    const data = read(file);
    walk(data, "", (field, path) => {
      const value = translations[`${file}#${path}`];
      if (typeof value === "string" && value.trim()) {
        field[a] = value;
        merged += 1;
      }
    });
    write(file, data);
  }
  console.log(`merged ${merged} ${a} fields`);
} else if (mode === "missing") {
  let missing = 0;
  for (const file of files) walk(read(file), "", (field, path) => {
    if (typeof field[a] !== "string" || !field[a].trim()) {
      missing += 1;
      console.log(`${file}#${path}`);
    }
  });
  console.log(`${missing} missing`);
  process.exitCode = missing ? 1 : 0;
} else {
  console.error("usage: extract <out> | merge <locale> <in> | missing <locale>");
  process.exitCode = 2;
}
