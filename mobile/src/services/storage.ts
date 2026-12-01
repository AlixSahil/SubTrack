import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const SESSION_KEY = 'subtrack_auth_session_v1';
const PREFS_KEY = 'subtrack_user_prefs_v1';

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return null;
    }
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },

  async deleteItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      return;
    }
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Safe no-op if already removed
    }
  },

  async saveSessionToken(token: string): Promise<void> {
    await this.setItem(SESSION_KEY, token);
  },

  async clearSessionToken(): Promise<void> {
    await this.deleteItem(SESSION_KEY);
  },
};

export const prefsStorage = {
  async load<T>(fallback: T): Promise<T> {
    try {
      const raw = await AsyncStorage.getItem(PREFS_KEY);
      if (!raw) return fallback;
      return { ...fallback, ...JSON.parse(raw) };
    } catch {
      return fallback;
    }
  },

  async save<T>(data: T): Promise<void> {
    try {
      await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(data));
    } catch {
      // Non-critical preference cache failure
    }
  },

  async clear(): Promise<void> {
    try {
      await AsyncStorage.removeItem(PREFS_KEY);
    } catch {
      // Ignore storage clear failure
    }
  },
};
