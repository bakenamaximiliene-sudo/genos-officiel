import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateViewData } from "@/lib/view-counts";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

describe("Individual publication views", () => {
  beforeEach(() => { rpc.mockReset(); sessionStorage.clear(); });
  it("sends and awaits the lazy RPC and saves its confirmed count", async () => {
    const { recordContentView } = await import("@/lib/genos-api");
    let sent = false;
    rpc.mockReturnValue({ then: (resolve: (value: unknown) => void) => { sent = true; resolve({ data: 2, error: null }); } });
    expect(await recordContentView(10)).toBe(2);
    expect(sent).toBe(true);
    expect(rpc).toHaveBeenCalledWith("record_content_view", { _content_id: 10 });
    expect(sessionStorage.getItem("genos-view-v2-10")).toBe("2");
    await recordContentView(10);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("does not mark failed views and allows retry", async () => {
    const { recordContentView } = await import("@/lib/genos-api");
    rpc.mockResolvedValueOnce({ data: null, error: { message: "Unavailable" } }).mockResolvedValueOnce({ data: 1, error: null });
    expect(await recordContentView(11)).toBeNull();
    expect(sessionStorage.getItem("genos-view-v2-11")).toBeNull();
    expect(await recordContentView(11)).toBe(1);
    expect(rpc).toHaveBeenCalledTimes(2);
  });
  it("updates only the viewed publication in paginated feeds and detail", () => {
    expect(updateViewData({ pages: [[{ id: 10, viewsCount: 0 }, { id: 11, viewsCount: 0 }]] }, 10, 1)).toEqual({ pages: [[{ id: 10, viewsCount: 1 }, { id: 11, viewsCount: 0 }]] });
    expect(updateViewData({ content: { id: 10, views_count: 0 } }, 10, 1)).toEqual({ content: { id: 10, views_count: 1 } });
  });
});