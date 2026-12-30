import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { files, folders } from "../db/schema";
import { AppError } from "../errors/AppError";

const checkFolderExisitence = async (userId: number, folderId: number, msg?: string) => {
    const [folder] = await db
        .select({ id: folders.id })
        .from(folders)
        .where(
            and(
                eq(folders.id, folderId),
                eq(folders.ownerId, userId)
            )
        )
        .limit(1);

    if (!folder && msg) {
        throw new AppError(msg, 404);
    }

    if (!folder) {
        throw new AppError("Parent does not exists", 404);
    }

    return folder;
}

export const createUserFolder = async (
    userId: number,
    name: string,
    parentId: number | null,
    desc: string | null
) => {
    // check if the folder already exists or not
    const [existingFolder] = await db
        .select({ id: folders.id })
        .from(folders)
        .where(
            and(
                eq(folders.ownerId, userId),
                eq(folders.name, name),
                // if the folder/subfolder already exists
                parentId != null
                    ? eq(folders.parentId, parentId)
                    : isNull(folders.parentId)
            )
        )
        .limit(1);

    if (existingFolder) {
        throw new AppError("Folder already exists", 409);
    }

    // the parentId provided exists or not 
    if (parentId != null) {
        const parentFolder = await checkFolderExisitence(userId, parentId);

        if (!parentFolder) {
            throw new AppError("Parent does not exists", 404);
        }
    }

    const [folder] = await db
        .insert(folders)
        .values({
            name,
            ownerId: userId,
            desc,
            parentId
        }).returning({
            id: folders.id,
            userId: folders.ownerId,
            name: folders.name,
            desc: folders.desc
        });

    if (!folder) {
        throw new AppError("Error while creating folder", 400);
    }

    return folder;
};


// rename folder
export const renameUserFolder = async (
    userId: number,
    folderId: number,
    name: string
) => {
    await checkFolderExisitence(
        userId,
        folderId,
        "Folder does not exists"
    );

    const [folder] = await db
        .update(folders)
        .set({ name })
        .where(eq(folders.id, folderId))
        .returning({
            id: folders.id,
            name: folders.name
        });

    return folder;
}


//! barely made it tbf
// get folder content by id or all
export const getFolderContents = async (
    userId: number,
    folderId: number | null
) => {
    let currentFolder = null;

    if (folderId != null) {
        const [folder] = await db
            .select()
            .from(folders)
            .where(
                and(
                    eq(folders.id, folderId),
                    eq(folders.ownerId, userId)
                )
            )
            .limit(1);

        if (!folder) {
            throw new AppError("Folder not found", 404);
        }

        currentFolder = folder;
    }

    const [subfolders, folderFiles] = await Promise.all([
        // subfolders
        db.select()
            .from(folders)
            .where(
                and(
                    eq(folders.ownerId, userId),
                    folderId != null
                        ? eq(folders.parentId, folderId)
                        : isNull(folders.parentId)
                )
            ),

        // select files belonging to folder
        db.select({
            id: files.id,
            filename: files.filename,
            mimeType: files.mimeType,
            size: files.size,
            folderId: files.folderId,
            createdAt: files.createdAt
        })
            .from(files)
            .where(
                and(
                    eq(files.ownerId, userId),
                    folderId != null
                        ? eq(files.folderId, folderId)
                        : isNull(files.folderId)
                )
            )
    ]);

    return {
        currentFolder,
        subfolders,
        files: folderFiles
    };
}


export const deleteUserFolder = async (
    userId: number,
    folderId: number
) => {
    const [deletedFolder] = await db
        .delete(folders)
        .where(
            and(
                eq(folders.id, folderId),
                eq(folders.ownerId, userId)
            )
        )
        .returning({ id: folders.id });

    if (!deletedFolder) {
        throw new AppError("Folder not found", 404);
    }

    return deletedFolder;
};


export const moveUserFile = async (
    userId: number,
    folderId: number | null,
    fileId: number
) => {
    // checking exisitence of folder
    if (folderId != null) {
        await checkFolderExisitence(userId, folderId, "Folder does not exists");
    }

    const [movedFile] = await db
        .update(files)
        .set({ folderId })
        .where(
            // the file AND whether the user owns the file or not
            and(
                eq(files.id, fileId),
                eq(files.ownerId, userId)
            )
        )
        .returning({
            id: files.id,
            filename: files.filename,
            folderId: files.folderId
        });

    if (!movedFile) {
        throw new AppError("File not found", 404);
    }

    return movedFile;
}

export const getFolderBreadcrumbs = async (
    userId: number,
    folderId: number
) => {
    let currentFolder: number | null = folderId;
    const breadcrumbs = [];

    while (currentFolder != null) {
        const [folder] = await db
            .select({
                id: folders.id,
                name: folders.name,
                parentId: folders.parentId
            })
            .from(folders)
            .where(
                and(
                    eq(folders.id, currentFolder),
                    eq(folders.ownerId, userId)
                )
            )
            .limit(1);

        if (!folder) {
            throw new AppError("Folder not found", 404);
        }
        
        breadcrumbs.push({
            id: folder.id,
            name: folder.name
        });

        currentFolder = folder.parentId;
    }

    return breadcrumbs.reverse();
}