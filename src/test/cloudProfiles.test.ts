import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadAllCloudProfiles } from "@/lib/cloudProfiles";

const mocks = vi.hoisted(() => ({ range: vi.fn(), order: vi.fn(), select: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.from.mockReturnValue({ select: mocks.select });
  mocks.select.mockReturnValue({ order: mocks.order });
  mocks.order.mockReturnValue({ range: mocks.range });
});

describe("complete Cloud account list", () => {
  it("loads all 15 users even when the server returns only two per request", async () => {
    const users = Array.from({ length: 15 }, (_, index) => ({ id: String(index), ssid: `SS-${String(index + 1).padStart(6, "0")}` }));
    mocks.range.mockImplementation(async (offset: number) => ({ data: users.slice(offset, offset + 2), count: 15, error: null }));
    const result = await loadAllCloudProfiles();
    expect(result.profiles).toEqual(users);
    expect(result.total).toBe(15);
    expect(mocks.range).toHaveBeenNthCalledWith(2, 2, 201);
    expect(mocks.order).toHaveBeenCalledWith("id", { ascending: true });
  });
  it("reports failed reads instead of pretending the list is empty", async () => {
    mocks.range.mockResolvedValue({ data: null, count: null, error: new Error("Read denied") });
    await expect(loadAllCloudProfiles()).rejects.toThrow("Read denied");
  });
  it("rejects an incomplete list whose total is higher than returned records", async () => {
    mocks.range.mockResolvedValueOnce({ data: [{ id: "a" }], count: 15, error: null })
      .mockResolvedValueOnce({ data: [], count: 15, error: null });
    await expect(loadAllCloudProfiles()).rejects.toThrow("account list changed");
  });
  it("rejects duplicate records during changing pagination", async () => {
    mocks.range.mockResolvedValue({ data: [{ id: "a" }, { id: "a" }], count: 2, error: null });
    await expect(loadAllCloudProfiles()).rejects.toThrow("account list changed");
  });
  it("accurately represents a genuinely empty account list", async () => {
    mocks.range.mockResolvedValue({ data: [], count: 0, error: null });
    await expect(loadAllCloudProfiles()).resolves.toEqual({ profiles: [], total: 0 });
  });
});