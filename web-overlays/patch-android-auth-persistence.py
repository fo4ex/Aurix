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
