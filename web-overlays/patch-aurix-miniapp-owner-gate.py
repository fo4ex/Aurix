from pathlib import Path
import sys
root=Path(sys.argv[1] if len(sys.argv)>1 else "public/miniapp").resolve()
page=root/"index.html"
html=page.read_text(encoding="utf-8")
if "AURIX_OWNER_GATE_V1" in html: raise SystemExit("Owner gate already applied")
html=html.replace("</head>", '<style>body.aurix-owner-pending>*:not(#aurix-owner-lock){display:none!important}#aurix-owner-lock{position:fixed;inset:0;z-index:99999;display:grid;place-content:center;text-align:center;padding:28px;background:#101018;color:#fff;font:16px system-ui}#aurix-owner-lock small{display:block;color:#aaa;margin-top:10px}</style>\n</head>',1)
html=html.replace("<body>", '<body class="aurix-owner-pending">\n<div id="aurix-owner-lock"><b>AURIX · OWNER</b><small>Проверяем защищённый доступ…</small></div>',1)
if 'aurix-owner-gate.js' not in html: html=html.replace("</body>", '<script src="./aurix-owner-gate.js"></script>\n</body>',1)
page.write_text(html,encoding="utf-8")
(root/"aurix-owner-gate.js").write_text("""/* AURIX_OWNER_GATE_V1 */
(async()=>{
 const lock=document.getElementById('aurix-owner-lock');
 const tg=window.Telegram?.WebApp;tg?.ready();tg?.expand();
 const initData=tg?.initData||'';
 const url=String(window.AURIX_SUPABASE_URL||'').replace(/\\/$/,'');
 const key=window.AURIX_SUPABASE_ANON_KEY||'';
 if(!initData||!url||!key){lock.querySelector('small').textContent='Открой Mini App из Telegram под OWNER-аккаунтом.';return;}
 try{
  const response=await fetch(url+'/functions/v1/aurix-miniapp',{method:'POST',headers:{'content-type':'application/json','apikey':key},body:JSON.stringify({action:'bootstrap',init_data:initData})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok||data.owner!==true)throw new Error(data.error||'Доступ только для OWNER.');
  document.body.classList.remove('aurix-owner-pending');lock.remove();
 }catch(error){lock.querySelector('small').textContent=error.message||'Доступ только для OWNER.';}
})();
""",encoding="utf-8")
