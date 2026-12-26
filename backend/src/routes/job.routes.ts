import { Router } from "express";
import { protectedRoute } from "../middlewares/auth.middleware";
import { getCompressionStatus } from "../controllers/job.controller";

const router = Router();

router.get("/compression/:jobId", protectedRoute, getCompressionStatus);

export default router;