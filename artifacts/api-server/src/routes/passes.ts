import { Router } from "express";
import { db, passesTable } from "@workspace/db";
import { desc } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const passes = await db.select().from(passesTable).orderBy(desc(passesTable.purchasedAt));
    const result = passes.map(p => ({
      ...p,
      remainingSessions: p.totalSessions - p.usedSessions,
    }));
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch passes");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
