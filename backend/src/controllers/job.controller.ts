import { AppError } from "../errors/AppError";
import { getCompressionJobStatus } from "../services/job.service";
import { asyncHandler } from "../utils/asyncHandler";

export const getCompressionStatus = asyncHandler(async (req, res) => {
    const jobId = String(req.params.jobId);

    const result = await getCompressionJobStatus(jobId, +req.user?.id);

    if (!result) {
        throw new AppError("Job not found", 404);
    }

    res.status(200).json({
        message: "Job status fetched successfully",
        data: result
    });
});