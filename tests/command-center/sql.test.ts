import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, test } from "vitest";
import type { ProductTotals } from "../../lib/command-center/types";

// Runs the real scripts in a database that lives only in this test's memory.

const TOKEN = "test-token";
const sql = (name: string) => readFileSync(`command-center/${name}.sql`, "utf8");
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

async function database(tables: string) {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key, email text);
    insert into auth.users values ('${id(1)}', 'one@example.com'), ('${id(2)}', 'two@example.com'), ('${id(3)}', 'Me@example.com'), ('${id(4)}', 'four@example.com');
    ${tables}`);
  await db.exec(sql("shared"));
  await db.query("insert into command_center.settings (token_sha256, ignored_emails) values ($1, $2)", [createHash("sha256").update(TOKEN).digest("hex"), ["me@example.com"]]);
  return db;
}
const totals = async (db: PGlite) => (await db.query<{ t: ProductTotals[] }>("select public.command_center_totals($1) as t", [TOKEN])).rows[0].t;

describe("Wishfora and ViewportKit database", () => {
  let db: PGlite;
  const call = async (fn: string, ...args: unknown[]) => {
    const slots = ["$1", ...args.map((_, i) => `$${i + 2}`)].join(", ");
    return (await db.query<{ t: unknown }>(`select public.command_center_${fn}(${slots}) as t`, [TOKEN, ...args])).rows[0].t;
  };

  beforeAll(async () => {
    db = await database(`
      create table public.kv_store_e59e68a9 (key text primary key, value jsonb);
      create table public.kv_store_c29348ec (key text primary key, value jsonb);
      create table public.capture_usage_hourly (user_id text, hour_key text, count int, updated_at timestamptz, primary key (user_id, hour_key));
      create table public.billing_entitlements (user_id text, transaction_id text);
      create table public.wishfora_insight_events (visitor text, occurred_at timestamptz, name text, surface text, source text);`);
    const cards = [
      { ownerUserId: id(1), createdAt: ago(40), updatedAt: ago(2), shareId: "a" },
      { ownerUserId: id(1), createdAt: ago(3), updatedAt: ago(3), shareId: "b" },
      { ownerUserId: id(2), createdAt: ago(20), updatedAt: ago(20) },
      { ownerUserId: id(3), createdAt: ago(5), updatedAt: ago(1), shareId: "mine" },
      { createdAt: ago(3), updatedAt: ago(3), shareId: "guest" },
      { ownerUserId: id(9), createdAt: "not a date", shareId: "broken" },
    ];
    await db.query("insert into public.kv_store_e59e68a9 values ('cards-registry', $1)", [JSON.stringify(cards)]);
    await db.query("insert into public.billing_entitlements values ($1, 'txn'), ($2, null)", [id(1), id(2)]);
    await db.exec("insert into public.wishfora_insight_events values ('v1', now(), 'page_view', 'web', ''), ('v1', now(), 'page_view', 'web', ''), ('v2', now(), 'page_view', 'web', 'google.com'), ('v3', now(), 'card_sent', 'web', '')");
    await db.query("insert into public.capture_usage_hourly values ($1, 'a', 5, $3), ($1, 'b', 2, $4), ('anon:x', 'day:1', 4, $4), ($2, 'a', 9, $4)", [id(4), id(3), ago(10), ago(1)]);
    await db.query("insert into public.kv_store_c29348ec values ($1, $2), ($3, $4)", [
      `project:${id(2)}:p`,
      JSON.stringify({ owner: id(2), createdAt: ago(9), updatedAt: ago(9) }),
      `subscription:${id(4)}`,
      JSON.stringify(JSON.stringify({ paddleSubscriptionId: "sub" })),
    ]);
    await db.exec(sql("wishfora-viewportkit"));
  });

  test("counts Wishfora without the owner's own cards", async () => {
    const [wishfora] = await totals(db);
    expect(wishfora).toMatchObject({ product: "Wishfora", people: 2, used: 1, returned: 1, paid: 1, active7: 1, active30: 2 });
    expect(wishfora.uses.map((day) => day.count)).toEqual([1, 2]);
    expect(wishfora.joined.map((day) => day.date)).toEqual([ago(40).slice(0, 10), ago(20).slice(0, 10)]);
  });

  test("counts a visitor once a day, and where visitors came from", async () => {
    const [wishfora, viewportkit] = await totals(db);
    expect(wishfora.visitors?.map((day) => day.count)).toEqual([2]);
    expect(wishfora.sources.map((row) => row.name).sort()).toEqual(["Direct", "google.com"]);
    expect(viewportkit.visitors).toBeNull();
    expect(viewportkit.sources).toEqual([]);
  });

  test("counts screenshots taken without an account as use, not as people", async () => {
    const [, viewportkit] = await totals(db);
    expect(viewportkit).toMatchObject({ people: 2, used: 1, returned: 1, paid: 1 });
    expect(viewportkit.uses.map((day) => day.count)).toEqual([5, 6]);
  });

  test("sends no id or email out", async () => {
    expect(JSON.stringify(await totals(db))).not.toMatch(/example\.com|00000000-0000/);
  });

  test("refuses a wrong or missing token everywhere", async () => {
    const calls = ["load($1)", "totals($1)", "save_source($1, 'bill', '{}')", "save_readings($1, '[]')", "set_done($1, 'x', true)", "add_note($1, 'x', 'x', 'All', null)", "remove_note($1, 'x')"];
    for (const name of calls) {
      await expect(db.query(`select public.command_center_${name}`, ["wrong"])).rejects.toThrow("token is wrong");
      await expect(db.query(`select public.command_center_${name}`, [null])).rejects.toThrow("token is wrong");
    }
  });

  test("lets the public role call the functions but not read the tables", async () => {
    await db.exec("set role anon");
    await expect(totals(db)).resolves.toHaveLength(2);
    await expect(db.query("select * from command_center.settings")).rejects.toThrow("permission denied");
    await expect(db.query("select command_center.wishfora_totals()")).rejects.toThrow("permission denied");
    await db.exec("set role authenticated");
    await expect(totals(db)).rejects.toThrow("permission denied");
    await db.exec("reset role");
  });

  test("saves and loads what the dashboard keeps", async () => {
    const record = { data: { days: [] }, okAt: ago(0), triedAt: ago(0), error: null };
    const reading = { date: "2099-01-01", product: "PromptVar", metric: "paid", value: 3 };
    await call("save_source", "email", JSON.stringify({ ...record, error: "old" }));
    await call("save_source", "email", JSON.stringify(record));
    await call("save_readings", JSON.stringify([{ ...reading, value: 1 }]));
    await call("save_readings", JSON.stringify([reading]));
    await call("add_note", "n1", "Call back", "All", "2099-02-01");
    await call("set_done", "note:n1", true);
    expect(await call("load")).toEqual({ sources: { email: record }, notes: [{ id: "n1", title: "Call back", product: "All", date: "2099-02-01" }], done: ["note:n1"], readings: [reading] });
    await call("remove_note", "n1");
    expect(await call("load")).toMatchObject({ notes: [], done: [] });
  });

  test("can be run twice, and taken out without touching product data", async () => {
    await db.exec(sql("shared"));
    await db.exec(sql("wishfora-viewportkit"));
    expect(await totals(db)).toHaveLength(2);
    await db.exec(sql("remove"));
    await expect(totals(db)).rejects.toThrow("does not exist");
    expect((await db.query("select * from public.kv_store_e59e68a9")).rows).toHaveLength(1);
  });
});

test("PromptVar database", async () => {
  const db = await database("create table public.kv_store_58f0b410 (key text primary key, value jsonb);");
  const add = (key: string, value: unknown) => db.query("insert into public.kv_store_58f0b410 values ($1, $2)", [key, JSON.stringify(value)]);
  const person = (n: number, more: object) => add(`user:${id(n)}`, { id: id(n), createdAt: ago(30), ...more });
  await person(1, { lastLoginAt: ago(1) });
  await add(`user:${id(2)}`, JSON.stringify({ id: id(2), createdAt: ago(10) }));
  await person(3, { lastLoginAt: ago(1) });
  await person(4, { role: "admin" });
  await person(5, { status: "deleted" });
  await add(`user:${id(1)}:workspaces`, ["w"]);
  const runs = [[1, 2], [1, 2], [3, 1], [4, 1]];
  for (const [i, [n, days]] of runs.entries()) await add(`execution:timeline:${id(n)}:${ago(days)}:run-${i}`, "run");
  await add(`invoice:${id(1)}:a`, { status: "paid" });
  await add(`invoice:${id(2)}:b`, { status: "draft" });
  await db.exec(sql("promptvar"));

  const [promptvar, ...rest] = await totals(db);
  expect(rest).toEqual([]);
  expect(promptvar).toMatchObject({ product: "PromptVar", people: 2, used: 1, returned: 1, paid: 1, active7: 1, visitors: null });
  expect(promptvar.uses).toEqual([{ date: ago(2).slice(0, 10), count: 2 }]);
  await expect(db.query("select public.command_center_totals('wrong')")).rejects.toThrow("token is wrong");
});
