from pathlib import Path

root = Path("extracted") / "ui"
index = root / "index.html"
app = root / "app.js"
styles = root / "styles.css"
html = index.read_text(encoding="utf-8")
js = app.read_text(encoding="utf-8")
css = styles.read_text(encoding="utf-8")

social_html = "<section id=\"view-social\" class=\"tab-view aurix-social-view\">\n <div class=\"social-head\"><small>AURIX CONNECT</small><h2>Твоё музыкальное окружение</h2><p>Профиль, друзья, общие плейлисты, Jam, подписки и статистика.</p><div id=\"social-auth-status\" class=\"social-status\"></div></div>\n <nav class=\"social-nav\"><button data-social-load=\"profile\" class=\"active\">Профиль</button><button data-social-load=\"friends\">Друзья</button><button data-social-load=\"playlists\">Плейлисты</button><button data-social-load=\"jam\">Jam</button><button data-social-load=\"artists\">Исполнители</button><button data-social-load=\"insights\">Wrapped / DJ</button><button data-social-load=\"connect\">Connect</button></nav>\n <section data-social-pane=\"profile\" class=\"social-pane\"><h3>Профиль</h3><input id=\"social-profile-name\" maxlength=\"64\" placeholder=\"Имя профиля\"><select id=\"social-profile-visibility\"><option value=\"private\">Приватный</option><option value=\"friends\">Только друзья</option><option value=\"public\">Публичный</option></select><button id=\"social-profile-save\" class=\"social-primary\">Сохранить</button><p id=\"social-profile-status\" class=\"social-status\"></p></section>\n <section data-social-pane=\"friends\" class=\"social-pane\" hidden><h3>Друзья</h3><p class=\"social-muted\">Добавляй людей по Telegram username, если Telegram привязан к их AURIX-аккаунту.</p><input id=\"social-friend-username\" placeholder=\"@username\" maxlength=\"33\"><button id=\"social-friend-send\" class=\"social-primary\">Отправить заявку</button><p id=\"social-friends-status\" class=\"social-status\"></p><div id=\"social-friends-list\"></div></section>\n <section data-social-pane=\"playlists\" class=\"social-pane\" hidden><h3>Общие плейлисты</h3><input id=\"social-playlist-title\" maxlength=\"100\" placeholder=\"Название\"><select id=\"social-playlist-visibility\"><option value=\"private\">Только участники</option><option value=\"friends\">Друзья</option><option value=\"unlisted\">По приглашению</option></select><button id=\"social-playlist-create\" class=\"social-primary\">Создать</button><div class=\"social-divider\"></div><h3>Пригласить друга</h3><select id=\"social-invite-playlist\"></select><input id=\"social-invite-username\" placeholder=\"@username\"><select id=\"social-invite-role\"><option value=\"editor\">Редактор</option><option value=\"viewer\">Просмотр</option></select><button id=\"social-playlist-invite\" class=\"social-secondary\">Пригласить</button><div class=\"social-divider\"></div><h3>Добавить трек</h3><select id=\"social-track-playlist\"></select><input id=\"social-track-id\" placeholder=\"ID трека\"><input id=\"social-track-title\" placeholder=\"Название\"><input id=\"social-track-artist\" placeholder=\"Исполнитель\"><button id=\"social-track-add\" class=\"social-secondary\">Добавить трек</button><p id=\"social-playlists-status\" class=\"social-status\"></p><div id=\"social-playlists-list\"></div></section>\n <section data-social-pane=\"jam\" class=\"social-pane\" hidden><h3>Jam</h3><input id=\"social-jam-title\" placeholder=\"Название комнаты\"><button id=\"social-jam-create\" class=\"social-primary\">Создать Jam</button><div id=\"social-jams-list\"></div><div class=\"social-divider\"></div><h3>Управление комнатой</h3><input id=\"social-jam-room\" placeholder=\"ID комнаты\"><button id=\"social-jam-state\" class=\"social-secondary\">Получить состояние</button><input id=\"social-jam-code\" placeholder=\"Код приглашения\"><button id=\"social-jam-invite\" class=\"social-secondary\">Создать приглашение</button><button id=\"social-jam-join\" class=\"social-secondary\">Войти по коду</button><input id=\"social-jam-track\" placeholder=\"ID трека\"><input id=\"social-jam-position\" type=\"number\" min=\"0\" value=\"0\" placeholder=\"Позиция, мс\"><select id=\"social-jam-playing\"><option value=\"true\">Играет</option><option value=\"false\">Пауза</option></select><button id=\"social-jam-sync\" class=\"social-secondary\">Синхронизировать</button><button id=\"social-jam-close\" class=\"social-secondary\">Закрыть Jam</button><p id=\"social-jam-status\" class=\"social-status\"></p><p class=\"social-muted\">Сервер синхронизирует состояние комнаты; автоматический перенос звука между устройствами пока не подключён.</p></section>\n <section data-social-pane=\"artists\" class=\"social-pane\" hidden><h3>Исполнители</h3><input id=\"social-artist-id\" placeholder=\"ID исполнителя\"><input id=\"social-artist-name\" placeholder=\"Имя исполнителя\"><button id=\"social-artist-follow\" class=\"social-primary\">Подписаться</button><p id=\"social-artists-status\" class=\"social-status\"></p><div id=\"social-artists-list\"></div><p class=\"social-muted\">Подписки сохраняются; автоматическая push-доставка релизов пока не подключена.</p></section>\n <section data-social-pane=\"insights\" class=\"social-pane\" hidden><h3>Музыкальные итоги</h3><div class=\"social-actions\"><button data-social-insight=\"wrapped\">Wrapped</button><button data-social-insight=\"dj\">AI DJ</button><button data-social-insight=\"blend\">Blend</button></div><select id=\"social-blend-friend\"><option value=\"\">Выбери друга</option></select><p id=\"social-insights-status\" class=\"social-status\"></p><pre id=\"social-insights-result\"></pre></section>\n <section data-social-pane=\"connect\" class=\"social-pane\" hidden><h3>Connect</h3><p class=\"social-muted\">Зарегистрируй устройства под одним аккаунтом и передавай очередь и позицию воспроизведения между ними. Передача действует две минуты.</p><button id=\"social-connect-register\" class=\"social-primary\">Зарегистрировать это устройство</button><button id=\"social-connect-refresh\" class=\"social-secondary\">Обновить устройства</button><select id=\"social-connect-target\"></select><button id=\"social-connect-send\" class=\"social-secondary\">Отправить воспроизведение</button><input id=\"social-connect-handoff\" placeholder=\"ID передачи для получения\"><button id=\"social-connect-accept\" class=\"social-secondary\">Принять передачу</button><p id=\"social-connect-status\" class=\"social-status\"></p></section>\n</section>"
social_css = "#view-social{padding:18px 14px 30px;overflow:auto}#view-social[hidden]{display:none!important}.social-head small{color:#bca4ff;letter-spacing:.2em;font-size:10px;font-weight:900}.social-head h2{font-size:23px;margin:8px 0}.social-head p,.social-muted{font-size:12px;line-height:1.5;color:#aaa4bd}.social-nav{display:flex;gap:7px;overflow:auto;padding:12px 0}.social-nav button,.social-actions button{flex:0 0 auto;border:1px solid #ffffff20;background:#ffffff0b;color:#eee;border-radius:12px;padding:10px 12px;font-size:11px}.social-nav button.active{background:#b48cff;color:#171124}.social-pane{padding:16px;border:1px solid #ffffff1a;border-radius:19px;background:#ffffff08;margin:10px 0}.social-pane[hidden]{display:none}.social-pane h3{font-size:15px;margin:0 0 12px}.social-pane input,.social-pane select{width:100%;padding:12px;margin:5px 0;border:1px solid #ffffff24;border-radius:12px;background:#151320;color:#fff;font:inherit}.social-primary,.social-secondary{width:100%;padding:12px;margin-top:7px;border:0;border-radius:12px;background:linear-gradient(110deg,#d7b2ff,#8daaff);color:#171124;font-weight:800}.social-secondary{background:#302a42;color:#eee}.social-status{min-height:18px;color:#c9b4ff;font-size:11px}.social-divider{height:1px;background:#ffffff16;margin:18px 0}.social-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid #ffffff12}.social-meta{min-width:0;overflow-wrap:anywhere}.social-meta b,.social-meta small{display:block}.social-meta b{font-size:13px}.social-meta small{font-size:10px;color:#aaa4bd;margin-top:3px}.social-actions{display:flex;gap:6px;flex-wrap:wrap}.social-btn{border:0;border-radius:10px;padding:8px 10px;background:#a98aff;color:#171124;font-size:11px}.social-btn.danger{background:#482b3b;color:#ffdce8}.social-playlist{padding:10px 0;border-bottom:1px solid #ffffff12}.social-track{font-size:11px;color:#c6bfd6;padding:5px 10px}#social-insights-result{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px;color:#d5cce8;max-height:380px;overflow:auto}"
social_js = """(() => {
 "use strict";
 const $=id=>document.getElementById(id),root=$("view-social");
 if(!root)return;
 const client=()=>window.aurixSupabase||null;
 let currentDeviceId=localStorage.getItem("aurix-connect-device-id")||"";
 const note=(id,msg,bad=false)=>{const e=$(id);if(e){e.textContent=msg;e.style.color=bad?"#ff9b9b":"";}};
 async function api(action,extra={}){const c=client();if(!c)throw new Error("Войди в аккаунт AURIX.");const r=await c.functions.invoke("aurix-social",{body:{action,...extra}});if(r.error)throw new Error(r.data?.error||r.error.message);if(r.data?.error)throw new Error(r.data.error);return r.data||{};}
 const el=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=String(value);return e;};
 function render(target,rows,empty,make){target.replaceChildren();if(!rows.length){target.append(el("p","social-muted",empty));return;}rows.forEach(x=>target.append(make(x)));}
 async function profile(){try{const d=await api("profile");$("social-profile-name").value=d.profile?.display_name||"";$("social-profile-visibility").value=d.profile?.activity_visibility||"private";note("social-profile-status","Профиль загружен.");}catch(e){note("social-profile-status",e.message,true);}}
 async function friends(){try{const d=await api("friends"),rows=d.friendships||[];render($("social-friends-list"),rows,"Пока нет друзей и заявок.",f=>{const row=el("div","social-row"),meta=el("div","social-meta"),actions=el("div","social-actions");meta.append(el("b","",f.display_name||"Пользователь AURIX"),el("small","",(f.telegram_username?"@"+f.telegram_username:"Telegram не указан")+" · "+(f.status==="accepted"?"друг":f.direction==="incoming"?"входящая заявка":"ожидает ответа")));if(f.status==="pending"&&f.direction==="incoming"){[["Принять","accept"],["Отклонить","decline"]].forEach(([label,decision])=>{const b=el("button","social-btn",label);b.onclick=async()=>{try{await api("friend_respond",{friendship_id:f.id,decision});friends();}catch(e){note("social-friends-status",e.message,true);}};actions.append(b);});}else if(f.status==="accepted"){const b=el("button","social-btn danger","Удалить");b.onclick=async()=>{try{await api("friend_remove",{friendship_id:f.id});friends();}catch(e){note("social-friends-status",e.message,true);}};actions.append(b);}row.append(meta,actions);return row;});note("social-friends-status","Друзей и заявок: "+rows.length);}catch(e){note("social-friends-status",e.message,true);}}
 let playlists=[];
 async function loadPlaylists(){try{const d=await api("shared_playlists");playlists=d.playlists||[];render($("social-playlists-list"),playlists,"Общих плейлистов пока нет.",p=>{const row=el("div","social-playlist"),head=el("div","social-row"),meta=el("div","social-meta");meta.append(el("b","",p.title),el("small","",(p.role||"участник")+" · "+(p.tracks||[]).length+" треков · "+p.visibility));head.append(meta);row.append(head);(p.tracks||[]).forEach(t=>row.append(el("div","social-track",t.title+" — "+(t.artist||"неизвестный исполнитель"))));return row;});["social-invite-playlist","social-track-playlist"].forEach(id=>{const sel=$(id);sel.replaceChildren();playlists.forEach(p=>{const o=el("option","",p.title);o.value=p.id;sel.append(o);});if(!playlists.length)sel.append(el("option","","Сначала создай плейлист"));});note("social-playlists-status","Плейлистов: "+playlists.length);}catch(e){note("social-playlists-status",e.message,true);}}
 async function artists(){try{const d=await api("artist_follows"),rows=d.artists||[];render($("social-artists-list"),rows,"Подписок пока нет.",a=>{const row=el("div","social-row"),meta=el("div","social-meta"),b=el("button","social-btn danger","Отписаться");meta.append(el("b","",a.artist_name),el("small","",a.artist_id));b.onclick=async()=>{try{await api("artist_unfollow",{artist_id:a.artist_id,artist_name:a.artist_name});artists();}catch(e){note("social-artists-status",e.message,true);}};row.append(meta,b);return row;});note("social-artists-status","Подписок: "+rows.length);}catch(e){note("social-artists-status",e.message,true);}}
 async function jams(){try{const d=await api("jams"),rows=d.rooms||[];render($("social-jams-list"),rows,"Активных Jam-комнат нет.",r=>{const row=el("div","social-row"),meta=el("div","social-meta"),b=el("button","social-btn","Открыть");meta.append(el("b","",r.title),el("small","",(r.is_playing?"Играет":"Пауза")+" · "+(r.current_track_id||"без трека")+" · "+r.id));b.onclick=()=>{$("social-jam-room").value=r.id;jamState();};row.append(meta,b);return row;});note("social-jam-status","Комнат: "+rows.length);}catch(e){note("social-jam-status",e.message,true);}}
 let jamChannel=null;
 function watchJam(id){const c=client();if(!c?.channel)return;if(jamChannel)c.removeChannel(jamChannel);jamChannel=c.channel("aurix-jam-"+id).on("postgres_changes",{event:"UPDATE",schema:"public",table:"aurix_jam_rooms",filter:"id=eq."+id},payload=>{const r=payload.new||{};$("social-jam-track").value=r.current_track_id||"";$("social-jam-position").value=r.playback_position_ms||0;$("social-jam-playing").value=String(!!r.is_playing);note("social-jam-status","Jam обновлён в реальном времени · "+(r.is_playing?"Играет":"Пауза")+" · "+(r.current_track_id||"без трека"));if(window.__aurixApplyJamState)window.__aurixApplyJamState({track_id:r.current_track_id,position_ms:r.playback_position_ms,is_playing:r.is_playing,updated_at:r.updated_at}).catch(err=>note("social-jam-status","Jam: "+err.message,true));}).subscribe();}
 async function registerDevice(){try{let raw=localStorage.getItem("aurix-connect-device-key");if(!raw){const bytes=crypto.getRandomValues(new Uint8Array(32));raw=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");localStorage.setItem("aurix-connect-device-key",raw);}const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw));const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");const platform=window.AndroidBridge?"android":"web";const d=await api("device_register",{device_key_hash:hash,device_name:platform==="android"?"AURIX Android":"AURIX Web",platform});currentDeviceId=d.device?.id||"";if(currentDeviceId)localStorage.setItem("aurix-connect-device-id",currentDeviceId);note("social-connect-status",currentDeviceId?"Это устройство зарегистрировано.":"Не удалось зарегистрировать устройство.",!currentDeviceId);await loadDevices();}catch(e){note("social-connect-status",e.message,true);}}
 async function loadDevices(){try{const d=await api("devices"),rows=d.devices||[],sel=$("social-connect-target");sel.replaceChildren();rows.filter(x=>x.id!==currentDeviceId).forEach(x=>{const o=el("option","",x.device_name+" · "+x.platform);o.value=x.id;sel.append(o);});if(!rows.length)note("social-connect-status","Устройств пока нет.");else note("social-connect-status","Зарегистрировано устройств: "+rows.length);}catch(e){note("social-connect-status",e.message,true);}}
 async function jamState(){try{const d=await api("jam_state",{room_id:$("social-jam-room").value}),r=d.room||{};$("social-jam-track").value=r.current_track_id||"";$("social-jam-position").value=r.playback_position_ms||0;$("social-jam-playing").value=String(!!r.is_playing);watchJam($("social-jam-room").value);note("social-jam-status",(d.is_host?"Ты ведущий":"Ты участник")+" · "+(r.is_playing?"Играет":"Пауза")+" · "+(r.current_track_id||"без трека"));}catch(e){note("social-jam-status",e.message,true);}}
 async function insights(action){try{let extra={};if(action==="blend"){const f=await api("friends"),rows=(f.friendships||[]).filter(x=>x.status==="accepted");const sel=$("social-blend-friend");sel.replaceChildren();rows.forEach(x=>{const o=el("option","",x.display_name||x.telegram_username||"Друг");o.value=x.user_id;sel.append(o);});if(!rows.length){note("social-insights-status","Сначала добавь друга и дождись принятия заявки.");return;}if(!sel.value)sel.value=rows[0].user_id;extra.friend_user_id=sel.value;}const d=await api(action,extra);$("social-insights-result").textContent=JSON.stringify(d,null,2);if(action==="dj"&&d.queue_seed?.length&&window.__aurixPlayRecommendationQueue){await window.__aurixPlayRecommendationQueue(d.queue_seed);note("social-insights-status","AI DJ запустил очередь из твоей истории.");}else note("social-insights-status","Данные обновлены.");}catch(e){note("social-insights-status",e.message,true);}}
 root.querySelectorAll("[data-social-load]").forEach(b=>b.addEventListener("click",()=>{const k=b.dataset.socialLoad;root.querySelectorAll("[data-social-pane]").forEach(p=>p.hidden=p.dataset.socialPane!==k);root.querySelectorAll("[data-social-load]").forEach(x=>x.classList.toggle("active",x===b));if(k==="profile")profile();if(k==="friends")friends();if(k==="playlists")loadPlaylists();if(k==="artists")artists();if(k==="jam")jams();if(k==="connect")loadDevices();if(k==="insights")insights("wrapped");}));
 $("social-connect-register").onclick=registerDevice;
 $("social-connect-refresh").onclick=loadDevices;
 $("social-connect-send").onclick=async()=>{try{if(!currentDeviceId)await registerDevice();const target=$("social-connect-target").value;if(!target)throw new Error("Сначала зарегистрируй второе устройство.");const state=window.__aurixGetConnectState?.()||{};if(!state.track_id)throw new Error("Сначала включи трек в AURIX.");const d=await api("device_handoff_create",{source_device_id:currentDeviceId,target_device_id:target,track_id:state.track_id,position_ms:state.position_ms||0,is_playing:state.is_playing===true,queue:state.queue||[]});$("social-connect-handoff").value=d.handoff_id||"";note("social-connect-status","Передача создана. На втором устройстве введи ID передачи и нажми «Принять».");}catch(e){note("social-connect-status",e.message,true);}};
 $("social-connect-accept").onclick=async()=>{try{if(!currentDeviceId)await registerDevice();const d=await api("device_handoff_accept",{handoff_id:$("social-connect-handoff").value,target_device_id:currentDeviceId});if(!window.__aurixApplyConnectHandoff)throw new Error("Плеер не готов принимать передачу.");await window.__aurixApplyConnectHandoff(d.playback);note("social-connect-status","Воспроизведение перенесено на это устройство.");}catch(e){note("social-connect-status",e.message,true);}};
 $("social-profile-save").onclick=async()=>{try{await api("profile",{update:true,display_name:$("social-profile-name").value,activity_visibility:$("social-profile-visibility").value});note("social-profile-status","Профиль сохранён.");}catch(e){note("social-profile-status",e.message,true);}};
 $("social-friend-send").onclick=async()=>{try{await api("friend_request",{username:$("social-friend-username").value});$("social-friend-username").value="";note("social-friends-status","Заявка отправлена.");friends();}catch(e){note("social-friends-status",e.message,true);}};
 $("social-playlist-create").onclick=async()=>{try{await api("create_shared_playlist",{title:$("social-playlist-title").value,visibility:$("social-playlist-visibility").value});$("social-playlist-title").value="";loadPlaylists();}catch(e){note("social-playlists-status",e.message,true);}};
 $("social-playlist-invite").onclick=async()=>{try{await api("invite_shared_playlist",{playlist_id:$("social-invite-playlist").value,username:$("social-invite-username").value,role:$("social-invite-role").value});$("social-invite-username").value="";note("social-playlists-status","Приглашение отправлено.");}catch(e){note("social-playlists-status",e.message,true);}};
 $("social-track-add").onclick=async()=>{try{await api("add_shared_playlist_track",{playlist_id:$("social-track-playlist").value,track_id:$("social-track-id").value,title:$("social-track-title").value,artist:$("social-track-artist").value});["social-track-id","social-track-title","social-track-artist"].forEach(id=>$(id).value="");loadPlaylists();}catch(e){note("social-playlists-status",e.message,true);}};
 $("social-artist-follow").onclick=async()=>{try{await api("artist_follow",{artist_id:$("social-artist-id").value,artist_name:$("social-artist-name").value});$("social-artist-id").value="";$("social-artist-name").value="";artists();}catch(e){note("social-artists-status",e.message,true);}};
 $("social-jam-create").onclick=async()=>{try{const d=await api("create_jam",{title:$("social-jam-title").value});$("social-jam-room").value=d.room.id;jams();jamState();}catch(e){note("social-jam-status",e.message,true);}};
 $("social-jam-invite").onclick=async()=>{try{const d=await api("create_jam_invite",{room_id:$("social-jam-room").value});$("social-jam-code").value=d.invite_code;note("social-jam-status","Код приглашения создан на 30 минут.");}catch(e){note("social-jam-status",e.message,true);}};
 $("social-jam-join").onclick=async()=>{try{await api("join_jam",{invite_code:$("social-jam-code").value});note("social-jam-status","Ты присоединился к Jam.");jams();}catch(e){note("social-jam-status",e.message,true);}};
 $("social-jam-state").onclick=jamState;
 $("social-jam-sync").onclick=async()=>{try{await api("jam_sync",{room_id:$("social-jam-room").value,track_id:$("social-jam-track").value,position_ms:Number($("social-jam-position").value),is_playing:$("social-jam-playing").value==="true"});note("social-jam-status","Состояние комнаты сохранено.");}catch(e){note("social-jam-status",e.message,true);}};
 $("social-jam-close").onclick=async()=>{try{await api("close_jam",{room_id:$("social-jam-room").value});jams();note("social-jam-status","Комната закрыта.");}catch(e){note("social-jam-status",e.message,true);}};
 root.querySelectorAll("[data-social-insight]").forEach(b=>b.onclick=()=>insights(b.dataset.socialInsight));
 window.addEventListener("aurix-auth-state",e=>{if(e?.detail?.user)profile();else note("social-auth-status","Войди в AURIX для доступа к функциям.",true);});
 if(client())profile();
})()""";

if 'id="view-social"' not in html:
    if "</main>" not in html:
        raise SystemExit("Social view insertion point missing")
    html = html.replace("</main>", social_html + "\n</main>", 1)

if 'data-tab="social"' not in html:
    social_button = '            <button class="dock-btn" data-tab="social"><span>👥</span><span>Сообщество</span></button>\n'
    premium_pos = html.find('data-tab="premium"')
    if premium_pos >= 0:
        button_start = html.rfind('<button', 0, premium_pos)
        button_end = html.find('</button>', premium_pos)
        if button_start >= 0 and button_end >= 0:
            insert_at = button_end + len('</button>')
            html = html[:insert_at] + '\n' + social_button + html[insert_at:]
        else:
            raise SystemExit("Premium dock button is malformed")
    else:
        nav_end = html.find('</nav>')
        if nav_end < 0:
            raise SystemExit("Bottom dock navigation closing tag missing")
        html = html[:nav_end] + social_button + html[nav_end:]

old_tab = 'const TAB_ORDER = ["home", "search", "collection", "premium"]'
new_tab = 'const TAB_ORDER = ["home", "search", "collection", "premium", "social"]'
if old_tab in js:
    js = js.replace(old_tab, new_tab, 1)
elif new_tab not in js:
    raise SystemExit("TAB_ORDER marker missing")

css = css.replace("grid-template-columns:repeat(4,minmax(0,1fr))", "grid-template-columns:repeat(5,minmax(0,1fr))")
css += "\n" + social_css
(root / "aurix-social-ui.js").write_text(social_js, encoding="utf-8")

tag = '<script src="/aurix-social-ui.js"></script>'
if tag not in html:
    html = html.replace("</body>", tag + "\n</body>", 1)
index.write_text(html, encoding="utf-8")

handoff_bridge = r"""window.__aurixGetConnectState = function () {
  const queue = (state.queue || []).slice(Math.max(0, state.queueIndex), Math.max(0, state.queueIndex) + 100).map(t => ({
    id: String(t.id || ""), title: String(t.title || ""), artist: Array.isArray(t.artists) ? t.artists.map(a => a?.name).filter(Boolean).join(", ") : String(t.artist || "")
  })).filter(t => t.id && t.title);
  return { track_id: String(state.currentTrack?.id || ""), position_ms: Math.max(0, Math.floor(state.positionMs || 0)), is_playing: state.isPlaying === true, queue };
};
window.__aurixPlayRecommendationQueue = async function (items) {
  const tracks = (Array.isArray(items) ? items : []).map(t => ({ id: String(t.track_id || t.id || ""), title: String(t.title || "Трек"), artists: [{ name: String(t.artist || "") }], durationMs: 0, coverUri: t.cover_url || null })).filter(t => t.id);
  if (!tracks.length) throw new Error("В истории пока недостаточно треков для AI DJ.");
  await playQueue(tracks, 0, { source: "AURIX AI DJ" });
  return true;
};
window.__aurixApplyJamState = async function (payload) {
  const trackId = String(payload?.track_id || "");
  if (!trackId) return false;
  const currentId = String(state.currentTrack?.id || "");
  if (currentId !== trackId) {
    await playQueue([{ id: trackId, title: "AURIX Jam", artists: [], durationMs: 0, coverUri: null }], 0, { source: "AURIX Jam" });
  } else {
    const remote = Math.max(0, Number(payload.position_ms || 0));
    const local = Math.max(0, Number(state.positionMs || 0));
    if (Math.abs(remote - local) > 2500) seekToMs(remote);
  }
  const shouldPlay = payload.is_playing === true;
  if (shouldPlay && !state.isPlaying) togglePlayPause();
  if (!shouldPlay && state.isPlaying) togglePlayPause();
  return true;
};
window.__aurixApplyConnectHandoff = async function (payload) {
  const source = Array.isArray(payload?.queue) ? payload.queue : [];
  const tracks = source.map(t => ({ id: String(t.id || ""), title: String(t.title || "Трек"), artists: [{ name: String(t.artist || "") }], durationMs: 0, coverUri: null })).filter(t => t.id);
  if (!tracks.length && payload?.track_id) tracks.push({ id: String(payload.track_id), title: "Продолжение воспроизведения", artists: [], durationMs: 0, coverUri: null });
  if (!tracks.length) throw new Error("Передача не содержит треков.");
  await playQueue(tracks, 0, { source: "AURIX Connect" });
  const pos = Math.max(0, Number(payload.position_ms || 0));
  if (pos > 0) setTimeout(() => seekToMs(pos), 850);
  if (payload.is_playing !== true) setTimeout(() => { if (state.isPlaying) togglePlayPause(); }, 1100);
  return true;
};""""
if "window.__aurixApplyConnectHandoff" not in js:
    if "  bindEvents();" not in js:
        raise SystemExit("AURIX app init marker missing")
    js = js.replace("  bindEvents();", handoff_bridge + "\n  bindEvents();", 1)
app.write_text(js, encoding="utf-8")
styles.write_text(css, encoding="utf-8")

subs = root / "aurix-subscriptions.js"
subjs = subs.read_text(encoding="utf-8")
subjs = subjs.replace("let currentPeriodEnd = null;", "let currentPeriodEnd = null;\n  let lifetimePrice = 999;")
subjs = subjs.replace("  window.aurixCanDownloadOffline = () => {", "  window.aurixHasPremium = () => currentPlan === \"premium\" || currentPlan === \"lifetime\";\n\n  window.aurixCanDownloadOffline = () => {")
subjs = subjs.replace("$(\"aurix-lifetime-status\").textContent = lifetime ? \"Активен навсегда\" : \"1999 Telegram Stars\";", "$(\"aurix-lifetime-status\").textContent = lifetime ? \"Активен навсегда\" : \"Первые 10 — 999 ⭐, затем 1500 ⭐\";")
subjs = subjs.replace("lifetimeButton.textContent = lifetime ? \"Lifetime активен\" : \"Купить за 1999 ⭐\";", "lifetimeButton.textContent = lifetime ? \"Lifetime активен\" : \"Купить за \" + lifetimePrice + \" ⭐\";")
subjs = subjs.replace("Lifetime — 1999 ⭐.", "Lifetime — первые 10 покупок 999 ⭐, затем 1500 ⭐.")
subjs = subjs.replace("  setPlan(\"free\", false, null);", "  setPlan(\"free\", false, null);\n  async function refreshLifetimePrice() {\n    try {\n      if (!window.aurixSupabase) return;\n      const { data, error } = await window.aurixSupabase.rpc(\"aurix_lifetime_price_quote\");\n      if (!error && [999, 1500].includes(Number(data))) {\n        lifetimePrice = Number(data);\n        if (currentPlan === \"free\") {\n          const button = $(\"aurix-lifetime-request\");\n          if (button) button.textContent = \"Купить за \" + lifetimePrice + \" ⭐\";\n        }\n      }\n    } catch (_) {}\n  }\n  refreshLifetimePrice();")
if '1999 Telegram Stars' in subjs or 'Купить за 1999' in subjs:
    raise SystemExit("Old Lifetime price text remains in subscription UI")
subs.write_text(subjs, encoding="utf-8")
print("AURIX Social, Connect, AI DJ and Premium pricing injected.")
