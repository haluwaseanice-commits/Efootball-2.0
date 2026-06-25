import { Router, type IRouter } from "express";
import healthRouter from "./health";
import { leaguesRouter } from "./leagues";
import { playersRouter } from "./players";
import { fixturesRouter } from "./fixtures";
import { disputesRouter } from "./disputes";
import { paymentsRouter } from "./payments";
import { leaderboardRouter } from "./leaderboard";
import { adminRouter } from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/leagues", leaguesRouter);
router.use("/players", playersRouter);
router.use("/fixtures", fixturesRouter);
router.use("/disputes", disputesRouter);
router.use("/payments", paymentsRouter);
router.use("/leaderboard", leaderboardRouter);
router.use("/admin", adminRouter);

export default router;
