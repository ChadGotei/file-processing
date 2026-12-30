import { AppError } from "../errors/AppError";
import { createUserFolder, deleteUserFolder, getFolderBreadcrumbs, getFolderContents, moveUserFile, renameUserFolder } from "../services/folder.service";
import { asyncHandler } from "../utils/asyncHandler";

export const createFolder = asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { name, parentId, desc } = req.body;

    const folder = await createUserFolder(
        userId,
        name,
        parentId ?? null,
        desc ?? null
    );

    res.status(201).json({
        message: "Folder created successfully!",
        data: folder
    });
});

export const renameFolder = asyncHandler(async (req, res) => {
    const newName = req.body.name;
    const folderId = req.params.folderId;

    if (!newName) {
        throw new AppError("Empty or invalid folder name", 404);
    }

    const folder = await renameUserFolder(req.user!.id, +folderId, newName);

    res.status(201).json({
        message: "Folder renamed successfully",
        data: folder
    })
})

// get folders content or by id
export const getContents = asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const folderId = req.params.folderId
        ? Number(req.params.folderId)
        : null;

    const contents = await getFolderContents(userId, folderId);

    res.status(200).json({
        message: "Folder contents fetched successfully",
        data: contents
    });
});

export const deleteFolder = asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const folderId = Number(req.params.folderId);

    await deleteUserFolder(userId, folderId);

    res.status(200).json({
        message: "Folder deleted successfully"
    });
});

export const moveFile = asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const fileId = req.params.fileId;
    const { folderId } = req.body;

    const file = await moveUserFile(userId, folderId, +fileId);

    res.status(200).json({
        message: "File moved successfully",
        data: file
    });
});


export const getBreadcrumbs = asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const folderId = Number(req.params.folderId);

    if (!Number.isInteger(folderId) || folderId <= 0) {
        throw new AppError("Invalid folder ID", 400);
    }

    const breadcrumbs = await getFolderBreadcrumbs(userId, folderId);

    res.status(200).json({
        message: "Breadcrumbs fetched successfully",
        data: breadcrumbs
    });
});