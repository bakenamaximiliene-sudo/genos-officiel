import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";

type ScreenMode = "home" | "moviebox" | "shorts";

type ContentItem = {
  id: number;
  title: string;
  synopsis?: string | null;
  contentType?: string | null;
  posterUrl?: string | null;
  imageUrl?: string | null;
  creatorName?: string | null;
  viewsCount?: number | null;
};

export function ContentListScreen({ mode }: { mode: ScreenMode }) {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) {
      setError("La connexion au serveur GENOS n'est pas encore configurée.");
      setLoading(false);
      setRefreshing(false);
      return;
    }

    setError(null);
    try {
      if (mode === "moviebox") {
        const { data, error: queryError } = await supabase
          .from("published_contents")
          .select("id, title, synopsis, content_type, poster_path, image_url, views_count, creator:profiles!published_contents_creator_profile_id_fkey(display_name, username)")
          .not("project_id", "is", null)
          .eq("status", "published")
          .eq("rights_confirmed", true)
          .order("published_at", { ascending: false, nullsFirst: false })
          .limit(30);
        if (queryError) throw queryError;
        setItems((data ?? []).map((row: any) => ({
          id: row.id,
          title: row.title,
          synopsis: row.synopsis,
          contentType: row.content_type,
          posterUrl: row.poster_path,
          imageUrl: row.image_url,
          viewsCount: row.views_count,
          creatorName: row.creator?.display_name || row.creator?.username || "GENOS",
        })));
      } else {
        const args: Record<string, string | number> = {
          p_sort: mode === "home" ? "new" : "new",
          p_limit: 30,
          p_offset: 0,
        };
        if (mode === "shorts") args.p_type = "short";
        const { data, error: queryError } = await supabase.rpc("list_contents", args);
        if (queryError) throw queryError;
        setItems((data ?? []) as ContentItem[]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossible de charger les contenus.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mode]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const refresh = () => {
    setRefreshing(true);
    void load();
  };

  if (loading && items.length === 0) {
    return <View style={styles.center}><ActivityIndicator color="#A77AFF" size="large" /></View>;
  }

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={items.length ? styles.list : styles.emptyList}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#A77AFF" />}
      ListEmptyComponent={
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>{error ? "Chargement impossible" : "Rien à afficher pour le moment"}</Text>
          <Text style={styles.emptyText}>{error ?? "Les nouvelles créations GENOS apparaîtront ici."}</Text>
        </View>
      }
      renderItem={({ item }) => {
        const image = item.posterUrl || item.imageUrl;
        return (
          <View style={styles.card}>
            {image ? <Image source={{ uri: image }} style={styles.poster} resizeMode="cover" /> : <View style={[styles.poster, styles.posterFallback]}><Text style={styles.posterLetter}>G</Text></View>}
            <View style={styles.copy}>
              <Text style={styles.type}>{(item.contentType ?? "GENOS").toUpperCase()}</Text>
              <Text style={styles.title}>{item.title}</Text>
              {!!item.synopsis && <Text style={styles.synopsis} numberOfLines={3}>{item.synopsis}</Text>}
              <Text style={styles.meta}>{item.creatorName ?? "Créateur GENOS"}{typeof item.viewsCount === "number" ? ` · ${item.viewsCount.toLocaleString("fr-FR")} vues` : ""}</Text>
            </View>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 24, gap: 12 },
  emptyList: { flexGrow: 1, padding: 24, justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28, gap: 10 },
  emptyTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "800", textAlign: "center" },
  emptyText: { color: "#A7A0B2", fontSize: 13, lineHeight: 20, textAlign: "center" },
  card: { flexDirection: "row", gap: 13, padding: 11, borderRadius: 16, backgroundColor: "#171321", borderWidth: 1, borderColor: "#2D263A" },
  poster: { width: 94, height: 132, borderRadius: 10, backgroundColor: "#282033" },
  posterFallback: { alignItems: "center", justifyContent: "center" },
  posterLetter: { color: "#B18BFF", fontSize: 36, fontWeight: "900" },
  copy: { flex: 1, justifyContent: "center", gap: 6 },
  type: { color: "#B18BFF", fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  title: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  synopsis: { color: "#AAA3B5", fontSize: 12, lineHeight: 17 },
  meta: { color: "#827B8D", fontSize: 10, marginTop: 2 },
});
