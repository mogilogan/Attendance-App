export const PRIVACY_URL = 'https://mogilogan.github.io/Attendance-App/privacy.html';

// Both values are meant to ship inside the app. Never put a secret key here.
// Set the variables in .env to use another Supabase project, such as one for testing.
export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://hicldpirnjncgqbrharb.supabase.co';
export const SUPABASE_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_KEY || 'sb_publishable_jLYx12-QpbxtRVrfZvjWCg_bvf5UBwG';
