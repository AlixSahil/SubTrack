import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

WebBrowser.maybeCompleteAuthSession();

const CHUNK_SIZE = 1800;

/**
 * Stores large Supabase session payloads securely across chunked OS Keychain/Keystore entries
 * (avoiding the 2048-byte SecureStore item cap on iOS/Android) with web localStorage fallback.
 */
class ChunkedSecureStorage {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      try {
        return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
      } catch {
        return null;
      }
    }

    try {
      const countRaw = await SecureStore.getItemAsync(`${key}__chunks`);
      if (!countRaw) {
        return await SecureStore.getItemAsync(key);
      }
      const count = Number(countRaw);
      if (!Number.isInteger(count) || count <= 0) return null;

      const chunks: string[] = [];
      for (let i = 0; i < count; i++) {
        const part = await SecureStore.getItemAsync(`${key}__chunk_${i}`);
        if (part === null) return null;
        chunks.push(part);
      }
      return chunks.join('');
    } catch {
      return null;
    }
  }

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(key, value);
        }
      } catch {
        // Ignore browser storage quota errors
      }
      return;
    }

    await this.removeItem(key);
    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }

    const totalChunks = Math.ceil(value.length / CHUNK_SIZE);
    await SecureStore.setItemAsync(`${key}__chunks`, String(totalChunks));
    for (let i = 0; i < totalChunks; i++) {
      const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      await SecureStore.setItemAsync(`${key}__chunk_${i}`, slice);
    }
  }

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(key);
        }
      } catch {
        // Ignore
      }
      return;
    }

    try {
      const countRaw = await SecureStore.getItemAsync(`${key}__chunks`);
      if (countRaw) {
        const count = Number(countRaw);
        for (let i = 0; i < count; i++) {
          await SecureStore.deleteItemAsync(`${key}__chunk_${i}`);
        }
        await SecureStore.deleteItemAsync(`${key}__chunks`);
      }
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Safe no-op
    }
  }
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      !supabaseUrl.includes('your-project-ref.supabase.co') &&
      supabaseAnonKey !== 'your-supabase-anon-key',
  );
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured() || !supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in mobile/.env.',
    );
  }
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: new ChunkedSecureStorage(),
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === 'web',
      },
    });
  }
  return cachedClient;
}

export async function getSupabaseAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const { data } = await getSupabaseClient().auth.getSession();
  return data.session?.access_token ?? null;
}

export async function refreshSupabaseSession(): Promise<Session | null> {
  if (!isSupabaseConfigured()) return null;
  const { data, error } = await getSupabaseClient().auth.refreshSession();
  if (error) return null;
  return data.session;
}

export async function signInWithOAuthProvider(provider: 'google' | 'apple'): Promise<Session | null> {
  const supabase = getSupabaseClient();
  const redirectTo = Linking.createURL('auth-callback');

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: Platform.OS !== 'web',
    },
  });

  if (error) throw error;
  if (Platform.OS === 'web' || !data.url) {
    return null;
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success' || !result.url) {
    throw new Error('Authentication was cancelled.');
  }

  const hashPart = result.url.split('#')[1] ?? '';
  const queryPart = result.url.split('?')[1]?.split('#')[0] ?? '';
  const params = new URLSearchParams(hashPart || queryPart);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');

  if (accessToken && refreshToken) {
    const { data: sessionData, error: sessionErr } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (sessionErr) throw sessionErr;
    return sessionData.session;
  }

  const code = params.get('code');
  if (code) {
    const { data: exchangeData, error: exchangeErr } =
      await supabase.auth.exchangeCodeForSession(code);
    if (exchangeErr) throw exchangeErr;
    return exchangeData.session;
  }

  throw new Error('Failed to obtain OAuth session from redirect.');
}
