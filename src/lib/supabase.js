import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './config';

export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

// A separate, unsaved sign-in for resetting a password. The app itself is not signed
// in until the new password is set, so a problem on the way can still be shown.
export const createResetClient = () =>
  createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
      storageKey: 'password-reset',
    },
  });

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { storage: AsyncStorage, detectSessionInUrl: false },
    })
  : null;
