import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

/**
 * Per-user notification + appearance preferences.
 *
 * Stored as jsonb on the user row: durable on every host (a file on disk is lost
 * on a serverless deploy) and read in the same query as the rest of the account.
 *
 * `getPreferences` always returns a fully-populated object: missing keys fall back
 * to `DEFAULT_PREFERENCES`. `setPreferences` shallow-merges the partial input.
 */

export type UserPreferences = {
  notifications: {
    community: boolean;
    examResults: boolean;
    wallet: boolean;
    marketing: boolean;
  };
  density: "comfortable" | "compact";
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  notifications: {
    community: true,
    examResults: true,
    wallet: true,
    marketing: false,
  },
  density: "comfortable",
};

function defaults(): UserPreferences {
  return { ...DEFAULT_PREFERENCES, notifications: { ...DEFAULT_PREFERENCES.notifications } };
}

export async function getPreferences(userId: string): Promise<UserPreferences> {
  try {
    const rows = await db
      .select({ preferences: users.preferences })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const raw = rows[0]?.preferences as Partial<UserPreferences> | null | undefined;
    return mergePreferences(raw ?? undefined);
  } catch {
    // Never throw on read — the UI falls back to defaults.
    return defaults();
  }
}

export type UserPreferencesPatch = {
  notifications?: Partial<UserPreferences["notifications"]>;
  density?: UserPreferences["density"];
};

export async function setPreferences(
  userId: string,
  partial: UserPreferencesPatch,
): Promise<UserPreferences> {
  const current = await getPreferences(userId);
  const next = mergePreferences({
    notifications: { ...current.notifications, ...(partial.notifications ?? {}) },
    density: partial.density ?? current.density,
  });
  await db.update(users).set({ preferences: next }).where(eq(users.id, userId));
  return next;
}

function mergePreferences(input: Partial<UserPreferences> | undefined): UserPreferences {
  return {
    notifications: {
      community:
        input?.notifications?.community ?? DEFAULT_PREFERENCES.notifications.community,
      examResults:
        input?.notifications?.examResults ?? DEFAULT_PREFERENCES.notifications.examResults,
      wallet: input?.notifications?.wallet ?? DEFAULT_PREFERENCES.notifications.wallet,
      marketing:
        input?.notifications?.marketing ?? DEFAULT_PREFERENCES.notifications.marketing,
    },
    density: input?.density ?? DEFAULT_PREFERENCES.density,
  };
}
