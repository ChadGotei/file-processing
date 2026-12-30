import { Router } from "express";

import authRoutes from "./auth.routes";
import fileRoutes from "./files.routes";
import jobRoutes from "./job.routes";
import userRoutes from "./user.routes";
import folderRoutes from "./folder.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/file", fileRoutes);
router.use("/jobs", jobRoutes);
router.use("/user", userRoutes);
router.use("/folder", folderRoutes);

export default router;