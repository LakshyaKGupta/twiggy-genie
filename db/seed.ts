import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { z } from "zod";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL before seeding");
const { sql } = await import("./client");

// Phase 0 reviewed every name in these exact JSON files. A new catalogue
// needs another review before its labels may enter the model-visible tables.
async function reviewedFile(name: string, checksum: string): Promise<unknown> {
  const file = await readFile(new URL(`../data/${name}.json`, import.meta.url));
  if (createHash("sha256").update(file).digest("hex") !== checksum)
    throw new Error(`Unreviewed ${name} dataset: inspect the names before importing`);
  return JSON.parse(file.toString("utf8"));
}

const restaurant = z.object({
  id: z.string().regex(/^R\d{3}$/), name: z.string(), city: z.string(), cuisine: z.string(),
  lat: z.number(), lng: z.number(), rating: z.number(), open_hours: z.string(),
  is_open: z.boolean(), price_band: z.number().int(),
});
const dish = z.object({
  id: z.string().regex(/^D\d{4}$/), restaurant_id: z.string(), name: z.string(),
  veg_type: z.enum(["veg", "egg", "nonveg"]), jain_friendly: z.boolean(), spice_level: z.number().int().min(0).max(5),
  allergens: z.array(z.enum(["dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"])),
  price: z.number().int().nonnegative(), prep_minutes: z.number().int(), rating: z.number(),
});
try {
  const restaurants = z.array(restaurant).length(120).parse(
    await reviewedFile("restaurants", "4b5456c2fc5d90e8f641a93bf0ed376503597e3eab25f3b7b5b1142235eaed08"));
  const dishes = z.array(dish).length(3000).parse(
    await reviewedFile("dishes", "c83e1dea36bc499cc46e5b01205694a7c3315d16720ab6caea08b3ed15b15c23"))
    .map(({ price, ...item }) => ({ ...item, price_paise: price * 100 }));
  const migrations = ["001_initial.sql", "002_cart_diet.sql"];
  await sql.begin(async tx => {
    await tx`select pg_advisory_xact_lock(82457001)`;
    await tx`create table if not exists schema_migrations (version integer primary key, checksum text not null)`;
    for (const [index, name] of migrations.entries()) {
      const version = index + 1;
      const migration = await readFile(new URL("./migrations/" + name, import.meta.url), "utf8");
      const digest = createHash("sha256").update(migration).digest("hex");
      const [previous] = await tx`select checksum from schema_migrations where version = ${version}`;
      if (!previous) {
        await tx.unsafe(migration).simple();
        await tx`insert into schema_migrations values (${version}, ${digest})`;
      } else if (previous.checksum !== digest) {
        throw new Error("Applied migration changed: " + name);
      }
    }
    await tx`insert into restaurants select * from jsonb_populate_recordset(null::restaurants, ${JSON.stringify(restaurants)}::jsonb)
      on conflict (id) do nothing`;
    await tx`insert into dishes select * from jsonb_populate_recordset(null::dishes, ${JSON.stringify(dishes)}::jsonb)
      on conflict (id) do nothing`;
    const [counts] = await tx`select (select count(*)::int from restaurants) as restaurants,
      (select count(*)::int from dishes) as dishes, (select count(distinct city)::int from restaurants) as cities`;
    if (counts.restaurants !== 120 || counts.dishes !== 3000 || counts.cities !== 6)
      throw new Error("Catalogue counts do not match dataset v1");
  });
  console.log("Verified catalogue totals: 120 restaurants, 3000 dishes, 6 cities.");
} finally {
  await sql.end();
}
