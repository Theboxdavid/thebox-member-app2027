import { Router } from "express";
import { db, attendanceTable, sessionsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { CheckInBody } from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const records = await db.select().from(attendanceTable).orderBy(desc(attendanceTable.attendedAt));
    res.json(records);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch attendance");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const parsed = CheckInBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request body" });
    }
    const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, parsed.data.sessionId));
    if (!session) {
      return res.status(404).json({ error: "Session not found" });
    }
    const [record] = await db.insert(attendanceTable).values({
      sessionId: parsed.data.sessionId,
      sessionTitle: session.title,
    }).returning();
    res.status(201).json(record);
  } catch (err) {
    req.log.error({ err }, "Failed to check in");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
