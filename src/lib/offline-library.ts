export type OfflineVideo = {
  key: string; userId: string; contentId: number; title: string; sourceUrl: string;
  posterUrl: string | null; mimeType: string; size: number; savedAt: string; blob: Blob;
};
export type OfflinePost = {
  key: string; userId: string; contentId: number; title: string; savedAt: string;
  snapshot: { title: string; synopsis?: string | null; creatorName?: string; creatorUsername?: string; contentType?: string; imageUrl?: string | null; posterUrl?: string | null; playbackUrl?: string | null; publishedAt?: string | null; viewsCount?: number; likesCount?: number; commentsCount?: number };
  imageBlob: Blob | null;
};
const DB_NAME = "genos-offline-library";
const DB_VERSION = 2;
const VIDEO_STORE = "videos";
const POST_STORE = "posts";
export const OFFLINE_VIDEO_LIMIT = 10;
export const OFFLINE_POST_LIMIT = 30;

function openLibrary(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(VIDEO_STORE)) db.createObjectStore(VIDEO_STORE, { keyPath: "key" });
      if (!db.objectStoreNames.contains(POST_STORE)) db.createObjectStore(POST_STORE, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Bibliothèque locale inaccessible."));
  });
}

async function getAll<T>(storeName: string): Promise<T[]> {
  const db = await openLibrary();
  const result = await new Promise<T[]>((resolve, reject) => {
    const request = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result as T[]);
    request.onerror = () => reject(request.error ?? new Error("Lecture de la bibliothèque impossible."));
  });
  db.close();
  return result;
}

async function put<T>(storeName: string, record: T): Promise<void> {
  const db = await openLibrary();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Enregistrement local impossible."));
    tx.onabort = () => reject(tx.error ?? new Error("Enregistrement interrompu."));
  });
  db.close();
}

async function remove(storeName: string, key: string): Promise<void> {
  const db = await openLibrary();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Suppression impossible."));
  });
  db.close();
}

async function downloadBlob(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok || response.status !== 200) throw new Error("Téléchargement impossible : média indisponible.");
  const blob = await response.blob();
  if (!blob.size) throw new Error("Le fichier téléchargé est vide.");
  return blob;
}

export async function saveOfflineVideo(input: { userId: string; contentId: number; title: string; sourceUrl: string; posterUrl?: string | null }): Promise<void> {
  const key = `${input.userId}:${input.contentId}`;
  const records = (await getAll<OfflineVideo>(VIDEO_STORE)).filter((item) => item.userId === input.userId);
  if (records.some((item) => item.key === key)) return;
  if (records.length >= OFFLINE_VIDEO_LIMIT) throw new Error("La limite de 10 vidéos hors ligne est atteinte. Supprimez-en une avant d’en ajouter.");
  const blob = await downloadBlob(input.sourceUrl);
  await put(VIDEO_STORE, {
    key, userId: input.userId, contentId: input.contentId, title: input.title,
    sourceUrl: input.sourceUrl, posterUrl: input.posterUrl ?? null,
    mimeType: blob.type || "video/mp4", size: blob.size, savedAt: new Date().toISOString(), blob,
  } satisfies OfflineVideo);
}

export async function listOfflineVideos(userId: string): Promise<OfflineVideo[]> {
  return (await getAll<OfflineVideo>(VIDEO_STORE)).filter((item) => item.userId === userId).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
export async function deleteOfflineVideo(userId: string, contentId: number): Promise<void> {
  await remove(VIDEO_STORE, `${userId}:${contentId}`);
}

export async function saveOfflinePost(input: { userId: string; contentId: number; snapshot: OfflinePost["snapshot"] }): Promise<void> {
  const key = `${input.userId}:${input.contentId}`;
  const records = (await getAll<OfflinePost>(POST_STORE)).filter((item) => item.userId === input.userId);
  if (records.some((item) => item.key === key)) return;
  if (records.length >= OFFLINE_POST_LIMIT) throw new Error("La limite de 30 publications hors ligne est atteinte. Supprimez-en une avant d’en ajouter.");
  const imageUrl = input.snapshot.posterUrl || input.snapshot.imageUrl || null;
  const imageBlob = imageUrl ? await downloadBlob(imageUrl).catch(() => null) : null;
  await put(POST_STORE, {
    key, userId: input.userId, contentId: input.contentId, title: input.snapshot.title,
    savedAt: new Date().toISOString(), snapshot: input.snapshot, imageBlob,
  } satisfies OfflinePost);
}
export async function listOfflinePosts(userId: string): Promise<OfflinePost[]> {
  return (await getAll<OfflinePost>(POST_STORE)).filter((item) => item.userId === userId).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
export async function deleteOfflinePost(userId: string, contentId: number): Promise<void> {
  await remove(POST_STORE, `${userId}:${contentId}`);
}
export async function getOfflineLibraryCounts(userId: string) {
  const [videos, posts] = await Promise.all([listOfflineVideos(userId), listOfflinePosts(userId)]);
  return { videos: videos.length, posts: posts.length };
}

export async function isOfflineVideoSaved(userId: string, contentId: number): Promise<boolean> {
  return (await listOfflineVideos(userId)).some((item) => item.contentId === contentId);
}
export async function isOfflinePostSaved(userId: string, contentId: number): Promise<boolean> {
  return (await listOfflinePosts(userId)).some((item) => item.contentId === contentId);
}
