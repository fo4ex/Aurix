from pathlib import Path

ROOT = Path("extracted")
UI = ROOT / "ui"
APP = UI / "app.js"
HTML = UI / "index.html"
JS = Path("web-overlays/aurix-cloud-history.js")

app = APP.read_text(encoding="utf-8")
if "window.__aurixRemoteHistoryTick?." not in app:
    web_playing = """    state.isPlaying = true;
    state.syncAnchorPosMs = webAudio.currentTime * 1000;"""
    if web_playing not in app:
        raise SystemExit("Could not find web audio playing state hook")
    app = app.replace(web_playing, """    state.isPlaying = true;
    window.__aurixRemoteHistoryTick?.(state.currentTrack, webAudio.currentTime * 1000, true);
    state.syncAnchorPosMs = webAudio.currentTime * 1000;""", 1)

    web_progress = """    state.positionMs = webAudio.currentTime * 1000;
    state.syncAnchorPosMs = state.positionMs;
    state.syncAnchorPerfMs = performance.now();"""
    if web_progress not in app:
        raise SystemExit("Could not find web audio progress hook")
    app = app.replace(web_progress, """    state.positionMs = webAudio.currentTime * 1000;
    window.__aurixRemoteHistoryTick?.(state.currentTrack, state.positionMs, state.isPlaying);
    state.syncAnchorPosMs = state.positionMs;
    state.syncAnchorPerfMs = performance.now();""", 1)

    web_pause = """    state.isPlaying = false;
    state.positionMs = webAudio.currentTime * 1000;
    state.syncAnchorPosMs = state.positionMs;
    updatePlayButtons();"""
    if web_pause not in app:
        raise SystemExit("Could not find web audio pause state hook")
    app = app.replace(web_pause, """    state.isPlaying = false;
    state.positionMs = webAudio.currentTime * 1000;
    window.__aurixRemoteHistoryTick?.(state.currentTrack, state.positionMs, false);
    state.syncAnchorPosMs = state.positionMs;
    updatePlayButtons();""", 1)

    native_state = """    state.positionMs = Number(posMs || 0);
    state.syncAnchorPosMs = state.positionMs;"""
    if native_state not in app:
        raise SystemExit("Could not find native audio state hook")
    app = app.replace(native_state, """    state.positionMs = Number(posMs || 0);
    window.__aurixRemoteHistoryTick?.(state.currentTrack, state.positionMs, state.isPlaying);
    state.syncAnchorPosMs = state.positionMs;""", 1)
    APP.write_text(app, encoding="utf-8")

target = UI / "aurix-cloud-history.js"
target.write_text(JS.read_text(encoding="utf-8"), encoding="utf-8")

html = HTML.read_text(encoding="utf-8")
script = '<script src="/aurix-cloud-history.js"></script>'
if script not in html:
    marker = '<script src="/aurix-auth.js"></script>'
    if marker not in html:
        raise SystemExit("Could not find aurix-auth.js script tag")
    html = html.replace(marker, marker + "\n  " + script, 1)
    HTML.write_text(html, encoding="utf-8")

print("AURIX cloud listening history hooks installed.")
