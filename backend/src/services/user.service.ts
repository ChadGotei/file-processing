import bcrypt from "bcryptjs";
import { and, eq, isNull, sql } from "drizzle-orm"
import { db } from "../db"
import { files, users } from "../db/schema"
import { AppError } from "../errors/AppError";
import sharp from "sharp";
import { deleteFromDrive, downloadFromDrive, uploadToDriveViaBuffer } from "./googleDrive.services";
import { env } from "../config/env";
import { rateLimiter } from "../utils/rateLimiter";
import { saltRounds, STORAGE_LIMIT } from "../constants";
import { redis } from "../config/redisClient";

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


export const getUserAvatar = async (
    userId: number
) => {
    const [user] = await db
        .select({ avatar: users.driveAvatarId })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

    if (!user.avatar) {
        throw new AppError("Profile picture not found", 404);
    }

    return await downloadFromDrive(user.avatar);
}


export const changeUserPassword = async (
    userId: number,
    oldPassword: string,
    newPassword: string
) => {
    const key = `rate-limit:change-password:${userId}`;

    await rateLimiter(key, 3, 15 * 60);

    const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

    const isPasswordValid = await bcrypt.compare(
        oldPassword,
        user.password
    );

    if (!isPasswordValid) {
        throw new AppError("The old password is wrong", 404);
    }

    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    const [updated] = await db.update(users)
        .set({ password: hashedPassword })
        .where(
            and(
                eq(users.id, userId),
                eq(users.password, user.password)
            )
        )
        .returning({ id: users.id });

    if (!updated) {
        throw new AppError("Password already changed", 409);
    }

    // generate new token and invalidate the old one

    await redis.del(key).catch(console.error);
}


export const removeUserAvatar = async (
    userId: number
) => {
    const [user] = await db
        .select({ avatarId: users.driveAvatarId })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

    if (!user?.avatarId) {
        throw new AppError("Profile picture not found", 404);
    }

    const [updated] = await db
        .update(users)
        .set({ driveAvatarId: null })
        .where(
            and(
                eq(users.id, userId),
                eq(users.driveAvatarId, user.avatarId)
            )
        )
        .returning({ id: users.id });

    if (!updated) {
        throw new AppError("Avatar changed. Please retry", 409);
    }

    await deleteFromDrive(user.avatarId).catch(console.error);
}

export const getUserStorage = async (userId: number) => {
    const [result] = await db
        .select({
            used: sql<number>`COALESCE(SUM(${files.size}), 0)`
                .mapWith(Number)
        })
        .from(files)
        .where(eq(files.ownerId, userId));

    return {
        used: result.used,
        limit: STORAGE_LIMIT,
        available: Math.max(0, STORAGE_LIMIT - result.used)
    };
};
