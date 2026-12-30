import z from "zod";

const uploadFileSchema = z.object({
    fileName: z.string()
})

const folderIdSchema = z.string().regex(/^\d+$/).transform(Number)
    .pipe(z.number().int().min(1).max(2147483647));

const uploadFileWithFolderSchema = uploadFileSchema.extend({
    folderId: folderIdSchema.optional()
});

const folderQuerySchema = z.union([z.literal("root"), folderIdSchema]).optional();

const compressImageSchema = z.object({
    quality: z.number().min(5).max(95),
    format: z.enum(["jpeg", "png", "webp"]).optional(),
})

export const fileSchema = {
    uploadFileSchema,
    uploadFileWithFolderSchema,
    folderQuerySchema,
    compressImageSchema
};

export type uploadFileDto = z.infer<typeof uploadFileWithFolderSchema>
