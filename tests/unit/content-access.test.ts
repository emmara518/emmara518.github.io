import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/auth";

vi.mock("@/lib/assistant-permissions", () => ({
  getAssistantPermissionSet: vi.fn(),
}));

import { getAssistantPermissionSet } from "@/lib/assistant-permissions";
import { hasStaffPermission } from "@/lib/content-access";

const mockedGrants = vi.mocked(getAssistantPermissionSet);

const actor = (role: SessionUser["role"]): SessionUser => ({
  id: `user-${role}`,
  name: role,
  email: `${role}@example.test`,
  role,
  avatarUrl: null,
});

describe("hasStaffPermission", () => {
  beforeEach(() => {
    mockedGrants.mockReset();
    mockedGrants.mockResolvedValue([]);
  });

  it("trusts admin and teacher teaching roles", async () => {
    await expect(hasStaffPermission(actor("admin"), "content.view")).resolves.toBe(true);
    await expect(hasStaffPermission(actor("teacher"), "content.view")).resolves.toBe(true);
    expect(mockedGrants).not.toHaveBeenCalled();
  });

  it("denies an assistant with no grants", async () => {
    await expect(hasStaffPermission(actor("assistant"), "community.manage")).resolves.toBe(false);
  });

  it("allows an assistant only for the exact granted permission", async () => {
    mockedGrants.mockResolvedValue(["community.manage"]);
    await expect(hasStaffPermission(actor("assistant"), "community.manage")).resolves.toBe(true);
    await expect(hasStaffPermission(actor("assistant"), "content.view")).resolves.toBe(false);
  });

  it("denies students and parents", async () => {
    await expect(hasStaffPermission(actor("student"), "content.view")).resolves.toBe(false);
    await expect(hasStaffPermission(actor("parent"), "content.view")).resolves.toBe(false);
  });
});
