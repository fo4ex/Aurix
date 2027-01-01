from pathlib import Path

root = Path("extracted")
service = next(root.rglob("AudioPlaybackService.kt"))
activity = next(root.rglob("MainActivity.kt"))
manifest = next(root.rglob("AndroidManifest.xml"))

s = service.read_text(encoding="utf-8")
if "import android.media.audiofx.Visualizer" not in s:
    s = s.replace("import android.media.audiofx.LoudnessEnhancer\n", "import android.media.audiofx.LoudnessEnhancer\nimport android.media.audiofx.Visualizer\n", 1)
if "private var aurixVisualizer:" not in s:
    marker = "    private var loudnessEnhancer: LoudnessEnhancer? = null\n"
    if marker not in s: raise SystemExit("Audio effect field marker missing")
    s = s.replace(marker, marker + "    private var aurixVisualizer: Visualizer? = null\n    @Volatile private var aurixWaveformJson: String = \"[]\"\n", 1)
if "fun setAurixVisualizerEnabled" not in s:
    marker = "    fun setEqualizerBands(bandsDb: IntArray) {"
    methods = '''
    fun setAurixVisualizerEnabled(enabled: Boolean) {
        if (!enabled) {
            try { aurixVisualizer?.enabled = false; aurixVisualizer?.release() } catch (_: Exception) {}
            aurixVisualizer = null
            aurixWaveformJson = "[]"
            return
        }
        val sessionId = mediaPlayer?.audioSessionId ?: return
        if (sessionId <= 0) return
        try {
            aurixVisualizer?.release()
            val effect = Visualizer(sessionId)
            effect.captureSize = Visualizer.getCaptureSizeRange()[1]
            effect.setDataCaptureListener(object : Visualizer.OnDataCaptureListener {
                override fun onWaveFormDataCapture(v: Visualizer, waveform: ByteArray, samplingRate: Int) {
                    val out = StringBuilder(waveform.size * 4 + 2).append('[')
                    waveform.forEachIndexed { index, value ->
                        if (index > 0) out.append(',')
                        out.append((value.toInt() and 0xff))
                    }
                    aurixWaveformJson = out.append(']').toString()
                }
                override fun onFftDataCapture(v: Visualizer, fft: ByteArray, samplingRate: Int) {}
            }, Visualizer.getMaxCaptureRate() / 2, true, false)
            effect.enabled = true
            aurixVisualizer = effect
        } catch (_: Exception) {
            aurixVisualizer = null
            aurixWaveformJson = "[]"
        }
    }

    fun getAurixVisualizerWaveform(): String = aurixWaveformJson

'''
    if marker not in s: raise SystemExit("Equalizer method marker missing")
    s = s.replace(marker, methods + marker, 1)
if "aurixVisualizer?.release()" not in s[s.find("override fun onDestroy"):]:
    marker = "    override fun onDestroy() {"
    if marker not in s: raise SystemExit("Service onDestroy marker missing")
    s = s.replace(marker, marker + "\n        try { aurixVisualizer?.enabled = false; aurixVisualizer?.release() } catch (_: Exception) {}\n        aurixVisualizer = null", 1)
service.write_text(s, encoding="utf-8")

# Keep a pending enable request until a MediaPlayer audio session exists.
s = service.read_text(encoding="utf-8")
if "aurixVisualizerRequested" not in s:
    s = s.replace(
        '    @Volatile private var aurixWaveformJson: String = "[]"\\n',
        '    @Volatile private var aurixWaveformJson: String = "[]"\\n    @Volatile private var aurixVisualizerRequested: Boolean = false\\n',
        1
    )
    s = s.replace(
        "    fun setAurixVisualizerEnabled(enabled: Boolean) {\\n",
        "    fun setAurixVisualizerEnabled(enabled: Boolean) {\\n        aurixVisualizerRequested = enabled\\n",
        1
    )
    s = s.replace(
        "        attachAudioEffects(nmp.audioSessionId)\\n",
        "        attachAudioEffects(nmp.audioSessionId)\\n        if (aurixVisualizerRequested) setAurixVisualizerEnabled(true)\\n",
        1
    )
    s = s.replace(
        "                attachAudioEffects(player.audioSessionId)\\n",
        "                attachAudioEffects(player.audioSessionId)\\n                if (aurixVisualizerRequested) setAurixVisualizerEnabled(true)\\n",
        1
    )
    service.write_text(s, encoding="utf-8")

a = activity.read_text(encoding="utf-8")
if "fun setAurixVisualizerEnabled" not in a:
    marker = "        @JavascriptInterface\n        fun setLoudnessNorm(enabled: Boolean) {"
    bridge = '''        @JavascriptInterface
        fun setAurixVisualizerEnabled(enabled: Boolean) {
            runOnUiThread { audioService?.setAurixVisualizerEnabled(enabled) }
        }

        @JavascriptInterface
        fun getAurixVisualizerWaveform(): String {
            return audioService?.getAurixVisualizerWaveform() ?: "[]"
        }

'''
    if marker not in a: raise SystemExit("JS bridge insertion marker missing")
    a = a.replace(marker, bridge + marker, 1)
activity.write_text(a, encoding="utf-8")

m = manifest.read_text(encoding="utf-8")
if "android.permission.MODIFY_AUDIO_SETTINGS" not in m:
    m = m.replace('    <uses-permission android:name="android.permission.INTERNET" />', '    <uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />', 1)
manifest.write_text(m, encoding="utf-8")

ui = root / "ui"
index = ui / "index.html"
html = index.read_text(encoding="utf-8")
if 'src="/aurix-visualizer.js"' not in html:
    marker = '<script src="/aurix-subscriptions.js"></script>'
    if marker not in html: raise SystemExit("UI script insertion marker missing")
    html = html.replace(marker, marker + '\n<script src="/aurix-visualizer.js"></script>', 1)
index.write_text(html, encoding="utf-8")

visualizer = r"""(()=> {
  const $=id=>document.getElementById(id);
  let selected=false, timer=null, canvas=null, ctx=null, active=false;
  document.querySelectorAll('[data-aurix-feature="visualizer"]').forEach(b=>b.addEventListener('click',()=>{selected=true;}));
  const stop=()=>{active=false;if(timer)clearInterval(timer);timer=null;try{window.AndroidBridge?.setAurixVisualizerEnabled(false);}catch{}};
  const start=()=>{
    const art=$('aurix-feature-art');if(!art)return;
    stop();active=true;
    art.innerHTML='<canvas id="aurix-native-visualizer" aria-label="Аудиовизуализатор AURIX"></canvas><div class="aurix-visualizer-label">LIVE AUDIO · ANDROID</div>';
    canvas=$('aurix-native-visualizer');ctx=canvas.getContext('2d');
    const draw=()=>{
      if(!active||!canvas||!ctx)return;
      const w=art.clientWidth||320,h=art.clientHeight||210,dpr=Math.min(devicePixelRatio||1,2);
      if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){canvas.width=Math.floor(w*dpr);canvas.height=Math.floor(h*dpr);canvas.style.width=w+'px';canvas.style.height=h+'px';}
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      let values=[];try{values=JSON.parse(window.AndroidBridge?.getAurixVisualizerWaveform?.()||'[]');}catch{}
      const bars=48,gap=3,bw=(w-36-gap*(bars-1))/bars,mid=h*.56;
      for(let i=0;i<bars;i++){const raw=values.length?values[Math.floor(i*values.length/bars)]:0;const amp=Math.max(.035,Math.abs((Number(raw)||128)-128)/128);const bh=Math.max(5,amp*(h*.62));const x=18+i*(bw+gap);const grad=ctx.createLinearGradient(0,mid-bh,0,mid+bh);grad.addColorStop(0,'#bda0ff');grad.addColorStop(.5,'#69dcff');grad.addColorStop(1,'#a778ff');ctx.fillStyle=grad;ctx.shadowBlur=12;ctx.shadowColor='#9d79ff88';ctx.beginPath();ctx.roundRect(x,mid-bh,bw,bh*2,Math.min(4,bw/2));ctx.fill();}
    };
    try{window.AndroidBridge?.setAurixVisualizerEnabled(true);}catch{}
    draw();timer=setInterval(draw,70);
  };
  const action=$('aurix-feature-action');
  action?.addEventListener('click',e=>{
    if(!selected)return;
    e.preventDefault();e.stopImmediatePropagation();selected=false;
    start();
    action.textContent='Визуализатор включён';action.disabled=false;
  },true);
  $('aurix-feature-back')?.addEventListener('click',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
})();"""
(ui / "aurix-visualizer.js").write_text(visualizer, encoding="utf-8")
