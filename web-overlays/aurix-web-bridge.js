(() => {
  "use strict";
  const tg = window.Telegram?.WebApp;
  try { tg?.ready(); tg?.expand(); } catch {}

  // Telegram-native haptics without changing the Android bridge contract.
  document.addEventListener("click", (event) => {
    if (!event.target?.closest?.("button,[role='button']")) return;
    try { tg?.HapticFeedback?.selectionChanged?.(); } catch {}
  }, true);

  const audio = document.getElementById("web-audio");
  const media = navigator.mediaSession;
  if (!audio || !media) return;

  const byId = (id) => document.getElementById(id);
  function metadata() {
    const title = byId("fp-title")?.textContent?.trim() || byId("mini-title")?.textContent?.trim() || "AURIX";
    const artist = byId("fp-artist")?.textContent?.trim() || byId("mini-artist")?.textContent?.trim() || "AURIX Music";
    const cover = byId("fp-cover-img")?.currentSrc || byId("mini-cover")?.currentSrc;
    const artwork = cover ? [{ src: cover, sizes: "512x512", type: "image/jpeg" }] : [];
    try { media.metadata = new MediaMetadata({ title, artist, album: "AURIX", artwork }); } catch {}
  }
  function state() {
    try { media.playbackState = audio.paused ? "paused" : "playing"; } catch {}
    if (!audio.paused) metadata();
  }
  const click = (id) => () => byId(id)?.click();
  try {
    media.setActionHandler("play", () => audio.play().catch(() => {}));
    media.setActionHandler("pause", () => audio.pause());
    media.setActionHandler("nexttrack", click("btn-next"));
    media.setActionHandler("previoustrack", click("btn-prev"));
    media.setActionHandler("seekbackward", (details) => { audio.currentTime = Math.max(0, audio.currentTime - (details.seekOffset || 10)); });
    media.setActionHandler("seekforward", (details) => { audio.currentTime = Math.min(audio.duration || Infinity, audio.currentTime + (details.seekOffset || 10)); });
    media.setActionHandler("seekto", (details) => { if (Number.isFinite(details.seekTime)) audio.currentTime = details.seekTime; });
  } catch {}
  audio.addEventListener("play", state);
  audio.addEventListener("pause", state);
  audio.addEventListener("loadedmetadata", () => {
    metadata();
    try {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        media.setPositionState({ duration: audio.duration, playbackRate: audio.playbackRate || 1, position: Math.min(audio.currentTime || 0, audio.duration) });
      }
    } catch {}
  });
  audio.addEventListener("timeupdate", () => {
    try {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        media.setPositionState({ duration: audio.duration, playbackRate: audio.playbackRate || 1, position: Math.min(audio.currentTime || 0, audio.duration) });
      }
    } catch {}
  });
  new MutationObserver(metadata).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["src"] });
  metadata();
})();
