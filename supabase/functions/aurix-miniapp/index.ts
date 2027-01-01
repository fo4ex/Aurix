import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const SUPABASE_URL=Deno.env.get("SUPABASE_URL")??"";
const SERVICE=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
const BOT_TOKEN=Deno.env.get("TELEGRAM_BOT_TOKEN")??"";
const OWNER_TELEGRAM_ID=Deno.env.get("AURIX_OWNER_TELEGRAM_ID")??"";
const headers={"content-type":"application/json","access-control-allow-origin":"*","access-control-allow-headers":"authorization, apikey, content-type","access-control-allow-methods":"POST, OPTIONS","cache-control":"no-store"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const dbHeaders=()=>({apikey:SERVICE,authorization:"Bearer "+SERVICE});
async function hmac(keyBytes:Uint8Array,message:string):Promise<Uint8Array>{
 const key=await crypto.subtle.importKey("raw",keyBytes,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(message)));
}
function hex(bytes:Uint8Array):string{return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");}
function safeEqual(a:string,b:string):boolean{if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
async function validateInitData(raw:string){
 if(!BOT_TOKEN||!raw||raw.length>8192)throw new Error("Telegram authorization unavailable");
 const params=new URLSearchParams(raw);const suppliedHash=params.get("hash")??"";
 if(!/^[a-f0-9]{64}$/i.test(suppliedHash))throw new Error("Invalid Telegram signature");
 const authDate=Number(params.get("auth_date"));const now=Math.floor(Date.now()/1000);
 if(!Number.isSafeInteger(authDate)||authDate>now+30||now-authDate>600)throw new Error("Telegram session expired; reopen the Mini App");
 const check=Array.from(params.entries()).filter(([k])=>k!=="hash").sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+"="+v).join("\n");
 const secret=await hmac(new TextEncoder().encode("WebAppData"),BOT_TOKEN);
 const calculated=hex(await hmac(secret,check));
 if(!safeEqual(calculated,suppliedHash.toLowerCase()))throw new Error("Invalid Telegram signature");
 const rawUser=params.get("user");if(!rawUser)throw new Error("Telegram user is missing");
 const user=JSON.parse(rawUser);
 if(!Number.isSafeInteger(Number(user.id))||Number(user.id)<=0)throw new Error("Invalid Telegram user");
 return {id:String(user.id),first_name:String(user.first_name??"").slice(0,64),username:String(user.username??"").slice(0,64)};
}
async function rest(path:string){
 const response=await fetch(SUPABASE_URL+"/rest/v1/"+path,{headers:dbHeaders()});
 if(!response.ok)throw new Error("AURIX data service unavailable");
 return await response.json();
}
async function writeRest(path:string,method:string,payload?:unknown,prefer="return=representation"){
 const response=await fetch(SUPABASE_URL+"/rest/v1/"+path,{method,headers:{...dbHeaders(),"content-type":"application/json",Prefer:prefer},...(payload===undefined?{}:{body:JSON.stringify(payload)})});
 if(!response.ok)throw new Error("AURIX data update failed");
 const raw=await response.text();return raw?JSON.parse(raw):null;
}
async function linkedUser(telegramId:string){
 const rows=await rest("aurix_telegram_links?telegram_id=eq."+encodeURIComponent(telegramId)+"&select=user_id&limit=1");
 return rows[0]?.user_id as string|undefined;
}
async function subscription(userId:string){
 const rows=await rest("aurix_subscriptions?user_id=eq."+encodeURIComponent(userId)+"&select=plan,status,current_period_end&limit=1");
 const row=rows[0]??{plan:"free",status:"inactive",current_period_end:null};
 const active=row.status==="active"&&(!row.current_period_end||Date.parse(row.current_period_end)>Date.now());
 return {plan:active?row.plan:"free",status:active?"active":"inactive",current_period_end:row.current_period_end,premium:active&&["premium","lifetime"].includes(row.plan)};
}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 if(!SUPABASE_URL||!SERVICE||!BOT_TOKEN)return reply({error:"Mini App server configuration incomplete"},503);
 try{
  const body=await req.json();const tgUser=await validateInitData(String(body.init_data??""));
  const owner=!!OWNER_TELEGRAM_ID&&tgUser.id===OWNER_TELEGRAM_ID;
  if(!owner)return reply({error:"AURIX Mini App доступен только OWNER"},403);
  const userId=await linkedUser(tgUser.id);
  if(!userId)return reply({authenticated:true,linked:false,owner:true,telegram_user:tgUser,message:"Сначала привяжите Telegram к аккаунту OWNER AURIX в приложении."});
  const action=String(body.action??"bootstrap");
  if(action==="bootstrap")return reply({authenticated:true,linked:true,telegram_user:tgUser,subscription:{plan:"lifetime",status:"active",premium:true},owner:true});
  if(action==="redeem_promo"){
   const code=String(body.code??"").trim().toUpperCase();
   const plan=String(body.plan??"premium");
   const platform=String(body.platform??"unknown").toLowerCase();
   if(!/^[A-Z0-9_-]{4,24}$/.test(code)||!["premium","lifetime","both"].includes(plan))return reply({error:"Проверь промокод и выбранный план."},400);
   if(!["ios","android","tdesktop","macos","web","weba","unknown"].includes(platform))return reply({error:"Неизвестная платформа Telegram."},400);
   const applied=await fetch(SUPABASE_URL+"/rest/v1/rpc/aurix_apply_promo_v2",{method:"POST",headers:{...dbHeaders(),"content-type":"application/json"},body:JSON.stringify({p_code:code,p_telegram_id:Number(tgUser.id),p_user_id:userId,p_plan:plan,p_platform:platform})});
   if(!applied.ok)return reply({error:"Не удалось проверить промокод. Попробуй позже."},503);
   const discount=Number(await applied.json());
   if(discount<=0)return reply({error:platform!=="ios"?"Этот промокод доступен только в Telegram на iPhone.":"Промокод недействителен, уже использован или не подходит для выбранного плана."},400);
   return reply({applied:true,discount_percent:discount,plan,message:"Промокод применён."});
  }

  if(action==="wrapped"||action==="dj"||action==="blend"){
   const history=await rest("aurix_listening_history?user_id=eq."+encodeURIComponent(userId)+"&select=track_id,title,artist,cover_url,listened_at,listened_ms&order=listened_at.desc&limit=500");
   const artistCounts=new Map<string,{artist:string;plays:number;ms:number}>();
   const trackCounts=new Map<string,{track_id:string;title:string;artist:string;cover_url:string|null;plays:number;ms:number}>();
   for(const item of history){
    const artist=String(item.artist??"Неизвестный исполнитель");const a=artistCounts.get(artist)??{artist,plays:0,ms:0};a.plays++;a.ms+=Number(item.listened_ms??0);artistCounts.set(artist,a);
    const id=String(item.track_id);const t=trackCounts.get(id)??{track_id:id,title:String(item.title??"Без названия"),artist,cover_url:item.cover_url??null,plays:0,ms:0};t.plays++;t.ms+=Number(item.listened_ms??0);trackCounts.set(id,t);
   }
   const topArtists=Array.from(artistCounts.values()).sort((a,b)=>b.ms-a.ms).slice(0,10);
   const topTracks=Array.from(trackCounts.values()).sort((a,b)=>b.ms-a.ms).slice(0,20);
   if(action==="wrapped")return reply({total_plays:history.length,listening_minutes:Math.round(history.reduce((n:number,x:any)=>n+Number(x.listened_ms??0),0)/60000),top_artists:topArtists,top_tracks:topTracks,period:"last_500_events"});
   if(action==="dj")return reply({generated_from_history:true,queue_seed:topTracks.slice(0,12),suggested_artists:topArtists.slice(0,5).map(x=>x.artist)});
   return reply({generated_from_history:true,shared_taste:topArtists.slice(0,5),message:"Это пока твои музыкальные совпадения; сравнение с другом появится после подключения графа друзей."});
  }
  if(action==="devices"){
   const devices=await rest("aurix_devices?user_id=eq."+encodeURIComponent(userId)+"&is_active=eq.true&select=id,device_name,platform,last_seen_at&order=last_seen_at.desc&limit=20");
   return reply({devices,note:"Перечень зарегистрированных устройств. Переключение воспроизведения требует клиента AURIX на каждом устройстве и пока не включено."});
  }
  if(action==="create_jam"){
   const title=String(body.title??"AURIX Jam").trim().slice(0,80)||"AURIX Jam";
   const created=await fetch(SUPABASE_URL+"/rest/v1/aurix_jam_rooms",{method:"POST",headers:{...dbHeaders(),"content-type":"application/json",Prefer:"return=representation"},body:JSON.stringify({host_id:userId,title})});
   if(!created.ok)return reply({error:"Could not create Jam room"},503);
   const rows=await created.json();const room=rows[0];
   await fetch(SUPABASE_URL+"/rest/v1/aurix_jam_members",{method:"POST",headers:{...dbHeaders(),"content-type":"application/json",Prefer:"resolution=ignore-duplicates,return=minimal"},body:JSON.stringify({room_id:room.id,user_id:userId})});
   return reply({created:true,room});
  }
  if(action==="create_jam_invite"){
   const roomId=String(body.room_id??"");if(!/^[0-9a-f-]{36}$/i.test(roomId))return reply({error:"Invalid room ID"},400);
   const owned=await rest("aurix_jam_rooms?id=eq."+encodeURIComponent(roomId)+"&host_id=eq."+encodeURIComponent(userId)+"&is_active=eq.true&select=id&limit=1");
   if(!owned.length)return reply({error:"Only the Jam host can create invitations"},403);
   const bytes=crypto.getRandomValues(new Uint8Array(24));const code=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
   const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(code));const inviteHash=hex(new Uint8Array(digest));
   const inserted=await fetch(SUPABASE_URL+"/rest/v1/aurix_jam_invites",{method:"POST",headers:{...dbHeaders(),"content-type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({invite_hash:inviteHash,room_id:roomId,created_by:userId,expires_at:new Date(Date.now()+30*60*1000).toISOString()})});
   if(!inserted.ok)return reply({error:"Could not create Jam invitation"},503);
   return reply({invite_code:code,room_id:roomId,expires_in_minutes:30});
  }
  if(action==="join_jam"){
   const code=String(body.invite_code??"").trim().toLowerCase();if(!/^[a-f0-9]{48}$/.test(code))return reply({error:"Invite code must contain 48 hexadecimal characters"},400);
   const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(code));const inviteHash=hex(new Uint8Array(digest));
   const consumed=await fetch(SUPABASE_URL+"/rest/v1/rpc/aurix_consume_jam_invite",{method:"POST",headers:{...dbHeaders(),"content-type":"application/json"},body:JSON.stringify({p_invite_hash:inviteHash,p_user_id:userId})});
   if(!consumed.ok||(await consumed.json())!==true)return reply({error:"Invitation is invalid, expired, or already used"},400);
   return reply({joined:true,message:"Ты присоединился к Jam-комнате."});
  }
  if(action==="jams"){
   const memberships=await rest("aurix_jam_members?user_id=eq."+encodeURIComponent(userId)+"&select=room_id&limit=100");
   const ids=memberships.map((m:any)=>String(m.room_id)).filter((id:string)=>/^[0-9a-f-]{36}$/i.test(id));
   const filter=ids.length?"or=(host_id.eq."+userId+",id.in.("+ids.join(",")+"))":"host_id=eq."+userId;
   const rooms=await rest("aurix_jam_rooms?"+filter+"&is_active=eq.true&select=id,title,host_id,current_track_id,playback_position_ms,is_playing,updated_at&order=updated_at.desc&limit=20");
   return reply({rooms,note:"Отображаются только твои комнаты и комнаты, к которым ты присоединился."});
  }
  if(action==="friends"){
   const rows=await rest("aurix_friendships?or=(requester_id.eq."+userId+",addressee_id.eq."+userId+")&select=id,requester_id,addressee_id,status,created_at&order=created_at.desc&limit=100");
   const ids=Array.from(new Set(rows.map((r:any)=>String(r.requester_id===userId?r.addressee_id:r.requester_id))));
   let profiles:any[]=[];let links:any[]=[];
   if(ids.length){const list=ids.join(",");profiles=await rest("aurix_profiles?user_id=in.("+list+")&select=user_id,display_name");links=await rest("aurix_telegram_links?user_id=in.("+list+")&select=user_id,telegram_username");}
   const profileMap=new Map(profiles.map((p:any)=>[p.user_id,p.display_name]));
   const linkMap=new Map(links.map((p:any)=>[p.user_id,p.telegram_username]));
   return reply({friendships:rows.map((r:any)=>{const friendId=r.requester_id===userId?r.addressee_id:r.requester_id;return {id:r.id,user_id:friendId,display_name:profileMap.get(friendId)||"Пользователь AURIX",telegram_username:linkMap.get(friendId)||null,status:r.status,direction:r.requester_id===userId?"outgoing":"incoming",created_at:r.created_at};})});
  }
  if(action==="friend_request"){
   const username=String(body.username??"").trim().replace(/^@/,"");
   if(!/^[A-Za-z0-9_]{5,32}$/.test(username))return reply({error:"Укажи корректный Telegram username."},400);
   const matches=await rest("aurix_telegram_links?telegram_username=ilike."+encodeURIComponent(username)+"&select=user_id,telegram_username&limit=2");
   if(matches.length!==1)return reply({error:matches.length?"Найдено несколько аккаунтов с таким username.":"Аккаунт не найден или Telegram не привязан."},404);
   const target=String(matches[0].user_id);if(target===userId)return reply({error:"Нельзя добавить самого себя."},400);
   const forward=await rest("aurix_friendships?requester_id=eq."+userId+"&addressee_id=eq."+target+"&select=id,status&limit=1");
   const reverse=await rest("aurix_friendships?requester_id=eq."+target+"&addressee_id=eq."+userId+"&select=id,status&limit=1");
   if(forward[0]?.status==="accepted"||reverse[0]?.status==="accepted")return reply({error:"Вы уже друзья."},409);
   if(forward[0]?.status==="pending")return reply({error:"Заявка уже отправлена."},409);
   if(reverse[0]?.status==="pending")return reply({error:"У тебя уже есть входящая заявка. Открой список друзей и прими её."},409);
   if(forward[0]||reverse[0])return reply({error:"Связь с этим аккаунтом уже существует."},409);
   await writeRest("aurix_friendships","POST",{requester_id:userId,addressee_id:target,status:"pending"});
   return reply({sent:true,message:"Заявка отправлена."});
  }
  if(action==="friend_respond"){
   const id=String(body.friendship_id??"");const decision=String(body.decision??"");
   if(!/^[0-9a-f-]{36}$/i.test(id)||!["accept","decline","block"].includes(decision))return reply({error:"Некорректное действие."},400);
   const rows=await rest("aurix_friendships?id=eq."+encodeURIComponent(id)+"&addressee_id=eq."+userId+"&status=eq.pending&select=id");
   if(!rows.length)return reply({error:"Заявка не найдена или уже обработана."},404);
   if(decision==="decline")await writeRest("aurix_friendships?id=eq."+encodeURIComponent(id)+"&addressee_id=eq."+userId,"DELETE",undefined,"return=minimal");
   else await writeRest("aurix_friendships?id=eq."+encodeURIComponent(id)+"&addressee_id=eq."+userId,"PATCH",{status:decision==="block"?"blocked":"accepted",updated_at:new Date().toISOString()});
   return reply({updated:true,status:decision==="accept"?"accepted":decision==="block"?"blocked":"declined"});
  }
  if(action==="friend_remove"){
   const id=String(body.friendship_id??"");if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Некорректная связь."},400);
   const rows=await rest("aurix_friendships?id=eq."+encodeURIComponent(id)+"&or=(requester_id.eq."+userId+",addressee_id.eq."+userId+")&select=id");
   if(!rows.length)return reply({error:"Связь не найдена."},404);
   await writeRest("aurix_friendships?id=eq."+encodeURIComponent(id)+"&or=(requester_id.eq."+userId+",addressee_id.eq."+userId+")","DELETE",undefined,"return=minimal");
   return reply({removed:true});
  }
  if(action==="shared_playlists"){
   const memberships=await rest("aurix_shared_playlist_members?user_id=eq."+userId+"&select=playlist_id,role&limit=100");
   const ids=Array.from(new Set(memberships.map((m:any)=>String(m.playlist_id))));
   const filter=ids.length?"or=(owner_id.eq."+userId+",id.in.("+ids.join(",")+"))":"owner_id=eq."+userId;
   const playlists=await rest("aurix_shared_playlists?"+filter+"&select=id,owner_id,title,description,visibility,created_at,updated_at&order=updated_at.desc&limit=100");
   const playlistIds=playlists.map((p:any)=>String(p.id));
   const tracks=playlistIds.length?await rest("aurix_shared_playlist_tracks?playlist_id=in.("+playlistIds.join(",")+")&select=id,playlist_id,track_id,title,artist,cover_url,position,created_at&order=position.asc&limit=500"):[];
   return reply({playlists:playlists.map((p:any)=>({...p,role:p.owner_id===userId?"owner":memberships.find((m:any)=>m.playlist_id===p.id)?.role||"viewer",tracks:tracks.filter((t:any)=>t.playlist_id===p.id)}))});
  }
  if(action==="create_shared_playlist"){
   const title=String(body.title??"").trim().slice(0,100);const description=String(body.description??"").trim().slice(0,500);
   const visibility=String(body.visibility??"private");
   if(!title||!["private","friends","unlisted"].includes(visibility))return reply({error:"Название или видимость плейлиста некорректны."},400);
   const rows=await writeRest("aurix_shared_playlists","POST",{owner_id:userId,title,description,visibility});
   return reply({created:true,playlist:rows?.[0]||null});
  }
  if(action==="add_shared_playlist_track"){
   const playlistId=String(body.playlist_id??"");const trackId=String(body.track_id??"").trim().slice(0,128);
   const title=String(body.title??"").trim().slice(0,200);const artist=String(body.artist??"").trim().slice(0,200);
   const coverUrl=String(body.cover_url??"").trim().slice(0,1000);
   if(!/^[0-9a-f-]{36}$/i.test(playlistId)||!trackId||!title)return reply({error:"Недостаточно данных трека или плейлиста."},400);
   const owned=await rest("aurix_shared_playlists?id=eq."+encodeURIComponent(playlistId)+"&owner_id=eq."+userId+"&select=id&limit=1");
   const member=owned.length?[]:await rest("aurix_shared_playlist_members?playlist_id=eq."+encodeURIComponent(playlistId)+"&user_id=eq."+userId+"&role=in.(owner,editor)&select=playlist_id&limit=1");
   if(!owned.length&&!member.length)return reply({error:"Нет прав на редактирование этого плейлиста."},403);
   const count=await rest("aurix_shared_playlist_tracks?playlist_id=eq."+encodeURIComponent(playlistId)+"&select=id&limit=1000");
   const rows=await writeRest("aurix_shared_playlist_tracks","POST",{playlist_id:playlistId,track_id,title,artist,cover_url:/^https:\/\//i.test(coverUrl)?coverUrl:null,position:count.length,added_by:userId});
   await writeRest("aurix_shared_playlists?id=eq."+encodeURIComponent(playlistId),"PATCH",{updated_at:new Date().toISOString()},"return=minimal");
   return reply({added:true,track:rows?.[0]||null});
  }
  if(action==="invite_shared_playlist"){
   const playlistId=String(body.playlist_id??"");const username=String(body.username??"").trim().replace(/^@/,"");
   const role=String(body.role??"editor");
   if(!/^[0-9a-f-]{36}$/i.test(playlistId)||! /^[A-Za-z0-9_]{5,32}$/.test(username)||!["editor","viewer"].includes(role))return reply({error:"Проверь ID плейлиста, username и роль."},400);
   const owned=await rest("aurix_shared_playlists?id=eq."+encodeURIComponent(playlistId)+"&owner_id=eq."+userId+"&select=id&limit=1");
   if(!owned.length)return reply({error:"Приглашать участников может только владелец плейлиста."},403);
   const matches=await rest("aurix_telegram_links?telegram_username=ilike."+encodeURIComponent(username)+"&select=user_id&limit=2");
   if(matches.length!==1)return reply({error:"Аккаунт не найден или username неоднозначен."},404);
   const target=String(matches[0].user_id);if(target===userId)return reply({error:"Это твой аккаунт."},400);
   const friendship=await rest("aurix_friendships?requester_id=eq."+userId+"&addressee_id=eq."+target+"&status=eq.accepted&select=id&limit=1");
   const reverse=friendship.length?[]:await rest("aurix_friendships?requester_id=eq."+target+"&addressee_id=eq."+userId+"&status=eq.accepted&select=id&limit=1");
   if(!friendship.length&&!reverse.length)return reply({error:"Добавлять в общий плейлист можно только подтверждённого друга."},403);
   await writeRest("aurix_shared_playlist_members","POST",{playlist_id:playlistId,user_id:target,role},"resolution=merge-duplicates,return=minimal");
   return reply({invited:true});
  }
  if(action==="profile"){
   if(body.update===true){
    const displayName=String(body.display_name??tgUser.first_name??"AURIX User").trim().slice(0,64)||"AURIX User";
    const visibility=String(body.activity_visibility??"private");
    if(!["private","friends","public"].includes(visibility))return reply({error:"Некорректная видимость профиля."},400);
    const rows=await writeRest("aurix_profiles","POST",{user_id:userId,display_name:displayName,activity_visibility:visibility,updated_at:new Date().toISOString()},"resolution=merge-duplicates,return=representation");
    return reply({updated:true,profile:rows?.[0]??null});
   }
   const rows=await rest("aurix_profiles?user_id=eq."+userId+"&select=user_id,display_name,activity_visibility,created_at,updated_at&limit=1");
   return reply({profile:rows[0]??{user_id:userId,display_name:tgUser.first_name||"AURIX User",activity_visibility:"private"}});
  }
  if(action==="artist_follows"){
   const rows=await rest("aurix_artist_follows?user_id=eq."+userId+"&select=artist_id,artist_name,followed_at&order=followed_at.desc&limit=500");
   return reply({artists:rows});
  }
  if(action==="artist_follow"||action==="artist_unfollow"){
   const artistId=String(body.artist_id??"").trim().slice(0,128),artistName=String(body.artist_name??"").trim().slice(0,200);
   if(!artistId||!artistName)return reply({error:"Не хватает ID или имени исполнителя."},400);
   if(action==="artist_follow"){
    await writeRest("aurix_artist_follows","POST",{user_id:userId,artist_id:artistId,artist_name:artistName},"resolution=merge-duplicates,return=minimal");
    await writeRest("aurix_release_notifications","POST",{user_id:userId,artist_id:artistId,artist_name:artistName,enabled:true},"resolution=merge-duplicates,return=minimal");
    return reply({following:true,release_notifications:true});
   }
   await writeRest("aurix_artist_follows?user_id=eq."+userId+"&artist_id=eq."+encodeURIComponent(artistId),"DELETE",undefined,"return=minimal");
   await writeRest("aurix_release_notifications?user_id=eq."+userId+"&artist_id=eq."+encodeURIComponent(artistId),"DELETE",undefined,"return=minimal");
   return reply({following:false});
  }
  if(action==="release_notifications"){
   const rows=await rest("aurix_release_notifications?user_id=eq."+userId+"&select=artist_id,artist_name,enabled&order=created_at.desc&limit=500");
   return reply({notifications:rows,note:"Настройки подписок на релизы сохранены. Push-доставка требует отдельного worker и токенов устройств."});
  }
  if(action==="jam_state"){
   const roomId=String(body.room_id??"");
   if(!/^[0-9a-f-]{36}$/i.test(roomId))return reply({error:"Некорректная Jam-комната."},400);
   const membership=await rest("aurix_jam_members?room_id=eq."+encodeURIComponent(roomId)+"&user_id=eq."+userId+"&select=room_id&limit=1");
   const room=await rest("aurix_jam_rooms?id=eq."+encodeURIComponent(roomId)+"&is_active=eq.true&select=id,title,host_id,current_track_id,playback_position_ms,is_playing,updated_at&limit=1");
   if(!room.length||(!membership.length&&room[0].host_id!==userId))return reply({error:"Нет доступа к этой Jam-комнате."},403);
   return reply({room:room[0],is_host:room[0].host_id===userId});
  }
  if(action==="jam_sync"){
   const roomId=String(body.room_id??""),trackId=String(body.track_id??"").trim().slice(0,128);
   const position=Math.max(0,Math.min(86400000,Math.floor(Number(body.position_ms)||0)));
   if(!/^[0-9a-f-]{36}$/i.test(roomId))return reply({error:"Некорректная Jam-комната."},400);
   const owned=await rest("aurix_jam_rooms?id=eq."+encodeURIComponent(roomId)+"&host_id=eq."+userId+"&is_active=eq.true&select=id&limit=1");
   if(!owned.length)return reply({error:"Синхронизировать воспроизведение может только ведущий Jam."},403);
   await writeRest("aurix_jam_rooms?id=eq."+encodeURIComponent(roomId),"PATCH",{current_track_id:trackId||null,playback_position_ms:position,is_playing:body.is_playing===true,updated_at:new Date().toISOString()},"return=minimal");
   return reply({synced:true});
  }
  if(action==="close_jam"){
   const roomId=String(body.room_id??"");
   if(!/^[0-9a-f-]{36}$/i.test(roomId))return reply({error:"Некорректная Jam-комната."},400);
   const owned=await rest("aurix_jam_rooms?id=eq."+encodeURIComponent(roomId)+"&host_id=eq."+userId+"&is_active=eq.true&select=id&limit=1");
   if(!owned.length)return reply({error:"Закрыть Jam может только ведущий."},403);
   await writeRest("aurix_jam_rooms?id=eq."+encodeURIComponent(roomId),"PATCH",{is_active:false,is_playing:false,updated_at:new Date().toISOString()},"return=minimal");
   return reply({closed:true});
  }
  if(action==="owner_summary"){
   if(!owner)return reply({error:"Owner access required"},403);
   const active=await rest("aurix_subscriptions?status=eq.active&select=user_id,plan,current_period_end&limit=200");
   return reply({owner:true,account_id:userId,active_subscriptions:active.length});
  }
  return reply({error:"Unsupported action"},400);
 }catch(error){
  const message=error instanceof Error?error.message:"Request failed";
  const status=/signature|expired|Telegram user|Invalid Telegram/.test(message)?401:500;
  return reply({error:message},status);
 }
});