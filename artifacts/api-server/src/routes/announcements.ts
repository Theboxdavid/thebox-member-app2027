import { Router } from "express";
import { db, announcementsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { GetAnnouncementParams, CreateAnnouncementBody } from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const announcements = await db.select().from(announcementsTable).orderBy(desc(announcementsTable.isPinned), desc(announcementsTable.createdAt));
    res.json(announcements);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch announcements");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const parsed = CreateAnnouncementBody.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request body" });
    }
    const [announcement] = await db.insert(announcementsTable).values({
      title: parsed.data.title,
      content: parsed.data.content,
      isPinned: parsed.data.isPinned ?? false,
    }).returning();
    res.status(201).json(announcement);
  } catch (err) {
    req.log.error({ err }, "Failed to create announcement");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const parsed = GetAnnouncementParams.safeParse({ id: Number(req.params.id) });
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid announcement ID" });
    }
    const [announcement] = await db.select().from(announcementsTable).where(eq(announcementsTable.id, parsed.data.id));
    if (!announcement) {
      return res.status(404).json({ error: "Announcement not found" });
    }
    res.json(announcement);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch announcement");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
