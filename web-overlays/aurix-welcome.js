(() => {
  "use strict";
  const KEY = "aurix_welcome_complete_v2";
  if (localStorage.getItem(KEY) === "1") return;
  const steps = [
    {eyebrow:"WELCOME TO AURIX",title:"Музыка — твоя вселенная",body:"Открой для себя музыку, собери собственную коллекцию и настрой AURIX под своё настроение.",visual:"orbit",action:"Начать"},
    {eyebrow:"DISCOVER",title:"Находи новое звучание",body:"Ищи треки, альбомы и исполнителей. Исследуй жанры и открывай новые релизы.",visual:"discovery",action:"Дальше"},
    {eyebrow:"YOUR SPACE",title:"Создай свою волну",body:"Сохраняй любимое, собирай плейлисты и возвращайся к истории прослушивания.",visual:"wave",action:"Дальше"},
    {eyebrow:"AURIX CONNECT",title:"Музыка объединяет",body:"Профиль, друзья и совместные музыкальные пространства — постепенно всё в одном месте.",visual:"connect",action:"В AURIX"}
  ];
  let index = 0;
  const style = document.createElement("style");
  style.textContent = \`
  #aurix-welcome{position:fixed;inset:0;z-index:100000;background:#070910;color:#f6f8ff;display:grid;place-items:center;padding:18px;font-family:Inter,system-ui,-apple-system,sans-serif;overflow:hidden}
  #aurix-welcome *{box-sizing:border-box}
  #aurix-welcome .aw-glow{position:absolute;width:70vw;height:70vw;max-width:650px;max-height:650px;border-radius:50%;background:radial-gradient(circle,rgba(50,132,255,.2),rgba(114,65,255,.08) 42%,transparent 70%);filter:blur(12px);pointer-events:none}
  #aurix-welcome .aw-card{position:relative;width:min(100%,520px);min-height:min(690px,calc(100dvh - 36px));display:flex;flex-direction:column;align-items:center;text-align:center;padding:26px 24px 22px;border:1px solid rgba(255,255,255,.12);border-radius:32px;background:linear-gradient(155deg,rgba(25,31,48,.96),rgba(9,12,20,.98) 58%);box-shadow:0 30px 100px #0009;overflow:hidden}
  #aurix-welcome .aw-top{width:100%;display:flex;justify-content:space-between;align-items:center;color:#9ba8c2;font-size:11px;font-weight:800;letter-spacing:.2em}
  #aurix-welcome .aw-brand{color:#fff;letter-spacing:.24em;font-size:13px}
  #aurix-welcome .aw-skip{border:0;background:none;color:#9ba8c2;font:inherit;letter-spacing:0;padding:8px;cursor:pointer}
  #aurix-welcome .aw-scene{height:clamp(190px,31vh,270px);width:100%;display:grid;place-items:center;perspective:800px;position:relative;margin:18px 0 8px}
  #aurix-welcome .aw-orb{width:158px;height:158px;position:relative;transform-style:preserve-3d;animation:aw-float 5s ease-in-out infinite}
  #aurix-welcome .aw-core{position:absolute;inset:18px;border-radius:38px;display:grid;place-items:center;background:linear-gradient(145deg,#8ad8ff,#3974ff 52%,#8c5cff);box-shadow:0 0 70px #397bff88,inset 0 2px 16px #fff8;transform:rotateX(18deg) rotateY(-22deg);font-size:88px;font-weight:950;color:#081225;text-shadow:0 3px 0 #ffffff55}
  #aurix-welcome .aw-ring{position:absolute;inset:-22px;border:2px solid #75caff99;border-radius:50%;transform:rotateX(68deg) rotateZ(-18deg);box-shadow:0 0 24px #3a91ff66;animation:aw-spin 9s linear infinite}
  #aurix-welcome .aw-ring.r2{inset:-42px;border-color:#a68bff66;transform:rotateY(70deg) rotateX(24deg);animation-duration:13s;animation-direction:reverse}
  #aurix-welcome .aw-dot{position:absolute;width:12px;height:12px;border-radius:50%;background:#b5e9ff;box-shadow:0 0 20px #69c5ff;top:12px;right:2px}
  #aurix-welcome .aw-record{width:170px;height:170px;border-radius:50%;background:repeating-radial-gradient(circle,#151a25 0 3px,#30394b 4px 5px);border:1px solid #63708a;box-shadow:0 0 55px #547dff55;display:grid;place-items:center;animation:aw-spin 10s linear infinite}
  #aurix-welcome .aw-record:after{content:"A";width:56px;height:56px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#63d7ff,#6557ff);color:#08111f;font-size:31px;font-weight:950}
  #aurix-welcome .aw-wave{display:flex;align-items:center;gap:8px;height:150px}
  #aurix-welcome .aw-wave i{display:block;width:10px;border-radius:9px;background:linear-gradient(#80dcff,#625bff);height:var(--h);box-shadow:0 0 20px #4a91ff66;animation:aw-pulse 1.1s ease-in-out infinite alternate}
  #aurix-welcome .aw-wave i:nth-child(2n){animation-delay:-.5s}.aw-wave i:nth-child(3n){animation-delay:-.8s}
  #aurix-welcome .aw-people{display:flex;gap:14px;align-items:center}
  #aurix-welcome .aw-person{width:86px;height:86px;border-radius:27px;display:grid;place-items:center;font-size:34px;font-weight:900;background:linear-gradient(145deg,#3b8bff,#6d55d9);box-shadow:0 15px 40px #315ed955;animation:aw-float 4s ease-in-out infinite}
  #aurix-welcome .aw-person:nth-child(2){animation-delay:-2s;background:linear-gradient(145deg,#a17aff,#e45aa7)}
  #aurix-welcome .aw-link{font-size:30px;color:#91dfff}
  #aurix-welcome .aw-copy{max-width:390px;margin:auto 0 0}
  #aurix-welcome .aw-eyebrow{color:#75caff;font-size:11px;letter-spacing:.24em;font-weight:900;margin-bottom:12px}
  #aurix-welcome h1{font-size:clamp(28px,7vw,39px);line-height:1.08;letter-spacing:-.045em;margin:0 0 13px}
  #aurix-welcome .aw-body{font-size:15px;line-height:1.65;color:#aeb9cf;margin:0 auto;max-width:360px}
  #aurix-welcome .aw-bottom{width:100%;display:flex;align-items:center;gap:14px;margin-top:26px}
  #aurix-welcome .aw-dots{display:flex;gap:7px;margin-right:auto}
  #aurix-welcome .aw-dots i{width:7px;height:7px;border-radius:10px;background:#46516a;transition:width .25s,background .25s}
  #aurix-welcome .aw-dots i.active{width:23px;background:#73caff}
  #aurix-welcome .aw-next{min-width:148px;border:0;border-radius:16px;padding:15px 22px;background:linear-gradient(110deg,#72d8ff,#7780ff);color:#07101e;font-size:14px;font-weight:900;box-shadow:0 9px 30px #397bff44;cursor:pointer}
  #aurix-welcome .aw-next:active{transform:scale(.98)}
  @keyframes aw-spin{to{transform:rotate(360deg)}}@keyframes aw-float{50%{transform:translateY(-10px) rotateY(8deg)}}@keyframes aw-pulse{to{transform:scaleY(.45);opacity:.65}}
  @media(max-height:620px){#aurix-welcome .aw-card{min-height:0;padding:18px}.aw-scene{height:170px!important;margin:8px 0!important}.aw-copy{margin-top:0!important}.aw-bottom{margin-top:16px!important}}
  @media(prefers-reduced-motion:reduce){#aurix-welcome *{animation:none!important;transition:none!important}}
  \`;
  document.head.appendChild(style);
  const root = document.createElement("div");
  root.id = "aurix-welcome";
  root.innerHTML = '<div class="aw-glow"></div><main class="aw-card" role="dialog" aria-modal="true" aria-labelledby="aw-title"><div class="aw-top"><span class="aw-brand">AURIX MUSIC</span><button class="aw-skip" type="button">Пропустить</button></div><div class="aw-scene" id="aw-scene"></div><div class="aw-copy"><div class="aw-eyebrow" id="aw-eyebrow"></div><h1 id="aw-title"></h1><p class="aw-body" id="aw-body"></p></div><div class="aw-bottom"><div class="aw-dots" id="aw-dots"></div><button class="aw-next" id="aw-next" type="button"></button></div></main>';
  function finish() { localStorage.setItem(KEY,"1"); root.remove(); style.remove(); }
  function render() {
    const s = steps[index];
    root.querySelector("#aw-eyebrow").textContent = s.eyebrow;
    root.querySelector("#aw-title").textContent = s.title;
    root.querySelector("#aw-body").textContent = s.body;
    root.querySelector("#aw-next").textContent = s.action;
    root.querySelector("#aw-dots").innerHTML = steps.map((_,i)=>'<i class="'+(i===index?"active":"")+'"></i>').join("");
    const scenes = {
      orbit:'<div class="aw-orb"><div class="aw-core">A</div><div class="aw-ring"></div><div class="aw-ring r2"></div><div class="aw-dot"></div></div>',
      discovery:'<div class="aw-record"></div>',
      wave:'<div class="aw-wave">'+[38,72,110,78,135,92,55,120,70,44,105,62,130,80,48].map(h=>'<i style="--h:'+h+'px"></i>').join("")+'</div>',
      connect:'<div class="aw-people"><div class="aw-person">A</div><div class="aw-link">✦</div><div class="aw-person">A</div></div>'
    };
    root.querySelector("#aw-scene").innerHTML = scenes[s.visual];
  }
  root.querySelector("#aw-next").addEventListener("click",()=>{if(index===steps.length-1)finish();else{index++;render();}});
  root.querySelector(".aw-skip").addEventListener("click",finish);
  document.addEventListener("keydown",function key(e){if(e.key==="Escape"&&root.isConnected){finish();document.removeEventListener("keydown",key);}});
  document.body.appendChild(root);
  render();
})();