import Redis from "ioredis";
import { queueRedisOptions } from "./redis";

export const redis = new Redis(queueRedisOptions);

redis.on("error", (error) => {
    console.error("Redis error:", error.message);
});