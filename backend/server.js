require("./load-env");
const express = require("express");
const cors = require("cors");
const db = require("./db");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const mapAssetRow = (row) => ({
  ...row,
  last_updated: row.last_updated ? new Date(row.last_updated).toISOString() : null,
});

const SCHEMA_MISSING_MESSAGE =
  "Table public.assets is missing. In Supabase: SQL Editor → paste backend/supabase.sql → Run. Or set DATABASE_URL and run npm run db:migrate from backend.";

function respondSupabaseError(res, error, fallbackMessage) {
  if (error && error.code === "PGRST205") {
    return res.status(503).json({ message: SCHEMA_MISSING_MESSAGE, code: error.code });
  }
  return res.status(500).json({ message: fallbackMessage });
}

app.get("/api/health", async (_req, res) => {
  try {
    const { error } = await db.from("assets").select("id").limit(1);
    if (error) {
      if (error.code === "PGRST205") {
        return res.status(503).json({
          status: "schema_missing",
          message: SCHEMA_MISSING_MESSAGE,
          code: error.code,
        });
      }
      return res.status(500).json({
        status: "error",
        message: error.message,
        code: error.code,
      });
    }
    return res.json({ status: "ok", supabase: "connected" });
  } catch (error) {
    return res.status(500).json({ message: "Database connection failed." });
  }
});

app.get("/api/dashboard/stats", async (_req, res) => {
  try {
    const { data: allAssets, error: allAssetsError } = await db
      .from("assets")
      .select("id, status, category");
    if (allAssetsError) {
      throw allAssetsError;
    }

    const { data: recentRows, error: recentRowsError } = await db
      .from("assets")
      .select("*")
      .order("last_updated", { ascending: false })
      .limit(5);
    if (recentRowsError) {
      throw recentRowsError;
    }

    const statusCounts = {
      Total: allAssets.length,
      Available: 0,
      Deployed: 0,
      Maintenance: 0,
    };

    const categoryCounts = {};

    allAssets.forEach((row) => {
      if (statusCounts[row.status] !== undefined) {
        statusCounts[row.status] += 1;
      }

      if (row.category) {
        categoryCounts[row.category] = (categoryCounts[row.category] || 0) + 1;
      }
    });

    res.json({
      statusCounts,
      categoryBreakdown: Object.entries(categoryCounts).map(([category, count]) => ({
        category,
        count,
      })),
      recentItems: recentRows.map(mapAssetRow),
    });
  } catch (error) {
    return respondSupabaseError(res, error, "Failed to fetch dashboard stats.");
  }
});

app.get("/api/assets", async (req, res) => {
  try {
    const { search = "" } = req.query;
    let query = db.from("assets").select("*").order("last_updated", { ascending: false });
    if (search) {
      query = query.or(`name.ilike.%${search}%,asset_tag.ilike.%${search}%`);
    }
    const { data: rows, error } = await query;
    if (error) {
      throw error;
    }
    res.json(rows.map(mapAssetRow));
  } catch (error) {
    return respondSupabaseError(res, error, "Failed to fetch assets.");
  }
});

app.get("/api/assets/:id", async (req, res) => {
  try {
    const { data: row, error } = await db
      .from("assets")
      .select("*")
      .eq("id", req.params.id)
      .maybeSingle();
    if (error) {
      throw error;
    }
    if (!row) {
      return res.status(404).json({ message: "Asset not found." });
    }
    return res.json(mapAssetRow(row));
  } catch (error) {
    return respondSupabaseError(res, error, "Failed to fetch asset.");
  }
});

app.post("/api/assets", async (req, res) => {
  try {
    const {
      asset_tag,
      name,
      category,
      serial_number,
      status,
      assigned_to = "",
    } = req.body;

    if (!asset_tag || !name || !category || !serial_number || !status) {
      return res.status(400).json({ message: "Missing required fields." });
    }

    const { data: row, error } = await db
      .from("assets")
      .insert({ asset_tag, name, category, serial_number, status, assigned_to })
      .select("*")
      .single();
    if (error) {
      throw error;
    }
    return res.status(201).json(mapAssetRow(row));
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ message: "Asset tag already exists." });
    }
    return respondSupabaseError(res, error, "Failed to create asset.");
  }
});

app.put("/api/assets/:id", async (req, res) => {
  try {
    const {
      asset_tag,
      name,
      category,
      serial_number,
      status,
      assigned_to = "",
    } = req.body;

    if (!asset_tag || !name || !category || !serial_number || !status) {
      return res.status(400).json({ message: "Missing required fields." });
    }

    const { data: row, error } = await db
      .from("assets")
      .update({ asset_tag, name, category, serial_number, status, assigned_to })
      .eq("id", req.params.id)
      .select("*")
      .maybeSingle();
    if (error) {
      throw error;
    }
    if (!row) {
      return res.status(404).json({ message: "Asset not found." });
    }
    return res.json(mapAssetRow(row));
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ message: "Asset tag already exists." });
    }
    return respondSupabaseError(res, error, "Failed to update asset.");
  }
});

app.delete("/api/assets/:id", async (req, res) => {
  try {
    const { data: row, error } = await db
      .from("assets")
      .delete()
      .eq("id", req.params.id)
      .select("id")
      .maybeSingle();
    if (error) {
      throw error;
    }
    if (!row) {
      return res.status(404).json({ message: "Asset not found." });
    }
    return res.status(204).send();
  } catch (error) {
    return respondSupabaseError(res, error, "Failed to delete asset.");
  }
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Backend running on http://localhost:${PORT}`);
});
