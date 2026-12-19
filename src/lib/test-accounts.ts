import { sql } from "drizzle-orm";

/**
 * Accounts that exist only for QA. One list, used by every statistic and every
 * money figure, so the same invoice cannot be excluded from one number and
 * counted in another.
 *
 * Matching is on the exact domain (split_part on "@"), not a substring: a real
 * customer whose address merely contains "test" must never be filtered out.
 * Add a domain or an exact address here when a new QA team joins.
 */
export const TEST_EMAIL_DOMAINS = [
  "dros-test.com",
  "example.com",
  "test.com",
  "audit.com",
] as const;

/** Seeded throwaway accounts that do not use a test domain. */
export const TEST_EMAIL_PREFIXES = ["ultra-"] as const;

export const TEST_ACCOUNT_IDS = sql`(
  SELECT id FROM users
  WHERE lower(split_part(email, '@', 2)) IN ('dros-test.com', 'example.com', 'test.com', 'audit.com')
     OR lower(email) LIKE 'ultra-%'
)`;
