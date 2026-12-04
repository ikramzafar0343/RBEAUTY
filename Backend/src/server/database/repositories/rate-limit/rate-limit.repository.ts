import { query } from "@/server/database/query";

export class RateLimitRepository {
  /**
   * Atomically refill and take one token. The policy's current capacity/rate always applies
   * (a changed policy takes effect on the next request, not after the old bucket expires).
   */
  async consumeToken(input: {
    bucketKey: string;
    capacity: number;
    refillPerSecond: number;
  }): Promise<boolean> {
    const result = await query<{ tokens: string }>(
      `INSERT INTO rate_limit_bucket (
         bucket_key, tokens, capacity, refill_per_second, last_refill_at
       ) VALUES ($1, $2::numeric - 1, $2, $3, NOW())
       ON CONFLICT (bucket_key) DO UPDATE SET
         tokens = LEAST(
           $2::numeric,
           rate_limit_bucket.tokens
             + EXTRACT(EPOCH FROM (NOW() - rate_limit_bucket.last_refill_at)) * $3::numeric
         ) - 1,
         capacity = $2,
         refill_per_second = $3,
         last_refill_at = NOW()
       WHERE LEAST(
         $2::numeric,
         rate_limit_bucket.tokens
           + EXTRACT(EPOCH FROM (NOW() - rate_limit_bucket.last_refill_at)) * $3::numeric
       ) >= 1
       RETURNING tokens`,
      [input.bucketKey, input.capacity, input.refillPerSecond],
    );
    return result.rowCount === 1;
  }
}

export const rateLimitRepository = new RateLimitRepository();
