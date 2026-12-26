import { Worker } from "bullmq";
import { workerRedisOptions } from "../config/redis";
import { compressSingleFile } from "../services/compression.services";

const compressionWorker = new Worker(
    "compression",
    async (job) => {
        const { fileId, userId, quality, format } = job.data;

        console.log(`Processing compression job: ${job.id}`);

        const result = await compressSingleFile(
            fileId,
            userId,
            quality,
            format,
            (progress) => job.updateProgress(progress)
        );

        return result;
    },
    {
        connection: workerRedisOptions
    }
)

compressionWorker.on("completed", (job) => {
    console.log(`Job ${job.id} completed`);
});

compressionWorker.on("failed", (job, error) => {
    console.error(`Job ${job?.id} failed:`, error.message);
});

compressionWorker.on("error", (error) => {
    console.error("Compression worker error:", error.message);
});

console.log("Compression worker started");
