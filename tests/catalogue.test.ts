import { existsSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import type postgres from "postgres";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
let sql: ReturnType<typeof postgres>;

beforeAll(async () => {
  if (!process.env.DATABASE_URL) throw new Error("Seed a test DATABASE_URL before testing the catalogue");
  ({ sql } = await import("../db/client"));
});
afterAll(async () => { if (sql) await sql.end(); });

it("retains 25 source dishes per restaurant in all six cities", async () => {
  const rows = await sql`
    select r.id, r.city, count(d.id)::int as dishes
    from restaurants r left join dishes d on d.restaurant_id = r.id
    group by r.id order by r.id`;
  expect(rows).toHaveLength(120);
  expect(new Set(rows.map(row => row.city)).size).toBe(6);
  expect(rows.every(row => row.dishes === 25)).toBe(true);
});

it("imports prices in paise, preserves explicit empty tags, and omits raw descriptions", async () => {
  const [dish] = await sql`select id, allergens, price_paise, veg_type from dishes where id = 'D0001'`;
  expect(dish).toMatchObject({ id: "D0001", allergens: [], price_paise: 34300, veg_type: "veg" });
  const [restaurant] = await sql`select * from restaurants where id = 'R007'`;
  expect(restaurant.name).toBe("Dosa Junction 7");
  expect(restaurant).not.toHaveProperty("description");
});
