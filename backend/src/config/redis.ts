export const queueRedisOptions = {
    host: "127.0.0.1",
    port: 6379,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
};

export const workerRedisOptions = {
    host: "127.0.0.1",
    port: 6379,
    maxRetriesPerRequest: null,
};
