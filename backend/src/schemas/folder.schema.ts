import { z } from "zod";

export const createFolderSchema = z.object({
    name: z.string()
        .trim()
        .min(1, "Folder name is required")
        .max(255, "Folder name cannot exceed 255 characters")
        .regex(/^[^/\\]+$/, "Folder name cannot contain slashes"),

    parentId: z.number()
        .int()
        .positive()
        .nullable()
        .optional(),

    desc: z.string()
        .nullable()
        .optional(),
});

export const moveFileSchema = z.object({
    folderId: z.number().int().positive().nullable()
});

export type CreateFolderInput = z.infer<typeof createFolderSchema>;