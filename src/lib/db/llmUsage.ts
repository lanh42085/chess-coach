// Counts calls to the language model. Server code only.
import { db } from "./client";

/**
 * Take one call from today's allowance. False when the user has none left.
 * One statement, so two requests at the same moment cannot both slip past
 * the limit: the row is created or raised only while it is under the limit.
 */
export async function claimCall(userId: string, limit: number): Promise<boolean> {
  const rows = await db()`
    insert into llm_usage (user_id, day, calls)
    values (${userId}, current_date, 1)
    on conflict (user_id, day)
    do update set calls = llm_usage.calls + 1
    where llm_usage.calls < ${limit}
    returning calls`;
  return rows.length > 0;
}
