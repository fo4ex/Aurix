(() => {
  "use strict";
  const tg = window.Telegram?.WebApp;
  const initData = tg?.initData || "";
  const endpoint = "https://jozhrylhbjcvltjtvipv.supabase.co/functions/v1/aurix-miniapp";
  const publishableKey = "sb_publishable_pnMFbM5UoXmMdZaeZlCvOg_G_nMiQUr";
  const $ = (id) => document.getElementById(id);

  async function api(action, extra = {}) {
    if (!initData) throw new Error("Открой Mini App через Telegram-бота AURIX.");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: publishableKey },
      body: JSON.stringify({ action, init_data: initData, ...extra })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Ошибка сервера AURIX.");
    return data;
  }

  const node = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  function init() {
    const grid = document.querySelector(".grid");
    if (!grid || $("aurix-social-panel")) return;

    const style = node("style");
    style.textContent = [
      ".aurix-social-panel{margin-top:12px}",
      ".aurix-social-panel[hidden],.aurix-social-view[hidden]{display:none!important}",
      ".aurix-social-panel h3{margin:0 0 12px;font-size:18px}",
      ".aurix-social-form{display:grid;grid-template-columns:1fr;gap:9px;margin:12px 0}",
      ".aurix-social-form input,.aurix-social-form select{width:100%;min-width:0;padding:12px 13px;border:1px solid #454057;border-radius:12px;background:#11101a;color:#fff;font:inherit}",
      ".aurix-social-button{border:0;border-radius:12px;padding:12px 14px;background:#a98aff;color:#171222;font-weight:750;font:inherit;cursor:pointer}",
      ".aurix-social-button.secondary{background:#302b40;color:#eee8ff}",
      ".aurix-social-button.danger{background:#442a36;color:#ffdce7}",
      ".aurix-social-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 0;border-bottom:1px solid #343143}",
      ".aurix-social-row:last-child{border-bottom:0}",
      ".aurix-social-meta{min-width:0;overflow-wrap:anywhere}",
      ".aurix-social-meta strong{display:block;font-size:14px}",
      ".aurix-social-meta small{display:block;color:#a6a4b5;margin-top:3px}",
      ".aurix-social-actions{display:flex;flex-wrap:wrap;gap:6px}",
      ".aurix-social-actions .aurix-social-button{font-size:12px;padding:8px 10px}",
      ".aurix-social-note{font-size:12px;color:#bca4ff;min-height:18px;margin:8px 0}",
      ".aurix-social-list{margin-top:8px}",
      ".aurix-social-section{padding-top:14px;margin-top:14px;border-top:1px solid #343143}"
    ].join("");
    document.head.appendChild(style);

    const addTile = (action, title, subtitle) => {
      const button = node("button", "tile");
      button.type = "button";
      button.dataset.aurixSocial = action;
      button.append(node("b", "", title), node("span", "muted", subtitle));
      grid.appendChild(button);
    };
    addTile("friends", "👥 Друзья", "Заявки и музыкальное окружение");
    addTile("shared_playlists", "🎼 Общие плейлисты", "Создавай и редактируй вместе");
    addTile("promo", "🎟 Промокод", "Применить скидку AURIX");
    addTile("profile", "👤 Профиль", "Имя и приватность");
    addTile("artist_follows", "🎤 Исполнители", "Подписки и релизы");
    addTile("jam_tools", "🎧 Jam Sync", "Синхронизация комнаты");

    const panel = node("section", "card aurix-social-panel");
    panel.id = "aurix-social-panel";
    panel.hidden = true;
    panel.innerHTML = [
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px">',
      '<h3 id="aurix-social-title">Социальные функции</h3>',
      '<button type="button" class="aurix-social-button secondary" id="aurix-social-close">Закрыть</button></div>',
      '<div class="aurix-social-view" id="aurix-promo-view" hidden>',
      '<div class="muted">IOS30 даёт скидку 30% и принимается только в Telegram на iPhone. Платформа проверяется сервером по данным Mini App.</div>',
      '<div class="aurix-social-form"><input id="aurix-promo-code" maxlength="24" placeholder="Промокод" autocomplete="off" autocapitalize="characters">',
      '<select id="aurix-promo-plan"><option value="premium">Premium</option><option value="lifetime">Lifetime</option></select>',
      '<button class="aurix-social-button" id="aurix-promo-apply" type="button">Применить промокод</button></div>',
      '<div class="aurix-social-note" id="aurix-promo-note"></div></div>',
      '<div class="aurix-social-view" id="aurix-friends-view" hidden>',
      '<div class="muted">Добавляй людей по их Telegram username. Принимай заявки только от тех, кого знаешь.</div>',
      '<div class="aurix-social-form"><input id="aurix-friend-username" maxlength="33" placeholder="@username" autocomplete="off">',
      '<button class="aurix-social-button" id="aurix-friend-send" type="button">Отправить заявку</button></div>',
      '<div class="aurix-social-note" id="aurix-friends-note"></div><div class="aurix-social-list" id="aurix-friends-list"></div></div>',
      '<div class="aurix-social-view" id="aurix-playlists-view" hidden>',
      '<div class="muted">Общие плейлисты доступны тебе и приглашённым друзьям. Полные треки воспроизводятся только через подключённый источник с нужными правами.</div>',
      '<div class="aurix-social-form"><input id="aurix-playlist-title" maxlength="100" placeholder="Название плейлиста">',
      '<select id="aurix-playlist-visibility"><option value="private">Только участники</option><option value="friends">Друзья</option><option value="unlisted">По приглашению</option></select>',
      '<button class="aurix-social-button" id="aurix-playlist-create" type="button">Создать плейлист</button></div>',
      '<div class="aurix-social-note" id="aurix-playlists-note"></div><div class="aurix-social-list" id="aurix-playlists-list"></div>',
      '<div class="aurix-social-section"><h3>Пригласить друга</h3><div class="aurix-social-form">',
      '<select id="aurix-invite-playlist"></select><input id="aurix-invite-username" maxlength="33" placeholder="@username друга">',
      '<select id="aurix-invite-role"><option value="editor">Редактор</option><option value="viewer">Только просмотр</option></select>',
      '<button class="aurix-social-button secondary" id="aurix-playlist-invite" type="button">Пригласить</button></div></div>',
      '<div class="aurix-social-section"><h3>Добавить трек по ID</h3><div class="aurix-social-form">',
      '<select id="aurix-track-playlist"></select><input id="aurix-track-id" maxlength="128" placeholder="ID трека источника">',
      '<input id="aurix-track-title" maxlength="200" placeholder="Название трека"><input id="aurix-track-artist" maxlength="200" placeholder="Исполнитель">',
      '<button class="aurix-social-button secondary" id="aurix-track-add" type="button">Добавить трек</button></div></div></div>'
    ].join("");
    panel.insertAdjacentHTML("beforeend", [
      '<div class="aurix-social-view" id="aurix-profile-view" hidden><div class="muted">Настрой имя и видимость активности.</div><div class="aurix-social-form"><input id="aurix-profile-name" maxlength="64" placeholder="Имя профиля"><select id="aurix-profile-visibility"><option value="private">Приватный</option><option value="friends">Только друзья</option><option value="public">Публичный</option></select><button class="aurix-social-button" id="aurix-profile-save" type="button">Сохранить профиль</button></div><div class="aurix-social-note" id="aurix-profile-note"></div></div>',
      '<div class="aurix-social-view" id="aurix-artists-view" hidden><div class="muted">Подписки сохраняются в аккаунте. Доставка push-уведомлений о релизах ещё требует отдельного сервиса доставки.</div><div class="aurix-social-form"><input id="aurix-artist-id" maxlength="128" placeholder="ID исполнителя Яндекс Музыки"><input id="aurix-artist-name" maxlength="200" placeholder="Имя исполнителя"><button class="aurix-social-button" id="aurix-artist-follow" type="button">Подписаться</button></div><div class="aurix-social-note" id="aurix-artists-note"></div><div id="aurix-artists-list" class="aurix-social-list"></div></div>',
      '<div class="aurix-social-view" id="aurix-jam-view" hidden><div class="muted">Ведущий комнаты может отправлять состояние трека и позиции. Участники могут читать текущее состояние. Для автоматической синхронизации клиентов потребуется realtime-подписка.</div><div class="aurix-social-form"><input id="aurix-jam-room" maxlength="36" placeholder="ID Jam-комнаты"><button class="aurix-social-button secondary" id="aurix-jam-state" type="button">Получить состояние</button><input id="aurix-jam-track" maxlength="128" placeholder="ID текущего трека"><input id="aurix-jam-position" type="number" min="0" max="86400000" value="0" placeholder="Позиция, мс"><select id="aurix-jam-playing"><option value="true">Воспроизведение</option><option value="false">Пауза</option></select><button class="aurix-social-button" id="aurix-jam-sync" type="button">Синхронизировать</button><button class="aurix-social-button danger" id="aurix-jam-close" type="button">Закрыть Jam</button></div><div class="aurix-social-note" id="aurix-jam-note"></div></div>'
    ].join(""));
    grid.insertAdjacentElement("afterend", panel);

    let playlistsCache = [];
    const note = (id, text, error = false) => {
      const target = $(id);
      if (target) {
        target.textContent = text;
        target.style.color = error ? "#ff9b9b" : "";
      }
    };
    const setView = (view) => {
      panel.hidden = false;
      $("aurix-friends-view").hidden = view !== "friends";
      $("aurix-playlists-view").hidden = view !== "shared_playlists";
      $("aurix-promo-view").hidden = view !== "promo";
      $("aurix-profile-view").hidden = view !== "profile";
      $("aurix-artists-view").hidden = view !== "artist_follows";
      $("aurix-jam-view").hidden = view !== "jam_tools";
      $("aurix-social-title").textContent = ({friends:"Друзья",promo:"Промокод",shared_playlists:"Общие плейлисты",profile:"Профиль",artist_follows:"Исполнители",jam_tools:"Jam Sync"})[view] || "AURIX";
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
    $("aurix-social-close").addEventListener("click", () => { panel.hidden = true; });

    async function loadFriends() {
      note("aurix-friends-note", "Загружаю список…");
      try {
        const data = await api("friends");
        const list = $("aurix-friends-list");
        list.replaceChildren();
        const rows = data.friendships || [];
        if (!rows.length) list.appendChild(node("p", "muted", "Пока нет друзей и заявок."));
        rows.forEach((friend) => {
          const row = node("div", "aurix-social-row");
          const meta = node("div", "aurix-social-meta");
          const username = friend.telegram_username ? "@" + friend.telegram_username : "Telegram не указан";
          meta.append(node("strong", "", friend.display_name || "Пользователь AURIX"));
          meta.append(node("small", "", username + " · " + (friend.status === "accepted" ? "друг" : friend.direction === "incoming" ? "входящая заявка" : "заявка отправлена")));
          row.appendChild(meta);
          const actions = node("div", "aurix-social-actions");
          if (friend.status === "pending" && friend.direction === "incoming") {
            const accept = node("button", "aurix-social-button", "Принять");
            accept.type = "button";
            accept.addEventListener("click", async () => {
              try { await api("friend_respond", { friendship_id: friend.id, decision: "accept" }); await loadFriends(); }
              catch (e) { note("aurix-friends-note", e.message, true); }
            });
            const decline = node("button", "aurix-social-button danger", "Отклонить");
            decline.type = "button";
            decline.addEventListener("click", async () => {
              try { await api("friend_respond", { friendship_id: friend.id, decision: "decline" }); await loadFriends(); }
              catch (e) { note("aurix-friends-note", e.message, true); }
            });
            actions.append(accept, decline);
          } else if (friend.status === "accepted") {
            const remove = node("button", "aurix-social-button danger", "Удалить");
            remove.type = "button";
            remove.addEventListener("click", async () => {
              try { await api("friend_remove", { friendship_id: friend.id }); await loadFriends(); }
              catch (e) { note("aurix-friends-note", e.message, true); }
            });
            actions.appendChild(remove);
          }
          row.appendChild(actions);
          list.appendChild(row);
        });
        note("aurix-friends-note", "Заявок и друзей: " + rows.length);
      } catch (e) { note("aurix-friends-note", e.message, true); }
    }

    async function loadPlaylists() {
      note("aurix-playlists-note", "Загружаю плейлисты…");
      try {
        const data = await api("shared_playlists");
        playlistsCache = data.playlists || [];
        const selects = [$("aurix-invite-playlist"), $("aurix-track-playlist")];
        selects.forEach((select) => {
          select.replaceChildren();
          playlistsCache.forEach((playlist) => {
            const option = node("option", "", playlist.title);
            option.value = playlist.id;
            select.appendChild(option);
          });
          if (!playlistsCache.length) select.appendChild(node("option", "", "Сначала создай плейлист"));
        });
        const list = $("aurix-playlists-list");
        list.replaceChildren();
        if (!playlistsCache.length) list.appendChild(node("p", "muted", "Общих плейлистов пока нет."));
        playlistsCache.forEach((playlist) => {
          const row = node("div", "aurix-social-row");
          const meta = node("div", "aurix-social-meta");
          meta.append(node("strong", "", playlist.title));
          meta.append(node("small", "", (playlist.role || "участник") + " · треков: " + (playlist.tracks || []).length + " · " + playlist.visibility));
          row.appendChild(meta);
          list.appendChild(row);
          (playlist.tracks || []).slice(0, 5).forEach((track) => {
            const trackRow = node("div", "aurix-social-row");
            trackRow.style.paddingLeft = "16px";
            const trackMeta = node("div", "aurix-social-meta");
            trackMeta.append(node("strong", "", track.title));
            trackMeta.append(node("small", "", track.artist || "Исполнитель не указан"));
            trackRow.appendChild(trackMeta);
            list.appendChild(trackRow);
          });
        });
        note("aurix-playlists-note", "Плейлистов: " + playlistsCache.length);
      } catch (e) { note("aurix-playlists-note", e.message, true); }
    }

    document.querySelectorAll("[data-aurix-social]").forEach((button) => {
      button.addEventListener("click", () => {
        const view = button.dataset.aurixSocial;
        setView(view);
        if (view === "friends") loadFriends();
        else if (view === "shared_playlists") loadPlaylists();
        else if (view === "profile") loadProfile();
        else if (view === "artist_follows") loadArtists();
      });
    });

    async function loadProfile() {
      try {
        const data = await api("profile");
        $("aurix-profile-name").value = data.profile?.display_name || "";
        $("aurix-profile-visibility").value = data.profile?.activity_visibility || "private";
        note("aurix-profile-note", "Профиль загружен.");
      } catch (e) { note("aurix-profile-note", e.message, true); }
    }
    $("aurix-profile-save").addEventListener("click", async () => {
      try {
        await api("profile", { update: true, display_name: $("aurix-profile-name").value, activity_visibility: $("aurix-profile-visibility").value });
        note("aurix-profile-note", "Профиль сохранён.");
      } catch (e) { note("aurix-profile-note", e.message, true); }
    });
    async function loadArtists() {
      try {
        const data = await api("artist_follows");
        const list = $("aurix-artists-list"); list.replaceChildren();
        const rows = data.artists || [];
        if (!rows.length) list.appendChild(node("p", "muted", "Пока нет подписок."));
        rows.forEach((artist) => {
          const row = node("div", "aurix-social-row");
          const meta = node("div", "aurix-social-meta");
          meta.append(node("strong", "", artist.artist_name), node("small", "", artist.artist_id));
          const remove = node("button", "aurix-social-button danger", "Отписаться");
          remove.type = "button";
          remove.addEventListener("click", async () => {
            try { await api("artist_unfollow", { artist_id: artist.artist_id, artist_name: artist.artist_name }); await loadArtists(); }
            catch (e) { note("aurix-artists-note", e.message, true); }
          });
          row.append(meta, remove); list.appendChild(row);
        });
        note("aurix-artists-note", "Подписок: " + rows.length);
      } catch (e) { note("aurix-artists-note", e.message, true); }
    }
    $("aurix-artist-follow").addEventListener("click", async () => {
      try {
        await api("artist_follow", { artist_id: $("aurix-artist-id").value, artist_name: $("aurix-artist-name").value });
        $("aurix-artist-id").value = ""; $("aurix-artist-name").value = "";
        note("aurix-artists-note", "Подписка сохранена.");
        await loadArtists();
      } catch (e) { note("aurix-artists-note", e.message, true); }
    });
    $("aurix-jam-state").addEventListener("click", async () => {
      try {
        const data = await api("jam_state", { room_id: $("aurix-jam-room").value });
        const room = data.room || {};
        $("aurix-jam-track").value = room.current_track_id || "";
        $("aurix-jam-position").value = room.playback_position_ms || 0;
        $("aurix-jam-playing").value = String(!!room.is_playing);
        note("aurix-jam-note", (data.is_host ? "Ты ведущий. " : "Ты участник. ") + (room.is_playing ? "Играет" : "Пауза") + " · " + (room.current_track_id || "трек не выбран"));
      } catch (e) { note("aurix-jam-note", e.message, true); }
    });
    $("aurix-jam-sync").addEventListener("click", async () => {
      try {
        await api("jam_sync", { room_id: $("aurix-jam-room").value, track_id: $("aurix-jam-track").value, position_ms: Number($("aurix-jam-position").value), is_playing: $("aurix-jam-playing").value === "true" });
        note("aurix-jam-note", "Состояние Jam сохранено на сервере.");
      } catch (e) { note("aurix-jam-note", e.message, true); }
    });
    $("aurix-jam-close").addEventListener("click", async () => {
      try {
        await api("close_jam", { room_id: $("aurix-jam-room").value });
        note("aurix-jam-note", "Jam-комната закрыта.");
      } catch (e) { note("aurix-jam-note", e.message, true); }
    });

    $("aurix-promo-apply").addEventListener("click", async () => {
      try {
        note("aurix-promo-note", "Проверяю промокод…");
        const result = await api("redeem_promo", {
          code: $("aurix-promo-code").value,
          plan: $("aurix-promo-plan").value,
          platform: String(tg?.platform || "unknown").toLowerCase()
        });
        note("aurix-promo-note", "Готово: скидка " + result.discount_percent + "% применена.");
      } catch (e) { note("aurix-promo-note", e.message, true); }
    });

    $("aurix-friend-send").addEventListener("click", async () => {
      try {
        await api("friend_request", { username: $("aurix-friend-username").value });
        $("aurix-friend-username").value = "";
        note("aurix-friends-note", "Заявка отправлена.");
        await loadFriends();
      } catch (e) { note("aurix-friends-note", e.message, true); }
    });

    $("aurix-playlist-create").addEventListener("click", async () => {
      try {
        await api("create_shared_playlist", {
          title: $("aurix-playlist-title").value,
          visibility: $("aurix-playlist-visibility").value
        });
        $("aurix-playlist-title").value = "";
        note("aurix-playlists-note", "Плейлист создан.");
        await loadPlaylists();
      } catch (e) { note("aurix-playlists-note", e.message, true); }
    });

    $("aurix-playlist-invite").addEventListener("click", async () => {
      try {
        const playlistId = $("aurix-invite-playlist").value;
        if (!playlistId) throw new Error("Сначала создай плейлист.");
        await api("invite_shared_playlist", {
          playlist_id: playlistId,
          username: $("aurix-invite-username").value,
          role: $("aurix-invite-role").value
        });
        $("aurix-invite-username").value = "";
        note("aurix-playlists-note", "Друг приглашён в плейлист.");
        await loadPlaylists();
      } catch (e) { note("aurix-playlists-note", e.message, true); }
    });

    $("aurix-track-add").addEventListener("click", async () => {
      try {
        const playlistId = $("aurix-track-playlist").value;
        if (!playlistId) throw new Error("Сначала создай плейлист.");
        await api("add_shared_playlist_track", {
          playlist_id: playlistId,
          track_id: $("aurix-track-id").value,
          title: $("aurix-track-title").value,
          artist: $("aurix-track-artist").value
        });
        $("aurix-track-id").value = "";
        $("aurix-track-title").value = "";
        $("aurix-track-artist").value = "";
        note("aurix-playlists-note", "Трек добавлен.");
        await loadPlaylists();
      } catch (e) { note("aurix-playlists-note", e.message, true); }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();