from pathlib import Path
import re

p = Path("extracted/ui/app.js")
if not p.is_file():
    raise SystemExit(f"Android UI source not found: {p}")
s = p.read_text(encoding="utf-8")
start = s.find("  const MUSIC_API_ENDPOINT = ")
end_marker = "\n\n  // Replace failed CDN artwork requests"
if start >= 0:
    end = s.find(end_marker, start)
    if end < 0:
        raise SystemExit("Could not locate end of AURIX API helper")
else:
    start = s.find("  async function api(path, opts = {}) {")
    if start < 0:
        raise SystemExit("Could not locate existing API helper")
    brace = s.find(") {", start)
    if brace < 0:
        raise SystemExit("Could not locate API helper body")
    brace += 2
    depth = 0
    quote = None
    escaped = False
    end = None
    for i in range(brace, len(s)):
        ch = s[i]
        if quote:
            if escaped:
                escaped = False
            elif ch == "\\\\":
                escaped = True
            elif ch == quote:
                quote = None
            continue
        if ch in ("\\\"", "'", "`"):
            quote = ch
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                end = i + 1
                break
    if end is None:
        raise SystemExit("Could not parse existing API helper")

new = r'''  const MUSIC_API_ENDPOINT = `${String(window.AURIX_SUPABASE_URL || "").replace(/\/$/, "")}/functions/v1/aurix-music-api`;
  const MUSIC_TOKEN_KEY = "aurix_yandex_music_token_v1";
  // Android runs the Rust API on localhost. Keep auth in its persistent auth.json,
  // never in WebView localStorage: the Rust server port changes after each launch.
  function musicApiUrl(path) {
    return isAndroidNative() ? path : `${MUSIC_API_ENDPOINT}?path=${encodeURIComponent(path)}`;
  }
  async function api(path, opts = {}) {
    try {
      const native = isAndroidNative();
      const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
      if (!native) {
        headers.apikey = window.AURIX_SUPABASE_ANON_KEY || "";
        const token = localStorage.getItem(MUSIC_TOKEN_KEY) || "";
        if (token) headers["x-yandex-token"] = token;
      }
      const res = await fetch(musicApiUrl(path), { ...opts, headers });
      const text = await res.text();
      let data; try { data = JSON.parse(text); } catch { data = text; }
      if (!native && path === "/api/auth/token" && res.ok && data?.ok && opts.body) {
        try { localStorage.setItem(MUSIC_TOKEN_KEY, JSON.parse(opts.body).token); } catch {}
      }
      if (!native && path === "/api/auth/logout" && res.ok) localStorage.removeItem(MUSIC_TOKEN_KEY);
      return { ok: res.ok, status: res.status, data };
    } catch (err) {
      if (err?.name === "AbortError") return { ok: false, aborted: true, status: 0, data: null };
      return { ok: false, status: 0, data: null, error: String(err) };
    }
  }'''
s = s[:start] + new + s[end:]
s = re.sub(
    r"if\s*\(\s*data\??\.access_token\s*\)\s*localStorage\.setItem\(MUSIC_TOKEN_KEY,\s*data\.access_token\);",
    "if (!isAndroidNative() && data?.access_token) localStorage.setItem(MUSIC_TOKEN_KEY, data.access_token);",
    s
)
if "return isAndroidNative() ? path :" not in s:
    raise SystemExit("Native API routing verification failed")
if re.search(r"if\s*\(\s*data\??\.access_token\s*\)\s*localStorage\.setItem\(MUSIC_TOKEN_KEY", s):
    raise SystemExit("Unprotected WebView token persistence remains")
p.write_text(s, encoding="utf-8")
print("Android auth persistence routing applied.")

# Persist Supabase auth sessions in Android app-private SharedPreferences.
# WebView localStorage is scoped to localhost:<random Rust port>, so it is
# lost whenever the embedded Rust server chooses a different port.
auth_path = Path("extracted/ui/aurix-auth.js")
if not auth_path.is_file():
    raise SystemExit(f"Android auth source not found: {auth_path}")
auth = auth_path.read_text(encoding="utf-8")
old_client = 'client = window.supabase.createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" } });'
new_client = r'''const nativeStorage = typeof window.AndroidBridge !== "undefined" &&
      typeof window.AndroidBridge.getAuthStorage === "function" ? {
        getItem: async (key) => {
          const value = window.AndroidBridge.getAuthStorage(String(key));
          return value ? String(value) : null;
        },
        setItem: async (key, value) => {
          window.AndroidBridge.setAuthStorage(String(key), String(value));
        },
        removeItem: async (key) => {
          window.AndroidBridge.removeAuthStorage(String(key));
        }
      } : undefined;
    client = window.supabase.createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce", storage: nativeStorage }
    });'''
if old_client in auth:
    auth = auth.replace(old_client, new_client, 1)
elif "getAuthStorage(String(key))" not in auth:
    raise SystemExit("Could not locate Supabase createClient initialization")
auth_path.write_text(auth, encoding="utf-8")

main_path = Path("extracted/android/app/src/main/java/app/aurix/music/MainActivity.kt")
if not main_path.is_file():
    raise SystemExit(f"Android MainActivity not found: {main_path}")
kotlin = main_path.read_text(encoding="utf-8")
bridge_marker = "    inner class JsBridge {"
bridge_methods = r'''    inner class JsBridge {
        private fun validAuthStorageKey(key: String): Boolean =
            key.startsWith("sb-") && key.contains("-auth-token")

        @JavascriptInterface
        fun getAuthStorage(key: String): String {
            if (!validAuthStorageKey(key)) return ""
            return getSharedPreferences("aurix_supabase_auth", Context.MODE_PRIVATE)
                .getString(key, "") ?: ""
        }

        @JavascriptInterface
        fun setAuthStorage(key: String, value: String) {
            if (!validAuthStorageKey(key) || value.length > 65536) return
            getSharedPreferences("aurix_supabase_auth", Context.MODE_PRIVATE)
                .edit().putString(key, value).apply()
        }

        @JavascriptInterface
        fun removeAuthStorage(key: String) {
            if (!validAuthStorageKey(key)) return
            getSharedPreferences("aurix_supabase_auth", Context.MODE_PRIVATE)
                .edit().remove(key).apply()
        }
'''
if bridge_marker in kotlin and "fun getAuthStorage(key: String)" not in kotlin:
    kotlin = kotlin.replace(bridge_marker, bridge_methods, 1)
elif "fun getAuthStorage(key: String)" not in kotlin:
    raise SystemExit("Could not locate Android Javascript bridge")
main_path.write_text(kotlin, encoding="utf-8")

# Route Android artwork through the native Rust cover cache (RAM + persistent disk).
app_path = Path("extracted/ui/app.js")
app = app_path.read_text(encoding="utf-8")
cover_marker = '  function coverUrl(uri, size = "400x400") {\n    if (!uri)'
cover_replacement = (
    '  function coverUrl(uri, size = "400x400") {\n'
    '    if (uri && isAndroidNative()) return ' + chr(96) + '/cover-image/' + chr(36) + '{size}?uri=' + chr(36) + '{encodeURIComponent(String(uri))}' + chr(96) + ';\n'
    '    if (!uri)'
  )
if cover_marker in app:
    app = app.replace(cover_marker, cover_replacement, 1)
elif "/cover-image/" + chr(36) + "{size}?uri=" not in app:
    raise SystemExit("Could not locate coverUrl for native cache routing")
app_path.write_text(app, encoding="utf-8")

if "nativeStorage" not in auth or "storage: nativeStorage" not in auth:
    raise SystemExit("Supabase native storage adapter verification failed")
if "fun getAuthStorage(key: String)" not in kotlin:
    raise SystemExit("Android persistent auth bridge verification failed")
if "/cover-image/" + chr(36) + "{size}?uri=" not in app:
    raise SystemExit("Native cover-cache routing verification failed")
print("Android Telegram/Supabase session persistence and native cover cache applied.")
