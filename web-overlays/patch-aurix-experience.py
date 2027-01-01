from pathlib import Path
import re

root = Path("extracted")
ui = root / "ui"
index = ui / "index.html"
styles = ui / "styles.css"
shader = ui / "shader.js"
html = index.read_text(encoding="utf-8")
css = styles.read_text(encoding="utf-8")
sh = shader.read_text(encoding="utf-8")

# First-launch welcome: three short, swipe-free pages with explicit working controls.
welcome = r"""
<div id="aurix-intro" class="aurix-intro" hidden aria-modal="true" role="dialog" aria-label="Знакомство с AURIX">
  <div class="aurix-intro-top"><span class="aurix-intro-brand">AURIX <i></i></span><button id="aurix-intro-skip" type="button">Пропустить</button></div>
  <div class="aurix-intro-art" aria-hidden="true"><div class="aurix-orbit aurix-orbit-a"></div><div class="aurix-orbit aurix-orbit-b"></div><div class="aurix-core">A</div><span class="aurix-particle p1">♫</span><span class="aurix-particle p2">✦</span><span class="aurix-particle p3">♪</span></div>
  <div class="aurix-intro-copy"><small id="aurix-intro-kicker">ТВОЁ МУЗЫКАЛЬНОЕ ПРОСТРАНСТВО</small><h1 id="aurix-intro-title">Добро пожаловать в AURIX</h1><p id="aurix-intro-text">Музыка, твоя коллекция и инструменты для прослушивания — в одном приложении.</p></div>
  <div class="aurix-intro-bottom"><div class="aurix-intro-dots"><i class="active"></i><i></i><i></i></div><button id="aurix-intro-next" type="button">Далее <span>→</span></button></div>
</div>
<div id="aurix-feature-page" class="aurix-feature-page" hidden aria-modal="true" role="dialog" aria-label="Возможность AURIX">
  <button id="aurix-feature-back" class="aurix-feature-back" type="button">← Все возможности</button>
  <div class="aurix-feature-art" id="aurix-feature-art" aria-hidden="true"><div class="aurix-feature-orb">✦</div><div class="aurix-feature-wave"></div></div>
  <small id="aurix-feature-category">AURIX PREMIUM</small><h2 id="aurix-feature-title">Premium</h2><p id="aurix-feature-description"></p>
  <div class="aurix-feature-how"><b>Как это работает</b><p id="aurix-feature-how-text"></p></div>
  <button id="aurix-feature-action" class="aurix-feature-action" type="button">Открыть функцию</button>
</div>
"""
if 'id="aurix-intro"' not in html:
    marker = '<div id="app" class="app-shell">'
    if marker not in html: raise SystemExit("App shell marker missing")
    html = html.replace(marker, welcome + "\n" + marker, 1)

premium = r"""
<section id="aurix-premium-hub" class="aurix-premium-hub">
  <header><small>РАСШИРЬ СВОЙ МУЗЫКАЛЬНЫЙ ОПЫТ</small><h2>Premium возможности</h2><p>Открой функцию, чтобы узнать, что она делает и как ей пользоваться.</p></header>
  <div class="aurix-premium-grid">
    <button data-aurix-feature="themes"><b>✦</b><strong>Premium Themes</strong><small>Цвета и оформление</small></button>
    <button data-aurix-feature="covers"><b>◈</b><strong>Animated Covers</strong><small>Живые обложки</small></button>
    <button data-aurix-feature="equalizer"><b>≋</b><strong>Ultra Equalizer</strong><small>Точная настройка звука</small></button>
    <button data-aurix-feature="mix"><b>✧</b><strong>Smart Mix</strong><small>Музыка под настроение</small></button>
    <button data-aurix-feature="crossfade"><b>⇄</b><strong>Crossfade</strong><small>Плавные переходы</small></button>
    <button data-aurix-feature="sleep"><b>◷</b><strong>Sleep Timer</strong><small>Таймер сна</small></button>
    <button data-aurix-feature="stats"><b>◴</b><strong>Listening Stats</strong><small>Твоя история</small></button>
    <button data-aurix-feature="player"><b>▣</b><strong>Custom Player</strong><small>Настрой плеер</small></button>
    <button data-aurix-feature="lyrics"><b>♫</b><strong>Lyrics Design</strong><small>Оформление текстов</small></button>
    <button data-aurix-feature="visualizer"><b>◎</b><strong>AURIX Visualizer</strong><small>Музыка в движении</small></button>
    <button data-aurix-feature="wrapped"><b>▥</b><strong>AURIX Wrapped</strong><small>Музыкальные итоги</small></button>
    <button data-aurix-feature="dj"><b>✧</b><strong>AURIX AI DJ</strong><small>Подборка по истории</small></button>
  </div>
  <div class="aurix-premium-settings">
    <h3>Настройки интерфейса</h3>
    <div class="aurix-theme-picker" aria-label="Premium Themes">
      <b>Цветовая тема</b>
      <div class="aurix-theme-options">
        <button type="button" data-aurix-theme="violet"><i></i><span>Violet</span></button>
        <button type="button" data-aurix-theme="ocean"><i></i><span>Ocean</span></button>
        <button type="button" data-aurix-theme="sunset"><i></i><span>Sunset</span></button>
        <button type="button" data-aurix-theme="emerald"><i></i><span>Emerald</span></button>
      </div>
      <small id="aurix-theme-status" aria-live="polite">Выбери оформление AURIX.</small>
    </div>
    <label><span><b>Неоновые эффекты</b><small>Свечение карточек и акценты</small></span><input id="aurix-setting-neon" type="checkbox" checked></label>
    <label><span><b>Анимации интерфейса</b><small>Плавные движения и переходы</small></span><input id="aurix-setting-motion" type="checkbox" checked></label>
    <label><span><b>Animated Covers</b><small>Мягкое движение обложек</small></span><input id="aurix-setting-covers" type="checkbox" checked></label>
    <div class="aurix-premium-shortcuts">
      <button id="aurix-open-eq" type="button">Эквалайзер</button>
      <button id="aurix-open-sleep" type="button">Таймер сна</button>
      <button id="aurix-open-wave" type="button">Моя волна</button>
    </div>
  </div>
</section>
"""
if 'id="aurix-premium-hub"' not in html:
    # Premium is a real fourth tab in the bottom dock, not a card buried in Studio.
    premium = premium.replace('<section id="aurix-premium-hub" class="aurix-premium-hub">', '<section id="view-premium" class="tab-view aurix-premium-view"><div id="aurix-premium-hub" class="aurix-premium-hub">', 1)
    premium = premium.replace('</section>', '</div></section>', 1)
    if '</main>' not in html: raise SystemExit("Main viewport closing tag missing")
    html = html.replace('</main>', premium + '\n</main>', 1)
    dock_marker = '        </nav>\n        <div id="dock-drag-lens"'
    dock_button = '''            <button class="dock-btn" data-tab="premium">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 2.6 5.3 5.9.9-4.25 4.15 1 5.85L12 16.4l-5.25 2.8 1-5.85L3.5 9.2l5.9-.9L12 3z"/></svg>
              <span>Premium</span>
            </button>
'''
    if dock_marker not in html: raise SystemExit("Bottom dock insertion point missing")
    html = html.replace(dock_marker, dock_button + '        </nav>\n        <div id="dock-drag-lens"', 1)

controller = r"""
<script>/* AURIX_EXPERIENCE_V2 */
(()=> {
 const $=id=>document.getElementById(id);
 const intro=$('aurix-intro'), feature=$('aurix-feature-page');
 const pages=[
  ['ТВОЁ МУЗЫКАЛЬНОЕ ПРОСТРАНСТВО','Добро пожаловать в AURIX','Музыка, твоя коллекция и инструменты для прослушивания — в одном приложении.'],
  ['СЛУШАЙ И ОТКРЫВАЙ','Яндекс Музыка внутри AURIX','Ищи треки, альбомы и исполнителей, собирай любимое, создавай плейлисты и продолжай слушать с любого места.'],
  ['ТВОЙ МУЗЫКАЛЬНЫЙ МИР','Больше, чем плеер','Моя волна, эквалайзер, статистика, визуализатор и Premium-инструменты помогают настроить музыку под себя.']
 ];
 let page=0;
 const finish=()=>{try{localStorage.setItem('aurix-intro-seen-v2','1')}catch{} intro.hidden=true;};
 const renderIntro=()=>{const p=pages[page];$('aurix-intro-kicker').textContent=p[0];$('aurix-intro-title').textContent=p[1];$('aurix-intro-text').textContent=p[2];$('aurix-intro-next').innerHTML=page===2?'Начать <span>→</span>':'Далее <span>→</span>';const art=$('aurix-intro').querySelector('.aurix-intro-art');art.dataset.scene=String(page);$('aurix-intro').querySelectorAll('.aurix-intro-dots i').forEach((d,i)=>d.classList.toggle('active',i===page));};
 $('aurix-intro-next')?.addEventListener('click',()=>{if(page===2){finish();return;}page++;renderIntro();});
 $('aurix-intro-skip')?.addEventListener('click',finish);
 try{if(!localStorage.getItem('aurix-intro-seen-v2')){intro.hidden=false;renderIntro();}}catch{}
 const features={
  themes:['ОФОРМЛЕНИЕ','Premium Themes','Выбирай цветовые миры AURIX: фиолетовый, океанический, закатный и золотой. Неоновые акценты остаются частью фирменного стиля.','Открой тему и нажми на карточку Premium Themes в AURIX Studio. Выбранная тема сохраняется на устройстве.','theme','✦'],
  covers:['ВИЗУАЛЬНЫЙ ОПЫТ','Animated Covers','Анимированные обложки добавляют движение в музыкальную библиотеку и экран воспроизведения.','Когда для релиза доступна анимация, она отображается в поддерживаемых местах интерфейса. Если источник отдаёт только статичную обложку, AURIX показывает её без бесконечной загрузки.','covers','◈'],
  equalizer:['ЗВУК','Ultra Equalizer','Настраивай частоты и пресеты звучания, чтобы получить комфортный звук в наушниках или динамиках.','Открой эквалайзер из этой вкладки или меню плеера. Доступные полосы и эффекты зависят от аудиосессии Android.','equalizer','≋'],
  mix:['ПОДБОР МУЗЫКИ','Smart Mix','Моя волна помогает находить музыку на основе музыкальных предпочтений и доступных данных Яндекс Музыки.','Нажми «Запустить Мою волну» на главной. AURIX запрашивает поток у Яндекс Музыки; при ошибке показывает сообщение, а не подменяет каталог.','mix','✧'],
  crossfade:['ПЛАВНОЕ ВОСПРОИЗВЕДЕНИЕ','Crossfade','Плавный переход между треками помогает уменьшить паузы между композициями.','Настрой длительность перехода в параметрах воспроизведения. Фактическая работа зависит от поддержки перехода текущим аудиодвижком.','crossfade','⇄'],
  sleep:['ТАЙМЕР','Sleep Timer','Укажи время, через которое музыка должна остановиться — удобно перед сном.','Нажимай кнопку таймера, чтобы переключать доступные интервалы. На Android используется нативный таймер, когда мост устройства доступен.','sleep','◷'],
  stats:['ТВОЯ ИСТОРИЯ','Listening Stats','Смотри, какие треки и исполнители чаще встречаются в сохранённой истории.','Статистика строится по доступным записям истории. Она не притворяется точным счётчиком времени прослушивания, если таких данных нет.','stats','◴'],
  player:['ПЛЕЕР','Custom Player','Экран воспроизведения объединяет обложку, очередь, управление и быстрый доступ к музыкальным настройкам.','Открой мини-плеер внизу экрана, чтобы перейти к полноэкранному воспроизведению.','player','▣'],
  lyrics:['ТЕКСТЫ','Lyrics Design','Читай тексты песен в удобном оформлении, когда текст доступен от поддерживаемого источника.','Открой экран трека и раздел текста. Дизайн не может добавить текст, которого нет у поставщика.','lyrics','♫'],
  visualizer:['ВИЗУАЛИЗАЦИЯ','AURIX Visualizer','Неоновая сцена превращает прослушивание в живую музыкальную визуализацию.','Открой «Мою волну» на главной. Анимация реагирует на состояние воспроизведения и автоматически снижает графическую нагрузку при необходимости.','visualizer','◎'],
  wrapped:['ИТОГИ','AURIX Wrapped','Музыкальная сводка показывает любимых исполнителей и часто встречающиеся треки из истории.','Открой Wrapped в AURIX Studio. Итоги зависят от того, сколько истории сохранено на устройстве.','stats','▥'],
  dj:['ПЕРСОНАЛЬНЫЙ ПОДБОР','AURIX AI DJ','AI DJ формирует краткий музыкальный профиль по истории и помогает перейти к Моей волне.','Открой AI DJ в Studio. Текущая версия анализирует локальную историю и запускает подбор Яндекс Музыки; отдельная генеративная AI-модель пока не подключена.','mix','✧']
 };
 let current='';
 const closeFeature=()=>{feature.hidden=true;};
 const openFeature=id=>{const f=features[id];if(!f)return;current=id;const action=$('aurix-feature-action');if(action){action.disabled=false;action.removeAttribute('aria-disabled');action.textContent='Открыть функцию';}$('aurix-feature-category').textContent=f[0];$('aurix-feature-title').textContent=f[1];$('aurix-feature-description').textContent=f[2];$('aurix-feature-how-text').textContent=f[3];$('aurix-feature-art').style.setProperty('--feature-hue',({themes:275,covers:190,equalizer:145,mix:265,crossfade:32,sleep:220,stats:310,player:205,lyrics:45,visualizer:275,wrapped:185,dj:300}[id]));$('aurix-feature-art').querySelector('.aurix-feature-orb').textContent=f[5];feature.hidden=false;};
 $('aurix-feature-back')?.addEventListener('click',closeFeature);
 document.querySelectorAll('[data-aurix-feature]').forEach(b=>b.addEventListener('click',()=>openFeature(b.dataset.aurixFeature)));
 const bindSetting=(id,key,cls)=>{const el=$(id);if(!el)return;let value=true;try{const saved=localStorage.getItem(key);if(saved!==null)value=saved==='1';}catch{}el.checked=value;document.documentElement.classList.toggle(cls,!value);el.addEventListener('change',()=>{if(id==='aurix-setting-covers'&&!window.aurixHasPremium?.()){el.checked=false;value=false;document.documentElement.classList.add(cls);const toast=$('toast');if(toast){toast.textContent='Animated Covers доступны с Premium или Lifetime.';toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),2800);}return;}value=el.checked;document.documentElement.classList.toggle(cls,!value);try{localStorage.setItem(key,value?'1':'0')}catch{}});};
 const aurixThemes={violet:{accent:'#b88aff',glow:'rgba(184,138,255,.24)',bg:'#171326'},ocean:{accent:'#62d9ff',glow:'rgba(98,217,255,.22)',bg:'#101b29'},sunset:{accent:'#ffad78',glow:'rgba(255,173,120,.22)',bg:'#261820'},emerald:{accent:'#65e6b5',glow:'rgba(101,230,181,.20)',bg:'#10231f'}};
 const applyAurixTheme=name=>{const t=aurixThemes[name];if(!t)return;document.documentElement.style.setProperty('--aurix-premium-accent',t.accent);document.documentElement.style.setProperty('--aurix-premium-glow',t.glow);document.documentElement.style.setProperty('--aurix-premium-bg',t.bg);document.documentElement.dataset.aurixTheme=name;document.querySelectorAll('[data-aurix-theme]').forEach(x=>x.classList.toggle('active',x.dataset.aurixTheme===name));const status=$('aurix-theme-status');if(status)status.textContent='Активна тема: '+name.charAt(0).toUpperCase()+name.slice(1);};
 let savedAurixTheme='violet';try{savedAurixTheme=localStorage.getItem('aurix-premium-theme')||'violet';}catch{}applyAurixTheme(savedAurixTheme);
 document.querySelectorAll('[data-aurix-theme]').forEach(button=>button.addEventListener('click',()=>{if(!window.aurixHasPremium?.()){const status=$('aurix-theme-status');if(status)status.textContent='Для Premium Themes нужна подписка Premium или Lifetime.';return;}const name=button.dataset.aurixTheme;applyAurixTheme(name);try{localStorage.setItem('aurix-premium-theme',name);}catch{}}));
 bindSetting('aurix-setting-neon','aurix-pref-neon','aurix-no-neon');
 bindSetting('aurix-setting-motion','aurix-pref-motion','aurix-no-motion');
 bindSetting('aurix-setting-covers','aurix-pref-covers','aurix-no-covers');
 $('aurix-open-eq')?.addEventListener('click',()=>{$('pmenu-eq')?.click();});
 $('aurix-open-sleep')?.addEventListener('click',()=>{$('pmenu-sleep')?.click();});
 $('aurix-open-wave')?.addEventListener('click',()=>{$('btn-vibe-play')?.click();});
 $('aurix-feature-action')?.addEventListener('click',()=>{const f=features[current];if(!f)return;if(!window.aurixHasPremium?.()){const toast=$('toast');if(toast){toast.textContent="Для этой функции нужен AURIX Premium или Lifetime.";toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),3200);}return;}const click=id=>{const el=$(id);if(!el)return false;el.click();return true;};const unavailable=()=>{const a=$('aurix-feature-action');if(a){a.textContent='Пока не подключено';a.disabled=true;a.setAttribute('aria-disabled','true');}const toast=$('toast');if(toast){toast.textContent='Эта функция пока не реализована в приложении; переход не будет имитироваться.';toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),3000);}};let ok=false;switch(f[4]){case'equalizer':ok=click('pmenu-eq');break;case'sleep':ok=click('pmenu-sleep');break;case'mix':ok=click('btn-vibe-play');break;case'stats':ok=!!document.querySelector('.dock-btn[data-tab="collection"]');if(ok){document.querySelector('.dock-btn[data-tab="collection"]').click();setTimeout(()=>document.querySelector('#col-tabs [data-col="history"]')?.click(),80);}break;case'wrapped':case'dj':{const social=document.querySelector('.dock-btn[data-tab="social"]');const pane=document.querySelector('[data-social-load="insights"]');const action=document.querySelector('[data-social-insight="'+current+'"]');if(social&&pane&&action){social.click();setTimeout(()=>{pane.click();setTimeout(()=>action.click(),60);},80);ok=true;}break;}case'player':ok=click('mini-player');break;case'lyrics':ok=click('mini-player');if(ok)setTimeout(()=>click('btn-fp-lyrics'),120);break;case'crossfade':ok=click('btn-profile');if(ok)setTimeout(()=>document.querySelector('#opt-crossfade-pills')?.scrollIntoView({behavior:'smooth',block:'center'}),160);break;case'theme':ok=click('btn-profile');if(ok)setTimeout(()=>document.querySelector('#opt-graphics-mode')?.scrollIntoView({behavior:'smooth',block:'center'}),160);break;case'covers':{const coverToggle=$('aurix-setting-covers');if(coverToggle){coverToggle.checked=true;coverToggle.dispatchEvent(new Event('change'));ok=true;}break;}case'visualizer':unavailable();return;case'none':unavailable();return;default:unavailable();return;}if(ok)closeFeature();else unavailable();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeFeature();if(intro&&!intro.hidden)finish();}});
})();
</script>
"""
if "AURIX_EXPERIENCE_V2" not in html:
    marker = '<script src="/aurix-subscriptions.js"></script>'
    if marker not in html: raise SystemExit("Subscription script marker missing")
    html = html.replace(marker, marker + "\n" + controller, 1)
index.write_text(html, encoding="utf-8")

css += r"""
html:not(.aurix-no-covers) .fp-cover:not(.paused) img{animation:aurixCoverDrift 18s ease-in-out infinite alternate;transform-origin:center}html:not(.aurix-no-covers) .mini-cover{animation:aurixMiniCoverDrift 24s ease-in-out infinite alternate;transform-origin:center}@keyframes aurixCoverDrift{0%{transform:scale(1) rotate(-.6deg)}100%{transform:scale(1.065) rotate(.6deg)}}@keyframes aurixMiniCoverDrift{0%{transform:scale(1)}100%{transform:scale(1.06)}}
"""
css += r"""
/* AURIX_EXPERIENCE_V2 — neon visuals, low-cost transforms, responsive dialogs */
.aurix-intro,.aurix-feature-page{position:fixed;inset:0;z-index:10000;overflow:auto;padding:calc(env(safe-area-inset-top,12px) + 18px) 22px calc(env(safe-area-inset-bottom,12px) + 24px);background:radial-gradient(ellipse at 50% 32%,#39245f 0%,#171326 42%,#080a12 100%);color:#fff;display:flex;flex-direction:column}.aurix-intro[hidden],.aurix-feature-page[hidden]{display:none}.aurix-intro-top{display:flex;align-items:center;justify-content:space-between}.aurix-intro-brand{font-weight:950;letter-spacing:.25em;color:#e8dcff}.aurix-intro-brand i{display:inline-block;width:7px;height:7px;background:#65f5ce;border-radius:50%;box-shadow:0 0 14px #65f5ce}.aurix-intro-top button,.aurix-feature-back{border:1px solid #ffffff26;background:#ffffff0d;color:#e7ddff;border-radius:999px;padding:10px 14px;font-weight:700}.aurix-intro-art{height:min(42vh,330px);min-height:220px;position:relative;display:grid;place-items:center;perspective:900px;isolation:isolate}.aurix-core{width:104px;height:104px;border-radius:30px;display:grid;place-items:center;font-size:48px;font-weight:950;background:linear-gradient(145deg,#d2aaff,#6855ff 55%,#39c8ff);box-shadow:0 0 35px #9a68ffbb,0 0 100px #6c4bff66;transform:rotateX(18deg) rotateY(-18deg);animation:aurixCoreFloat 4s ease-in-out infinite}.aurix-orbit{position:absolute;width:220px;height:220px;border:1px solid #c1a2ff88;border-radius:50%;box-shadow:0 0 18px #a46aff55;transform:rotateX(68deg) rotateZ(20deg);animation:aurixOrbit 12s linear infinite}.aurix-orbit-b{width:280px;height:150px;border-color:#58d9ff77;transform:rotateX(70deg) rotateY(35deg);animation-duration:16s;animation-direction:reverse}.aurix-particle{position:absolute;color:#bda1ff;text-shadow:0 0 18px #9c6dff;font-size:24px;animation:aurixParticle 3.8s ease-in-out infinite}.aurix-particle.p1{top:24%;left:19%}.aurix-particle.p2{right:17%;top:31%;animation-delay:-1.3s}.aurix-particle.p3{bottom:20%;right:24%;animation-delay:-2.2s}.aurix-intro-copy{max-width:540px;margin:auto auto 24px}.aurix-intro-copy small,.aurix-feature-page>small,.aurix-premium-hub header small{color:#c09aff;font-size:10px;letter-spacing:.17em;font-weight:900}.aurix-intro-copy h1{font-size:clamp(30px,9vw,46px);line-height:1.03;margin:12px 0}.aurix-intro-copy p{color:#d9d1ec;line-height:1.6;font-size:15px}.aurix-intro-bottom{display:flex;align-items:center;justify-content:space-between}.aurix-intro-dots{display:flex;gap:8px}.aurix-intro-dots i{width:7px;height:7px;border-radius:99px;background:#ffffff40}.aurix-intro-dots i.active{width:24px;background:#c39aff;box-shadow:0 0 14px #a86cff}.aurix-intro-bottom button,.aurix-feature-action{border:0;border-radius:15px;padding:14px 20px;color:#171124;font-weight:900;background:linear-gradient(110deg,#d9b6ff,#8faeff);box-shadow:0 8px 28px #a477ff33}.aurix-premium-hub{margin:20px 14px 34px}.aurix-premium-hub header h2{margin:6px 0;font-size:21px}.aurix-premium-hub header p{margin:0;color:#c8c2d9;font-size:11px;line-height:1.5}.aurix-premium-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:13px}.aurix-premium-grid button{min-height:104px;text-align:left;padding:13px;border-radius:18px;border:1px solid color-mix(in srgb,var(--feature-color,#b18aff) 40%,transparent);background:linear-gradient(145deg,color-mix(in srgb,var(--feature-color,#9b72ff) 25%,#201b32),#11131f 85%);color:white;box-shadow:0 0 20px color-mix(in srgb,var(--feature-color,#9b72ff) 10%,transparent);transition:transform .2s ease,border-color .2s ease}.aurix-premium-grid button:active{transform:scale(.97)}.aurix-premium-grid button:nth-child(6n+1){--feature-color:#bc83ff}.aurix-premium-grid button:nth-child(6n+2){--feature-color:#5edbff}.aurix-premium-grid button:nth-child(6n+3){--feature-color:#73e6b4}.aurix-premium-grid button:nth-child(6n+4){--feature-color:#f28cff}.aurix-premium-grid button:nth-child(6n+5){--feature-color:#ffae70}.aurix-premium-grid button:nth-child(6n){--feature-color:#8ea6ff}.aurix-premium-grid button b{display:grid;place-items:center;width:30px;height:30px;border-radius:10px;background:color-mix(in srgb,var(--feature-color) 24%,transparent);color:var(--feature-color);font-size:17px;margin-bottom:8px}.aurix-premium-grid button strong,.aurix-premium-grid button small{display:block}.aurix-premium-grid button strong{font-size:12px}.aurix-premium-grid button small{margin-top:4px;font-size:10px;color:#d7d0e7a8}.aurix-feature-page{gap:12px}.aurix-feature-back{align-self:flex-start}.aurix-feature-art{height:210px;border-radius:26px;display:grid;place-items:center;position:relative;overflow:hidden;background:radial-gradient(circle at 50% 50%,color-mix(in srgb,hsl(var(--feature-hue,270) 90% 70%) 35%,transparent),transparent 58%),linear-gradient(145deg,#29203e,#10131e);border:1px solid #ffffff22;box-shadow:inset 0 0 50px #ffffff08}.aurix-feature-orb{width:100px;height:100px;border-radius:28px;display:grid;place-items:center;font-size:42px;background:linear-gradient(145deg,hsl(var(--feature-hue,270) 90% 78%),hsl(calc(var(--feature-hue,270) + 55) 80% 55%));color:#171124;box-shadow:0 0 35px hsl(var(--feature-hue,270) 90% 65% / .6);transform:rotateX(18deg) rotateY(-18deg);animation:aurixCoreFloat 4s ease-in-out infinite}.aurix-feature-wave{position:absolute;inset:auto 8% 15%;height:35px;border-radius:50%;border:2px solid hsl(var(--feature-hue,270) 90% 75% / .65);filter:drop-shadow(0 0 12px hsl(var(--feature-hue,270) 90% 65%));transform:rotateX(68deg);animation:aurixOrbit 8s linear infinite}.aurix-feature-page h2{font-size:29px;margin:0}.aurix-feature-page>p{font-size:14px;line-height:1.55;color:#d9d2e9;margin:0}.aurix-feature-how{padding:15px;border-radius:17px;background:#ffffff0c;border:1px solid #ffffff18}.aurix-feature-how p{color:#d0c9e0;font-size:12px;line-height:1.55;margin:7px 0 0}.aurix-feature-action{margin-top:auto;min-height:48px}@keyframes aurixCoreFloat{0%,100%{transform:translateY(0) rotateX(18deg) rotateY(-18deg)}50%{transform:translateY(-9px) rotateX(25deg) rotateY(14deg)}}@keyframes aurixOrbit{to{transform:rotateX(68deg) rotateZ(380deg)}}@keyframes aurixParticle{0%,100%{transform:translate3d(0,0,0);opacity:.55}50%{transform:translate3d(0,-12px,0);opacity:1}}@media(prefers-reduced-motion:reduce){.aurix-core,.aurix-orbit,.aurix-particle,.aurix-feature-orb,.aurix-feature-wave{animation:none!important}}
"""
css += "\n/* Four-tab Premium dock layout */\n.dock-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.aurix-premium-view{padding-bottom:24px}"
css += r"""
:root{--aurix-premium-accent:#b88aff;--aurix-premium-glow:rgba(184,138,255,.24);--aurix-premium-bg:#171326}
.aurix-theme-picker{margin:10px 0 14px;padding:12px;border-radius:15px;background:var(--aurix-premium-bg);border:1px solid color-mix(in srgb,var(--aurix-premium-accent) 38%,transparent);box-shadow:0 0 22px var(--aurix-premium-glow);transition:background .35s,border-color .35s}
.aurix-theme-picker>b{display:block;font-size:12px;margin-bottom:10px}
.aurix-theme-options{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}
.aurix-theme-options button{min-width:0;padding:8px 3px;border:1px solid #ffffff22;border-radius:11px;background:#ffffff0b;color:#fff;font-size:10px;display:grid;justify-items:center;gap:5px}
.aurix-theme-options button i{width:22px;height:22px;border-radius:50%;background:var(--swatch);box-shadow:0 0 12px var(--swatch)}
.aurix-theme-options button[data-aurix-theme="violet"] i{--swatch:#b88aff}
.aurix-theme-options button[data-aurix-theme="ocean"] i{--swatch:#62d9ff}
.aurix-theme-options button[data-aurix-theme="sunset"] i{--swatch:#ffad78}
.aurix-theme-options button[data-aurix-theme="emerald"] i{--swatch:#65e6b5}
.aurix-theme-options button.active{border-color:var(--aurix-premium-accent);background:var(--aurix-premium-glow);transform:translateY(-2px)}
.aurix-theme-picker>small{display:block;margin-top:9px;color:#cfc5e3;font-size:10px}
body{background-color:var(--aurix-premium-bg,#171326);transition:background-color .45s ease}
.dock-btn.active{color:var(--aurix-premium-accent,#b88aff);filter:drop-shadow(0 0 8px var(--aurix-premium-glow,rgba(184,138,255,.24)))}
.aurix-premium-grid button:focus-visible,.aurix-premium-shortcuts button:focus-visible{outline:2px solid var(--aurix-premium-accent,#b88aff);outline-offset:3px}
.aurix-premium-grid button{transition:transform .22s ease,border-color .3s ease,box-shadow .3s ease}
.aurix-premium-grid button:active{transform:scale(.965)}
@media(prefers-reduced-motion:reduce){.aurix-theme-picker,.aurix-theme-options button,.aurix-premium-grid button{transition:none!important}}
"""
css += "\n.aurix-premium-settings{margin-top:18px;padding:16px;border:1px solid #ffffff20;border-radius:20px;background:#ffffff08}.aurix-premium-settings h3{font-size:15px;margin:0 0 12px}.aurix-premium-settings label{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 0;border-top:1px solid #ffffff12}.aurix-premium-settings label b,.aurix-premium-settings label small{display:block}.aurix-premium-settings label b{font-size:12px}.aurix-premium-settings label small{font-size:10px;color:#c8c0d8;margin-top:3px}.aurix-premium-settings input{width:42px;height:23px;accent-color:#b88aff}.aurix-premium-shortcuts{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}.aurix-premium-shortcuts button{flex:1;min-width:85px;border:1px solid #ffffff22;border-radius:12px;padding:10px 8px;background:#ffffff0c;color:#fff;font-size:11px}.aurix-no-neon .aurix-premium-grid button,.aurix-no-neon .aurix-feature-orb{box-shadow:none!important}.aurix-no-motion *{animation:none!important;transition:none!important}"
css += "\n.aurix-intro-art[data-scene=\"0\"] .aurix-core{animation:aurixCoreFloat 4s ease-in-out infinite}.aurix-intro-art[data-scene=\"1\"] .aurix-core{border-radius:50%;animation:aurixDiscoveryPulse 2.8s ease-in-out infinite}.aurix-intro-art[data-scene=\"1\"] .aurix-orbit-a{width:255px;height:130px;transform:rotateX(58deg) rotateZ(45deg);animation:aurixOrbit 5s linear infinite}.aurix-intro-art[data-scene=\"1\"] .aurix-orbit-b{width:190px;height:250px;animation:aurixOrbit 9s linear infinite reverse}.aurix-intro-art[data-scene=\"2\"] .aurix-core{border-radius:18px 40px 18px 40px;animation:aurixFinalPulse 1.8s ease-in-out infinite}.aurix-intro-art[data-scene=\"2\"] .aurix-orbit-a{width:260px;height:260px;animation:aurixSceneSpin 7s linear infinite}.aurix-intro-art[data-scene=\"2\"] .aurix-orbit-b{width:300px;height:180px;animation:aurixScenePulse 2.2s ease-in-out infinite}@keyframes aurixDiscoveryPulse{0%,100%{transform:scale(.92) rotateY(-15deg);filter:hue-rotate(0)}50%{transform:scale(1.12) rotateY(15deg);filter:hue-rotate(65deg)}}@keyframes aurixFinalPulse{0%,100%{transform:translateY(0) rotateX(20deg) rotateY(-18deg);box-shadow:0 0 25px #8d69ff88}50%{transform:translateY(-12px) rotateX(28deg) rotateY(18deg);box-shadow:0 0 65px #55dfffaa}}@keyframes aurixSceneSpin{to{transform:rotateX(62deg) rotateZ(360deg)}}@keyframes aurixScenePulse{0%,100%{opacity:.45;transform:rotateX(70deg) scale(.9)}50%{opacity:1;transform:rotateX(70deg) scale(1.12)}}";
styles.write_text(css, encoding="utf-8")

# GPU-friendly default: keep the neon/WebGL scene, use lite glass and cap render resolution.
sh = sh.replace('activeTier: 2,', 'activeTier: 1,', 1)
sh = sh.replace('const vCap = gl\n      ? (visualState.activeTier >= 2 ? 2.5 : 1.35)\n      : (visualState.activeTier >= 2 ? 2.0 : 1.15);\n    const vScale = Math.min(nativeDpr, vCap, 1180 / cssW, 2400 / cssH);',
'''const vCap = gl
      ? (visualState.activeTier >= 2 ? 1.75 : 1.25)
      : (visualState.activeTier >= 2 ? 1.45 : 1.1);
    const vScale = Math.min(nativeDpr, vCap, 900 / cssW, 1800 / cssH);''')
sh = sh.replace('const bScale = Math.min(nativeDpr, 1.5, 720 / cssW, 1440 / cssH);','const bScale = Math.min(nativeDpr, 1.15, 560 / cssW, 1120 / cssH);')
# Auto mode no longer promotes to expensive tier 2; explicit "max" can opt in.
sh = sh.replace('if (visualState.graphicsMode === "auto") {', 'if (visualState.graphicsMode === "auto") {')
sh = sh.replace('} else if (visualState.activeTier === 1 && avgFrameMs < 14 && p95FrameMs < 19) {', '} else if (visualState.graphicsMode === "max" && visualState.activeTier === 1 && avgFrameMs < 14 && p95FrameMs < 19) {')
sh = sh.replace('else visualState.activeTier = 2;', 'else if (m === "max") visualState.activeTier = 2;\n      else visualState.activeTier = 1;')
if 'activeTier: 1,' not in sh: raise SystemExit("GPU tier patch did not apply")
shader.write_text(sh, encoding="utf-8")

# Image loading: every broken image receives a single branded fallback; no retry loop.
app = ui / "app.js"
js = app.read_text(encoding="utf-8")
js = js.replace('const TAB_ORDER = ["home", "search", "collection"];', 'const TAB_ORDER = ["home", "search", "collection", "premium"];')
old = '''    if (!img.src.includes("/cover-image/") && img.dataset.aurixDirectTried !== "1") return;
    if (img.dataset.aurixFallback) return;
    img.dataset.aurixFallback = "1";
    img.src = coverFallback;'''
new = '''    if (img.dataset.aurixFallback) return;
    img.dataset.aurixFallback = "1";
    img.removeAttribute("srcset");
    img.src = coverFallback;'''
if old in js: js = js.replace(old, new, 1)
# Ensure cover images are decoded lazily where the renderer creates them.
js = js.replace('<img src="${coverUrl(t.coverUri, "1000x1000")}" alt="" />','<img loading="lazy" decoding="async" src="${coverUrl(t.coverUri, "1000x1000")}" alt="" />')
app.write_text(js, encoding="utf-8")
print("AURIX experience, premium feature pages, and GPU optimization applied.")
