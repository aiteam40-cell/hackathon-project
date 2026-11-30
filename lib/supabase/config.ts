/**
 * Public Supabase settings. Only the project URL and the *publishable* (anon) key are ever sent to the browser;
 * Row Level Security in the database decides what each signed-in user can read or change.
 * Never put a secret / service-role key in a NEXT_PUBLIC_ variable.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);
