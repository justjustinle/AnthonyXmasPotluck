import { createDemoBackend } from './demoBackend';
import { createSupabaseBackend } from './supabaseBackend';
import type { Backend } from './types';

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

/** Live Supabase when both env vars are set, otherwise Demo Mode. */
export function createBackend(): Backend {
  return url && key ? createSupabaseBackend(url, key) : createDemoBackend();
}
