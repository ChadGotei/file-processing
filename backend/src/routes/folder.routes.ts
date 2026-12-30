import { Router } from "express";
import { protectedRoute } from "../middlewares/auth.middleware";
import { createFolder, deleteFolder, getBreadcrumbs, getContents, moveFile, renameFolder } from "../controllers/folder.controller";
import { validate } from "../middlewares/validate.middleware";
import { createFolderSchema, moveFileSchema } from "../schemas/folder.schema";

const router = Router();

router.post(
    "/",
    protectedRoute,
    validate(createFolderSchema),
    createFolder
);

router.post("/:fileId/move", protectedRoute, validate(moveFileSchema), moveFile);

router.patch("/rename/:folderId", protectedRoute, renameFolder);
router.delete("/:folderId", protectedRoute, deleteFolder);

// get root - both files and folders
router.get("/contents", protectedRoute, getContents);   
// inside a specific folder
router.get("/:folderId/contents", protectedRoute, getContents);

router.post("/:folderId/breadcrumbs", protectedRoute, getBreadcrumbs);

export default router;