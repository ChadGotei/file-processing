import { and, eq, isNull } from "drizzle-orm"
import { db } from "../db"
import { users } from "../db/schema"
import { AppError } from "../errors/AppError";
import sharp, { fit } from "sharp";
import { deleteFromDrive, uploadToDriveViaBuffer } from "./googleDrive.services";
import { env } from "../config/env";

export const updateUserName = async (
    userId: number,
    name: string
) => {
    const [user] = await db
        .update(users)
        .set({ name })
        .where(eq(users.id, userId))
        .returning({
            id: users.id,
            name: users.name
        });

    if (!user) throw new AppError("User not found", 404);

    return user;
}


export const uploadUserAvatar = async (
    userId: number,
    file: Express.Multer.File
) => {
    const avatarFolderId = env.drive_avatar_folder_id;
    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.mimetype)) {
        throw new AppError("Unsupported image type", 400);
    }

    const [user] = await db
        .select({
            avatarDriveId: users.driveAvatarId
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

    if (!user) throw new AppError("User not found", 404);

    // conveting file to 256 * 256 using sharp
    const buffer = await sharp(file.buffer, {
        limitInputPixels: 25_000_000
    })
        .rotate()
        .resize(256, 256, { fit: "cover" })
        .webp({ quality: 80 })
        .toBuffer()
        .catch(() => {
            throw new AppError("Invalid image", 400);
        });

    const uploadedFile = await uploadToDriveViaBuffer(
        buffer,
        `avatar-${userId}.webp`,
        "image/webp",
        avatarFolderId
    );

    if (!uploadedFile.id) {
        throw new AppError("Avatar upload failed", 500);
    }

    const oldAvatar = user.avatarDriveId;
    const newAvatar = uploadedFile.id;

    const [updated] = await db
        .update(users)
        .set({ driveAvatarId: newAvatar })
        .where(
            and(
                eq(users.id, userId),
                oldAvatar === null
                    ? isNull(users.driveAvatarId)
                    : eq(users.driveAvatarId, oldAvatar)
            )
        )
        .returning({ id: users.id });

    if (!updated) {
        await deleteFromDrive(newAvatar).catch(console.error);
        throw new AppError("Avatar changed. Please retry", 409);
    }

    if (oldAvatar) {
        await deleteFromDrive(oldAvatar).catch(console.error);
    }
}