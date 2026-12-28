import { pipeline } from "node:stream/promises";
import { AppError } from "../errors/AppError";
import { changeUserPassword, getUserAvatar, getUserStorage, removeUserAvatar, updateUserName, uploadUserAvatar } from "../services/user.service";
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


export const getAvatar = asyncHandler(async (req, res) => {
    const response = await getUserAvatar(req.user!.id);

    res.setHeader("Content-Type", "image/webp");
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "private, no-store");

    await pipeline(response.data, res);
});


export const changePassword = asyncHandler(async (req, res) => {
    const response = await changeUserPassword(
        req.body.id!, 
        req.body.oldPassword,
        req.body.newPassword
    );

    return res.status(200).json({
        message: "User password changed succesfully"
    })
});


export const removeAvatar = asyncHandler(async (req, res) => {
    await removeUserAvatar(req.user!.id);

    res.status(200).json({
        message: "Profile picture removed successfully"
    });
});

export const getStorage = asyncHandler(async (req, res) => {
    const response = await getUserStorage(req.user.id!);

    res.status(200).json({
        message: "Storage fetched succesfully",
        data: response
    })
})