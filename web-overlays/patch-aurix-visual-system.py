from pathlib import Path
import sys

root = Path(sys.argv[1] if len(sys.argv) > 1 else "extracted").resolve()
ui = root / "ui"
index = ui / "index.html"
styles = ui / "styles.css"
subs = ui / "aurix-subscriptions.js"
html = index.read_text(encoding="utf-8")
home_anchor = '        <div class="vibe-stage" id="vibe-stage">'
hero = """        <section class="aurix-welcome-hero" id="aurix-welcome-hero">
          <div class="aurix-hero-copy"><div class="aurix-brand-line"><b>A</b> A U R I X <i></i></div>
            <small>ТВОЁ МУЗЫКАЛЬНОЕ ПРОСТРАНСТВО</small><h1 id="aurix-welcome-title">Музыка начинается здесь</h1>
            <p>Открой любимые треки, собирай свою коллекцию и слушай в своём ритме.</p>
            <button id="aurix-hero-play" type="button">▶ Слушать музыку</button><button id="aurix-hero-library" type="button">Моя коллекция ↗</button>
          </div><div class="aurix-hero-disc" aria-hidden="true"><b>A</b><span>▂▅▇▃▆</span></div>
        </section>
        <section class="aurix-widget-section"><header><small>ТВОЯ МУЗЫКА ПОД РУКОЙ</small><h2>Быстрый доступ</h2></header>
          <div class="aurix-widget-grid">
            <button id="aurix-widget-player"><b>♫</b><strong>Music Widget</strong><small>Мини-плеер</small></button>
            <button id="aurix-widget-stats"><b>◷</b><strong>Stats Widget</strong><small>История прослушивания</small></button>
            <button id="aurix-widget-playlists"><b>▤</b><strong>Playlist Widget</strong><small>Твои плейлисты</small></button>
            <button id="aurix-widget-vip"><b>✦</b><strong>VIP Widget</strong><small id="aurix-widget-plan">Free · посмотреть тарифы</small></button>
          </div></section>
        <section class="aurix-lab-section"><header><small>СЛЕДУЮЩИЙ УРОВЕНЬ</small><h2>AURIX Lab</h2></header>
          <div class="aurix-lab-card"><b>✧</b><strong>AI DJ</strong><small>В разработке</small></div>
          <div class="aurix-lab-card"><b>◉</b><strong>Visualizer</strong><small>В разработке</small></div>
          <div class="aurix-lab-card"><b>▥</b><strong>Wrapped</strong><small>В разработке</small></div>
        </section>
        <section class="aurix-studio-section"><header><small>ТВОЯ МУЗЫКА · ИНСТРУМЕНТЫ</small><h2>AURIX Studio</h2></header>
          <div class="aurix-studio-grid">
            <button id="aurix-studio-stats"><b>◷</b><strong>Listening Stats</strong><small>История прослушивания</small></button>
            <button id="aurix-studio-wrapped"><b>▥</b><strong>AURIX Wrapped</strong><small>Твоя музыкальная сводка</small></button>
            <button id="aurix-studio-mix"><b>✧</b><strong>Smart Mix</strong><small>Запустить Мою волну</small></button>
            <button id="aurix-studio-sleep"><b>◴</b><strong>Sleep Timer</strong><small>Таймер остановки музыки</small></button>
            <button id="aurix-studio-eq"><b>≋</b><strong>Ultra Equalizer</strong><small>Настроить звучание</small></button>
            <button id="aurix-studio-visualizer"><b>◉</b><strong>Visualizer</strong><small>Анимированная сцена «Моя волна»</small></button>
            <button id="aurix-studio-dj"><b>✧</b><strong>AURIX AI DJ</strong><small>Подборка по твоей истории</small></button>
            <button id="aurix-studio-theme"><b>✦</b><strong>Premium Themes</strong><small id="aurix-studio-theme-label">Сменить оформление</small></button>
          </div><div id="aurix-insight-output" class="aurix-insight-output" aria-live="polite" hidden></div>
        </section>
"""
if 'id="aurix-welcome-hero"' not in html:
    if home_anchor not in html: raise SystemExit("AURIX home insertion point not found")
    html = html.replace(home_anchor, hero + home_anchor, 1)
controller = """  <script>/* AURIX_VISUAL_SYSTEM_V1 */
  (()=>{const $=id=>document.getElementById(id),collection=()=>document.querySelector('.dock-btn[data-tab="collection"]')?.click();
  const sync=()=>{const name=$('aurix-account-name')?.textContent?.trim();if(name&&name!=='Гостевой режим'&&$('aurix-welcome-title'))$('aurix-welcome-title').textContent='С возвращением, '+name;
  const plan=$('aurix-plan-name')?.textContent?.trim()||'Free';if($('aurix-widget-plan'))$('aurix-widget-plan').textContent=plan+' · посмотреть тарифы';};
  $('aurix-hero-play')?.addEventListener('click',()=>$('btn-vibe-play')?.click());$('aurix-hero-library')?.addEventListener('click',collection);
  $('aurix-widget-player')?.addEventListener('click',()=>$('mini-player')?.click());$('aurix-widget-stats')?.addEventListener('click',collection);
  $('aurix-widget-playlists')?.addEventListener('click',collection);$('aurix-widget-vip')?.addEventListener('click',()=>$('btn-profile')?.click());
  const notify=(message)=>{const t=$('toast');if(!t)return;t.textContent=message;t.classList.add('show');clearTimeout(t._aurixTimer);t._aurixTimer=setTimeout(()=>t.classList.remove('show'),3200);};
  const insight=$('aurix-insight-output');
  const showInsight=(heading,body)=>{if(!insight)return;insight.hidden=false;insight.replaceChildren();const h=document.createElement('b');h.textContent=heading;const p=document.createElement('p');p.textContent=body;insight.append(h,p);insight.scrollIntoView({behavior:'smooth',block:'nearest'});};
  const loadHistory=async()=>{const r=await fetch('/api/history');if(!r.ok)throw new Error('history unavailable');const d=await r.json();return Array.isArray(d.tracks)?d.tracks:[];};
  const artistOf=t=>Array.isArray(t.artists)?t.artists.map(a=>a.name).filter(Boolean).join(', '):(t.artist||'Неизвестный исполнитель');
  const stats=async(wrapped)=>{try{const tracks=await loadHistory();const artists=new Map();const titles=new Map();tracks.forEach(t=>{const a=artistOf(t);artists.set(a,(artists.get(a)||0)+1);const title=String(t.title||'Без названия');titles.set(title,(titles.get(title)||0)+1);});const topArtists=[...artists.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3);const topTracks=[...titles.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3);const minutes=Math.round(tracks.reduce((n,t)=>n+Number(t.durationMs||t.duration_ms||0),0)/60000);const report='Прослушиваний в истории: '+tracks.length+'. Время по длительности треков: около '+minutes+' мин.\nТоп исполнителей: '+(topArtists.map(x=>x[0]+' ('+x[1]+')').join(', ')||'пока нет данных')+'.\nЧасто встречались: '+(topTracks.map(x=>x[0]+' ('+x[1]+')').join(', ')||'пока нет данных')+'.';showInsight(wrapped?'Твой AURIX Wrapped':'Статистика прослушивания',tracks.length?report:'История пока пуста. Начни слушать музыку — статистика появится здесь.');}catch(_){notify('Не удалось загрузить историю прослушивания.');}};
  $('aurix-studio-stats')?.addEventListener('click',()=>stats(false));$('aurix-studio-wrapped')?.addEventListener('click',()=>stats(true));
  $('aurix-studio-dj')?.addEventListener('click',async()=>{try{const tracks=await loadHistory();const counts=new Map();tracks.forEach(t=>{const a=artistOf(t);counts.set(a,(counts.get(a)||0)+1);});const top=[...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5);showInsight('AURIX AI DJ',top.length?'На основе твоей истории чаще всего слушаешь: '+top.map(x=>x[0]).join(', ')+'. Запусти «Мою волну» — она подберёт продолжение через Яндекс Музыку.':'История пока пуста. Сначала послушай несколько треков, и AI DJ сможет собрать музыкальный профиль.');if(top.length)$('btn-vibe-play')?.click();}catch(_){notify('Не удалось подготовить AI DJ.');}});
  $('aurix-studio-mix')?.addEventListener('click',()=>{$('btn-vibe-play')?.click();notify('Запускаем Мою волну — подборку Яндекс Музыки.');});
  $('aurix-studio-sleep')?.addEventListener('click',()=>$('pmenu-sleep')?.click());$('aurix-studio-eq')?.addEventListener('click',()=>$('pmenu-eq')?.click());
  $('aurix-studio-visualizer')?.addEventListener('click',()=>{document.body.classList.toggle('aurix-visualizer-focused');notify(document.body.classList.contains('aurix-visualizer-focused')?'Визуальная сцена усилена. Открой главную «Моя волна».':'Обычный режим визуальной сцены.');});
  const themes=['violet','ocean','sunset','gold'];let themeIndex=0;try{themeIndex=Math.max(0,themes.indexOf(localStorage.getItem('aurix-theme')||'violet'));}catch(_){}
  const applyTheme=()=>{document.body.classList.remove(...themes.map(x=>'aurix-theme-'+x));document.body.classList.add('aurix-theme-'+themes[themeIndex]);try{localStorage.setItem('aurix-theme',themes[themeIndex]);}catch(_){}if($('aurix-studio-theme-label'))$('aurix-studio-theme-label').textContent=themes[themeIndex].toUpperCase()+' · нажми для смены';};
  $('aurix-studio-theme')?.addEventListener('click',()=>{const premium=window.aurixCurrentPlan==='premium'||window.aurixCurrentPlan==='lifetime';const next=(themeIndex+1)%themes.length;if(next>0&&!premium){notify('Эта тема доступна в Premium.');$('btn-profile')?.click();return;}themeIndex=next;applyTheme();});
  applyTheme();sync();['aurix-account-name','aurix-plan-name'].forEach(id=>{const n=$(id);if(n)new MutationObserver(sync).observe(n,{childList:true,subtree:true,characterData:true});});})();
  </script>
"""
script_anchor = '  <script src="/aurix-subscriptions.js"></script>'
if "AURIX_VISUAL_SYSTEM_V1" not in html:
    if script_anchor not in html: raise SystemExit("AURIX script insertion point not found")
    html = html.replace(script_anchor, script_anchor + "\n" + controller, 1)
html = html.replace('<span class="aurix-plan-price">1999 ⭐</span>', '<span class="aurix-plan-price">999 / 1500 ⭐</span>')
html = html.replace('1999 ⭐', '999 / 1500 ⭐')
html = html.replace('Купить за 999 / 1500 ⭐', 'Lifetime от 999 ⭐')
html = html.replace('Купить за 1999 ⭐', 'Lifetime от 999 ⭐')
html = html.replace('Пожизненный доступ к Premium-функциям AURIX.', 'Все возможности Premium навсегда, Lifetime-темы, золотой профиль, особая заставка, значки и будущие Premium-функции.')
html = html.replace('Без рекламы AURIX и дополнительные функции подписки после их подключения.', 'Premium Themes, Animated Covers, Ultra Equalizer, Smart Mix, Crossfade, Sleep Timer, Listening Stats, Custom Player, Lyrics Design, Visualizer, Wrapped и AI DJ.')
html = html.replace('Базовые возможности приложения. Возможна реклама.', 'Яндекс Музыка, поиск, любимые треки, плейлисты, история, очередь, мини-плеер и базовые темы.')
html = html.replace("<p>Базовые возможности приложения. Возможна реклама.</p>", "<p>Яндекс Музыка, поиск, любимые треки, плейлисты, история, очередь, мини-плеер и базовые темы.</p>")
html = html.replace("<p>Без рекламы AURIX и дополнительные функции подписки после их подключения.</p>", "<p>Premium Themes, Animated Covers, Ultra Equalizer, Smart Mix, Crossfade, Sleep Timer, Listening Stats, Custom Player, Lyrics Design, Visualizer, Wrapped и AI DJ.</p>")
html = html.replace("<p>Пожизненный доступ к Premium-функциям AURIX.</p>", "<p>Все возможности Premium навсегда, Lifetime-темы, золотой профиль, особая заставка, значки и будущие Premium-функции.</p>")
index.write_text(html, encoding="utf-8")

css = styles.read_text(encoding="utf-8")
if "AURIX_VISUAL_SYSTEM_V1" not in css:
    css += """
/* AURIX_VISUAL_SYSTEM_V1 */
.aurix-welcome-hero{position:relative;overflow:hidden;min-height:230px;margin:14px;padding:22px;border-radius:26px;background:radial-gradient(circle at 80% 20%,#59418e,transparent 43%),linear-gradient(135deg,#1b1a30,#10121d 72%,#1d1730);border:1px solid #7660a744;box-shadow:0 18px 40px #0006;animation:aurixEnter .7s cubic-bezier(.22,1,.36,1)}
.aurix-hero-copy{position:relative;z-index:2;max-width:74%}.aurix-brand-line{display:flex;align-items:center;gap:8px;color:#ded4ff;font-size:10px;letter-spacing:.25em;font-weight:900}.aurix-brand-line b{display:grid;place-items:center;width:24px;height:24px;border-radius:8px;background:linear-gradient(140deg,#c49aff,#5e8dff);font-size:14px}.aurix-brand-line i{width:6px;height:6px;border-radius:50%;background:#64efc6;box-shadow:0 0 12px #64efc6}.aurix-hero-copy>small,.aurix-widget-section header small,.aurix-lab-section header small{display:block;margin:16px 0 6px;color:#b6a4ff;font-size:8px;letter-spacing:.16em;font-weight:800}.aurix-hero-copy h1{margin:0;font-size:clamp(24px,7vw,32px);line-height:1.08;letter-spacing:-.04em}.aurix-hero-copy p{font-size:11px;line-height:1.45;color:#d4d0e8b8}.aurix-hero-copy button{padding:10px 12px;border-radius:12px;border:1px solid #ffffff25;background:#ffffff12;color:#fff;font-size:10px;font-weight:800}.aurix-hero-copy button:first-of-type{background:linear-gradient(110deg,#d4b4ff,#8eaaff);color:#171326;border:0}.aurix-hero-disc{position:absolute;right:-18px;top:46px;width:135px;height:135px;border-radius:50%;display:grid;place-items:center;background:repeating-radial-gradient(circle,#29253f 0 4px,#10121d 5px 8px);border:1px solid #d8c6ff55;box-shadow:0 0 42px #9274ff55;animation:aurixSpin 20s linear infinite}.aurix-hero-disc b{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:linear-gradient(140deg,#c49aff,#5e8dff)}.aurix-hero-disc span{position:absolute;bottom:12px;color:#b7c5ff;letter-spacing:3px;font-size:12px}.aurix-widget-section,.aurix-lab-section{margin:0 14px 22px}.aurix-widget-section header h2,.aurix-lab-section header h2{margin:0;font-size:19px}.aurix-widget-section header small,.aurix-lab-section header small{margin:0 0 4px}.aurix-widget-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:12px}.aurix-widget-grid button{min-height:100px;text-align:left;padding:12px;border-radius:17px;border:1px solid #ffffff16;background:linear-gradient(145deg,#2a2742,#151725);color:#fff;box-shadow:0 8px 22px #0004}.aurix-widget-grid button b{display:grid;place-items:center;width:27px;height:27px;border-radius:9px;background:#ffffff15;color:#d5c5ff;margin-bottom:9px}.aurix-widget-grid strong,.aurix-widget-grid small{display:block}.aurix-widget-grid strong{font-size:11px}.aurix-widget-grid small{margin-top:4px;color:#d4d0e88a;font-size:9px}.aurix-lab-card{display:flex;align-items:center;gap:12px;margin-top:8px;padding:12px;border-radius:15px;background:#ffffff08;border:1px solid #ffffff10}.aurix-lab-card b{color:#c5adff;font-size:19px}.aurix-lab-card strong{flex:1;font-size:11px}.aurix-lab-card small{color:#b9a9e7;font-size:9px}@keyframes aurixEnter{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}@keyframes aurixSpin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.aurix-welcome-hero,.aurix-hero-disc{animation:none}}
"""
    css += """
/* AURIX_STUDIO_V2 */
.aurix-insight-output{white-space:pre-line}
body.aurix-visualizer-focused #vibe-canvas{filter:saturate(1.35) brightness(1.2);opacity:1}body.aurix-visualizer-focused .vibe-stage{box-shadow:0 0 48px #8c70d533;border-color:#b49aff66}body.aurix-visualizer-focused .aurix-hero-disc{animation-duration:7s;box-shadow:0 0 62px #9274ff88}
.aurix-studio-section{margin:0 14px 24px}.aurix-studio-section header small{display:block;color:#b6a4ff;font-size:8px;letter-spacing:.16em;font-weight:800;margin:0 0 4px}.aurix-studio-section header h2{margin:0;font-size:19px}.aurix-studio-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:12px}.aurix-studio-grid button{min-height:91px;text-align:left;padding:12px;border-radius:17px;border:1px solid #ffffff16;background:linear-gradient(145deg,#26243d,#141622);color:#fff;box-shadow:0 8px 22px #0004}.aurix-studio-grid button b{display:grid;place-items:center;width:26px;height:26px;border-radius:9px;background:#ffffff15;color:#d5c5ff;margin-bottom:7px}.aurix-studio-grid strong,.aurix-studio-grid small{display:block}.aurix-studio-grid strong{font-size:11px}.aurix-studio-grid small{margin-top:4px;color:#d4d0e88a;font-size:9px}.aurix-insight-output{margin-top:10px;padding:14px;border-radius:16px;border:1px solid #b49aff40;background:#8c70d51c;color:#fff;font-size:12px;line-height:1.5}.aurix-insight-output p{margin:6px 0 0;color:#ded9ef}.aurix-theme-ocean .aurix-welcome-hero,.aurix-theme-ocean .aurix-studio-grid button{background-image:linear-gradient(135deg,#0d3441,#122330 75%,#10121d)}.aurix-theme-sunset .aurix-welcome-hero,.aurix-theme-sunset .aurix-studio-grid button{background-image:linear-gradient(135deg,#482638,#241c30 75%,#15121d)}.aurix-theme-gold .aurix-welcome-hero,.aurix-theme-gold .aurix-studio-grid button{background-image:linear-gradient(135deg,#47391b,#262116 75%,#15130e)}.aurix-theme-gold .aurix-brand-line b{background:linear-gradient(140deg,#ffe29a,#b7832e)}
"""
    styles.write_text(css, encoding="utf-8")

sub = subs.read_text(encoding="utf-8")
sub = sub.replace('currentPlan = lifetime ? "lifetime" : premium ? "premium" : "free";','currentPlan = lifetime ? "lifetime" : premium ? "premium" : "free";\n    window.aurixCurrentPlan = currentPlan;')
sub = sub.replace('"1999 Telegram Stars"', '"Первые 10 — 999 ⭐ · далее 1500 ⭐"')
sub = sub.replace('lifetimeButton.textContent = lifetime ? "Lifetime активен" : "Купить за 1999 ⭐";', 'lifetimeButton.textContent = lifetime ? "Lifetime активен" : "Lifetime от 999 ⭐";')
sub = sub.replace('"Telegram Stars: Premium — 99 ⭐ / 30 дней; Lifetime — 1999 ⭐. Подписка активируется только после подтверждения Telegram. Автопродления нет."', '"Telegram Stars: Premium — 99 ⭐ / 30 дней; Lifetime — первые 10 покупок по 999 ⭐, затем 1500 ⭐. Точную цену подтвердит бот перед оплатой. Автопродления нет."')
subs.write_text(sub, encoding="utf-8")

# Patch the Mini App and Telegram Stars bot inside the source archive too.
mini = root / "supabase/functions/aurix-miniapp/index.ts"
if mini.exists():
    t = mini.read_text(encoding="utf-8")
    old = '''    const tgUser = await validateInitData(initData);
    const userId = await linkedUser(tgUser.id);
    if (!userId) return reply({ authenticated: true, linked: false, telegram_user: tgUser, message: "Сначала привяжите Telegram к аккаунту AURIX в приложении." });
    const sub = await subscription(userId);
    const owner = !!OWNER_TELEGRAM_ID && tgUser.id === OWNER_TELEGRAM_ID;
    const action = String(body.action ?? "bootstrap");
    if (action === "bootstrap") return reply({ authenticated: true, linked: true, telegram_user: tgUser, subscription: owner ? { plan: "lifetime", status: "active", premium: true } : sub, owner });
'''
    new = '''    const tgUser = await validateInitData(initData);
    const owner = !!OWNER_TELEGRAM_ID && tgUser.id === OWNER_TELEGRAM_ID;
    if (!owner) return reply({ error: "AURIX Mini App доступен только OWNER" }, 403);
    const userId = await linkedUser(tgUser.id);
    if (!userId) return reply({ authenticated: true, linked: false, owner: true, telegram_user: tgUser, message: "Сначала привяжите Telegram к аккаунту OWNER AURIX в приложении." });
    const action = String(body.action ?? "bootstrap");
    if (action === "bootstrap") return reply({ authenticated: true, linked: true, telegram_user: tgUser, subscription: { plan: "lifetime", status: "active", premium: true }, owner: true });
'''
    if "AURIX Mini App доступен только OWNER" not in t:
        if old not in t: raise SystemExit("Archive Mini App owner block not found")
        mini.write_text(t.replace(old, new, 1), encoding="utf-8")

bot = root / "supabase/functions/telegram-bot/index.ts"
if bot.exists():
    t = bot.read_text(encoding="utf-8")
    if "aurix_create_star_order" not in t:
        t = t.replace('premium: { title: "AURIX Premium", invoiceTitle: "Premium 30 дней", description: "Premium-доступ AURIX на 30 дней", amount: 99 },\n  lifetime: { title: "AURIX Lifetime", invoiceTitle: "AURIX Lifetime", description: "Пожизненный Premium-доступ AURIX", amount: 1999 },',
                      'premium: { title: "AURIX Premium", invoiceTitle: "Premium 30 дней", description: "Premium-доступ AURIX на 30 дней" },\n  lifetime: { title: "AURIX Lifetime", invoiceTitle: "AURIX Lifetime", description: "Пожизненный Premium-доступ AURIX" },')
        t = t.replace('💎 Lifetime · 1999 Stars', '💎 Lifetime · первые 10: 999 Stars, далее 1500')
        t = t.replace('Lifetime стоит 1999 Telegram Stars и предоставляет постоянный доступ.', 'Lifetime: первые 10 покупателей — 999 Telegram Stars, далее — 1500 Telegram Stars. Точная цена указана в счёте перед оплатой.')
        t = t.replace('Lifetime — 1999 ⭐ навсегда.', 'Lifetime — первые 10 покупок по 999 ⭐, затем 1500 ⭐ навсегда.')
        old = '''  const product = PLAN_CATALOG[plan];
  const payload = `aurix-${plan}-${crypto.randomUUID()}`;
  await dbInsert("aurix_star_orders", {
    payload, user_id: linked.user_id, telegram_id: telegramId,
    plan, currency: "XTR", amount: product.amount,
    status: "pending", expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  });
  try {
    await telegram("sendInvoice", {
      chat_id: chatId,
      title: product.invoiceTitle,
      description: product.description,
      payload,
      provider_token: "",
      currency: "XTR",
      prices: [{ label: product.invoiceTitle, amount: product.amount }],
      start_parameter: "aurix-" + plan,
    });
'''
        new = '''  const product = PLAN_CATALOG[plan];
  const payload = `aurix-${plan}-${crypto.randomUUID()}`;
  const reserved = await fetch(`${SUPABASE_URL}/rest/v1/rpc/aurix_create_star_order`, {
    method: "POST", headers: dbHeaders(),
    body: JSON.stringify({ p_payload: payload, p_user_id: linked.user_id, p_telegram_id: telegramId, p_plan: plan }),
  });
  if (!reserved.ok) throw new Error("Could not reserve AURIX order price");
  const amount = Number(await reserved.json());
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Invalid AURIX order amount");
  try {
    await telegram("sendInvoice", {
      chat_id: chatId,
      title: product.invoiceTitle,
      description: plan === "lifetime" ? `${product.description}. Цена этого счёта: ${amount} ⭐.` : product.description,
      payload,
      provider_token: "",
      currency: "XTR",
      prices: [{ label: product.invoiceTitle, amount }],
      start_parameter: "aurix-" + plan,
    });
'''
        if old not in t: raise SystemExit("Archive Telegram invoice block not found")
        bot.write_text(t.replace(old, new, 1), encoding="utf-8")

migration = root / "supabase/migrations/20270101090000_aurix_lifetime_intro_pricing.sql"
migration.parent.mkdir(parents=True, exist_ok=True)
if not migration.exists():
    migration.write_text("""-- AURIX Lifetime launch pricing: first 10 distinct buyers pay 999 Stars; later buyers pay 1500 Stars.
create table if not exists public.aurix_lifetime_campaign (
  id smallint primary key check (id = 1),
  starts_at timestamptz not null default now()
);
insert into public.aurix_lifetime_campaign (id) values (1) on conflict (id) do nothing;
alter table public.aurix_lifetime_campaign enable row level security;
revoke all on public.aurix_lifetime_campaign from public, anon, authenticated;
grant all on public.aurix_lifetime_campaign to service_role;

create or replace function public.aurix_create_star_order(
  p_payload text, p_user_id uuid, p_telegram_id bigint, p_plan text
) returns integer
language plpgsql security definer set search_path = ''
as $$
declare v_amount integer; v_buyers integer; v_campaign_start timestamptz;
begin
  if p_plan not in ('premium','lifetime') then raise exception 'Unsupported AURIX plan'; end if;
  if p_payload is null or p_payload !~ '^aurix-(premium|lifetime)-[0-9a-f-]{36}$' then raise exception 'Invalid AURIX order payload'; end if;
  if p_user_id is null or p_telegram_id is null or p_telegram_id <= 0 then raise exception 'Invalid AURIX buyer'; end if;
  perform pg_advisory_xact_lock(hashtext('aurix-lifetime-intro-pricing'));
  if p_plan = 'premium' then
    v_amount := 99;
  else
    select starts_at into v_campaign_start from public.aurix_lifetime_campaign where id = 1;
    if v_campaign_start is null then raise exception 'Lifetime campaign is not configured'; end if;
    update public.aurix_star_orders set status='failed' where plan='lifetime' and status='pending' and expires_at<=now();
    select count(distinct telegram_id)::integer into v_buyers from public.aurix_star_orders
      where plan='lifetime' and created_at>=v_campaign_start and (status='paid' or (status='pending' and expires_at>now()));
    v_amount := case when coalesce(v_buyers,0)<10 then 999 else 1500 end;
  end if;
  insert into public.aurix_star_orders(payload,user_id,telegram_id,plan,currency,amount,status,expires_at)
    values(p_payload,p_user_id,p_telegram_id,p_plan,'XTR',v_amount,'pending',now()+interval '1 hour');
  return v_amount;
end;
$$;
revoke all on function public.aurix_create_star_order(text,uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.aurix_create_star_order(text,uuid,bigint,text) to service_role;
""", encoding="utf-8")


# Keep Yandex Music as the only active catalog provider. Legacy Audius helpers
# remain in the archive untouched, but are never used as a fallback.
music_api = root / "supabase/functions/aurix-music-api/index.ts"
if music_api.exists():
    source = music_api.read_text(encoding="utf-8")
    old_home_fallback = '''  const fallback=await fallbackHomeCatalog();
  const failed=cr.status==="rejected"?cr.reason:rr.status==="rejected"?rr.reason:null;
  const status=Number(failed?.providerStatus||failed?.status||0);
  return{...fallback,providerNotice:status?"Яндекс Музыка вернула отказ "+status+". Главная загружена из Audius.":"Главная загружена из Audius."};
'''
    new_home_fallback = '''  const failed=cr.status==="rejected"?cr.reason:rr.status==="rejected"?rr.reason:null;
  const status=Number(failed?.providerStatus||failed?.status||0);
  return{chartTitle:"Чарт Яндекс Музыки",chartTracks:[],newReleases:[],personalPlaylists:[],vibeTracks:[],vibeSessionId:null,vibeBatchId:null,vibePromoBan:false,partial:true,fallback:false,sources:["yandex"],providerNotice:status?"Яндекс Музыка временно недоступна (HTTP "+status+"). Повтори попытку позже.":"Яндекс Музыка временно недоступна. Повтори попытку позже."};
'''
    if "fallbackHomeCatalog();" in source:
        if old_home_fallback not in source:
            raise SystemExit("Unexpected Yandex home fallback block; refusing an unsafe replacement")
        source = source.replace(old_home_fallback, new_home_fallback, 1)
        music_api.write_text(source, encoding="utf-8")
    if "fallbackHomeCatalog();" in source:
        raise SystemExit("Legacy catalog fallback is still active")
