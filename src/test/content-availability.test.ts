import { beforeEach, describe, expect, it, vi } from "vitest";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { fetchPersonalizedContents } from "@/lib/social-api";

describe("Content availability", () => {
  beforeEach(() => rpc.mockReset());
  it("loads the existing catalogue when recommendations are not installed", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } })
      .mockResolvedValueOnce({ data: [{ id: 12, title: "Publication" }], error: null });
    expect(await fetchPersonalizedContents({ surface: "moviebox", type: "anime", limit: 5, offset: 10 }))
      .toEqual([{ id: 12, title: "Publication" }]);
    expect(rpc).toHaveBeenLastCalledWith("list_contents", { p_type: "anime", p_sort: "new", p_limit: 5, p_offset: 10 });
  });
  it("keeps genuine service errors visible instead of pretending the catalogue is empty", async () => {
    const error = { code: "42501", message: "Permission denied" };
    rpc.mockResolvedValueOnce({ data: null, error });
    await expect(fetchPersonalizedContents({ surface: "moviebox" })).rejects.toEqual(error);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("keeps recommendations when available", async () => {
    rpc.mockResolvedValueOnce({ data: [{ id: 13 }], error: null });
    expect(await fetchPersonalizedContents({ surface: "moviebox" })).toEqual([{ id: 13 }]);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
