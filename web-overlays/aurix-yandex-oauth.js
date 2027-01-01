(() => {
  "use strict";
  const API_BASE = String(window.AURIX_SUPABASE_URL || "").replace(/\/$/, "") + "/functions/v1/aurix-music-api";
  const TOKEN_KEY = "aurix_yandex_music_token_v1";
  const STATE_KEY = "aurix_yandex_oauth_state_v1";
  const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  function consumeCallback() {
    if (!location.hash || !location.hash.includes("yandex_oauth_")) return;
    const params = new URLSearchParams(location.hash.slice(1));
    const token = params.get("yandex_oauth_token");
    const returnedState = params.get("yandex_oauth_state") || "";
    const expectedState = localStorage.getItem(STATE_KEY) || "";
    if (token && returnedState && expectedState && returnedState === expectedState) {
      localStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem("aurix_yandex_oauth_result", "success");
    } else if (params.has("yandex_oauth_error")) {
      sessionStorage.setItem("aurix_yandex_oauth_result", params.get("yandex_oauth_error") || "Не удалось войти через Яндекс");
    }
    localStorage.removeItem(STATE_KEY);
    history.replaceState(null, "", location.pathname + location.search);
  }
  async function start(returnTo) {
    if (!window.crypto?.getRandomValues || !window.crypto?.subtle) throw new Error("Безопасная авторизация недоступна в этом браузере.");
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const nonce = b64url(crypto.getRandomValues(new Uint8Array(32)));
    localStorage.setItem(STATE_KEY, nonce);
    const response = await fetch(API_BASE + "?path=%2Fapi%2Fauth%2Fyandex%2Fstart", {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": window.AURIX_SUPABASE_ANON_KEY || "" },
      body: JSON.stringify({ verifier, nonce, returnTo: returnTo || (window.location.origin + window.location.pathname) })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.authorizeUrl) {
      localStorage.removeItem(STATE_KEY);
      throw new Error(data.error || "Не удалось начать авторизацию Яндекса.");
    }
    location.assign(data.authorizeUrl);
  }
  consumeCallback();
  window.aurixStartYandexOAuth = start;
})();