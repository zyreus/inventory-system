const path = require("path");
const fs = require("fs");

require("./load-env");

function exitLater(code) {
  setTimeout(() => process.exit(code), 150);
}

/**
 * DATABASE_URL if set; otherwise build direct Postgres URI from SUPABASE_URL + SUPABASE_DB_PASSWORD
 * (same credentials as Supabase Dashboard → Settings → Database → Database password).
 */
function resolveDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const password = process.env.SUPABASE_DB_PASSWORD || process.env.DATABASE_PASSWORD;

  if (!supabaseUrl || password === undefined || password === "") {
    return null;
  }

  let hostname;
  try {
    hostname = new URL(supabaseUrl).hostname;
  } catch {
    return null;
  }

  const m = hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
  if (!m) {
    return null;
  }
  const projectRef = m[1];
  const user = encodeURIComponent(process.env.SUPABASE_DB_USER || "postgres");
  const pass = encodeURIComponent(password);

  return `postgresql://${user}:${pass}@db.${projectRef}.supabase.co:5432/postgres`;
}

async function main() {
  const databaseUrl = resolveDatabaseUrl();
  if (!databaseUrl) {
    console.error(
      "Missing database connection for migrate. Add one of these to backend/.env:\n" +
        "  • DATABASE_URL=<full URI from Supabase → Database → Connection string → URI>\n" +
        "  • SUPABASE_DB_PASSWORD=<your database password>  (uses SUPABASE_URL you already have)\n" +
        "\nOr run backend/supabase.sql in the Supabase SQL Editor (no password needed in .env)."
    );
    exitLater(1);
    return;
  }

  const { default: postgres } = await import("postgres");

  const sqlFile = path.join(__dirname, "supabase.sql");
  if (!fs.existsSync(sqlFile)) {
    console.error(`Missing ${sqlFile}`);
    exitLater(1);
    return;
  }

  const isLocal = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");

  const sql = postgres(databaseUrl, {
    max: 1,
    ssl: isLocal ? false : "require",
    prepare: false,
  });

  try {
    await sql.unsafe(fs.readFileSync(sqlFile, "utf8"));
    console.log("Applied backend/supabase.sql successfully.");
  } finally {
    await sql.end({ timeout: 10 });
  }
}

main()
  .then(() => exitLater(0))
  .catch((err) => {
    console.error(err.message || err);
    exitLater(1);
  });
