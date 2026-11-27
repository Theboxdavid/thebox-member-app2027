import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sessionsRouter from "./sessions";
import announcementsRouter from "./announcements";
import attendanceRouter from "./attendance";
import passesRouter from "./passes";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/dashboard", dashboardRouter);
router.use("/sessions", sessionsRouter);
router.use("/announcements", announcementsRouter);
router.use("/attendance", attendanceRouter);
router.use("/passes", passesRouter);

export default router;
