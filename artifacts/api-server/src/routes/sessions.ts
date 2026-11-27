import { Router } from "express";
import { db, sessionsTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { GetSessionParams } from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const sessions = await db.select().from(sessionsTable).orderBy(asc(sessionsTable.sessionNumber));
    res.json(sessions);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch sessions");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const parsed = GetSessionParams.safeParse({ id: Number(req.params.id) });
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid session ID" });
    }
    const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, parsed.data.id));
    if (!session) {
      return res.status(404).json({ error: "Session not found" });
    }
    res.json(session);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch session");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
