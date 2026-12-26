const SUPABASE_URL =
  "https://msgclmunkmqfvnfsuyps.supabase.co";

const SUPABASE_KEY =
  "PUT_PUBLISHABLE_KEY_HERE";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
