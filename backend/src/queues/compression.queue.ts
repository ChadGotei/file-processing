import { Queue } from "bullmq";
import redisConnection from "../config/redis";

const compressionQueue = new Queue(
    "compression",
    {
        connection: redisConnection
    }
)

export default compressionQueue;