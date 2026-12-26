import compressionQueue from "../queues/compression.queue";

export const getCompressionJobStatus = async (jobId: string) => {
    const job = await compressionQueue.getJob(jobId);

    if (!job) {
        return null;
    }

    // console.log(job.stacktrace);

    const state = await job.getState();

    return {
        jobId: job.id,
        status: state,
        progress: job.progress,
        result: job.returnvalue,
        failedReason: job.failedReason
    };
};