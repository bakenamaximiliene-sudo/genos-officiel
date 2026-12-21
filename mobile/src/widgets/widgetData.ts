import * as FileSystem from "expo-file-system/legacy";
import { widgetsDirectory } from "expo-widgets";
import { supabase } from "../lib/supabase";
import GenosHomeWidget, { type GenosWidgetCover } from "./GenosHomeWidget";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const SECTIONS = ["duel", "moviebox", "dramas", "shorts"] as const;

async function cacheCover(url: string | null, key: string): Promise<string> {
  if (!url || !widgetsDirectory) return "";
  const safeKey = key.replace(/[^a-z0-9_-]/gi, "_");
  const destination = `${widgetsDirectory.replace(/\/$/, "")}/${safeKey}.jpg`;
  try {
    const info = await FileSystem.getInfoAsync(destination);
    if (!info.exists) await FileSystem.downloadAsync(url, destination);
    return destination;
  } catch {
    return "";
  }
}

export async function refreshGenosWidget(): Promise<void> {
  if (!supabase) return;
  const weekIndex = Math.floor(Date.now() / WEEK_MS) % SECTIONS.length;
  const section = SECTIONS[weekIndex];
  let headline = "La sélection GENOS";
  let subtitle = "Une rubrique différente chaque semaine";
  const covers: GenosWidgetCover[] = [];

  if (section === "duel") {
    const now = new Date().toISOString();
    const { data } = await supabase
      .from("monthly_anime_vote_events")
      .select("id,title,left_name,left_image_url,right_name,right_image_url,starts_at,ends_at")
      .lte("starts_at", now)
      .gte("ends_at", now)
      .order("starts_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) {
      headline = data.title || "Duel animé de la semaine";
      subtitle = `${data.left_name} ⚔ ${data.right_name}`;
      const [left, right] = await Promise.all([
        cacheCover(data.left_image_url, `duel-${data.id}-left`),
        cacheCover(data.right_image_url, `duel-${data.id}-right`),
      ]);
      covers.push({ title: data.left_name, uri: left }, { title: data.right_name, uri: right });
    } else {
      headline = "Prochain duel animé";
      subtitle = "Le prochain duel apparaîtra ici dès sa programmation.";
    }
  } else {
    const contentType = section === "shorts" ? "short" : section === "dramas" ? "drama" : null;
    let query = supabase
      .from("published_contents")
      .select("id,title,content_type,poster_path,image_url,views_count")
      .eq("status", "published")
      .eq("rights_confirmed", true)
      .order("views_count", { ascending: false, nullsFirst: false })
      .limit(4);
    if (section === "moviebox") query = query.not("project_id", "is", null);
    if (contentType) query = query.eq("content_type", contentType);
    const { data } = await query;
    headline = section === "moviebox" ? "Tendances Movie Box" : section === "dramas" ? "Dramas populaires" : "Shorts populaires";
    subtitle = "Les contenus les plus regardés cette semaine";
    for (const item of data ?? []) {
      const uri = await cacheCover(item.poster_path || item.image_url, `content-${item.id}`);
      covers.push({ title: item.title, uri });
    }
  }

  GenosHomeWidget.updateSnapshot({
    section: section === "duel" ? "DUEL ANIMÉ" : section === "moviebox" ? "MOVIE BOX" : section === "dramas" ? "DRAMAS" : "SHORTS",
    headline,
    subtitle,
    covers,
  });
}
