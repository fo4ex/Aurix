import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const H={"access-control-allow-origin":"*","access-control-allow-headers":"authorization, apikey, content-type, x-yandex-token","access-control-allow-methods":"GET, POST, OPTIONS","content-type":"application/json","cache-control":"no-store"};
const out=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:H});
const API="https://api.music.yandex.net";
const id=v=>v==null?"":String(v);
const artist=v=>v&&v.id!=null&&v.name?{id:id(v.id),name:v.name,coverUri:v.cover?.uri??v.coverUri??null,genres:v.genres||[]}:null;
const album=v=>v&&v.id!=null?{id:id(v.id),title:v.title||"Без названия",year:v.year??null,genre:v.genre??null,coverUri:v.coverUri??v.cover?.uri??v.ogImage??null,trackCount:v.trackCount??null,artists:(v.artists||[]).map(artist).filter(Boolean),version:v.version??null}:null;
const track=v=>{if(!v||v.id==null)return null;const a=(v.albums||[]).map(album).filter(Boolean);return{id:id(v.id),title:v.title||"Без названия",version:v.version??null,durationMs:Number(v.durationMs||0),coverUri:v.coverUri??v.ogImage??a[0]?.coverUri??null,artists:(v.artists||[]).map(artist).filter(Boolean),albums:a,available:v.available!==false,explicit:v.contentWarning==="explicit",liked:false,offline:false,chartPosition:null,chartProgress:null};};
async function ym(path,token,method="GET",body){const h={"accept":"application/json","x-yandex-music-client":"YandexMusicDesktopAppWindows/5.86.0","x-yandex-music-frontend":"new","accept-language":"ru"};if(token)h.authorization="OAuth "+String(token).replace(/^\s*(OAuth|Bearer)\s+/i,"");if(body)h["content-type"]="application/x-www-form-urlencoded";const r=await fetch(API+path,{method,headers:h,body,signal:AbortSignal.timeout(18000)});const t=await r.text();if(!r.ok){let detail="";try{const e=JSON.parse(t);const raw=e.message??e.error??e.description??e.status??e;detail=typeof raw==="string"?raw:JSON.stringify(raw);}catch{detail=t.replace(/<[^>]*>/g," ").replace(/\s+/g," ").slice(0,240);}detail=detail.replace(/(OAuth|Bearer)\s+\S+/gi,"$1 [redacted]").slice(0,240);throw Object.assign(new Error("Yandex Music HTTP "+r.status+(detail?": "+detail:"")),{status:r.status,providerStatus:r.status,providerDetail:detail});}const j=t?JSON.parse(t):{};return j.result??j;}
async function run(path,u,token,body){
 if(path==="/api/health")return{ok:true,service:"aurix-music-api"};
 if(path==="/api/auth/token"){const t=String(body.token||"").replace(/^\s*(OAuth|Bearer)\s+/i,"");const a=await ym("/account/about",t);const p=a.account??a;if(!p.uid)throw Object.assign(new Error("Yandex account check failed"),{status:401});return{ok:true,account:{authenticated:true,uid:p.uid,login:p.login||null,displayName:p.displayName||p.fullName||p.login||null,email:p.defaultEmail||null,hasPlus:!!a.hasPlus}};}
 if(path==="/api/auth/logout")return{ok:true};
 if(path==="/api/bootstrap"||path==="/api/account"){if(!token)return{account:{authenticated:false},settings:{},likedIds:[],likedAlbumIds:[],likedArtistIds:[],offlineTracks:[],searchHistory:[],activeDownloads:[],playbackState:null,cacheStats:{tracks:0,covers:0}};const a=await ym("/account/about",token),p=a.account??a;return{account:{authenticated:!!p.uid,uid:p.uid,login:p.login||null,displayName:p.displayName||p.fullName||p.login||null,hasPlus:!!a.hasPlus},settings:{},likedIds:[],likedAlbumIds:[],likedArtistIds:[],offlineTracks:[],searchHistory:[],activeDownloads:[],playbackState:null,cacheStats:{tracks:0,covers:0}};}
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
  const pls=results[1].status==="fulfilled"&&Array.isArray(results[1].value)?results[1].value.map((x:any)=>({id:id(x.kind),title:x.title||"Плейлист",coverUri:x.cover?.uri??x.ogImage??null,trackCount:x.trackCount??null,ownerName:x.owner?.name??null})).filter((x:any)=>x.id):[];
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
 if(path==="/api/search"){const q=u.searchParams.get("q")||"",page=Number(u.searchParams.get("page")||0);if(!q.trim())return{query:"",page,hasMore:false,tracks:[],albums:[],artists:[],playlists:[]};const v=await ym("/search?type=all&text="+encodeURIComponent(q)+"&page="+page,token);const tracks=(v.tracks?.results||[]).map(track).filter(x=>x&&x.available),albums=(v.albums?.results||[]).map(album).filter(Boolean),artists=(v.artists?.results||[]).map(artist).filter(Boolean);const playlists=(v.playlists?.results||[]).map((p:any)=>({id:id(p.uid??p.kind),title:p.title||"Плейлист",coverUri:p.cover?.uri??p.ogImage??null,trackCount:p.trackCount??null,ownerName:p.owner?.name??null})).filter((p:any)=>p.id);return{query:q,page,hasMore:tracks.length>=15,tracks,albums,artists,playlists};}
 if(path==="/api/search/suggest"){const q=u.searchParams.get("q")||"";if(q.trim().length<2)return{suggestions:[]};const v=await ym("/search/suggest?part="+encodeURIComponent(q),token);return{suggestions:(v.suggestions||[]).filter((x:any)=>typeof x==="string").slice(0,8)};}
 if(path.startsWith("/api/album/")){const aid=decodeURIComponent(path.slice("/api/album/".length));const v=await ym("/albums/"+encodeURIComponent(aid)+"/with-tracks",token);const a=album(v),tracks=(v.volumes||[]).flat().map(track).filter((x:any)=>x&&x.available);for(const t of tracks)if(!t.coverUri)t.coverUri=a?.coverUri??null;return{album:a,tracks};}
 if(path.startsWith("/api/artist/")){const aid=decodeURIComponent(path.slice("/api/artist/".length));const v=await ym("/artists/"+encodeURIComponent(aid)+"/brief-info",token);return{artist:artist(v.artist),popularTracks:(v.popularTracks||[]).map(track).filter((x:any)=>x&&x.available),albums:(v.albums||[]).slice(0,24).map(album).filter(Boolean),similarArtists:(v.similarArtists||[]).slice(0,12).map(artist).filter(Boolean)};}
 if(path==="/api/home"){const [cr,rr]=await Promise.allSettled([ym("/landing3/chart",token),ym("/landing3/new-releases",token)]);if(cr.status!=="fulfilled"&&rr.status!=="fulfilled")throw (cr.reason??rr.reason);const c=cr.status==="fulfilled"?cr.value:{},r=rr.status==="fulfilled"?rr.value:{},chart=c.chart??c,chartTracks=(chart.tracks||[]).map((x,i)=>{const t=track(x.track??x);if(t)t.chartPosition=x.chart?.position??i+1;return t;}).filter(Boolean),ids=(r.newReleases||[]).slice(0,20).map(id),a=ids.length?await ym("/albums",token,"POST",new URLSearchParams({"album-ids":ids.join(",")})):[];return{chartTitle:chart.title||"Чарт Яндекс Музыки",chartTracks,newReleases:(Array.isArray(a)?a:[]).map(album).filter(Boolean),personalPlaylists:[],vibeTracks:[],vibeSessionId:null,vibeBatchId:null,vibePromoBan:false,partial:cr.status!=="fulfilled"||rr.status!=="fulfilled"};}
 if(path==="/api/genres"){const raw=await ym("/genres",token);const list=Array.isArray(raw)?raw:(raw?.genres||[]);return{genres:list.map((g:any)=>({id:id(g.id??g.name),name:g.name||g.title||"Жанр",image:g.image??g.coverUri??null,subGenres:(g.subGenres||[]).map((x:any)=>({id:id(x.id??x.name),name:x.name||x.title||"Жанр"}))})).filter((g:any)=>g.id&&g.name)};}
 if(path==="/api/releases"){const r=await ym("/landing3/new-releases",token),ids=(r.newReleases||[]).slice(0,48).map(id),a=ids.length?await ym("/albums",token,"POST",new URLSearchParams({"album-ids":ids.join(",")})):[];return{albums:(Array.isArray(a)?a:[]).map(album).filter(Boolean)};}
 throw Object.assign(new Error("Unsupported music API route: "+path),{status:501});
}
Deno.serve(async req=>{if(req.method==="OPTIONS")return new Response("ok",{headers:H});const u=new URL(req.url),path=u.searchParams.get("path")||"/api/health",route=new URL(path,"https://aurix.local"),token=req.headers.get("x-yandex-token")||"",body=req.method==="GET"?{}:await req.json().catch(()=>({}));try{return out(await run(route.pathname,route,token,body));}catch(e){const status=Number(e.providerStatus||e.status||502),detail=String(e.providerDetail||"").replace(/(OAuth|Bearer)\s+\S+/gi,"$1 [redacted]").slice(0,240);if(status>=400)console.error("[AURIX_PROVIDER_REJECTION]",JSON.stringify({path:route.pathname,status,detail}));return out({error:e.message||"Music service unavailable",reason:status>=500?"network":"provider",providerStatus:status,providerDetail:detail||null},Number(e.status||502));}});