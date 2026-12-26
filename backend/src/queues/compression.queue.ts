import { Queue } from "bullmq";
import { Redis, MaxRetriesPerRequestError } from "ioredis";
import { queueRedisOptions } from "../config/redis";
import { AppError } from "../errors/AppError";

const redisConnection = new Redis(queueRedisOptions);

const compressionQueue = new Queue(
    "compression",
    {
        connection: redisConnection,
        defaultJobOptions: {
            removeOnComplete: {
                age: 24 * 60 * 60
            },
            removeOnFail: {
                age: 3 * 24 * 60 * 60
            }
        }
    }
)

compressionQueue.on("error", (error) => {
    console.error("Compression queue error:", error.message);
});

// centralizes redis error: i did not write ts tho
export const withCompressionQueue = async <T>(operation: () => Promise<T>): Promise<T> => {
    const unavailable = () => new AppError("Compression service is currently unavailable", 503);

    if (redisConnection.status !== "ready") throw unavailable();

    // BullMQ may still be initializing even after the Redis client becomes ready.
    // Stop waiting if the connection closes before initialization completes.
    let onClose: (() => void) | undefined;
    try {
        await Promise.race([
            compressionQueue.waitUntilReady(),
            new Promise<never>((_, reject) => {
                onClose = () => reject(unavailable());
                redisConnection.once("close", onClose);
                if (redisConnection.status !== "ready") onClose();
            })
        ]);

        if (redisConnection.status !== "ready") throw unavailable();
        return await operation();
    } catch (error) {
        const code = (error as NodeJS.ErrnoException)?.code;
        if (redisConnection.status !== "ready" || error instanceof MaxRetriesPerRequestError ||
            ["ECONNREFUSED", "ECONNRESET", "EPIPE", "ETIMEDOUT", "ENOTFOUND", "ECONNABORTED"].includes(code ?? "") ||
            (error instanceof Error && /connection is closed|stream isn't writeable|offline queue is disabled/i.test(error.message))) {
            throw unavailable();
        }
        throw error;
    } finally {
        if (onClose) redisConnection.removeListener("close", onClose);
    }
};

export default compressionQueue;
