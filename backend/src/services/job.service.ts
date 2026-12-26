import compressionQueue, { withCompressionQueue } from "../queues/compression.queue";

export const getCompressionJobStatus = async (jobId: string, userId: number) => {
    const job = await withCompressionQueue(() => compressionQueue.getJob(jobId));

    if (!job || job.data.userId !== userId) {
        return null;
    }

    const state = await withCompressionQueue(() => job.getState());

    return {
        jobId: job.id,
        status: state,
        progress: job.progress,
        result: job.returnvalue,
        failedReason: job.failedReason
    };
};
