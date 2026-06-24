import Redis from "ioredis";

let redis: Redis | null = null;

if (process.env.REDIS_URL) {
  try {
    redis = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      retryStrategy(times) {
        if (times > 2) {
          console.warn("Redis connection failed. Running without caching.");
          return null; // Stop retrying and fail gracefully
        }
        return Math.min(times * 100, 1000);
      },
    });

    redis.on("error", (err) => {
      // Catch errors silently to prevent app crashes when Redis is unavailable
      console.warn("Redis warning:", err.message || err);
    });
  } catch (err) {
    console.warn("Could not establish Redis connection:", err);
  }
}

// Helper functions for easy caching that handle null Redis client gracefully
export const cacheGet = async (key: string): Promise<string | null> => {
  if (!redis) return null;
  try {
    return await redis.get(key);
  } catch {
    return null;
  }
};

export const cacheSet = async (
  key: string,
  value: string,
  ttlSeconds = 3600
): Promise<void> => {
  if (!redis) return;
  try {
    await redis.set(key, value, "EX", ttlSeconds);
  } catch {
    // Ignore cache write failures
  }
};

export const cacheDel = async (key: string): Promise<void> => {
  if (!redis) return;
  try {
    await redis.del(key);
  } catch {
    // Ignore cache clear failures
  }
};

export { redis };
