import { SQL } from "bun";

const meta = new URL("../migrations/meta/", import.meta.url);

export function missingObjects(tables, actual) {
  const missing = [];
  const types = {
    serial: "integer",
    bigserial: "bigint",
    timestamp: "timestamp without time zone",
  };
  for (const table of Object.values(tables)) {
    const { name } = table;
    if (!actual.has(`table ${name}`)) {
      missing.push(`table ${name}`);
      continue;
    }
    const requireObject = (key) => {
      if (!actual.has(key)) missing.push(key);
    };
    for (const column of Object.values(table.columns)) {
      requireObject(`column ${name}.${column.name} ${types[column.type] ?? column.type}`);
    }
    for (const index of Object.values(table.indexes)) {
      requireObject(`index ${name}.${index.name} ${index.isUnique}`);
    }
    for (const group of [table.foreignKeys, table.checkConstraints, table.uniqueConstraints]) {
      for (const key of Object.keys(group)) requireObject(`constraint ${name}.${key}`);
    }
    if (
      Object.keys(table.compositePrimaryKeys).length ||
      Object.values(table.columns).some((c) => c.primaryKey)
    ) {
      requireObject(`primary key ${name}`);
    }
  }
  if (!actual.has("trigger match_deadlines.match_deadlines_notify"))
    missing.push("trigger match_deadlines.match_deadlines_notify");
  return missing;
}

async function verify() {
  const url = process.env.DATABASE_URL;
  if (!url?.match(/^postgres(ql)?:\/\//)) throw new Error("Missing PostgreSQL DATABASE_URL");
  const journal = await Bun.file(new URL("_journal.json", meta)).json();
  const version = journal.entries.at(-1).tag.split("_")[0];
  const { tables } = await Bun.file(new URL(`${version}_snapshot.json`, meta)).json();
  const db = new SQL(url, { prepare: false, connectionTimeout: 10 });
  try {
    const rows = await db`
      with tables as (
        select oid, relname as t from pg_class
        where relnamespace = 'public'::regnamespace and relkind in ('r','p')
      )
      select 'table ' || t as object from tables
      union all select 'column ' || t || '.' || attname || ' ' || format_type(atttypid, atttypmod)
        from tables join pg_attribute a on a.attrelid = tables.oid where attnum > 0 and not attisdropped
      union all select 'index ' || t || '.' || i.relname || ' ' || indisunique::text
        from tables join pg_index on indrelid = tables.oid join pg_class i on i.oid = indexrelid where indisvalid
      union all select 'constraint ' || t || '.' || conname
        from tables join pg_constraint on conrelid = tables.oid where convalidated
      union all select 'primary key ' || t
        from tables join pg_constraint on conrelid = tables.oid where contype = 'p'
      union all select 'trigger ' || t || '.' || tgname
        from tables join pg_trigger on tgrelid = tables.oid where tgenabled in ('O','A')
    `;
    const missing = missingObjects(tables, new Set(rows.map((row) => row.object)));
    if (missing.length) {
      throw new Error(
        `Schema mismatch at migration ${version}. Apply pending migrations before deploying. Missing or incompatible:\n${missing.join("\n")}`,
      );
    }
    console.log(`Verified ${Object.keys(tables).length} tables against migration ${version}`);
  } finally {
    await db.close();
  }
}

if (import.meta.main) await verify();
