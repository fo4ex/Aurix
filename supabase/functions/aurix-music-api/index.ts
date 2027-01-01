import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const H={"access-control-allow-origin":"*","access-control-allow-headers":"authorization, apikey, content-type, x-yandex-token","access-control-allow-methods":"GET, POST, DELETE, OPTIONS","content-type":"application/json","cache-control":"no-store"};
const out=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:H});
const API="https://api.music.yandex.net";
const id=v=>v==null?"":String(v);
const artist=v=>v&&v.id!=null&&v.name?{id:id(v.id),name:v.name,coverUri:v.cover?.uri??v.coverUri??null,genres:v.genres||[]}:null;
const album=v=>v&&v.id!=null?{id:id(v.id),title:v.title||"Без названия",year:v.year??null,genre:v.genre??null,coverUri:v.coverUri??v.cover?.uri??v.ogImage??null,trackCount:v.trackCount??null,artists:(v.artists||[]).map(artist).filter(Boolean),version:v.version??null}:null;
const track=v=>{if(!v||v.id==null)return null;const a=(v.albums||[]).map(album).filter(Boolean);return{id:id(v.id),title:v.title||"Без названия",version:v.version??null,durationMs:Number(v.durationMs||0),coverUri:v.coverUri??v.ogImage??a[0]?.coverUri??null,artists:(v.artists||[]).map(artist).filter(Boolean),albums:a,available:v.available!==false,explicit:v.contentWarning==="explicit",liked:false,offline:false,chartPosition:null,chartProgress:null};};
async function yandexIdInfo(token:string):Promise<any>{
 const clean=String(token||"").replace(/^\s*(OAuth|Bearer)\s+/i,"").trim();
 if(!clean)throw Object.assign(new Error("Yandex OAuth token is missing"),{status:401});
 const response=await fetch("https://login.yandex.ru/info?format=json",{headers:{authorization:"OAuth "+clean,accept:"application/json"},signal:AbortSignal.timeout(12000)});
 const raw=await response.text();
 if(!response.ok)throw Object.assign(new Error("Yandex ID HTTP "+response.status),{status:response.status,providerStatus:response.status});
 let profile:any;
 try{profile=JSON.parse(raw);}catch{throw Object.assign(new Error("Yandex ID returned an invalid profile"),{status:502});}
 if(!profile||(!profile.id&&!profile.uid)||!profile.login)throw Object.assign(new Error("Yandex ID did not confirm this account"),{status:401});
 return{authenticated:true,uid:String(profile.id??profile.uid),login:String(profile.login),displayName:profile.display_name||profile.real_name||profile.login,email:profile.default_email||profile.email||null,avatarId:profile.default_avatar_id||null,hasPlus:null,identityProvider:"yandex_id",musicProfileAvailable:null};
}
async function ym(path,token,method="GET",body){const h={"accept":"application/json","x-yandex-music-client":"YandexMusicDesktopAppWindows/5.86.0","x-yandex-music-frontend":"new","accept-language":"ru"};if(token)h.authorization="OAuth "+String(token).replace(/^\s*(OAuth|Bearer)\s+/i,"");if(body)h["content-type"]="application/x-www-form-urlencoded";const r=await fetch(API+path,{method,headers:h,body,signal:AbortSignal.timeout(18000)});const t=await r.text();if(!r.ok){let detail="";try{const e=JSON.parse(t);const raw=e.message??e.error??e.description??e.status??e;detail=typeof raw==="string"?raw:JSON.stringify(raw);}catch{detail=t.replace(/<[^>]*>/g," ").replace(/\s+/g," ").slice(0,240);}detail=detail.replace(/(OAuth|Bearer)\s+\S+/gi,"$1 [redacted]").slice(0,240);throw Object.assign(new Error("Yandex Music HTTP "+r.status+(detail?": "+detail:"")),{status:r.status,providerStatus:r.status,providerDetail:detail});}const j=t?JSON.parse(t):{};return j.result??j;}

const AUDIUS_API="https://api.audius.co/v1";
const AUDIUS_API_HOSTS=[AUDIUS_API,"https://discoveryprovider.audius.co/v1"];
async function audiusRequest(path:string){
 const headers:Record<string,string>={"accept":"application/json"};
 const key=Deno.env.get("AUDIUS_API_KEY");if(key)headers["x-api-key"]=key;
 let lastError:any=null;
 for(const base of AUDIUS_API_HOSTS){
  try{
   const response=await fetch(base+path,{headers,signal:AbortSignal.timeout(12000)});
   const raw=await response.text();
   if(!response.ok)throw Object.assign(new Error("Audius API HTTP "+response.status),{providerStatus:response.status});
   let json:any;
   try{json=raw?JSON.parse(raw):{};}catch{throw Object.assign(new Error("Audius returned invalid JSON"),{providerStatus:502});}
   return json.data??[];
  }catch(error){lastError=error;}
 }
 throw lastError||new Error("Audius API unavailable");
}
function audiusTrack(x:any){
 if(!x||x.id==null)return null;
 const art=x.artwork||{};
 const cover=art._480x480||art["480x480"]||art._150x150||art["150x150"]||art._1000x1000||art["1000x1000"]||null;
 const artistName=x.user?.name||x.artist_name||"Исполнитель";
 const downloadable=!!(x.isDownloadable??x.is_downloadable??x.downloadable??x.has_downloads);
 const streamable=x.isStreamable??x.is_streamable??x.streamable??true;
 return{id:"audius:"+String(x.id),source:"audius",provider:"audius",title:x.title||"Без названия",version:null,durationMs:Number(x.duration||0)*1000,coverUri:cover,artists:[{id:"audius:"+String(x.user?.id||"unknown"),name:artistName,coverUri:x.user?.profile_picture?._480x480||x.user?.profile_picture?.["480x480"]||null,genres:[]}],albums:[],available:streamable!==false,streamable:streamable!==false,downloadable,downloadAllowed:downloadable,explicit:false,liked:false,offline:false,chartPosition:null,chartProgress:null};
}
function audiusPlayable(items:any[]){return items.filter((t:any)=>t&&t.streamable===true&&t.available!==false);}
async function audiusSearch(q:string,limit=20,offset=0){
 const safeLimit=Math.min(100,Math.max(1,Number(limit)||20));
 const safeOffset=Math.max(0,Number(offset)||0);
 const data=await audiusRequest("/tracks/search?query="+encodeURIComponent(q)+"&limit="+safeLimit+"&offset="+safeOffset+"&sort_method=relevant");
 return audiusPlayable((Array.isArray(data)?data:[]).map(audiusTrack).filter(Boolean));
}
async function audiusTrending(limit=20){
 const data=await audiusRequest("/tracks/trending?time=week&limit="+Math.min(100,Math.max(1,Number(limit)||20)));
 return audiusPlayable((Array.isArray(data)?data:[]).map(audiusTrack).filter(Boolean));
}
async function audiusCatalog(queries:string[],perQuery=12,maxTracks=36){
 const requests=[...queries.map(q=>audiusSearch(q,perQuery)),audiusTrending(perQuery)];
 const settled=await Promise.allSettled(requests);
 const tracks=settled.flatMap((r:any)=>r.status==="fulfilled"?r.value:[]);
 return uniqueTracks(audiusPlayable(tracks)).slice(0,maxTracks);
}
// Jamendo is opt-in: requires the app's own registered client ID.
// Streaming is additionally gated until the app's usage has the required license approval.
const JAMENDO_API="https://api.jamendo.com/v3.0";
async function jamendoRequest(path:string){
 const clientId=Deno.env.get("JAMENDO_CLIENT_ID");
 if(!clientId)return [];
 const url=JAMENDO_API+path+(path.includes("?")?"&":"?")+"client_id="+encodeURIComponent(clientId)+"&format=json";
 const response=await fetch(url,{headers:{"accept":"application/json"},signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Object.assign(new Error("Jamendo API HTTP "+response.status),{providerStatus:response.status});
 const json=await response.json();
 if(json.headers?.status!=="success"&&Number(json.headers?.code||0)!==0)throw new Error(json.headers?.error_message||"Jamendo API error");
 return Array.isArray(json.results)?json.results:[];
}
function jamendoTrack(x:any){
 if(!x||x.id==null)return null;
 const albumId=x.album_id?String(x.album_id):"";
 const artistId=x.artist_id?String(x.artist_id):"";
 return{id:"jamendo:"+String(x.id),source:"jamendo",provider:"jamendo",title:x.name||"Без названия",version:null,durationMs:Number(x.duration||0)*1000,coverUri:x.album_image||x.image||null,artists:x.artist_name?[{id:"jamendo:"+artistId,name:x.artist_name,coverUri:null,genres:[]}]:[],albums:albumId?[{id:"jamendo:"+albumId,title:x.album_name||"Single",year:x.releasedate?Number(String(x.releasedate).slice(0,4)):null,genre:null,coverUri:x.album_image||null,trackCount:null,artists:[],version:null}]:[],available:!!x.audio&&Deno.env.get("JAMENDO_STREAMING_APPROVED")==="true",streamable:!!x.audio&&Deno.env.get("JAMENDO_STREAMING_APPROVED")==="true",downloadable:false,licenseUrl:x.license_ccurl||null,sourceUrl:x.shareurl||x.shorturl||null,explicit:false,liked:false,offline:false,chartPosition:null,chartProgress:null};
}
async function jamendoSearch(q:string,limit=25){
 if(!Deno.env.get("JAMENDO_CLIENT_ID"))return [];
 const rows=await jamendoRequest("/tracks/?search="+encodeURIComponent(q)+"&limit="+limit+"&imagesize=500&audioformat=mp32&type=single+albumtrack&include=licenses");
 return rows.map(jamendoTrack).filter(Boolean);
}

const REGIONAL_SEEDS=[
 {id:"uz",name:"Узбекистан",queries:["Shahzoda", "Yulduz Usmonova", "Jaloliddin Ahmadaliyev", "Konsta", "Rayhon"]},
 {id:"ru",name:"Россия и СНГ",queries:["Мот", "Баста", "Zivert", "Егор Крид", "Дима Билан"]},
 {id:"kz",name:"Казахстан",queries:["Ирина Кайратовна", "Ninety One", "Moldanazar", "Sadraddin", "Музарт"]},
 {id:"kg",name:"Кыргызстан",queries:["Мирбек Атабеков", "Гулжигит Сатыбеков", "Бек Борбиев", "Элдияр Кененсаров"]},
 {id:"us",name:"США и мировые хиты",queries:["Taylor Swift", "Drake", "The Weeknd", "Billie Eilish", "Bruno Mars", "Kendrick Lamar"]}
];
function uniqueTracks(items:any[]){const seen=new Set<string>();return items.filter(x=>{const key=String(x.title||"").toLowerCase().replace(/[^\\p{L}\\p{N}]/gu,"")+"|"+String(x.artists?.[0]?.name||"").toLowerCase();if(!key||seen.has(key))return false;seen.add(key);return true;});}
async function regionalCatalog(){
 const providerUsed=new Set<string>();
 const sections=await Promise.all(REGIONAL_SEEDS.map(async region=>{
  const batches=await Promise.all(region.queries.map(async q=>{
   const results=await Promise.allSettled([
    audiusSearch(q,12),
    jamendoSearch(q,12),
    ym("/search?type=all&text="+encodeURIComponent(q)+"&page=0","")
   ]);
   const audius=results[0].status==="fulfilled"?results[0].value:[];
   const jamendo=results[1].status==="fulfilled"?results[1].value:[];
   const y=results[2].status==="fulfilled"?((results[2].value?.tracks?.results||[]).map(track).filter(Boolean).map((t:any)=>({...t,source:"yandex",provider:"yandex",streamable:true}))):[];
   if(results[0].status==="fulfilled")providerUsed.add("audius");
   if(results[1].status==="fulfilled"&&Deno.env.get("JAMENDO_CLIENT_ID")&&Deno.env.get("JAMENDO_STREAMING_APPROVED")==="true")providerUsed.add("jamendo");
   if(results[2].status==="fulfilled")providerUsed.add("yandex");
   return [...y,...audius,...jamendo].filter((t:any)=>t&&t.streamable===true&&t.available!==false);
  }));
  return{id:region.id,name:region.name,tracks:uniqueTracks(batches.flat()).slice(0,36)};
 }));
 return{sections,sources:Array.from(providerUsed),focus:["US","CIS","Central Asia"],notice:"В каталоге показаны только треки с подключённым полноценным потоком. Превью Apple Music исключены."};
}

const YANDEX_OAUTH_CALLBACK = "https://jozhrylhbjcvltjtvipv.supabase.co/functions/v1/aurix-music-api?path=%2Fapi%2Fauth%2Fyandex%2Fcallback";
const YANDEX_OAUTH_RETURN = "https://fo4ex.github.io/Aurix/";
const YANDEX_OAUTH_RETURN_BASES = [YANDEX_OAUTH_RETURN, "https://fo4ex.github.io/Aurix/miniapp/"];
function isAllowedYandexOAuthReturn(value:string, nonce:string){
 try{
  const candidate=new URL(value);
  if(candidate.hash)return false;
  const allowed=YANDEX_OAUTH_RETURN_BASES.some(base=>{
   const parsed=new URL(base);
   return candidate.origin===parsed.origin&&candidate.pathname===parsed.pathname;
  });
  if(!allowed)return false;
  const entries=Array.from(candidate.searchParams.entries());
  return entries.length===0||(entries.length===1&&entries[0][0]==="aurix_oauth_state"&&entries[0][1]===nonce);
 }catch{return false;}
}
const enc64 = (bytes:Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const dec64 = (value:string) => Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));
async function oauthCipherKey(secret:string){
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));
 return await crypto.subtle.importKey("raw",digest,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function yandexOAuthStart(body:any){
 const clientId=Deno.env.get("AURIX_YANDEX_OAUTH_ID"),secret=Deno.env.get("AURIX_YANDEX_OAUTH_SECRET");
 if(!clientId||!secret)throw Object.assign(new Error("Yandex OAuth secrets are not configured in Supabase."),{status:503});
 const verifier=String(body.verifier||""),nonce=String(body.nonce||"");
 if(!/^[A-Za-z0-9_-]{43,128}$/.test(verifier)||!/^[A-Za-z0-9_-]{20,100}$/.test(nonce))throw Object.assign(new Error("Invalid OAuth PKCE parameters."),{status:400});
 const challenge=enc64(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier))));
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const requestedReturn=String(body.returnTo||YANDEX_OAUTH_RETURN);if(!isAllowedYandexOAuthReturn(requestedReturn,nonce))throw Object.assign(new Error("Invalid OAuth return URL or state."),{status:400});
 const payload=new TextEncoder().encode(JSON.stringify({v:1,ts:Date.now(),nonce,verifier,returnTo:requestedReturn}));
 const cipher=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await oauthCipherKey(secret),payload));
 const packed=new Uint8Array(iv.length+cipher.length);packed.set(iv);packed.set(cipher,iv.length);
 const state=enc64(packed);
 const auth=new URL("https://oauth.yandex.ru/authorize");
 auth.searchParams.set("response_type","code");
 auth.searchParams.set("client_id",clientId);
 auth.searchParams.set("redirect_uri",YANDEX_OAUTH_CALLBACK);
 auth.searchParams.set("state",state);
 auth.searchParams.set("code_challenge",challenge);
 auth.searchParams.set("code_challenge_method","S256");
 auth.searchParams.set("force_confirm","yes");
 return {authorizeUrl:auth.toString()};
}
async function yandexOAuthCallback(route:URL){
 const secret=Deno.env.get("AURIX_YANDEX_OAUTH_SECRET"),clientId=Deno.env.get("AURIX_YANDEX_OAUTH_ID");
 let nonce="";
 let oauthReturn=YANDEX_OAUTH_RETURN;
 const redirect=(params:Record<string,string>)=>{
  const target=new URL(oauthReturn);
  target.hash=new URLSearchParams(params).toString();
  return new Response(null,{status:302,headers:{...H,location:target.toString()}});
 };
 try{
  if(!secret||!clientId)throw new Error("OAuth is not configured.");
  const state=route.searchParams.get("state")||"",code=route.searchParams.get("code")||"";
  if(route.searchParams.has("error"))throw new Error(route.searchParams.get("error_description")||route.searchParams.get("error")||"Yandex authorization failed.");
  if(!state||!code)throw new Error("Yandex did not return an authorization code.");
  const packed=dec64(state);
  if(packed.length<30)throw new Error("Invalid OAuth state.");
  const iv=packed.slice(0,12),cipher=packed.slice(12);
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv},await oauthCipherKey(secret),cipher);
  const data=JSON.parse(new TextDecoder().decode(plain));
  nonce=String(data.nonce||"");
  const requestedReturn=String(data.returnTo||YANDEX_OAUTH_RETURN);
  if(data.v!==1||!nonce||Date.now()-Number(data.ts)>10*60*1000||Date.now()<Number(data.ts))throw new Error("OAuth state expired. Please try again.");
  if(!isAllowedYandexOAuthReturn(requestedReturn,nonce))throw new Error("OAuth return URL or state is invalid.");
  oauthReturn=requestedReturn;
  const form=new URLSearchParams({grant_type:"authorization_code",code,client_id:clientId,client_secret:secret,redirect_uri:YANDEX_OAUTH_CALLBACK,code_verifier:String(data.verifier||"")});
  const response=await fetch("https://oauth.yandex.ru/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded","accept":"application/json"},body:form,signal:AbortSignal.timeout(15000)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.access_token)throw new Error(result.error_description||result.error||"Could not exchange Yandex authorization code.");
  return redirect({yandex_oauth_token:String(result.access_token),yandex_oauth_state:nonce,yandex_oauth_return:String(data.returnTo||YANDEX_OAUTH_RETURN)});
 }catch(error){
  return redirect({yandex_oauth_error:String((error as Error)?.message||"Yandex authorization failed").slice(0,180),...(nonce?{yandex_oauth_state:nonce}:{})});
 }
}


async function fallbackHomeCatalog(){
 const chartTracks=(await audiusCatalog(["Uzbek pop","Central Asian music","pop hits","electronic music"],12,36)).map((t:any,i:number)=>({...t,chartPosition:i+1}));
 return{
  chartTitle:"Подборка AURIX из Audius",
  chartTracks,
  newReleases:[],
  personalPlaylists:[],
  vibeTracks:[],
  vibeSessionId:null,
  vibeBatchId:null,
  vibePromoBan:false,
  partial:true,
  fallback:true,
  sources:chartTracks.length?["audius"]:[],
  providerNotice:"Каталог Яндекс Музыки временно недоступен. Показаны доступные треки Audius."
 };
}

async function run(path,u,token,body,method="GET"){
 if(path==="/api/health")return{ok:true,service:"aurix-music-api"};
 if(path==="/api/auth/yandex/status")return{configured:!!(Deno.env.get("AURIX_YANDEX_OAUTH_ID")&&Deno.env.get("AURIX_YANDEX_OAUTH_SECRET")),provider:"yandex"};
 if(path==="/api/auth/yandex/start"&&method==="POST")return await yandexOAuthStart(body);
 if(path==="/api/auth/token"){
  const accessToken=String(body.token||"");
  const profile=await yandexIdInfo(accessToken);
  try{const music=await ym("/account/about",accessToken),p=music.account??music;profile.musicProfileAvailable=!!p.uid;if(p.uid!=null)profile.hasPlus=!!music.hasPlus;}
  catch(error){profile.musicProfileAvailable=false;profile.musicProfileError=Number(error?.providerStatus||error?.status||0)===451?"region_restricted":"temporarily_unavailable";}
  return{ok:true,account:profile};
 }
 if(path==="/api/auth/logout")return{ok:true};
 if(path==="/api/bootstrap"||path==="/api/account"){
  const empty={settings:{},likedIds:[],likedAlbumIds:[],likedArtistIds:[],offlineTracks:[],searchHistory:[],activeDownloads:[],playbackState:null,cacheStats:{tracks:0,covers:0}};
  if(!token)return{...empty,account:{authenticated:false}};
  const profile=await yandexIdInfo(token);
  try{const music=await ym("/account/about",token),p=music.account??music;profile.musicProfileAvailable=!!p.uid;if(p.uid!=null)profile.hasPlus=!!music.hasPlus;}
  catch(error){profile.musicProfileAvailable=false;profile.musicProfileError=Number(error?.providerStatus||error?.status||0)===451?"region_restricted":"temporarily_unavailable";}
  return{...empty,account:profile};
 }
 if(path==="/api/collection"){
  const empty={likedTracks:[],totalLikedCount:0,likedHasMore:false,playlists:[],likedAlbums:[],likedArtists:[],history:[],offlineTracks:[]};
  if(u.searchParams.get("cached")==="1"||!token)return empty;
  const account=await ym("/account/about",token),profile=account.account??account,uid=profile.uid;
  if(uid==null)return empty;
  const results=await Promise.allSettled([
   ym("/users/"+encodeURIComponent(String(uid))+"/likes/tracks",token),
   ym("/users/"+encodeURIComponent(String(uid))+"/playlists/list",token),
   ym("/users/"+encodeURIComponent(String(uid))+"/likes/albums?rich=true",token),
   ym("/users/"+encodeURIComponent(String(uid))+"/likes/artists",token)
  ]);
  const likesValue=results[0].status==="fulfilled"?results[0].value:{},library=likesValue.library??likesValue;
  const ids=(library.tracks||[]).map((x:any)=>id(x.id??x.trackId)).filter(Boolean),pageIds=ids.slice(0,150);
  const raw=pageIds.length?await ym("/tracks?trackIds="+encodeURIComponent(pageIds.join(","))+"&removeDuplicates=false&withProgress=true",token):[];
  const likedTracks=(Array.isArray(raw)?raw:[]).map(track).filter(Boolean).map((x:any)=>({...x,liked:true}));
  const pls=results[1].status==="fulfilled"&&Array.isArray(results[1].value)?results[1].value.map((x:any)=>({id:id(x.kind),kind:id(x.kind),uid:id(x.uid??uid),title:x.title||"Плейлист",coverUri:x.cover?.uri??x.ogImage??null,trackCount:x.trackCount??null,revision:x.revision??1,ownerName:x.owner?.name??null})).filter((x:any)=>x.id):[];
  const albs=results[2].status==="fulfilled"&&Array.isArray(results[2].value)?results[2].value.map((x:any)=>album(x.album??x)).filter(Boolean):[];
  const arts=results[3].status==="fulfilled"&&Array.isArray(results[3].value)?results[3].value.map(artist).filter(Boolean):[];
  return {likedTracks,totalLikedCount:ids.length,likedHasMore:ids.length>likedTracks.length,playlists:pls,likedAlbums:albs,likedArtists:arts,history:[],offlineTracks:[]};
 }
 if(path==="/api/likes/tracks"){
  if(!token)return {tracks:[],total:0,hasMore:false};
  const account=await ym("/account/about",token),profile=account.account??account,uid=profile.uid;
  if(uid==null)return {tracks:[],total:0,hasMore:false};
  const likesValue=await ym("/users/"+encodeURIComponent(String(uid))+"/likes/tracks",token),library=likesValue.library??likesValue;
  const ids=(library.tracks||[]).map((x:any)=>id(x.id??x.trackId)).filter(Boolean);
  const offset=Math.max(0,Number(u.searchParams.get("offset")||0)),limit=Math.min(150,Math.max(1,Number(u.searchParams.get("limit")||150))),page=ids.slice(offset,offset+limit);
  const raw=page.length?await ym("/tracks?trackIds="+encodeURIComponent(page.join(","))+"&removeDuplicates=false&withProgress=true",token):[];
  return {tracks:(Array.isArray(raw)?raw:[]).map(track).filter(Boolean).map((x:any)=>({...x,liked:true})),total:ids.length,hasMore:offset+page.length<ids.length};
 }
 if(path==="/api/regional"){
  const sections=await Promise.all(REGIONAL_SEEDS.map(async region=>{
   const batches=await Promise.all(region.queries.slice(0,3).map(q=>audiusSearch(q,12).catch(error=>{console.warn("[AURIX_AUDIUS_REGIONAL_FAILURE]",JSON.stringify({region:region.id,message:String(error?.message||error)}));return[];})));
   const tracks=uniqueTracks(audiusPlayable(batches.flat())).slice(0,24);
   return{id:region.id,name:region.name,tracks};
  }));
  const hasTracks=sections.some(section=>section.tracks.length>0);
  return{sections,sources:hasTracks?["audius"]:[],focus:["US","CIS","Central Asia"],fallback:true,notice:hasTracks?"Региональные подборки загружены из Audius.":"Audius пока не вернул доступные треки."};
 }
 if(path==="/api/search"){
  const q=u.searchParams.get("q")||"",page=Math.max(0,Number(u.searchParams.get("page")||0)),pageSize=20;
  if(!q.trim())return{query:"",page,hasMore:false,tracks:[],albums:[],artists:[],playlists:[],sources:[]};
  let y:any=null,yandexStatus=0;
  try{y=await ym("/search?type=all&text="+encodeURIComponent(q)+"&page="+page,token);}
  catch(error){yandexStatus=Number(error?.providerStatus||error?.status||0);console.warn("[AURIX_YANDEX_SEARCH_FALLBACK]",JSON.stringify({status:yandexStatus||"failed"}));}
  const yTracks=(y?.tracks?.results||[]).map(track).filter((x:any)=>x&&x.available).map((x:any)=>({...x,source:"yandex",provider:"yandex",streamable:true}));
  if(yTracks.length){
   const albums=(y?.albums?.results||[]).map(album).filter(Boolean);
   const artists=(y?.artists?.results||[]).map(artist).filter(Boolean);
   const playlists=(y?.playlists?.results||[]).map((p:any)=>({id:id(p.uid??p.kind),title:p.title||"Плейлист",coverUri:p.cover?.uri??p.ogImage??null,trackCount:p.trackCount??null,ownerName:p.owner?.name??null})).filter((p:any)=>p.id);
   return{query:q,page,hasMore:yTracks.length>=15,tracks:yTracks,albums,artists,playlists,sources:["yandex"],partial:false,fallback:false,source:"yandex"};
  }
  let audius:any[]=[];
  try{audius=await audiusSearch(q,pageSize,page*pageSize);}
  catch(error){console.error("[AURIX_AUDIUS_SEARCH_FAILURE]",JSON.stringify({status:error?.providerStatus||error?.status||"failed",message:String(error?.message||error)}));}
  return{query:q,page,hasMore:audius.length>=pageSize,tracks:audius,albums:[],artists:[],playlists:[],sources:audius.length?["audius"]:[],partial:true,fallback:true,source:"audius",providerNotice:audius.length?(yandexStatus?"Яндекс Музыка вернула отказ "+yandexStatus+". Результаты загружены из Audius.":"Показаны доступные треки Audius."):"Сейчас Audius не вернул доступные треки. Попробуйте другой запрос немного позже."};
 }

 if(path==="/api/search/suggest"){
  const q=u.searchParams.get("q")||"";
  if(q.trim().length<2)return{suggestions:[]};
  try{
   const v=await ym("/search/suggest?part="+encodeURIComponent(q),token);
   const suggestions=(v.suggestions||[]).filter((x:any)=>typeof x==="string").slice(0,8);
   if(suggestions.length)return{suggestions,fallback:false,sources:["yandex"]};
  }catch(error){console.warn("[AURIX_SUGGEST_FALLBACK]",JSON.stringify({status:error?.providerStatus||error?.status||"failed"}));}
  try{
   const tracks=await audiusSearch(q,8);
   const suggestions=tracks.map((t:any)=>[t.title,t.artists?.[0]?.name].filter(Boolean).join(" — ")).slice(0,8);
   return{suggestions,fallback:true,sources:suggestions.length?["audius"]:[],providerNotice:"Подсказки загружены из Audius."};
  }catch(error){
   console.error("[AURIX_AUDIUS_SUGGEST_FAILURE]",String(error?.message||error));
   return{suggestions:[],fallback:true,sources:[],providerNotice:"Audius временно не вернул подсказки."};
  }
 }

 if(path.startsWith("/api/stream-meta/")){
  const tid=decodeURIComponent(path.slice("/api/stream-meta/".length));
  if(tid.startsWith("jamendo:")&&Deno.env.get("AURIX_ENABLE_LEGACY_PROVIDERS")!=="true")throw Object.assign(new Error("Резервные музыкальные источники сохранены, но пока отключены."),{status:403});
  if(tid.startsWith("jamendo:")){
   if(Deno.env.get("JAMENDO_STREAMING_APPROVED")!=="true")throw Object.assign(new Error("Воспроизведение Jamendo ожидает подтверждения условий лицензирования для AURIX."),{status:403});
   const rows=await jamendoRequest("/tracks/?id="+encodeURIComponent(tid.slice(8))+"&limit=1&imagesize=500&audioformat=mp32&include=licenses");
   const item=rows[0];if(!item?.audio)throw Object.assign(new Error("Трек Jamendo недоступен для воспроизведения."),{status:404});
   return{streamUrl:item.audio,isPreview:false,codec:"mp3",offline:false,provider:"jamendo",licenseUrl:item.license_ccurl||null,sourceUrl:item.shareurl||item.shorturl||null};
  }
  if(tid.startsWith("audius:")){const aid=encodeURIComponent(tid.slice(7));return{streamUrl:AUDIUS_API+"/tracks/"+aid+"/stream?app_name=AURIX",isPreview:false,codec:"mp3",offline:false,provider:"audius",downloadable:false};}
  throw Object.assign(new Error("Полный поток для этого источника не подключён."),{status:501});
 }
 if(path.startsWith("/api/download-meta/")){
  const tid=decodeURIComponent(path.slice("/api/download-meta/".length));
  if(tid.startsWith("jamendo:")&&Deno.env.get("AURIX_ENABLE_LEGACY_PROVIDERS")!=="true")throw Object.assign(new Error("Резервные музыкальные источники сохранены, но пока отключены."),{status:403});
  if(tid.startsWith("jamendo:"))throw Object.assign(new Error("Офлайн-загрузка Jamendo отключена условиями API для приложений."),{status:403});
  if(!tid.startsWith("audius:"))throw Object.assign(new Error("Скачивание для этого источника не подключено."),{status:501});
  const aid=encodeURIComponent(tid.slice(7));const rows=await audiusRequest("/tracks/"+aid);const item=Array.isArray(rows)?rows[0]:rows;
  if(!(item?.is_downloadable??item?.downloadable??item?.has_downloads))throw Object.assign(new Error("Автор не разрешил скачивание этого трека."),{status:403});
  return{downloadUrl:AUDIUS_API+"/tracks/"+aid+"/download?app_name=AURIX",downloadable:true,provider:"audius"};
 }
 if(path.startsWith("/api/track/")){const tid=decodeURIComponent(path.slice("/api/track/".length));if(tid.startsWith("jamendo:")&&Deno.env.get("AURIX_ENABLE_LEGACY_PROVIDERS")!=="true")throw Object.assign(new Error("Резервные музыкальные источники сохранены, но пока отключены."),{status:403});if(tid.startsWith("audius:")){const rows=await audiusRequest("/tracks/"+encodeURIComponent(tid.slice(7)));const item=Array.isArray(rows)?rows[0]:rows;return{track:audiusTrack(item),fallback:true};}if(tid.startsWith("jamendo:")){const rows=await jamendoRequest("/tracks/?id="+encodeURIComponent(tid.slice(8))+"&limit=1&imagesize=500&audioformat=mp32&include=licenses");const item=rows[0];return{track:item?jamendoTrack(item):null,fallback:true};}const rows=await ym("/tracks/"+encodeURIComponent(tid),token);const item=Array.isArray(rows)?rows[0]:rows;return{track:track(item),fallback:false};}
 if(path.startsWith("/api/album/")&&!path.endsWith("/similar")){const aid=decodeURIComponent(path.slice("/api/album/".length));const v=await ym("/albums/"+encodeURIComponent(aid)+"/with-tracks",token);const a=album(v.album??v);const raw=Array.isArray(v.volumes)?v.volumes.flat(Infinity):Array.isArray(v.tracks)?v.tracks:Array.isArray(v.album?.volumes)?v.album.volumes.flat(Infinity):[];const tracks=raw.map((x:any)=>track(x?.track??x)).filter(Boolean);for(const t of tracks){if(!t.coverUri)t.coverUri=a?.coverUri??null;if(!t.albums?.length&&a)t.albums=[a];}return{album:a,tracks,total:tracks.length,fallback:false};}
 if(path.startsWith("/api/artist/")&&!path.endsWith("/tracks")){const aid=decodeURIComponent(path.slice("/api/artist/".length));const v=await ym("/artists/"+encodeURIComponent(aid)+"/brief-info",token);return{artist:artist(v.artist),popularTracks:(v.popularTracks||[]).map(track).filter((x:any)=>x&&x.available),albums:(v.albums||[]).slice(0,24).map(album).filter(Boolean),similarArtists:(v.similarArtists||[]).slice(0,12).map(artist).filter(Boolean)};}
 if(path.startsWith("/api/artist/")&&path.endsWith("/tracks")){const aid=decodeURIComponent(path.slice("/api/artist/".length,-7));const page=Math.max(0,Number(u.searchParams.get("page")||0)),pageSize=Math.min(100,Math.max(1,Number(u.searchParams.get("pageSize")||50)));const v=await ym("/artists/"+encodeURIComponent(aid)+"/tracks?page="+page+"&page-size="+pageSize,token);const items=(v.tracks||v||[]).map(track).filter(Boolean);return{artistId:aid,page,pageSize,tracks:items,pager:v.pager??null,hasMore:items.length===pageSize};}
 if(path.startsWith("/api/likes/")&&path!=="/api/likes/tracks"){
  if(!token)throw Object.assign(new Error("Подключите аккаунт Яндекс Музыки."),{status:401});
  const account=await ym("/account/about",token),profile=account.account??account,uid=profile.uid;
  if(uid==null)throw Object.assign(new Error("Не удалось определить аккаунт."),{status:401});
  const parts=path.slice("/api/likes/".length).split("/").filter(Boolean);
  const add=method==="POST",remove=method==="DELETE";
  if(!add&&!remove)throw Object.assign(new Error("Method not allowed"),{status:405});
  let endpoint="",payload:Record<string,string>={};
  if(parts.length===1){const trackId=parts[0];if(!/^\d+$/.test(trackId))throw Object.assign(new Error("Apple preview tracks cannot be saved to Yandex likes."),{status:400});endpoint=add?"/likes/tracks/add-multiple":"/likes/tracks/remove";payload={"track-ids":trackId};}
  else if(parts[0]==="album"&&parts.length===2){endpoint=add?"/likes/albums/add-multiple":"/likes/albums/remove";payload={"album-ids":parts[1]};}
  else if(parts[0]==="artist"&&parts.length===2){endpoint=add?"/likes/artists/add-multiple":"/likes/artists/remove";payload={"artist-ids":parts[1]};}
  else if(parts[0]==="playlist"&&parts.length===3){endpoint=add?"/likes/playlists/add-multiple":"/likes/playlists/remove";payload={"playlist-ids":parts[1]+":"+parts[2]};}
  else throw Object.assign(new Error("Unknown likes route"),{status:404});
  await ym("/users/"+encodeURIComponent(String(uid))+endpoint,token,"POST",new URLSearchParams(payload));
  return{ok:true};
 }
 if(path==="/api/playlists/create"&&method==="POST"){
  if(!token)throw Object.assign(new Error("Подключите аккаунт Яндекс Музыки."),{status:401});
  const account=await ym("/account/about",token),profile=account.account??account,uid=profile.uid;
  const title=String(body.title||"").trim().slice(0,100);if(uid==null||!title)throw Object.assign(new Error("Укажите название плейлиста."),{status:400});
  const v=await ym("/users/"+encodeURIComponent(String(uid))+"/playlists/create",token,"POST",new URLSearchParams({title,visibility:String(body.visibility||"private")}));
  const p=v.playlist??v;return{ok:true,playlist:{uid:String(uid),kind:id(p.kind),id:id(p.kind),title:p.title||title,revision:p.revision??1}};
 }
 if(path.startsWith("/api/playlists/")&&path!=="/api/playlists/create"){
  if(!token)throw Object.assign(new Error("Подключите аккаунт Яндекс Музыки."),{status:401});
  const account=await ym("/account/about",token),profile=account.account??account,uid=profile.uid;
  if(uid==null)throw Object.assign(new Error("Не удалось определить аккаунт."),{status:401});
  const parts=path.slice("/api/playlists/".length).split("/").filter(Boolean),kind=parts[0];
  if(!/^\d+$/.test(kind||""))throw Object.assign(new Error("Invalid playlist ID"),{status:400});
  if(parts.length===2&&parts[1]==="rename"&&method==="POST"){
   const title=String(body.title||"").trim().slice(0,100);if(!title)throw Object.assign(new Error("Укажите название плейлиста."),{status:400});
   await ym("/users/"+uid+"/playlists/"+kind+"/name",token,"POST",new URLSearchParams({value:title}));return{ok:true};
  }
  if(parts.length===1&&method==="DELETE"){
   await ym("/users/"+uid+"/playlists/"+kind+"/delete",token,"POST",new URLSearchParams());return{ok:true};
  }
  if(parts.length===2&&parts[1]==="tracks"&&(method==="POST"||method==="DELETE")){
   const raw=await ym("/users/"+uid+"/playlists/"+kind,token),pl=raw.playlist??raw;
   const current=(pl.tracks||[]).map((x:any)=>x.track??x);
   let diff:any;
   if(method==="POST"){
    const incoming=Array.isArray(body.tracks)?body.tracks:[{trackId:body.trackId,albumId:body.albumId}];
    const addTracks=incoming.slice(0,100).map((x:any)=>({id:String(x.trackId||""),albumId:String(x.albumId||"")}));
    if(!addTracks.length||addTracks.some((x:any)=>!/^\d+$/.test(x.id)||!/^\d+$/.test(x.albumId)))throw Object.assign(new Error("Нельзя добавить трек без ID альбома источника."),{status:400});
    diff={op:"insert",at:current.length,tracks:addTracks};
   }else{
    const index=Number(body.index);if(!Number.isInteger(index)||index<0||index>=current.length)throw Object.assign(new Error("Трек уже отсутствует в плейлисте."),{status:400});
    const item=current[index];diff={op:"delete",from:index,to:index+1,tracks:[{id:id(item.id),albumId:id(item.albums?.[0]?.id??item.albumId)}]};
   }
   const revision=Number(body.revision||pl.revision||1);
   await ym("/users/"+uid+"/playlists/"+kind+"/change-relative",token,"POST",new URLSearchParams({diff:JSON.stringify(diff),revision:String(revision)}));
   return{ok:true};
  }
  throw Object.assign(new Error("Unknown playlist operation"),{status:404});
 }
 if(path.startsWith("/api/playlist/")){const parts=path.slice("/api/playlist/".length).split("/").filter(Boolean);if(parts.length!==2)throw Object.assign(new Error("Playlist route expects owner and kind"),{status:400});const owner=decodeURIComponent(parts[0]),kind=decodeURIComponent(parts[1]);const v=await ym("/users/"+encodeURIComponent(owner)+"/playlists/"+encodeURIComponent(kind),token);const p=v.playlist??v;const volumes=p.tracks? [p.tracks] : (p.volumes||[]);return{uid:owner,kind:id(p.kind??kind),id:id(p.kind??kind),title:p.title||"Плейлист",coverUri:p.cover?.uri??p.ogImage??null,trackCount:p.trackCount??null,revision:p.revision??1,ownerName:p.owner?.name??null,description:p.description??null,tracks:volumes.flat().map((x:any)=>track(x.track??x)).filter(Boolean)};}
 if(path.startsWith("/api/album/")&&path.endsWith("/similar")){const aid=decodeURIComponent(path.slice("/api/album/".length,-8));const v=await ym("/albums/"+encodeURIComponent(aid)+"/similar",token);const items=Array.isArray(v)?v:(v.albums||[]);return{albums:items.map(album).filter(Boolean)};}
 if(path==="/api/home"){
  const [cr,rr]=await Promise.allSettled([ym("/landing3/chart",token),ym("/landing3/new-releases",token)]);
  const c=cr.status==="fulfilled"?cr.value:{},r=rr.status==="fulfilled"?rr.value:{},chart=c.chart??c;
  const chartTracks=(chart.tracks||[]).map((x:any,i:number)=>{const t=track(x.track??x);if(t)t.chartPosition=x.chart?.position??i+1;return t;}).filter(Boolean);
  if(cr.status==="fulfilled"&&chartTracks.length){
   let newReleases:any[]=[];
   try{const ids=(r.newReleases||[]).slice(0,20).map(id);const a=ids.length?await ym("/albums",token,"POST",new URLSearchParams({"album-ids":ids.join(",")})):[];newReleases=(Array.isArray(a)?a:[]).map(album).filter(Boolean);}
   catch(error){console.warn("[AURIX_YANDEX_RELEASES_PARTIAL]",JSON.stringify({status:error?.providerStatus||error?.status||"failed"}));}
   return{chartTitle:chart.title||"Чарт Яндекс Музыки",chartTracks,newReleases,personalPlaylists:[],vibeTracks:[],vibeSessionId:null,vibeBatchId:null,vibePromoBan:false,partial:rr.status!=="fulfilled",fallback:false,sources:["yandex"]};
  }
  const fallback=await fallbackHomeCatalog();
  const failed=cr.status==="rejected"?cr.reason:rr.status==="rejected"?rr.reason:null;
  const status=Number(failed?.providerStatus||failed?.status||0);
  return{...fallback,providerNotice:status?"Яндекс Музыка вернула отказ "+status+". Главная загружена из Audius.":"Главная загружена из Audius."};
 }

 if(path==="/api/genres"){try{const raw=await ym("/genres",token);const list=Array.isArray(raw)?raw:(raw?.genres||[]);return{genres:list.map((g:any)=>({id:id(g.id??g.name),name:g.name||g.title||"Жанр",image:g.image??g.coverUri??null,subGenres:(g.subGenres||[]).map((x:any)=>({id:id(x.id??x.name),name:x.name||x.title||"Жанр"}))})).filter((g:any)=>g.id&&g.name),fallback:false};}catch(e){console.warn("[AURIX_GENRES_FALLBACK]",JSON.stringify({status:e.providerStatus||e.status||"failed"}));return{genres:[],fallback:true,providerNotice:"Жанры Яндекс Музыки временно недоступны."};}}
 if(path==="/api/releases"){try{const r=await ym("/landing3/new-releases",token),ids=(r.newReleases||[]).slice(0,48).map(id),a=ids.length?await ym("/albums",token,"POST",new URLSearchParams({"album-ids":ids.join(",")})):[];return{albums:(Array.isArray(a)?a:[]).map(album).filter(Boolean),fallback:false};}catch(e){console.warn("[AURIX_RELEASES_FALLBACK]",JSON.stringify({status:e.providerStatus||e.status||"failed"}));return{albums:[],fallback:true,providerNotice:"Новые релизы Яндекса временно недоступны. Повторите попытку позже."};}}
 throw Object.assign(new Error("Unsupported music API route: "+path),{status:501});
}
Deno.serve(async req=>{if(req.method==="OPTIONS")return new Response("ok",{headers:H});const u=new URL(req.url),path=u.searchParams.get("path")||"/api/health",route=new URL(path,"https://aurix.local"),token=req.headers.get("x-yandex-token")||"",body=req.method==="GET"?{}:await req.json().catch(()=>({}));try{if(route.pathname==="/api/auth/yandex/callback")return await yandexOAuthCallback(route);return out(await run(route.pathname,route,token,body,req.method));}catch(e){const status=Number(e.providerStatus||e.status||502),detail=String(e.providerDetail||"").replace(/(OAuth|Bearer)\s+\S+/gi,"$1 [redacted]").slice(0,240);if(status>=400)console.error("[AURIX_PROVIDER_REJECTION]",JSON.stringify({path:route.pathname,status,detail}));return out({error:e.message||"Music service unavailable",reason:status>=500?"network":"provider",providerStatus:status,providerDetail:detail||null},Number(e.status||502));}});