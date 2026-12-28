import { redis } from "../config/redisClient"
import { AppError } from "../errors/AppError";

export const rateLimiter = async (
    key: string,
    limit: number,
    duration: number
) => {
    const result = await redis
        .multi()    // creates the transaction (tsc)
        .incr(key)
        .expire(key, duration, "NX")    // set expiration if key doesnt already have one
        .exec()     // executes the tsc atomically
        .catch(() => null);

    if (!result || result.some(([err]) => err)) {
        throw new AppError("Service temporarily unavailable", 503);
    }

    const attempts = Number(result[0][1]);

    if(attempts > limit) {
        throw new AppError("Too many attempts. Please Try again later", 429);
    }
}