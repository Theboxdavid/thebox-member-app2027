import { Router } from "express";
import { db, sessionsTable, announcementsTable, attendanceTable } from "@workspace/db";
import { desc } from "drizzle-orm";
import { count } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const [sessionCount] = await db.select({ count: count() }).from(sessionsTable);
    const [announcementCount] = await db.select({ count: count() }).from(announcementsTable);
    const [attendanceCount] = await db.select({ count: count() }).from(attendanceTable);

    const recentSessions = await db.select().from(sessionsTable).orderBy(desc(sessionsTable.date)).limit(4);
    const recentAnnouncements = await db.select().from(announcementsTable).orderBy(desc(announcementsTable.isPinned), desc(announcementsTable.createdAt)).limit(3);

    res.json({
      totalSessions: Number(sessionCount?.count ?? 0),
      totalAnnouncements: Number(announcementCount?.count ?? 0),
      totalAttendance: Number(attendanceCount?.count ?? 0),
      recentSessions,
      recentAnnouncements,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch dashboard");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
