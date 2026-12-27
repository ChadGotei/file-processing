import { Router } from "express";
import { protectedRoute } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { userSchema } from "../schemas/user.schema";
import { updateName, uploadAvatar } from "../controllers/user.controller";
import { upload } from "../middlewares/upload.middleware";

const router = Router();

router.post(
    "/avatar",
    protectedRoute,
    upload.single("avatar"),
    uploadAvatar
);

router.patch(
    "/name",
    protectedRoute,
    validate(userSchema.updateNameSchema),
    updateName
);

export default router;