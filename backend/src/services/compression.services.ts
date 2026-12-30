import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { files } from "../db/schema";
import { AppError } from "../errors/AppError";
import { downloadFromDrive, uploadToDriveViaBuffer } from "./googleDrive.services";
import { getSingleUserFile } from "./file.services";
import sharp from "sharp";
import { streamToBuffer } from "../utils/streamToBuffer";
import { parse } from "node:path";

type imageFormats = "jpeg" | "png" | "webp";
const mimeToFormat: Record<string, imageFormats> = {
    "image/jpeg": "jpeg",
    "image/png": "png",
    "image/webp": "webp",
};

//? image processing
export const compressImage = async (
    buffer: Buffer,
    quality: number,
    outputFormat: imageFormats
): Promise<Buffer> => {

    switch (outputFormat) {

        case "jpeg":
            return sharp(buffer)
                .jpeg({ quality })
                .toBuffer();

        case "png":
            return sharp(buffer)
                .png({ quality })
                .toBuffer();

        case "webp":
            return sharp(buffer)
                .webp({ quality })
                .toBuffer();

        default:
            throw new AppError("Unsupported image type", 400);
        // return sharp(buffer).
    }
};

export const compressSingleFile = async (
    fileId: number,
    userId: number,
    quality: number,
    format: imageFormats | undefined,
    onProgress?: (progress: number) => Promise<void>
) => {

    const file = await getSingleUserFile(userId, fileId);
    await onProgress?.(10);

    if (!file.mimeType.startsWith("image")) {
        throw new AppError(
            "This functionality is only for images",
            400
        );
    }

    await onProgress?.(15);
    // to change the type of the file -> png to webp etc
    const outputFormat = format ?? mimeToFormat[file.mimeType];
    const outputMimeType = `image/${outputFormat}`;

    const downloadedFile = await downloadFromDrive(file.driveFileId);
    await onProgress?.(30);

    const buffer = await streamToBuffer(downloadedFile.data);
    await onProgress?.(45);

    // main thingy
    const compressedBuffer = await compressImage(
        buffer,
        quality,
        outputFormat
    );
    await onProgress?.(70);

    const { name } = parse(file.filename);

    const filename = await getAvailableFilename(
        userId,
        `${name}-compressed`,
        file.folderId
    );

    const driveUploadedFile = await uploadToDriveViaBuffer(
        compressedBuffer,
        filename,   
        file.mimeType
    );
    await onProgress?.(90);

    if (!driveUploadedFile.id || !driveUploadedFile.size) {
        throw new AppError("Failed to upload compressed file", 500);
    }

    const [newCompressedFile] = await db
        .insert(files)
        .values({
            ownerId: userId,
            driveFileId: driveUploadedFile.id,
            // filename: file.filename,
            filename,
            folderId: file.folderId,
            mimeType: outputMimeType,
            size: Number(driveUploadedFile.size),
        })
        .returning();

    await onProgress?.(100);

    return newCompressedFile;
};


const getAvailableFilename = async (
    userId: number,
    name: string,
    folderId: number | null
) => {
    let filename = name;
    let count = 1;

    while (true) {
        const [existing] = await db
            .select({ id: files.id })
            .from(files)
            .where(
                and(
                    eq(files.ownerId, userId),
                    folderId === null ? isNull(files.folderId) : eq(files.folderId, folderId),
                    eq(files.filename, filename)
                )
            )
            .limit(1);

        if (!existing) return filename;

        filename = `${name} (${count++})`;
    }
};
