import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://slajonfkgihscfdvwqyy.supabase.co";
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_qtNonaHRqRXLnXmKWFC2oQ_qlXn3kVh";

const secureSessionStorage = {
  async getItem(key: string): Promise<string | null> {
    const countValue = await SecureStore.getItemAsync(`${key}.chunk-count`);
    if (countValue) {
      const count = Number(countValue);
      if (!Number.isInteger(count) || count < 1 || count > 32) {
        await this.removeItem(key);
        return null;
      }
      const chunks = await Promise.all(
        Array.from({ length: count }, (_, index) =>
          SecureStore.getItemAsync(`${key}.chunk-${index}`),
        ),
      );
      if (chunks.some((chunk) => chunk === null)) {
        await this.removeItem(key);
        return null;
      }
      return chunks.join("");
    }
    return SecureStore.getItemAsync(key);
  },
  async setItem(key: string, value: string): Promise<void> {
    await this.removeItem(key);
    const chunkSize = 500;
    const chunks = value.match(new RegExp(`[\\s\\S]{1,${chunkSize}}`, "g")) ?? [""];
    if (chunks.length > 32) {
      throw new Error("La session GENOS dépasse la capacité de stockage sécurisé.");
    }
    await Promise.all(
      chunks.map((chunk, index) =>
        SecureStore.setItemAsync(`${key}.chunk-${index}`, chunk),
      ),
    );
    await SecureStore.setItemAsync(`${key}.chunk-count`, String(chunks.length));
  },
  async removeItem(key: string): Promise<void> {
    const countValue = await SecureStore.getItemAsync(`${key}.chunk-count`);
    const count = Number(countValue);
    if (Number.isInteger(count) && count > 0 && count <= 32) {
      await Promise.all(
        Array.from({ length: count }, (_, index) =>
          SecureStore.deleteItemAsync(`${key}.chunk-${index}`),
        ),
      );
    }
    await SecureStore.deleteItemAsync(`${key}.chunk-count`);
    await SecureStore.deleteItemAsync(key);
  },
};

export const supabase =
  supabaseUrl && supabasePublishableKey
    ? createClient(supabaseUrl, supabasePublishableKey, {
        auth: {
          storage: secureSessionStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

export const hasMobileBackendConfig = Boolean(supabase);
