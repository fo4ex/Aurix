import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const headers = {"content-type":"application/json","access-control-allow-origin":"*","access-control-allow-headers":"authorization, apikey, content-type","access-control-allow-methods":"POST, OPTIONS","cache-control":"no-store"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const dbHeaders=()=>({apikey:SERVICE,authorization:"Bearer "+SERVICE});
async function authenticate(req:Request){
 const token=(req.headers.get("authorization")??"").match(/^Bearer\s+(.+)$/i)?.[1];
 if(!token)throw Object.assign(new Error("Войди в аккаунт AURIX."),{status:401});
 const response=await fetch(URL+"/auth/v1/user",{headers:{apikey:ANON,authorization:"Bearer "+token}});
 if(!response.ok)throw Object.assign(new Error("Сессия истекла. Войди снова."),{status:401});
 return await response.json();
}
async function rest(path:string){
 const r=await fetch(URL+"/rest/v1/"+path,{headers:dbHeaders()});
 if(!r.ok)throw new Error("Сервис данных временно недоступен.");
 return await r.json();
}
async function write(path:string,method:string,payload?:unknown,prefer="return=representation"){
 const r=await fetch(URL+"/rest/v1/"+path,{method,headers:{...dbHeaders(),"content-type":"application/json",Prefer:prefer},...(payload===undefined?{}:{body:JSON.stringify(payload)})});
 if(!r.ok)throw new Error("Не удалось сохранить изменения.");
 const raw=await r.text();return raw?JSON.parse(raw):null;
}
const uuid=(v:string)=>/^[0-9a-f-]{36}$/i.test(v);
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 if(!URL||!ANON||!SERVICE)return reply({error:"Social service is not configured"},503);
 try{
  const user=await authenticate(req),userId=String(user.id),body=await req.json(),action=String(body.action??"");
  if(action==="bootstrap"){
   const rows=await rest("aurix_subscriptions?user_id=eq."+userId+"&select=plan,status,current_period_end&limit=1");
   const s=rows[0]??{plan:"free",status:"inactive",current_period_end:null};
   const active=s.status==="active"&&(!s.current_period_end||Date.parse(s.current_period_end)>Date.now());
   return reply({authenticated:true,subscription:{plan:active?s.plan:"free",status:active?"active":"inactive",premium:active&&["premium","lifetime"].includes(s.plan)}});
  }
  if(action==="profile"){
   if(body.update===true){
    const display=String(body.display_name??"AURIX User").trim().slice(0,64)||"AURIX User",visibility=String(body.activity_visibility??"private");
    if(!["private","friends","public"].includes(visibility))return reply({error:"Некорректная видимость профиля."},400);
    const rows=await write("aurix_profiles","POST",{user_id:userId,display_name:display,activity_visibility:visibility,updated_at:new Date().toISOString()},"resolution=merge-duplicates,return=representation");
    return reply({updated:true,profile:rows?.[0]??null});
   }
   const rows=await rest("aurix_profiles?user_id=eq."+userId+"&select=user_id,display_name,activity_visibility,updated_at&limit=1");
   return reply({profile:rows[0]??{user_id:userId,display_name:"AURIX User",activity_visibility:"private"}});
  }
  if(action==="friends"){
   const rows=await rest("aurix_friendships?or=(requester_id.eq."+userId+",addressee_id.eq."+userId+")&select=id,requester_id,addressee_id,status,created_at&order=created_at.desc&limit=100");
   const ids=Array.from(new Set(rows.map((x:any)=>String(x.requester_id===userId?x.addressee_id:x.requester_id))));
   if(!ids.length)return reply({friendships:[]});
   const list=ids.join(",");
   const [profiles,links]=await Promise.all([
    rest("aurix_profiles?user_id=in.("+list+")&select=user_id,display_name"),
    rest("aurix_telegram_links?user_id=in.("+list+")&select=user_id,telegram_username")
   ]);
   const names=new Map(profiles.map((x:any)=>[x.user_id,x.display_name])),handles=new Map(links.map((x:any)=>[x.user_id,x.telegram_username]));
   return reply({friendships:rows.map((x:any)=>{const id=x.requester_id===userId?x.addressee_id:x.requester_id;return{id:x.id,user_id:id,display_name:names.get(id)||"Пользователь AURIX",telegram_username:handles.get(id)||null,status:x.status,direction:x.requester_id===userId?"outgoing":"incoming"};})});
  }
  if(action==="friend_request"){
   const username=String(body.username??"").trim().replace(/^@/,"");
   if(!/^[A-Za-z0-9_]{5,32}$/.test(username))return reply({error:"Укажи корректный Telegram username."},400);
   const matches=await rest("aurix_telegram_links?telegram_username=ilike."+encodeURIComponent(username)+"&select=user_id&limit=2");
   if(matches.length!==1)return reply({error:"Аккаунт не найден или username неоднозначен."},404);
   const target=String(matches[0].user_id);if(target===userId)return reply({error:"Нельзя добавить самого себя."},400);
   const existing=await rest("aurix_friendships?or=(and(requester_id.eq."+userId+",addressee_id.eq."+target+"),and(requester_id.eq."+target+",addressee_id.eq."+userId+"))&select=id,status,requester_id&limit=2");
   if(existing.some((x:any)=>x.status==="accepted"))return reply({error:"Вы уже друзья."},409);
   if(existing.some((x:any)=>x.status==="pending"))return reply({error:"Заявка уже существует. Проверь входящие заявки."},409);
   if(existing.length)return reply({error:"Эта связь уже существует."},409);
   await write("aurix_friendships","POST",{requester_id:userId,addressee_id:target,status:"pending"},"return=minimal");
   return reply({sent:true});
  }
  if(action==="friend_respond"||action==="friend_remove"){
   const id=String(body.friendship_id??"");if(!uuid(id))return reply({error:"Некорректная заявка."},400);
   const rows=await rest("aurix_friendships?id=eq."+id+"&or=(requester_id.eq."+userId+",addressee_id.eq."+userId+")&select=id,addressee_id,status&limit=1");
   if(!rows.length)return reply({error:"Заявка не найдена."},404);
   if(action==="friend_remove"){
    await write("aurix_friendships?id=eq."+id+"&or=(requester_id.eq."+userId+",addressee_id.eq."+userId+")","DELETE",undefined,"return=minimal");
    return reply({removed:true});
   }
   if(rows[0].addressee_id!==userId||rows[0].status!=="pending")return reply({error:"Обработать эту заявку нельзя."},403);
   const decision=String(body.decision??"");
   if(!["accept","decline","block"].includes(decision))return reply({error:"Неизвестное действие."},400);
   if(decision==="decline")await write("aurix_friendships?id=eq."+id,"DELETE",undefined,"return=minimal");
   else await write("aurix_friendships?id=eq."+id,"PATCH",{status:decision==="block"?"blocked":"accepted",updated_at:new Date().toISOString()},"return=minimal");
   return reply({updated:true,status:decision});
  }
  if(action==="shared_playlists"){
   const memberships=await rest("aurix_shared_playlist_members?user_id=eq."+userId+"&select=playlist_id,role&limit=100");
   const ids=Array.from(new Set(memberships.map((x:any)=>String(x.playlist_id))));
   const filter=ids.length?"or=(owner_id.eq."+userId+",id.in.("+ids.join(",")+"))":"owner_id=eq."+userId;
   const playlists=await rest("aurix_shared_playlists?"+filter+"&select=id,owner_id,title,description,visibility,updated_at&order=updated_at.desc&limit=100");
   const pids=playlists.map((x:any)=>String(x.id));
   const tracks=pids.length?await rest("aurix_shared_playlist_tracks?playlist_id=in.("+pids.join(",")+")&select=id,playlist_id,track_id,title,artist,cover_url,position&order=position.asc&limit=500"):[];
   return reply({playlists:playlists.map((p:any)=>({...p,role:p.owner_id===userId?"owner":memberships.find((m:any)=>m.playlist_id===p.id)?.role||"viewer",tracks:tracks.filter((t:any)=>t.playlist_id===p.id)}))});
  }
  if(action==="create_shared_playlist"){
   const title=String(body.title??"").trim().slice(0,100),description=String(body.description??"").trim().slice(0,500),visibility=String(body.visibility??"private");
   if(!title||!["private","friends","unlisted"].includes(visibility))return reply({error:"Проверь название и видимость плейлиста."},400);
   const rows=await write("aurix_shared_playlists","POST",{owner_id:userId,title,description,visibility});
   return reply({created:true,playlist:rows?.[0]??null});
  }
  if(action==="add_shared_playlist_track"){
   const id=String(body.playlist_id??""),trackId=String(body.track_id??"").trim().slice(0,128),title=String(body.title??"").trim().slice(0,200),artist=String(body.artist??"").trim().slice(0,200);
   if(!uuid(id)||!trackId||!title)return reply({error:"Не хватает данных трека."},400);
   const owner=await rest("aurix_shared_playlists?id=eq."+id+"&owner_id=eq."+userId+"&select=id&limit=1");
   const member=owner.length?[]:await rest("aurix_shared_playlist_members?playlist_id=eq."+id+"&user_id=eq."+userId+"&role=in.(owner,editor)&select=playlist_id&limit=1");
   if(!owner.length&&!member.length)return reply({error:"Нет прав на редактирование плейлиста."},403);
   const count=await rest("aurix_shared_playlist_tracks?playlist_id=eq."+id+"&select=id&limit=1000");
   const cover=String(body.cover_url??"").slice(0,1000);
   const rows=await write("aurix_shared_playlist_tracks","POST",{playlist_id:id,track_id:trackId,title,artist,cover_url:/^https:\/\//i.test(cover)?cover:null,position:count.length,added_by:userId});
   await write("aurix_shared_playlists?id=eq."+id,"PATCH",{updated_at:new Date().toISOString()},"return=minimal");
   return reply({added:true,track:rows?.[0]??null});
  }
  if(action==="invite_shared_playlist"){
   const id=String(body.playlist_id??""),username=String(body.username??"").trim().replace(/^@/,""),role=String(body.role??"editor");
   if(!uuid(id)||! /^[A-Za-z0-9_]{5,32}$/.test(username)||!["editor","viewer"].includes(role))return reply({error:"Проверь ID, username и роль."},400);
   const owner=await rest("aurix_shared_playlists?id=eq."+id+"&owner_id=eq."+userId+"&select=id&limit=1");
   if(!owner.length)return reply({error:"Приглашать может только владелец плейлиста."},403);
   const matches=await rest("aurix_telegram_links?telegram_username=ilike."+encodeURIComponent(username)+"&select=user_id&limit=2");
   if(matches.length!==1||matches[0].user_id===userId)return reply({error:"Аккаунт не найден или username неоднозначен."},404);
   const target=String(matches[0].user_id);
   const friends=await rest("aurix_friendships?or=(and(requester_id.eq."+userId+",addressee_id.eq."+target+"),and(requester_id.eq."+target+",addressee_id.eq."+userId+"))&status=eq.accepted&select=id&limit=1");
   if(!friends.length)return reply({error:"Добавлять можно только подтверждённого друга."},403);
   await write("aurix_shared_playlist_members","POST",{playlist_id:id,user_id:target,role},"resolution=merge-duplicates,return=minimal");
   return reply({invited:true});
  }
  if(action==="artist_follows"){
   return reply({artists:await rest("aurix_artist_follows?user_id=eq."+userId+"&select=artist_id,artist_name,followed_at&order=followed_at.desc&limit=500")});
  }
  if(action==="artist_follow"||action==="artist_unfollow"){
   const id=String(body.artist_id??"").trim().slice(0,128),name=String(body.artist_name??"").trim().slice(0,200);
   if(!id||!name)return reply({error:"Не хватает ID или имени исполнителя."},400);
   if(action==="artist_follow"){
    await write("aurix_artist_follows","POST",{user_id:userId,artist_id:id,artist_name:name},"resolution=merge-duplicates,return=minimal");
    await write("aurix_release_notifications","POST",{user_id:userId,artist_id:id,artist_name:name,enabled:true},"resolution=merge-duplicates,return=minimal");
    return reply({following:true});
   }
   await write("aurix_artist_follows?user_id=eq."+userId+"&artist_id=eq."+encodeURIComponent(id),"DELETE",undefined,"return=minimal");
   await write("aurix_release_notifications?user_id=eq."+userId+"&artist_id=eq."+encodeURIComponent(id),"DELETE",undefined,"return=minimal");
   return reply({following:false});
  }
  if(action==="release_notifications"){
   return reply({notifications:await rest("aurix_release_notifications?user_id=eq."+userId+"&select=artist_id,artist_name,enabled&order=created_at.desc&limit=500")});
  }
  if(action==="create_jam"){
   const title=String(body.title??"AURIX Jam").trim().slice(0,80)||"AURIX Jam";
   const rows=await write("aurix_jam_rooms","POST",{host_id:userId,title});
   const room=rows?.[0];if(!room?.id)throw new Error("Jam-комнату не удалось создать.");
   await write("aurix_jam_members","POST",{room_id:room.id,user_id:userId},"resolution=ignore-duplicates,return=minimal");
   return reply({created:true,room});
  }
  if(action==="create_jam_invite"){
   const id=String(body.room_id??"");if(!uuid(id))return reply({error:"Некорректная Jam-комната."},400);
   const owned=await rest("aurix_jam_rooms?id=eq."+id+"&host_id=eq."+userId+"&is_active=eq.true&select=id&limit=1");
   if(!owned.length)return reply({error:"Только ведущий может создать приглашение."},403);
   const bytes=crypto.getRandomValues(new Uint8Array(24)),code=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
   const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(code));
   const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
   await write("aurix_jam_invites","POST",{invite_hash:hash,room_id:id,created_by:userId,expires_at:new Date(Date.now()+1800000).toISOString()},"return=minimal");
   return reply({invite_code:code,room_id:id,expires_in_minutes:30});
  }
  if(action==="join_jam"){
   const code=String(body.invite_code??"").trim().toLowerCase();if(!/^[a-f0-9]{48}$/.test(code))return reply({error:"Некорректный код приглашения."},400);
   const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(code));
   const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
   const r=await fetch(URL+"/rest/v1/rpc/aurix_consume_jam_invite",{method:"POST",headers:{...dbHeaders(),"content-type":"application/json"},body:JSON.stringify({p_invite_hash:hash,p_user_id:userId})});
   if(!r.ok||(await r.json())!==true)return reply({error:"Приглашение недействительно или уже использовано."},400);
   return reply({joined:true});
  }
  if(action==="jams"){
   const memberships=await rest("aurix_jam_members?user_id=eq."+userId+"&select=room_id&limit=100"),ids=memberships.map((x:any)=>String(x.room_id));
   const filter=ids.length?"or=(host_id.eq."+userId+",id.in.("+ids.join(",")+"))":"host_id=eq."+userId;
   return reply({rooms:await rest("aurix_jam_rooms?"+filter+"&is_active=eq.true&select=id,title,host_id,current_track_id,playback_position_ms,is_playing,updated_at&order=updated_at.desc&limit=50")});
  }
  if(action==="jam_state"||action==="jam_sync"||action==="close_jam"){
   const id=String(body.room_id??"");if(!uuid(id))return reply({error:"Некорректная Jam-комната."},400);
   const rooms=await rest("aurix_jam_rooms?id=eq."+id+"&is_active=eq.true&select=id,title,host_id,current_track_id,playback_position_ms,is_playing,updated_at&limit=1");
   if(!rooms.length)return reply({error:"Jam-комната не найдена."},404);
   const room=rooms[0],member=await rest("aurix_jam_members?room_id=eq."+id+"&user_id=eq."+userId+"&select=room_id&limit=1"),host=room.host_id===userId;
   if(!host&&!member.length)return reply({error:"Нет доступа к Jam-комнате."},403);
   if(action==="jam_state")return reply({room,is_host:host});
   if(!host)return reply({error:"Это действие доступно только ведущему Jam."},403);
   if(action==="close_jam"){await write("aurix_jam_rooms?id=eq."+id,"PATCH",{is_active:false,is_playing:false,updated_at:new Date().toISOString()},"return=minimal");return reply({closed:true});}
   const pos=Math.max(0,Math.min(86400000,Math.floor(Number(body.position_ms)||0)));
   await write("aurix_jam_rooms?id=eq."+id,"PATCH",{current_track_id:String(body.track_id??"").slice(0,128)||null,playback_position_ms:pos,is_playing:body.is_playing===true,updated_at:new Date().toISOString()},"return=minimal");
   return reply({synced:true});
  }
  if(action==="wrapped"||action==="dj"||action==="blend"){
   const subs=await rest("aurix_subscriptions?user_id=eq."+userId+"&select=plan,status,current_period_end&limit=1");
   const sub=subs[0],active=sub?.status==="active"&&(!sub.current_period_end||Date.parse(sub.current_period_end)>Date.now());
   const premium=active&&["premium","lifetime"].includes(String(sub.plan));
   if(!premium&&user.app_metadata?.role!=="owner")return reply({error:"Эта функция доступна с AURIX Premium или Lifetime."},403);
   const history=await rest("aurix_listening_history?user_id=eq."+userId+"&select=track_id,title,artist,cover_url,listened_at,listened_ms&order=listened_at.desc&limit=500");
   const artists=new Map<string,any>(),tracks=new Map<string,any>();
   for(const h of history){const name=String(h.artist||"Неизвестный исполнитель"),a=artists.get(name)||{artist:name,plays:0,ms:0};a.plays++;a.ms+=Number(h.listened_ms||0);artists.set(name,a);const id=String(h.track_id),t=tracks.get(id)||{track_id:id,title:String(h.title||"Без названия"),artist:name,cover_url:h.cover_url,plays:0,ms:0};t.plays++;t.ms+=Number(h.listened_ms||0);tracks.set(id,t);}
   const topArtists=Array.from(artists.values()).sort((a,b)=>b.ms-a.ms).slice(0,10),topTracks=Array.from(tracks.values()).sort((a,b)=>b.ms-a.ms).slice(0,20);
   if(action==="wrapped")return reply({total_plays:history.length,listening_minutes:Math.round(history.reduce((n:number,x:any)=>n+Number(x.listened_ms||0),0)/60000),top_artists:topArtists,top_tracks:topTracks});
   if(action==="dj")return reply({generated_from_history:true,queue_seed:topTracks.slice(0,12),suggested_artists:topArtists.slice(0,5).map(x=>x.artist),note:"Это подборка на основе истории, а не отдельная генеративная AI-модель."});
   const friendId=String(body.friend_user_id??"");
   if(!friendId){
    const rows=await rest("aurix_friendships?status=eq.accepted&or=(requester_id.eq."+userId+",addressee_id.eq."+userId+")&select=requester_id,addressee_id&limit=100");
    return reply({requires_friend:true,friends:rows.map((x:any)=>x.requester_id===userId?x.addressee_id:x.requester_id),note:"Выбери подтверждённого друга для сравнения."});
   }
   if(!uuid(friendId)||friendId===userId)return reply({error:"Выбери другого пользователя."},400);
   const friendship=await rest("aurix_friendships?status=eq.accepted&or=(and(requester_id.eq."+userId+",addressee_id.eq."+friendId+"),and(requester_id.eq."+friendId+",addressee_id.eq."+userId+"))&select=id&limit=1");
   if(!friendship.length)return reply({error:"Сравнивать музыку можно только с подтверждённым другом."},403);
   const friendHistory=await rest("aurix_listening_history?user_id=eq."+friendId+"&select=track_id,title,artist,cover_url,listened_ms&order=listened_at.desc&limit=500");
   const sumArtists=(rows:any[])=>{const map=new Map<string,number>();for(const x of rows){const n=String(x.artist||"Неизвестный исполнитель");map.set(n,(map.get(n)||0)+Number(x.listened_ms||0));}return map;};
   const mine=sumArtists(history),theirs=sumArtists(friendHistory);
   const shared=Array.from(mine.keys()).filter(name=>theirs.has(name)).map(name=>({artist:name,your_minutes:Math.round((mine.get(name)||0)/60000),friend_minutes:Math.round((theirs.get(name)||0)/60000)})).sort((a,b)=>Math.min(b.your_minutes,b.friend_minutes)-Math.min(a.your_minutes,a.friend_minutes)).slice(0,10);
   const mineTracks=new Set(history.map((x:any)=>String(x.track_id)));
   const sharedTracks=friendHistory.filter((x:any)=>mineTracks.has(String(x.track_id))).slice(0,20).map((x:any)=>({track_id:x.track_id,title:x.title,artist:x.artist}));
   return reply({generated_from_history:true,your_events:history.length,friend_events:friendHistory.length,shared_artists:shared,shared_tracks:sharedTracks,overlap_artist_count:shared.length,overlap_track_count:sharedTracks.length});
  }
  if(action==="device_register"){
   const hash=String(body.device_key_hash??"").toLowerCase(),name=String(body.device_name??"AURIX device").trim().slice(0,80)||"AURIX device",platform=String(body.platform??"unknown").toLowerCase();
   if(!/^[a-f0-9]{64}$/.test(hash)||!["android","ios","web","desktop","unknown"].includes(platform))return reply({error:"Некорректные данные устройства."},400);
   const rows=await write("aurix_devices?on_conflict=user_id,device_key_hash","POST",{user_id:userId,device_name:name,platform,device_key_hash:hash,is_active:true,last_seen_at:new Date().toISOString()},"resolution=merge-duplicates,return=representation");
   return reply({registered:true,device:rows?.[0]??null});
  }
  if(action==="device_handoff_create"){
   const source=String(body.source_device_id??""),target=String(body.target_device_id??""),track=String(body.track_id??"").slice(0,128),position=Math.max(0,Math.min(86400000,Math.floor(Number(body.position_ms)||0)));
   const queue=Array.isArray(body.queue)?body.queue.slice(0,100).map((x:any)=>({id:String(x.id??"").slice(0,128),title:String(x.title??"").slice(0,200),artist:String(x.artist??"").slice(0,200)})).filter((x:any)=>x.id&&x.title):[];
   if(!uuid(source)||!uuid(target)||source===target)return reply({error:"Выбери два разных устройства."},400);
   const owned=await rest("aurix_devices?user_id=eq."+userId+"&id=in.("+source+","+target+")&is_active=eq.true&select=id");
   if(owned.length!==2)return reply({error:"Оба устройства должны быть зарегистрированы в твоём аккаунте."},403);
   const rows=await write("aurix_device_handoffs","POST",{user_id:userId,source_device_id:source,target_device_id:target,track_id:track||null,position_ms:position,is_playing:body.is_playing===true,queue,expires_at:new Date(Date.now()+120000).toISOString()});
   return reply({created:true,handoff_id:rows?.[0]?.id,expires_in_seconds:120});
  }
  if(action==="device_handoff_accept"){
   const id=String(body.handoff_id??""),device=String(body.target_device_id??"");
   if(!uuid(id)||!uuid(device))return reply({error:"Некорректная сессия передачи."},400);
   const owned=await rest("aurix_devices?id=eq."+device+"&user_id=eq."+userId+"&is_active=eq.true&select=id&limit=1");
   if(!owned.length)return reply({error:"Это устройство не зарегистрировано в аккаунте."},403);
   const rows=await write("aurix_device_handoffs?id=eq."+id+"&user_id=eq."+userId+"&target_device_id=eq."+device+"&consumed_at=is.null&expires_at=gt."+encodeURIComponent(new Date().toISOString()),"PATCH",{consumed_at:new Date().toISOString()},"return=representation");
   if(!rows?.length)return reply({error:"Передача истекла, уже использована или предназначена другому устройству."},404);
   return reply({accepted:true,playback:{track_id:rows[0].track_id,position_ms:rows[0].position_ms,is_playing:rows[0].is_playing,queue:rows[0].queue}});
  }
  if(action==="devices")return reply({devices:await rest("aurix_devices?user_id=eq."+userId+"&is_active=eq.true&select=id,device_name,platform,last_seen_at&order=last_seen_at.desc&limit=20")});
  if(action==="owner_summary"){
   if(user.app_metadata?.role!=="owner")return reply({error:"Owner access required"},403);
   const rows=await rest("aurix_subscriptions?status=eq.active&select=user_id,plan&limit=500");
   return reply({owner:true,active_subscriptions:rows.length});
  }
  return reply({error:"Unsupported action"},400);
 }catch(error){
  const message=error instanceof Error?error.message:"Request failed";
  return reply({error:message},Number((error as any)?.status)||500);
 }
});