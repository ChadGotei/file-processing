import { AppError } from "../errors/AppError";
import { updateUserName, uploadUserAvatar } from "../services/user.service";
import { asyncHandler } from "../utils/asyncHandler";

export const updateName = asyncHandler(async (req, res) => {
    const user = await updateUserName(
        req.user!.id,
        req.body.name
    );

    res.status(200).json({
        message: "Name updated successfully",
        data: user
    });
});


export const uploadAvatar = asyncHandler(async (req, res) => {
    const file = req.file!;

    if (!file) {
        throw new AppError("Please upload an image", 400);
    }

    await uploadUserAvatar(req.user!.id, file);

    res.status(200).json({
        message: "Profile picture updated successfully"
    });
})