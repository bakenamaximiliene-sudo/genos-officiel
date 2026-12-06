import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { syncViewCount, VIEW_QUERY_KEYS } from "@/lib/view-counts";

// One subscription per tab: view counters update live; bursts are merged into one refetch.
export function useLiveViews() {
  const client = useQueryClient();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      for (const key of VIEW_QUERY_KEYS) void client.invalidateQueries({ queryKey: [key] });
    };
    const channel = supabase
      .channel(`views-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "published_contents" }, (payload) => {
        const row = payload.new as { id?: number; views_count?: number };
        if (typeof row.id === "number" && typeof row.views_count === "number") {
          syncViewCount(client, row.id, row.views_count);
        }
        if (timer) return;
        timer = setTimeout(() => { timer = null; refresh(); }, 3000);
      })
      .subscribe();
    // Public visitors may not receive every realtime event; recover on focus and periodically.
    const fallback = window.setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 15000);
    window.addEventListener("focus", refresh);
    return () => { if (timer) clearTimeout(timer); window.clearInterval(fallback); window.removeEventListener("focus", refresh); void supabase.removeChannel(channel); };
  }, [client]);
}
