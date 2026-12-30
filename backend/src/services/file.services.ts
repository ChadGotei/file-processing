import { and, count, desc, eq, ilike, inArray, isNull, or, SQL } from "drizzle-orm";
import { db } from "../db";
import { files, folders } from "../db/schema";
import { AppError } from "../errors/AppError";
import { uploadFileDto } from "../schemas/files.schema";
import { deleteFromDrive, renameFilenameFromDrive, uploadToDrive } from "./googleDrive.services";
import { paginationMetadata } from "../utils/pagination";
import { mimeToType } from "../utils/misc";

export const uploadFileService = async (
    body: uploadFileDto,
    file: Express.Multer.File,
    userId: number,
) => {
    if (body.folderId !== undefined) {
        await validateFolderOwnership(userId, body.folderId);
    }

    const uploadedFile = await uploadToDrive(
        file,
        body.fileName
    );

    console.log(uploadedFile);

    if (
        !uploadedFile.id ||
        !uploadedFile.name ||
        !uploadedFile.mimeType ||
        !uploadedFile.size
    ) {
        throw new AppError(
            "Invalid response from Google Drive",
            500
        );
    }

    const [data] = await db
        .insert(files)
        .values({
            ownerId: userId,
            driveFileId: uploadedFile.id,
            filename: uploadedFile.name,
            folderId: body.folderId ?? null,
            mimeType: uploadedFile.mimeType,
            size: Number(uploadedFile.size),
        }).returning({
            id: files.id,
            userId: files.ownerId,
            driveFileId: files.driveFileId,
            name: files.filename,
            folderId: files.folderId,
            mimeType: files.mimeType,
            size: files.size,
            createdAt: files.createdAt,
        })

    // return uploadedFile;
    return data;
};

//! v important
export const getUserFiles = async (
    userId: number,
    paginatedQuery: paginationMetadata,
    searchQuery: string | null,
    typeQuery: string | null,
    folderQuery?: number | "root"
) => {
    const { offset, limit } = paginatedQuery;

    const conditions: SQL[] = [
        eq(files.ownerId, userId)
    ];

    if (typeof folderQuery === "number") {
        await validateFolderOwnership(userId, folderQuery);
        conditions.push(eq(files.folderId, folderQuery));
    } else if (folderQuery === "root") {
        conditions.push(isNull(files.folderId));
    }

    if (searchQuery) {
        conditions.push(
            ilike(files.filename, `%${searchQuery}%`)
        );
    }

    // searching via types 🥀🥀
    const typeCondition = getTypeCondition(typeQuery);
    if (typeCondition) {
        conditions.push(typeCondition);
    }

    const where = and(...conditions);
    const data = await db
        .select({
            id: files.id,
            filename: files.filename,
            folderId: files.folderId,
            mimeType: files.mimeType,
            size: files.size,
            driveFileId: files.driveFileId,
            createdAt: files.createdAt,
        })
        .from(files)
        .where(where)
        .limit(limit)
        .offset(offset)
        .orderBy(desc(files.createdAt));

    const [total] = await db.select({ value: count() }).from(files).where(where);
    return { data, total: total.value };
};

export const getSingleUserFile = async (userId: number, file_id: number) => {
    const [file] = await db
        .select({
            id: files.id,
            userId: files.ownerId,
            filename: files.filename,
            folderId: files.folderId,
            mimeType: files.mimeType,
            size: files.size,
            driveFileId: files.driveFileId,
            createdAt: files.createdAt,
        })
        .from(files)
        .where(eq(files.id, file_id));

    if (!file) throw new AppError("Invalid file id", 400);
    // console.log(file.userId, userId);
    if (file.userId !== userId) throw new AppError("Unauthorized access", 403);

    return file;
}

export const deleteSingleUserFile = async (
    userId: number,
    file_id: number
) => {
    // searching then deleting in case that the file doesnt even exists or some error occuered
    const [file] = await db
        .select({
            id: files.id,
            filename: files.filename,
            driveId: files.driveFileId,
        })
        .from(files)
        .where(
            and(
                eq(files.id, file_id),
                eq(files.ownerId, userId)
            )
        )
        .limit(1);

    if (!file) {
        throw new AppError("Invalid file", 400);
    }

    await deleteFromDrive(file.driveId);

    await db
        .delete(files)
        .where(eq(files.id, file.id));
};

const validateFolderOwnership = async (userId: number, folderId: number) => {
    const [folder] = await db.select({ id: folders.id }).from(folders)
        .where(and(eq(folders.id, folderId), eq(folders.ownerId, userId)))
        .limit(1);

    if (!folder) throw new AppError("Folder not found", 404);
};

// should be a transactions ig
export const deleteMultipleUserFiles = async (
    userId: number,
    filesId: number[]
) => {
    const ids = [...new Set(filesId)];

    if (!ids.length) return;

    await db.transaction(async (tx) => {
        const condition = and(
            eq(files.ownerId, userId),
            inArray(files.id, ids)
        );

        const userFiles = await tx
            .select({
                id: files.id,
                driveId: files.driveFileId,
            })
            .from(files)
            .where(condition)
            .for("update");

        if (userFiles.length !== ids.length) {
            throw new AppError("One or more files are invalid", 400);
        }

        for (const file of userFiles) {
            await deleteFromDrive(file.driveId);
        }

        await tx.delete(files).where(condition);
    });
};

export const renameSingleUserFile = async (
    userId: number,
    file_id: number,
    newFileName: string,
) => {
    const file = await getSingleUserFile(userId, file_id);

    await renameFilenameFromDrive(
        file.driveFileId,
        newFileName
    );

    await db
        .update(files)
        .set({ filename: newFileName })
        .where(eq(files.id, file_id));
};



//? Helpers -> adding an abstraction layer to make service function smaller
const getTypeCondition = (type: string | null): SQL | undefined => {
    if (type === "img") {
        return or(
            eq(files.mimeType, mimeToType.jpg),
            eq(files.mimeType, mimeToType.png),
            eq(files.mimeType, mimeToType.wepb)
        );
    }

    if (type === "pdf") {
        return eq(files.mimeType, mimeToType.pdf);
    }

    if (type === "docs") {
        return or(
            eq(files.mimeType, mimeToType.docx),
            eq(files.mimeType, mimeToType.doc)
        );
    }

    return undefined;
};
