do $$
declare t text;
begin
  foreach t in array array[
    'aurix_jam_rooms',
    'aurix_jam_members',
    'aurix_friendships',
    'aurix_shared_playlists',
    'aurix_shared_playlist_tracks'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname='supabase_realtime' and schemaname='public' and tablename=t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

alter table public.aurix_jam_rooms replica identity full;
alter table public.aurix_friendships replica identity full;
alter table public.aurix_shared_playlists replica identity full;
alter table public.aurix_shared_playlist_tracks replica identity full;
