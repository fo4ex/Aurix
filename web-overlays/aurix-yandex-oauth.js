(() => {
  "use strict";
  const API_BASE = String(window.AURIX_SUPABASE_URL || "").replace(/\/$/, "") + "/functions/v1/aurix-music-api";
  const TOKEN_KEY = "aurix_yandex_music_token_v1";
  const STATE_KEY = "aurix_yandex_oauth_state_v1";
  const PENDING_KEY = "aurix_yandex_oauth_pending_v1";
  const ERROR_KEY = "aurix_yandex_oauth_error_v1";
  const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

  function consumeCallback() {
    const url = new URL(location.href);
    if (!url.hash || !url.hash.includes("yandex_oauth_")) return;
    const params = new URLSearchParams(url.hash.slice(1));
    const token = params.get("yandex_oauth_token");
    const returnedState = params.get("yandex_oauth_state") || "";
    // iOS may resume the Mini App in a fresh WebView with separate localStorage.
    const expectedState = url.searchParams.get("aurix_oauth_state") || localStorage.getItem(STATE_KEY) || "";

    if (token && returnedState && expectedState && returnedState === expectedState) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(PENDING_KEY, "1");
      localStorage.removeItem(ERROR_KEY);
      try { sessionStorage.setItem("aurix_yandex_oauth_result", "success"); } catch {}
    } else if (params.has("yandex_oauth_error") && returnedState && expectedState && returnedState === expectedState) {
      const message = params.get("yandex_oauth_error") || "Не удалось войти через Яндекс";
      localStorage.setItem(ERROR_KEY, message);
      try { sessionStorage.setItem("aurix_yandex_oauth_result", message); } catch {}
    } else if (token || params.has("yandex_oauth_error")) {
      localStorage.setItem(ERROR_KEY, "Не удалось подтвердить возврат авторизации. Запустите вход ещё раз.");
    }

    localStorage.removeItem(STATE_KEY);
    url.searchParams.delete("aurix_oauth_state");
    url.hash = "";
    history.replaceState(null, "", url.pathname + url.search);
  }

  async function start(returnTo) {
    if (!window.crypto?.getRandomValues || !window.crypto?.subtle) {
      throw new Error("Безопасная авторизация недоступна в этом браузере.");
    }
    if (!window.AURIX_SUPABASE_URL || !window.AURIX_SUPABASE_ANON_KEY) {
      throw new Error("Не настроено подключение AURIX к серверу авторизации.");
    }
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const nonce = b64url(crypto.getRandomValues(new Uint8Array(32)));
    localStorage.setItem(STATE_KEY, nonce);

    const callbackUrl = new URL(returnTo || (window.location.origin + window.location.pathname));
    callbackUrl.search = "";
    callbackUrl.hash = "";
    callbackUrl.searchParams.set("aurix_oauth_state", nonce);

    let response;
    try {
      response = await fetch(API_BASE + "?path=%2Fapi%2Fauth%2Fyandex%2Fstart", {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": window.AURIX_SUPABASE_ANON_KEY },
        body: JSON.stringify({ verifier, nonce, returnTo: callbackUrl.toString() })
      });
    } catch {
      localStorage.removeItem(STATE_KEY);
      throw new Error("Не удалось связаться с сервером авторизации. Проверьте интернет.");
    }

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