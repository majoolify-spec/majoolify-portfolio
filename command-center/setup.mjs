// Prepares the command center's secrets and database scripts on your own computer.
//
//   node command-center/setup.mjs <folder outside this repository> <your Google address> [other addresses to leave out of totals]
//
// Writes ready-to-paste files into that folder and prints no secret. If the folder
// holds a known.json ({"NAME": value}), those settings are added to the Vercel file.
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const [folder, ...addresses] = process.argv.slice(2);
if (!folder || !addresses.length || addresses.some((address) => !/^[^\s@']+@[^\s@']+$/.test(address))) {
  console.error("Usage: node command-center/setup.mjs <folder> <your Google address> [other addresses]");
  process.exit(1);
}
const target = resolve(folder);
if (!relative(resolve(here, ".."), target).startsWith("..") && !/^[a-z]:/i.test(relative(resolve(here, ".."), target))) {
  console.error("Choose a folder outside this repository: the files hold secrets.");
  process.exit(1);
}
const vercelFile = join(target, "vercel.env");
if (existsSync(vercelFile)) {
  console.error(`${vercelFile} already exists. Making new secrets would cut off the databases that know the old ones.`);
  process.exit(1);
}
mkdirSync(target, { recursive: true });

const secret = () => randomBytes(32).toString("hex");
const token = secret();
const knownFile = join(target, "known.json");
const known = existsSync(knownFile) ? JSON.parse(readFileSync(knownFile, "utf8")) : {};
const values = { COMMAND_CENTER_EMAIL: addresses[0], COMMAND_CENTER_TOKEN: token, CRON_SECRET: secret(), AUTH_SECRET: secret(), ...known };
const line = ([name, value]) => `${name}=${typeof value === "string" ? value : `'${JSON.stringify(value)}'`}`;
writeFileSync(vercelFile, `${Object.entries(values).map(line).join("\n")}\n`, { mode: 0o600 });

// The databases only get the token's fingerprint.
const settings = `
insert into command_center.settings (token_sha256, ignored_emails)
values ('${createHash("sha256").update(token).digest("hex")}', array[${addresses.map((address) => `'${address.toLowerCase()}'`).join(", ")}])
on conflict (only_row) do update set token_sha256 = excluded.token_sha256, ignored_emails = excluded.ignored_emails;

`;
const sql = (name) => readFileSync(join(here, `${name}.sql`), "utf8");
for (const name of ["wishfora-viewportkit", "promptvar"]) {
  writeFileSync(join(target, `${name}.sql`), `begin;\n${sql("shared")}${settings}${sql(name)}commit;\n`);
}
console.log(`Written to ${target}: vercel.env, wishfora-viewportkit.sql, promptvar.sql`);
