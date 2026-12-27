import z from "zod";

const updateNameSchema = z.object({
    name: z.string().trim().min(2).max(100)
});

export const userSchema = {
    updateNameSchema
};

// so that we can also use it as a type
export type UpdateNameDto = z.infer<typeof updateNameSchema>;