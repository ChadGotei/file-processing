import { Router } from "express";

import authRoutes from "./auth.routes";
import fileRoutes from "./files.routes";
import jobRoutes from "./job.routes";
import userRoutes from "./user.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/file", fileRoutes);
router.use("/jobs", jobRoutes);
router.use("/user", userRoutes);

export default router;