require("./load-env");
const { createClient } = require("@supabase/supabase-js");

/** Avoid Windows libuv crash: process.exit while HTTP handles are closing (UV_HANDLE_CLOSING). */
function exitLater(code) {
  setTimeout(() => process.exit(code), 150);
}

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in backend/.env");
    exitLater(1);
    return;
  }

  const db = createClient(url, key, { auth: { persistSession: false } });

  const { error } = await db.from("assets").select("id").limit(1);

  if (error) {
    console.error("Supabase error:", error.code || "", error.message);
    if (error.code === "PGRST205") {
      console.error(
        "\nTable public.assets is missing. Fix:\n  • Supabase → SQL Editor → run backend/supabase.sql\n  • Or set DATABASE_URL in backend/.env and run: npm run db:migrate"
      );
    }
    exitLater(1);
    return;
  }

  console.log("OK: Supabase API reachable and public.assets exists.");
  exitLater(0);
}

main().catch((err) => {
  console.error(err.message || err);
  exitLater(1);
});
