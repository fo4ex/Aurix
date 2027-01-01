/* AURIX_CLOUD_HISTORY_V1
 * Sync only tracks that have actually entered the playing state.
 * Uses the signed-in user's Supabase session and the table's owner RLS policy.
 */
(() => {
  'use strict';
  const client = () => window.aurixSupabase || null;
  let userId = null;
  let activeTrackId = '';
  let activeRowId = null;
  let maxPositionMs = 0;
  let lastWriteAt = 0;
  let pending = Promise.resolve();

  async function resolveUser() {
    const sb = client();
    if (!sb) return null;
    try {
      const { data, error } = await sb.auth.getUser();
      if (error) return null;
      const nextId = data?.user?.id || null;
      if (nextId !== userId) {
        userId = nextId;
        activeTrackId = '';
        activeRowId = null;
        maxPositionMs = 0;
        lastWriteAt = 0;
      }
      return userId;
    } catch (_) { return null; }
  }

  async function beginTrack(track) {
    const sb = client();
    const uid = await resolveUser();
    if (!sb || !uid || !track?.id) return;
    const trackId = String(track.id).slice(0, 128);
    if (trackId === activeTrackId && activeRowId) return;
    activeTrackId = trackId;
    activeRowId = null;
    maxPositionMs = 0;
    lastWriteAt = 0;
    const artists = Array.isArray(track.artists) ? track.artists.map(a => a?.name).filter(Boolean) : [];
    const payload = {
      user_id: uid,
      track_id: trackId,
      title: String(track.title || 'Без названия').slice(0, 500),
      artist: artists.join(', ').slice(0, 500),
      cover_url: track.coverUri ? String(track.coverUri).slice(0, 2000) : null,
      listened_ms: 0
    };
    try {
      const { data, error } = await sb.from('aurix_listening_history').insert(payload).select('id').single();
      if (error) throw error;
      if (activeTrackId === trackId) activeRowId = data?.id ?? null;
    } catch (error) {
      console.warn('[AURIX] Cloud history insert failed:', error?.message || error);
    }
  }

  function flush(positionMs, force = false) {
    const sb = client();
    if (!sb || !userId || !activeRowId) return;
    const nextMs = Math.max(maxPositionMs, Math.floor(Number(positionMs) || 0));
    if (nextMs <= 0) return;
    maxPositionMs = nextMs;
    const now = Date.now();
    if (!force && now - lastWriteAt < 15000) return;
    lastWriteAt = now;
    const rowId = activeRowId;
    const value = maxPositionMs;
    pending = pending.then(async () => {
      try {
        const { error } = await sb.from('aurix_listening_history').update({ listened_ms: value }).eq('id', rowId);
        if (error) throw error;
      } catch (error) {
        console.warn('[AURIX] Cloud history update failed:', error?.message || error);
      }
    });
  }

  window.__aurixRemoteHistoryTick = (track, positionMs, playing) => {
    if (!track?.id) return;
    const trackId = String(track.id);
    if (playing && trackId !== activeTrackId) {
      beginTrack(track).then(() => flush(positionMs, true));
      return;
    }
    if (trackId !== activeTrackId) return;
    flush(positionMs, !playing);
  };

  window.addEventListener('aurix-auth-state', event => {
    const nextId = event?.detail?.user?.id || null;
    if (nextId !== userId) {
      userId = nextId;
      activeTrackId = '';
      activeRowId = null;
      maxPositionMs = 0;
      lastWriteAt = 0;
    }
  });
  window.addEventListener('pagehide', () => flush(maxPositionMs, true));
})();
