import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// One subscription per tab: view counters update live; bursts are merged into one refetch.
export function useLiveViews() {
  const client = useQueryClient();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const channel = supabase
      .channel(`views-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "published_contents" }, (payload) => {
        const row = payload.new as { id?: number; views_count?: number };
        if (typeof row.id === "number" && typeof row.views_count === "number") {
          client.setQueriesData({ queryKey: ["content", row.id] }, (old: unknown) => {
            if (!old || typeof old !== "object" || !("content" in old)) return old;
            const o = old as { content: Record<string, unknown> };
            return { ...o, content: { ...o.content, views_count: row.views_count } };
          });
        }
        if (timer) return;
        timer = setTimeout(() => { timer = null; void client.invalidateQueries({ queryKey: ["contents"] }); void client.invalidateQueries({ queryKey: ["profile-publications"] }); void client.invalidateQueries({ queryKey: ["home-feed"] }); void client.invalidateQueries({ queryKey: ["home-stream"] }); }, 3000);
      })
      .subscribe();
    return () => { if (timer) clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [client]);
}
