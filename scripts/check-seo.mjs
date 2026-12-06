// Checks titles/descriptions/links/tracker on the built site. Usage: node scripts/check-seo.mjs http://localhost:3100
const base = process.argv[2] ?? "http://localhost:3000";
const sm = await (await fetch(`${base}/sitemap.xml`)).text();
const paths = [...sm.matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
const dec = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'");
const bad = [];
for (const p of [...new Set(paths)]) {
  const html = await (await fetch(base + p)).text();
  const title = dec(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "");
  const desc = dec(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "");
  const issues = [];
  const isHome = /^\/[a-z]{2}$/.test(p);
  if (isHome && title.length > 60) issues.push(`home title ${title.length}`);
  if (desc.length > 155) issues.push(`desc long ${desc.length}`);
  if (desc.length < 110) issues.push(`desc short ${desc.length}`);
  if (/href="https:\/\/www\.wishfora\.com\/?"/.test(html)) issues.push("wishfora root link");
  if ((html.match(/<script src="https:\/\/analytics\.ahrefs\.com\/analytics\.js"/g) ?? []).length !== 1) issues.push("ahrefs tag count");
  if (issues.length) bad.push(`${p}: ${issues.join(", ")} | ${title.length} ${desc.length}`);
}
console.log(`${paths.length} pages checked`);
console.log(bad.length ? bad.join("\n") : "all ok");
process.exitCode = bad.length ? 1 : 0;
