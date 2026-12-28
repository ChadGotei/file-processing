import z from "zod";

const updateNameSchema = z.object({
    name: z.string().trim().min(2).max(100)
});

const changeUserPasswordSchema = z.object({
    oldPassword: z.string().min(8),
    newPassword: z.string().min(8)
})

export const userSchema = {
    updateNameSchema,
    changeUserPasswordSchema
};

// so that we can also use it as a type
export type UpdateNameDto = z.infer<typeof updateNameSchema>;