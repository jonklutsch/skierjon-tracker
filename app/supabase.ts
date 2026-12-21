import { createClient } from "@supabase/supabase-js";

function createTrackerClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );
}

declare global {
  interface Window {
    __skierjonSupabase?: ReturnType<typeof createTrackerClient>;
  }
}

// Keep the browser client across page navigation and development refreshes.
// Never store a user's session on the server global.
export const supabase =
  typeof window === "undefined"
    ? createTrackerClient()
    : (window.__skierjonSupabase ??= createTrackerClient());
