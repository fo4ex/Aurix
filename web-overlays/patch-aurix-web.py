from pathlib import Path

p = Path("public/app.js")
s = p.read_text(encoding="utf-8")

def replace_once(old, new, label):
    global s
    count = s.count(old)
    if count != 1:
        raise SystemExit(f"AURIX web patch failed at {label}: expected 1 match, got {count}")
    s = s.replace(old, new, 1)

replace_once("""  async function api(path, opts = {}) {
    try {
      const res = await fetch(path, {
        headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
        ...opts,
      });
      const text = await res.text();
      try { return { ok: res.ok, status: res.status, data: JSON.parse(text) }; }
      catch { return { ok: res.ok, status: res.status, data: text }; }
    } catch (err) {
      if (err?.name === "AbortError") return { ok: false, aborted: true, status: 0, data: null };
      return { ok: false, status: 0, data: null, error: String(err) };
    }
  }
""", """  const MUSIC_API_ENDPOINT = `${String(window.AURIX_SUPABASE_URL || "").replace(/\\/$/, "")}/functions/v1/aurix-music-api`;
  const MUSIC_TOKEN_KEY = "aurix_yandex_music_token_v1";
  function musicApiUrl(path) { return `${MUSIC_API_ENDPOINT}?path=${encodeURIComponent(path)}`; }
  async function api(path, opts = {}) {
    try {
      const headers = { "Content-Type": "application/json", apikey: window.AURIX_SUPABASE_ANON_KEY || "", ...(opts.headers || {}) };
      const token = localStorage.getItem(MUSIC_TOKEN_KEY) || "";
      if (token) headers["x-yandex-token"] = token;
      const res = await fetch(musicApiUrl(path), { ...opts, headers });
      const text = await res.text();
      let data; try { data = JSON.parse(text); } catch { data = text; }
      if (path === "/api/auth/token" && res.ok && data?.ok && opts.body) {
        try { localStorage.setItem(MUSIC_TOKEN_KEY, JSON.parse(opts.body).token); } catch {}
      }
      if (path === "/api/auth/logout" && res.ok) localStorage.removeItem(MUSIC_TOKEN_KEY);
      return { ok: res.ok, status: res.status, data };
    } catch (err) {
      if (err?.name === "AbortError") return { ok: false, aborted: true, status: 0, data: null };
      return { ok: false, status: 0, data: null, error: String(err) };
    }
  }
""", "API gateway")
replace_once('  const MUSIC_TOKEN_KEY = "aurix_yandex_music_token_v1";', """  const MUSIC_TOKEN_KEY = "aurix_yandex_music_token_v1";
  async function fetchLocalState(path, opts = {}) {
    const key = "aurix_local_state:" + path;
    const method = String(opts.method || "GET").toUpperCase();
    if (["POST", "PUT", "PATCH"].includes(method)) {
      const value = opts.body || "{}";
      try { JSON.parse(value); localStorage.setItem(key, value); }
      catch { return new Response(JSON.stringify({ error: "Invalid local state" }), { status: 400, headers: { "Content-Type": "application/json" } }); }
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    return new Response(localStorage.getItem(key) || "{}", { status: 200, headers: { "Content-Type": "application/json" } });
  }""", "local settings and playback state");
replace_once("""    // Put the complete CDN URI in a query parameter. Yandex cover paths contain
    // percent placeholders (%%) and long slash-separated paths; a wildcard path
    // can be decoded inconsistently by WebView/HTTP routers.
    return `/cover-image/${size}?uri=${encodeURIComponent(uri)}`;""", """    const cdn = String(uri).replace(/%%/g, size);
    return /^https?:\\/\\//i.test(cdn) ? cdn : `https://${cdn.replace(/^\\/+/, "")}`;""", "cover CDN")
replace_once("""        const res = await fetch(`/api/auth/device/${action}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: current.signal,
        });""", """        const route = `/api/auth/device/${action}`;
        const res = await fetch(musicApiUrl(route), {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: window.AURIX_SUPABASE_ANON_KEY || "" },
          body: JSON.stringify(body),
          signal: current.signal,
        });""", "device auth gateway")
replace_once("""    if (phase === "authorized") {
      statusEl.textContent = "Вход подтверждён!";""", """    if (phase === "authorized") {
      if (data?.access_token) localStorage.setItem(MUSIC_TOKEN_KEY, data.access_token);
      statusEl.textContent = "Вход подтверждён!";""", "persist Yandex token")
replace_once("""  function startOAuthLogin() {
    if (isAndroidNative() && window.AndroidBridge.openOAuthLogin) window.AndroidBridge.openOAuthLogin();
    else openDeviceAuthModal();
  }""", """  function startOAuthLogin() {
    if (isAndroidNative() && window.AndroidBridge.openOAuthLogin) window.AndroidBridge.openOAuthLogin();
    else if (window.aurixStartYandexOAuth) window.aurixStartYandexOAuth().catch((error) => showToast(error?.message || "Не удалось войти через Яндекс"));
    else showToast("Авторизация Яндекса ещё загружается. Попробуйте ещё раз.");
  }""", "web login fallback")
replace_once('fetch("/api/settings", {', 'fetchLocalState("/api/settings", {', "settings endpoint")
replace_once('fetch("/api/playback-state", {', 'fetchLocalState("/api/playback-state", {', "playback endpoint")
replace_once('fetch(`/api/prefetch/${encodeURIComponent(nextTrackObj.id)}?net=${net}`, { method: "POST" }).catch(() => {});', 'api(`/api/prefetch/${encodeURIComponent(nextTrackObj.id)}?net=${net}`, { method: "POST" });', "prefetch endpoint")
replace_once('    $("btn-token-device").addEventListener("click", openDeviceAuthModal);', '    $("btn-token-device").addEventListener("click", openDeviceAuthModal);\n    if (!isAndroidNative()) { $("btn-token-device").classList.add("hidden"); $("btn-token-device").disabled = true; }', "hide unsupported web device auth")

replace_once("""    if (!res.ok || !res.data || res.data.offline) {
      $("home-offline-card").classList.remove("hidden");
      if (!state.home.chartTracks.length) {
        $("chart-list").innerHTML = '<div class="empty-msg">Офлайн-режим</div>';
        $("releases-row").innerHTML = '<div class="empty-msg">Нет сети</div>';
      }
      return;
    }
""", """    if (!res.ok || !res.data || res.data.offline) {
      const providerMessage = res.status === 451
        ? "Музыкальный сервис отклонил запрос (451)"
        : res.status === 501
          ? "Раздел ещё не поддерживается сервером (501)"
          : "Нет подключения к каталогу";
      $("home-offline-card").classList.remove("hidden");
      if (!state.home.chartTracks.length) {
        $("chart-list").innerHTML = '<div class="empty-msg">' + providerMessage + '</div>';
        $("releases-row").innerHTML = '<div class="empty-msg">' + providerMessage + '</div>';
      }
      if (res.status === 451) showToast("Интернет работает, но музыкальный сервис вернул отказ 451.", 4500);
      return;
    }
""", "distinguish provider errors from offline");

replace_once("""    const fullStreamUrl = `${window.location.origin}${meta.streamUrl}`;""", """    const fullStreamUrl = /^https?:\\/\\//i.test(meta.streamUrl) ? meta.streamUrl : `${window.location.origin}${meta.streamUrl}`;""", "absolute preview URLs")

replace_once("""  async function downloadTrack(track, sourceBtn = null) {
    if (!track) return;
    if (typeof window.aurixCanDownloadOffline === "function" && !window.aurixCanDownloadOffline()) {
      showToast("Офлайн-загрузка доступна с Premium или Lifetime AURIX");
      return;
    }
    const net = getNetType();
    if (state.settings.wifiOnlyDownload && net === "cellular") {""", """  async function downloadTrack(track, sourceBtn = null) {
    if (!track) return;
    if (typeof window.aurixCanDownloadOffline === "function" && !window.aurixCanDownloadOffline()) {
      showToast("Офлайн-загрузка доступна с Premium или Lifetime AURIX");
      return;
    }
    const net = getNetType();
    if (!isAndroidNative()) {
      if (track.source !== "audius" || !track.downloadable) {
        showToast("Этот источник не предоставляет разрешённое скачивание полного трека.");
        return;
      }
      const downloadTab = window.open("about:blank", "_blank");
      showToast("Проверяю разрешение на скачивание: " + track.title);
      const meta = await api("/api/download-meta/" + encodeURIComponent(track.id));
      if (!meta.ok || !meta.data?.downloadUrl) {
        if (downloadTab) downloadTab.close();
        showToast(meta.data?.error || "Скачивание недоступно для этого трека.");
        return;
      }
      if (downloadTab) downloadTab.location.href = meta.data.downloadUrl;
      else window.location.href = meta.data.downloadUrl;
      showToast("Открываю файл для скачивания");
      return;
    }
    if (state.settings.wifiOnlyDownload && net === "cellular") {""", "authorized Audius browser downloads");


replace_once("""    updateNextVibeArtists();
  }

  function applyCollectionData""", """    updateNextVibeArtists();
    loadRegionalCatalog();
  }

  async function loadRegionalCatalog(force = false) {
    const host = $("view-home");
    if (!host) return;
    let root = $("aurix-regional-catalog");
    if (!root) {
      root = document.createElement("section");
      root.id = "aurix-regional-catalog";
      root.className = "sec";
      root.innerHTML = '<div class="sec-head"><h2>Музыка мира</h2><button type="button" class="sec-action" id="aurix-regional-reload">Обновить</button></div><div id="aurix-regional-content"><div class="empty-msg">Загружаем подборки…</div></div>';
      const chart = $("chart-list")?.closest(".sec");
      if (chart) chart.insertAdjacentElement("afterend", root);
      else host.appendChild(root);
      $("aurix-regional-reload")?.addEventListener("click", () => loadRegionalCatalog(true));
    }
    if (root.dataset.loading === "1" || (root.dataset.loaded === "1" && !force)) return;
    root.dataset.loading = "1";
    const content = $("aurix-regional-content");
    content.innerHTML = '<div class="empty-msg">Загружаем музыку из разных регионов…</div>';
    try {
      const result = await api("/api/regional");
      if (!result.ok || !Array.isArray(result.data?.sections)) throw new Error(result.data?.error || "Каталог регионов временно недоступен");
      content.replaceChildren();
      const sections = result.data.sections.filter(section => Array.isArray(section.tracks) && section.tracks.length);
      if (!sections.length) {
        content.innerHTML = '<div class="empty-msg">Пока нет доступных треков. Попробуйте обновить позже.</div>';
        return;
      }
      sections.forEach(section => {
        const block = document.createElement("div");
        block.className = "aurix-region-block";
        block.style.marginTop = "14px";
        const heading = document.createElement("h3");
        heading.textContent = section.name || section.id || "Музыка";
        heading.style.cssText = "font-size:16px;margin:0 0 8px";
        const card = document.createElement("div");
        card.className = "lg lg-list-card";
        card.style.borderRadius = "18px";
        const body = document.createElement("div");
        body.className = "lg-body track-list";
        card.appendChild(body);
        block.append(heading, card);
        content.appendChild(block);
        renderTrackRows(body, section.tracks, { source: section.name || "Музыка мира" });
      });
      root.dataset.loaded = "1";
    } catch (error) {
      content.textContent = error?.message || "Не удалось загрузить региональный каталог.";
    } finally {
      root.dataset.loading = "0";
    }
  }

  function applyCollectionData""", "regional catalog UI");


replace_once("""  window.__onOAuthComplete = async function (token) {
    if (!token) return;
    showToast("Подключение музыкального аккаунта…");
    const res = await api("/api/auth/token", { method: "POST", body: JSON.stringify({ token }) });
    if (res.ok && res.data?.ok) {
      haptic("confirm");
      showToast("Вы вошли в Яндекс Музыку");
      state.collection.loadedAt = 0;
      await bootstrap();
      if (state.tab === "collection") await loadCollection(true);
    } else {
      showToast(res.data?.error || "Ошибка авторизации");
    }
  };""", """  window.__onOAuthComplete = async function (token) {
    const accessToken = String(token || "").trim().replace(/^\\s*(OAuth|Bearer)\\s+/i, "");
    if (!accessToken) return false;
    // Persist before the network check: a WebView restore must not lose a completed OAuth.
    localStorage.setItem(MUSIC_TOKEN_KEY, accessToken);
    showToast("Подключение музыкального аккаунта…");
    const res = await api("/api/auth/token", { method: "POST", body: JSON.stringify({ token: accessToken }) });
    if (res.ok && res.data?.ok) {
      state.account = res.data.account || { authenticated: true, displayName: "Яндекс ID", email: "Аккаунт подключён" };
      renderAccountUI();
      localStorage.removeItem("aurix_yandex_oauth_pending_v1");
      haptic("confirm");
      showToast("Вы вошли в Яндекс Музыку");
      state.collection.loadedAt = 0;
      await bootstrap();
      if (state.tab === "collection") await loadCollection(true);
      return true;
    }
    const status = Number(res.status || 0);
    if (status === 403 || status === 451 || status === 0 || status >= 500) {
      // OAuth itself succeeded. Keep the linked ID visible even when Music API
      // cannot currently verify the profile; this is not a signed-out state.
      state.account = {
        authenticated: true, uid: null, login: null,
        displayName: "Яндекс ID", email: "Профиль временно недоступен", hasPlus: false
      };
      renderAccountUI();
      localStorage.removeItem("aurix_yandex_oauth_pending_v1");
      await bootstrap();
      showToast(status === 451
        ? "Яндекс ID подключён, но музыкальный сервис вернул 451."
        : "Яндекс ID подключён. Проверка музыкального профиля временно недоступна.");
      return true;
    }
    localStorage.removeItem(MUSIC_TOKEN_KEY);
    localStorage.removeItem("aurix_yandex_oauth_pending_v1");
    state.account = { authenticated: false };
    renderAccountUI();
    showToast(res.data?.error || "Яндекс не подтвердил доступ к музыкальному аккаунту.");
    return false;
  };""", "persist and distinguish Yandex ID login from Music API availability");

replace_once("""  async function refreshAccountBackground() {
    const res = await api("/api/account");
    if (!res.ok || !res.data) return;
    if (res.data.account) state.account = res.data.account;""", """  async function refreshAccountBackground() {
    const res = await api("/api/account");
    if (!res.ok || !res.data) {
      if (res.status === 401) {
        localStorage.removeItem(MUSIC_TOKEN_KEY);
        state.account = { authenticated: false };
        renderAccountUI();
      }
      return;
    }
    if (res.data.account?.authenticated) state.account = res.data.account;
    else if (!localStorage.getItem(MUSIC_TOKEN_KEY)) state.account = res.data.account || { authenticated: false };""", "keep linked ID on provider denial");

replace_once("""    const homePromise = loadHome();
    const res = await api("/api/bootstrap");
    if (res.ok && res.data) {
      state.account = res.data.account || { authenticated: false };""", """    const homePromise = loadHome();
    const hasSavedYandexToken = !!localStorage.getItem(MUSIC_TOKEN_KEY);
    if (hasSavedYandexToken && !state.account.authenticated) {
      state.account = {
        authenticated: true, uid: null, login: null,
        displayName: "Яндекс ID", email: "Проверяем музыкальный профиль", hasPlus: false
      };
      renderAccountUI();
    }
    const res = await api("/api/bootstrap");
    if (res.ok && res.data) {
      if (res.data.account?.authenticated) state.account = res.data.account;
      else if (!localStorage.getItem(MUSIC_TOKEN_KEY)) state.account = res.data.account || { authenticated: false };""", "restore saved Yandex session before bootstrap");

p.write_text(s, encoding="utf-8")
print("AURIX web API, cover routing, and provider error-state patch applied.")
