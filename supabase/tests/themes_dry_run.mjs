// D-30 — builds a ROLLBACK-ONLY dry run: the themes migration is executed inside themes_live.sql's DO block,
// so the tests run against the new tables and everything (migration included) is undone by the final RAISE.
// usage: node supabase/tests/themes_dry_run.mjs <out.sql>     (write <out.sql> outside the repo)
import fs from "node:fs";

const out = process.argv[2];
if (!out) throw new Error("usage: node supabase/tests/themes_dry_run.mjs <out.sql>");
const dir = new URL("./", import.meta.url);
const migration = fs.readFileSync(new URL("../migrations/20261204000021_themes.sql", dir), "utf8");
const live = fs.readFileSync(new URL("themes_live.sql", dir), "utf8");

if (migration.includes("$mig$")) throw new Error("migration must not contain $mig$");
const marker = "-- @@MIGRATION@@";
if (live.split(marker).length !== 2) throw new Error(`expected exactly one ${marker} in themes_live.sql`);

// a function replacement: a string one would treat "$$" / "$'" in the migration as replace() patterns
fs.writeFileSync(out, live.replace(marker, () => `execute $mig$\n${migration}\n$mig$;`));
console.log(`wrote ${out}`);
