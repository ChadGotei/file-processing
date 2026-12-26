import { Worker } from "bullmq";
import redisConnection from "../config/redis";
import { compressSingleFile } from "../services/file.services";
import { AppError } from "../errors/AppError";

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
        connection: redisConnection
    }
)

compressionWorker.on("completed", (job) => {
    console.log(`Job ${job.id} completed`);
});

compressionWorker.on("failed", (job, error) => {
    console.error(`Job ${job?.id} failed:`, error.message);
});

console.log("Compression worker started");