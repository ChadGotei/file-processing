import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../errors/AppError";
import { deleteMultipleUserFiles, deleteSingleUserFile, getSingleUserFile, getUserFiles, renameSingleUserFile, uploadFileService } from "../services/file.services";

import { downloadFromDrive } from "../services/googleDrive.services";
import compressionQueue, { withCompressionQueue } from "../queues/compression.queue";

import { getFileExtension } from "../utils/misc";
import { getPagination } from "../utils/pagination";
import { fileSchema } from "../schemas/files.schema";

export const uploadFile = asyncHandler(async (req, res) => {
    const file = req.file;
    const body = req.body;
    const currentUser = req.user;

    if (!file) throw new AppError("File is a required field", 400);

    const data = await uploadFileService(body, file, currentUser.id);
    console.log(data);

    res.status(201).json({
        message: "File uploaded successfully",
        data
    });
});

// get all files with all the required params
export const getAllUserFiles = asyncHandler(async (req, res) => {
    const paginationQuery = getPagination(req.query);
    const searchQuery =
        typeof req.query.search === "string"
            ? req.query.search
            : null;

    const fileType = ["pdf", "docs", "img"];

    const typeQuery =
        (typeof req.query.type === "string" && fileType.includes(req.query.type)) ? req.query.type : null;

    const folderQuery = fileSchema.folderQuerySchema.safeParse(req.query.folderId);
    if (!folderQuery.success) throw new AppError("Invalid folder ID", 400);

    const files = await getUserFiles(
        req.user!.id,
        paginationQuery,
        searchQuery,
        typeQuery,
        folderQuery.data
    );

    res.status(200).json({
        message: "User files fetched successfully",

        metadata: {
            total: files.total,
            page: paginationQuery.page,
            limit: paginationQuery.limit
        },

        data: files.data,
    });
});


export const getSingleFile = asyncHandler(async (req, res) => {
    const fileId = req.params.fileId ?? "";
    const file = await getSingleUserFile(req.user!.id, +fileId);

    res.status(200).json({
        message: "User files fetched successfully",
        data: file,
    });

})

export const getDownloadSingleFile = asyncHandler(async (req, res) => {
    const mode = req.query.mode;

    const fileData = await getSingleUserFile(
        req.user!.id,
        +req.params.fileId
    );

    const response = await downloadFromDrive(fileData.driveFileId);
    const extension = getFileExtension(fileData.mimeType);

    res.setHeader("Content-Type", fileData.mimeType);
    res.setHeader("Content-Length", fileData.size);

    if (mode === "download") {
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${fileData.filename}.${extension}"`
        );

        response.data.pipe(res);
        return;
    }

    if (mode === "view") {
        res.setHeader("Content-Disposition", "inline");

        response.data.pipe(res);
        return;
    }

    res.status(400).json({
        message: "Invalid mode. Use 'view' or 'download'."
    });

});


export const deleteSingleFile = asyncHandler(async (req, res) => {
    await deleteSingleUserFile(req.user!.id, +req.params.fileId);

    res.status(204).send();
})

export const deleteMultipleFiles = asyncHandler(async (req, res) => {
    const fileIds = req.body.fileIds;
    if(!fileIds) throw new AppError("This is a must field", 404);

    const ids = fileIds.split(",").map(Number);

    await deleteMultipleUserFiles(+req.user!.id, ids);

    res.status(204).send();
})


export const renameSingleFile = asyncHandler(async (req, res) => {
    const body = req.body;
    const response = await renameSingleUserFile(req.user!.id, +req.params.fileId, body.fileName);

    res.status(200).json({
        message: "Filename updated successfully",
        data: response
    });
});


export const compressFile = asyncHandler(async (req, res) => {
    const body = req.body;

    // if workers arent there then we can let frontend know
    const workers = await withCompressionQueue(() => compressionQueue.getWorkers());

    if (workers.length === 0) {
        throw new AppError(
            "Compression service is currently unavailable",
            503
        );
    }

    const job = await withCompressionQueue(() => compressionQueue.add("compress-image", {
        fileId: Number(req.params.fileId),
        userId: req.user!.id,
        quality: body.quality,
        format: body?.format ?? undefined
    },
    {
        attempts: 3,
        backoff: {
            type: "exponential",
            delay: 1000
        }
    }));

    res.status(202).json({
        message: "Compression job added successfully",
        jobId: job.id
    });
});
