import http from 'http'
import os from 'os'
import { AudioMetrics, AuraSettings, LyricsPayload, MediaCommand, TrackInfo } from '@shared/types'
import { AURA_PRESETS } from '@shared/presets'

const OBS_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Aura OBS Overlay</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: transparent; color: #fff; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif; overflow: hidden; padding: 24px; }
    .card { display: inline-flex; align-items: center; gap: 16px; padding: 14px 20px; border-radius: 22px; background: rgba(10, 10, 14, 0.86); border: 1px solid rgba(255,255,255,0.14); box-shadow: 0 20px 50px rgba(0,0,0,0.65); min-width: 340px; max-width: 560px; }
    .cover { width: 58px; height: 58px; border-radius: 12px; object-fit: cover; background: rgba(255,255,255,0.1); }
    .meta { flex: 1; min-width: 0; }
    .title { font-size: 17px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .artist { font-size: 13px; color: rgba(255,255,255,0.62); margin-top: 2px; }
    .bars { display: flex; align-items: flex-end; gap: 3px; height: 24px; }
    .bar { width: 3.5px; border-radius: 99px; background: #38BDF8; transition: height 80ms linear; }
    .lyric { margin-top: 14px; font-size: 28px; font-weight: 800; letter-spacing: -0.02em; text-shadow: 0 3px 14px rgba(0,0,0,0.95); max-width: 680px; }
  </style>
</head>
<body>
  <div class="card" id="card" style="display:none;">
    <img id="cover" class="cover" alt="" />
    <div class="meta"><div id="title" class="title"></div><div id="artist" class="artist"></div></div>
    <div class="bars" id="bars"></div>
  </div>
  <div id="lyric" class="lyric"></div>
  <script>
    const barsEl = document.getElementById('bars');
    for (let i = 0; i < 6; i++) { const b = document.createElement('div'); b.className = 'bar'; b.style.height = '20%'; barsEl.appendChild(b); }
    async function poll() {
      try {
        const data = await (await fetch('/api/state')).json();
        const card = document.getElementById('card');
        if (!data.track) { card.style.display = 'none'; document.getElementById('lyric').textContent = ''; return; }
        card.style.display = 'inline-flex';
        document.getElementById('title').textContent = data.track.title;
        document.getElementById('artist').textContent = data.track.artist;
        if (data.track.coverDataUrl) document.getElementById('cover').src = data.track.coverDataUrl;
        const pal = data.track.palette || ['#38BDF8', '#818CF8', '#C084FC', '#F472B6'];
        for (let i = 0; i < barsEl.children.length; i++) {
          const val = data.audio && data.audio.bars ? (data.audio.bars[i * 3] || 0.15) : 0.15;
          barsEl.children[i].style.height = Math.max(18, Math.round(val * 100)) + '%';
          barsEl.children[i].style.background = pal[i % pal.length];
        }
        const nowMs = data.track.isPlaying ? data.track.positionMs + (Date.now() - data.track.lastUpdatedAt) : data.track.positionMs;
        let activeText = '';
        if (data.lyrics && data.lyrics.lines) { for (const l of data.lyrics.lines) { if (nowMs >= l.startMs) activeText = l.text; else break; } }
        document.getElementById('lyric').textContent = activeText;
      } catch {}
    }
    setInterval(poll, 250); poll();
  </script>
</body>
</html>`

const REMOTE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <title>Aura Remote</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
    body { background: #07070B; color: #fff; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif; min-height: 100vh; display: flex; flex-direction: column; padding: 24px 20px; }
    .bg-glow { position: fixed; inset: 0; pointer-events: none; opacity: 0.35; filter: blur(90px); transition: background 0.8s; z-index: 0; }
    .wrap { position: relative; z-index: 1; max-width: 420px; width: 100%; margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
    .top { display: flex; justify-content: space-between; align-items: center; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(255,255,255,0.55); font-weight: 600; }
    .cover { width: 100%; aspect-ratio: 1; border-radius: 26px; object-fit: cover; background: rgba(255,255,255,0.08); box-shadow: 0 24px 60px rgba(0,0,0,0.7); }
    .title { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; }
    .artist { font-size: 15px; color: rgba(255,255,255,0.6); margin-top: 2px; }
    .lyric-box { min-height: 54px; padding: 14px 16px; border-radius: 18px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); font-size: 16px; font-weight: 600; text-align: center; display: flex; align-items: center; justify-content: center; }
    .controls { display: flex; align-items: center; justify-content: center; gap: 28px; }
    .btn { border: none; background: rgba(255,255,255,0.1); color: #fff; width: 52px; height: 52px; border-radius: 50%; font-size: 20px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
    .btn-play { width: 68px; height: 68px; background: #fff; color: #000; font-size: 24px; font-weight: 700; }
    .toggles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .chip { border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.07); color: #fff; padding: 11px 8px; border-radius: 14px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .chip.on { background: rgba(10,132,255,0.35); border-color: #5AC8FA; }
    .presets { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    .preset { border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.05); color: rgba(255,255,255,0.88); padding: 10px; border-radius: 12px; font-size: 12px; font-weight: 600; cursor: pointer; text-align: left; }
  </style>
</head>
<body>
  <div class="bg-glow" id="bg"></div>
  <div class="wrap">
    <div class="top"><span>Aura Remote</span><span id="src">Connected</span></div>
    <img id="cover" class="cover" alt="" />
    <div><div id="title" class="title">Waiting for music…</div><div id="artist" class="artist">Play a track on your PC</div></div>
    <div id="lyric" class="lyric-box">♪ Synced lyrics appear here</div>
    <div class="controls">
      <button class="btn" onclick="act('previous')">⏮</button>
      <button class="btn btn-play" id="playBtn" onclick="act('playPause')">▶</button>
      <button class="btn" onclick="act('next')">⏭</button>
    </div>
    <div class="toggles">
      <button class="chip" id="glowChip" onclick="act('toggleGlow')">✨ Glow</button>
      <button class="chip" id="lyricsChip" onclick="act('toggleLyrics')">💬 Lyrics</button>
      <button class="chip" onclick="act('toggleStandby')">🖥 StandBy</button>
    </div>
    <div class="presets" id="presets"></div>
  </div>
  <script>
    const PRESET_LIST = ${JSON.stringify(AURA_PRESETS.map((p) => ({ id: p.id, name: p.name })))};
    const pEl = document.getElementById('presets');
    PRESET_LIST.forEach(p => {
      const b = document.createElement('button');
      b.className = 'preset';
      b.textContent = p.name;
      b.onclick = () => act('preset', p.id);
      pEl.appendChild(b);
    });
    async function act(type, value) {
      await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, value }) });
      setTimeout(poll, 120);
    }
    async function poll() {
      try {
        const d = await (await fetch('/api/state')).json();
        if (d.settings) {
          document.getElementById('glowChip').className = 'chip' + (d.settings.glow.enabled ? ' on' : '');
          document.getElementById('lyricsChip').className = 'chip' + (d.settings.lyrics.enabled ? ' on' : '');
        }
        if (!d.track) return;
        document.getElementById('title').textContent = d.track.title;
        document.getElementById('artist').textContent = d.track.artist;
        document.getElementById('src').textContent = d.track.sourceApp || 'Live';
        document.getElementById('playBtn').textContent = d.track.isPlaying ? '⏸' : '▶';
        if (d.track.coverDataUrl) document.getElementById('cover').src = d.track.coverDataUrl;
        const pal = d.track.palette || ['#38BDF8', '#818CF8'];
        document.getElementById('bg').style.background = 'radial-gradient(circle at 30% 20%, ' + pal[0] + ', ' + pal[1] + ' 60%, #07070B)';
        const nowMs = d.track.isPlaying ? d.track.positionMs + (Date.now() - d.track.lastUpdatedAt) : d.track.positionMs;
        let line = '♪';
        if (d.lyrics && d.lyrics.lines) { for (const l of d.lyrics.lines) { if (nowMs >= l.startMs) line = l.text; else break; } }
        document.getElementById('lyric').textContent = line;
      } catch {}
    }
    setInterval(poll, 350); poll();
  </script>
</body>
</html>`

const TV_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Aura TV — 4K Living Room Stage</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Syne:wght@700;800&display=swap" rel="stylesheet" />
  <style>
    :root { --c0: #38BDF8; --c1: #818CF8; --c2: #C084FC; --rom: #38BDF8; --tr: #FDE68A; --font: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100vw; height: 100vh; overflow: hidden; background: #050508; color: #fff; font-family: var(--font); -webkit-font-smoothing: antialiased; }

    /* Real-time GPU/Canvas Animated Edge Glow mirroring laptop's exact Glow Style */
    #glowCanvas { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 40; }

    /* Deep cinematic album backdrop */
    .backdrop {
      position: fixed; inset: -12%; width: 124%; height: 124%; object-fit: cover;
      filter: blur(85px) saturate(1.5) brightness(0.55); opacity: 0.65; transition: opacity 0.8s; z-index: 0;
    }
    .scrim {
      position: fixed; inset: 0; z-index: 1;
      background: radial-gradient(circle at 22% 50%, rgba(5,5,9,0.22), rgba(5,5,9,0.78) 72%, rgba(4,4,7,0.92));
    }

    /* Top Bar */
    .top-bar {
      position: fixed; top: 28px; left: 48px; right: 48px; z-index: 20;
      display: flex; align-items: center; justify-content: space-between;
    }
    .clock { font-size: 26px; font-weight: 400; letter-spacing: -0.02em; color: rgba(255,255,255,0.78); font-variant-numeric: tabular-nums; }
    .pills { display: flex; align-items: center; gap: 10px; }
    .badge {
      padding: 6px 14px; border-radius: 999px; background: rgba(12,12,18,0.55);
      border: 1px solid rgba(255,255,255,0.14); font-size: 12.5px; font-weight: 600; color: rgba(255,255,255,0.82);
    }

    /* Main 16:9 Living Room Stage — properly proportioned for TV overscan! */
    .stage {
      position: relative; z-index: 10; width: 100%; height: 100%;
      display: grid; grid-template-columns: 0.84fr 1.16fr; gap: 48px;
      align-items: center; padding: 78px 64px 52px;
    }
    body.cinema-mode .stage { grid-template-columns: 1fr; padding: 84px 96px 56px; }
    body.cinema-mode .left { display: none; }
    body.cinema-mode .right { text-align: center; align-items: center; }

    .left { display: flex; flex-direction: column; align-items: center; text-align: center; }
    .art-wrap {
      position: relative; width: min(27vw, 310px); height: min(27vw, 310px);
      border-radius: 26px; overflow: hidden;
      border: 1px solid rgba(255,255,255,0.2);
      box-shadow: 0 28px 70px rgba(0,0,0,0.78), 0 0 55px rgba(0,0,0,0.5);
      transition: transform 0.2s ease-out, border-radius 0.5s ease;
    }
    .art-wrap.vinyl { border-radius: 50%; }
    .art-wrap.vinyl.spinning img { animation: spin 16s linear infinite; }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    .art-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .vinyl-hole {
      display: none; position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%);
      width: 54px; height: 54px; border-radius: 50%; background: #07070B;
      border: 3px solid rgba(255,255,255,0.24);
    }
    .art-wrap.vinyl .vinyl-hole { display: block; }

    .title { font-size: 28px; font-weight: 800; letter-spacing: -0.025em; margin-top: 22px; max-width: 92%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .artist { font-size: 17px; font-weight: 500; color: rgba(255,255,255,0.62); margin-top: 4px; max-width: 90%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bar-wrap { width: 84%; max-width: 340px; margin-top: 18px; }
    .bar-track { height: 5px; border-radius: 99px; background: rgba(255,255,255,0.16); overflow: hidden; }
    .bar-fill { height: 100%; width: 0%; border-radius: 99px; background: linear-gradient(90deg, var(--c0), var(--c1)); transition: width 0.2s linear; }
    .times { display: flex; justify-content: space-between; font-size: 12px; color: rgba(255,255,255,0.48); margin-top: 6px; font-variant-numeric: tabular-nums; }

    /* Right: Apple Music 5-Line Word-by-Word Stage */
    .right {
      height: 76vh; display: flex; flex-direction: column; justify-content: center; gap: 18px;
      overflow: hidden; padding: 12px 0;
    }
    .l-far { font-size: 21px; font-weight: 600; color: rgba(255,255,255,0.18); line-height: 1.3; transition: opacity 0.35s; }
    .l-near { font-size: 25px; font-weight: 600; color: rgba(255,255,255,0.38); line-height: 1.3; transition: opacity 0.35s; }
    .l-active-wrap { padding: 6px 0; }
    .l-main { font-size: 40px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.2; color: #fff; }
    .word {
      display: inline-block; margin-right: 0.26em;
      transition: transform 140ms cubic-bezier(0.22,1,0.36,1), color 120ms linear, text-shadow 140ms linear;
      color: rgba(255,255,255,0.34);
    }
    .word.done { color: #ffffff; text-shadow: 0 3px 16px rgba(0,0,0,0.75); }
    .word.singing {
      color: #ffffff;
      transform: translateY(-2.5px) scale(1.03);
      text-shadow: 0 0 22px var(--c0), 0 3px 16px rgba(0,0,0,0.85);
    }
    .l-rom { font-size: 20px; font-weight: 600; color: var(--rom); margin-top: 8px; line-height: 1.35; }
    .l-tr { font-size: 19px; font-weight: 500; color: var(--tr); margin-top: 4px; line-height: 1.35; }

    .toast {
      position: fixed; bottom: 26px; left: 50%; transform: translateX(-50%); z-index: 50;
      padding: 8px 18px; border-radius: 999px; background: rgba(10,10,16,0.82);
      border: 1px solid rgba(255,255,255,0.16); font-size: 13px; font-weight: 600; color: rgba(255,255,255,0.88);
      opacity: 0; transition: opacity 0.4s ease; pointer-events: none;
    }
    .toast.show { opacity: 1; }
  </style>
</head>
<body>
  <canvas id="glowCanvas"></canvas>
  <img id="bg" class="backdrop" alt="" />
  <div class="scrim"></div>

  <div class="top-bar">
    <div class="clock" id="clock"></div>
    <div class="pills">
      <div class="badge" id="glowBadge">Glow</div>
      <div class="badge" id="sourceBadge">Aura TV</div>
    </div>
  </div>

  <div class="stage">
    <div class="left">
      <div class="art-wrap" id="artWrap">
        <img id="cover" alt="" />
        <div class="vinyl-hole"></div>
      </div>
      <div class="title" id="title">Waiting for music…</div>
      <div class="artist" id="artist">Play Spotify, YouTube or Apple Music</div>
      <div class="bar-wrap">
        <div class="bar-track"><div class="bar-fill" id="barFill"></div></div>
        <div class="times"><span id="tCur">0:00</span><span id="tDur">0:00</span></div>
      </div>
    </div>

    <div class="right">
      <div class="l-far" id="lPrev2"></div>
      <div class="l-near" id="lPrev1"></div>
      <div class="l-active-wrap">
        <div class="l-main" id="lMain">♪ Aura TV Ready</div>
        <div class="l-rom" id="lRom"></div>
        <div class="l-tr" id="lTr"></div>
      </div>
      <div class="l-near" id="lNext1"></div>
      <div class="l-far" id="lNext2"></div>
    </div>
  </div>

  <div class="toast" id="toast">TV Remote: OK Play/Pause · ◀ ▶ Skip · ▲ ▼ Cinema View</div>

  <script>
    const FONT_MAP = {
      'sf-pro': "'Plus Jakarta Sans', -apple-system, sans-serif",
      'inter-display': "'Plus Jakarta Sans', sans-serif",
      'editorial-serif': "'Instrument Serif', Georgia, serif",
      'minimal-mono': "'JetBrains Mono', monospace",
      'soft-rounded': "'Plus Jakarta Sans', sans-serif",
      'poster-bold': "'Syne', sans-serif"
    };

    function fmt(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    function updateClock() { document.getElementById('clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
    setInterval(updateClock, 1000); updateClock();

    let toastTimer = null;
    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.remove('show'), 3600);
    }
    showToast('TV Remote: OK Play/Pause · ◀ ▶ Skip · ▲ ▼ Cinema Lyrics');

    let latest = null;
    let lastActiveKey = '';
    let smoothMs = 0;
    let lastTrackId = '';
    let lastFrame = performance.now();

    async function act(type) {
      try { await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type }) }); } catch {}
    }

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'MediaPlayPause') { act('playPause'); showToast('Play / Pause'); }
      else if (e.key === 'ArrowRight' || e.key === 'MediaTrackNext') { act('next'); showToast('Next Track'); }
      else if (e.key === 'ArrowLeft' || e.key === 'MediaTrackPrevious') { act('previous'); showToast('Previous Track'); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        document.body.classList.toggle('cinema-mode');
        showToast(document.body.classList.contains('cinema-mode') ? 'Cinema Lyrics Mode' : 'Full Living-Room Stage');
      }
    });

    // --- Real-Time Canvas Animated Edge Glow (Mirrors Laptop's Glow Style, Opacity, Thickness & Colors!) ---
    const canvas = document.getElementById('glowCanvas');
    const ctx = canvas.getContext('2d');
    function resizeCanvas() { canvas.width = Math.floor(window.innerWidth * 0.5); canvas.height = Math.floor(window.innerHeight * 0.5); }
    resizeCanvas(); window.addEventListener('resize', resizeCanvas);

    let glowTime = 0;
    function drawGlow(dt) {
      const W = canvas.width, H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      const s = latest && latest.settings ? latest.settings.glow : null;
      if (s && s.enabled === false) return;

      const t = latest ? latest.track : null;
      const a = latest ? latest.audio : null;
      const pal = (s && s.colorMode === 'custom' && s.customColors) ? s.customColors : ((t && t.palette) || ['#38BDF8', '#818CF8', '#C084FC', '#F472B6']);
      const style = (s && s.style) || 'apple-ambient';
      const opacity = Math.min(0.85, (s && s.opacity != null ? s.opacity : 0.72) * 0.78);
      const speed = (s && s.speed) || 1.0;
      const bass = (a && t && t.isPlaying) ? (a.bass || 0) : 0.1;
      const thick = Math.max(18, Math.min(72, ((s && s.thickness) || 44) * 0.58 * (1 + bass * 0.45)));

      glowTime += dt * speed;
      ctx.save();
      ctx.globalAlpha = opacity;

      // Helper to draw soft inward gradient on all 4 edges
      const drawBezel = (cTop, cRight, cBottom, cLeft, widthPx) => {
        let g = ctx.createLinearGradient(0, 0, 0, widthPx);
        g.addColorStop(0, cTop); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, widthPx);

        g = ctx.createLinearGradient(0, H, 0, H - widthPx);
        g.addColorStop(0, cBottom); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, H - widthPx, W, widthPx);

        g = ctx.createLinearGradient(0, 0, widthPx, 0);
        g.addColorStop(0, cLeft); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, widthPx, H);

        g = ctx.createLinearGradient(W, 0, W - widthPx, 0);
        g.addColorStop(0, cRight); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(W - widthPx, 0, widthPx, H);
      };

      if (style === 'orbital-comet' || style === 'radar-sweep' || style === 'jarvis-hud' || style === 'jarvis-adaptive') {
        // Soft ambient base + twin high-speed rotating glowing comets around the TV perimeter!
        drawBezel(pal[0], pal[1], pal[2] || pal[0], pal[3] || pal[1], thick * 0.55);
        const perim = 2 * (W + H);
        const pointAt = (u) => {
          const d = ((u % 1) + 1) % 1 * perim;
          if (d < W) return [d, 0];
          if (d < W + H) return [W, d - W];
          if (d < 2 * W + H) return [W - (d - W - H), H];
          return [0, H - (d - 2 * W - H)];
        };
        const heads = style === 'radar-sweep' ? [0] : [0, 0.5];
        heads.forEach((off, hi) => {
          const baseU = glowTime * 0.22 + off;
          for (let step = 0; step < 18; step++) {
            const u = baseU - step * 0.008;
            const [px, py] = pointAt(u);
            const rad = (thick * 1.45) * (1 - step / 22);
            const rg = ctx.createRadialGradient(px, py, 0, px, py, rad);
            const col = hi === 0 ? pal[0] : pal[1];
            rg.addColorStop(0, step < 3 ? '#ffffff' : col);
            rg.addColorStop(0.45, col);
            rg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = opacity * (1 - step / 18) * 0.65;
            ctx.fillStyle = rg;
            ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
          }
        });
      } else if (style === 'plasma-flame') {
        // Seamless pulsing plasma tongues along all 4 bezels
        const pulse = 0.85 + 0.3 * Math.sin(glowTime * 2.8);
        drawBezel(pal[0], pal[1], pal[0], pal[1], thick * pulse);
        for (let i = 0; i < 8; i++) {
          const phase = (i / 8) * Math.PI * 2 + glowTime * 1.4;
          const x = (0.5 + 0.48 * Math.cos(phase)) * W;
          const y = i % 2 === 0 ? 0 : H;
          const rad = thick * (1.3 + 0.4 * Math.sin(glowTime * 3.5 + i));
          const rg = ctx.createRadialGradient(x, y, 0, x, y, rad);
          rg.addColorStop(0, pal[i % 2]);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = opacity * 0.45;
          ctx.fillStyle = rg;
          ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        }
      } else {
        // Flowing Apple Ambient / Aurora / Neon / Vinyl multi-color breathing bezel
        const idx = Math.floor(glowTime * 0.4) % pal.length;
        drawBezel(pal[idx % pal.length], pal[(idx + 1) % pal.length], pal[(idx + 2) % pal.length], pal[(idx + 3) % pal.length], thick);
      }
      ctx.restore();
    }

    async function poll() {
      try {
        latest = await (await fetch('/api/state')).json();
        const t = latest.track;
        const s = latest.settings;
        if (s && s.lyrics) {
          document.documentElement.style.setProperty('--rom', s.lyrics.romanizedColor || '#38BDF8');
          document.documentElement.style.setProperty('--tr', s.lyrics.translationColor || '#FDE68A');
          document.documentElement.style.setProperty('--font', FONT_MAP[s.lyrics.fontFamily] || FONT_MAP['sf-pro']);
        }
        if (s && s.glow) {
          document.getElementById('glowBadge').textContent = (s.glow.style || 'ambient').replace(/-/g, ' ');
        }
        if (!t) return;
        document.getElementById('title').textContent = t.title;
        document.getElementById('artist').textContent = t.artist;
        document.getElementById('sourceBadge').textContent = (t.sourceApp || 'Live') + (t.isPlaying ? ' · Playing' : ' · Paused');

        const useVinyl = !(s && s.standby && s.standby.vinylSpin === false);
        document.getElementById('artWrap').className = 'art-wrap' + (useVinyl ? ' vinyl' : '') + (t.isPlaying ? ' spinning' : '');

        if (t.coverDataUrl) {
          if (document.getElementById('cover').src !== t.coverDataUrl) {
            document.getElementById('cover').src = t.coverDataUrl;
            document.getElementById('bg').src = t.coverDataUrl;
          }
        }
        const pal = (s && s.glow && s.glow.colorMode === 'custom' && s.glow.customColors) ? s.glow.customColors : (t.palette || ['#38BDF8', '#818CF8', '#C084FC']);
        document.documentElement.style.setProperty('--c0', pal[0]);
        document.documentElement.style.setProperty('--c1', pal[1]);
        document.documentElement.style.setProperty('--c2', pal[2] || pal[0]);
        if (latest.audio && t.isPlaying) {
          const sc = 1 + (latest.audio.bass || 0) * 0.035;
          document.getElementById('artWrap').style.transform = 'scale(' + sc.toFixed(3) + ')';
        }
      } catch {}
    }

    function renderFrame(now) {
      const dt = Math.min(0.08, Math.max(0, (now - lastFrame) / 1000));
      lastFrame = now;
      drawGlow(dt);

      if (latest && latest.track) {
        const t = latest.track;
        const s = latest.settings;
        const off = (s && s.lyrics && s.lyrics.perSongOffsets && s.lyrics.perSongOffsets[t.id] != null)
          ? s.lyrics.perSongOffsets[t.id]
          : ((s && s.lyrics && s.lyrics.offsetMs) || 0);
        const targetMs = (t.isPlaying ? t.positionMs + (Date.now() - t.lastUpdatedAt) : t.positionMs) + off;

        if (t.id !== lastTrackId || !t.isPlaying) {
          lastTrackId = t.id;
          smoothMs = targetMs;
        } else {
          smoothMs += dt * 1000;
          const err = targetMs - smoothMs;
          smoothMs = Math.abs(err) > 450 ? targetMs : smoothMs + err * 0.18;
        }

        document.getElementById('tCur').textContent = fmt(smoothMs);
        document.getElementById('tDur').textContent = fmt(t.durationMs || 0);
        const pct = t.durationMs > 0 ? Math.min(100, (smoothMs / t.durationMs) * 100) : 0;
        document.getElementById('barFill').style.width = pct.toFixed(1) + '%';

        const lines = (latest.lyrics && latest.lyrics.lines) || [];
        let idx = -1;
        for (let i = 0; i < lines.length; i++) { if (smoothMs >= lines[i].startMs) idx = i; else break; }

        const p2 = idx > 1 ? lines[idx - 2] : null;
        const p1 = idx > 0 ? lines[idx - 1] : null;
        const cur = idx >= 0 ? lines[idx] : null;
        const n1 = idx >= 0 && idx < lines.length - 1 ? lines[idx + 1] : (idx === -1 ? lines[0] : null);
        const n2 = idx >= 0 && idx < lines.length - 2 ? lines[idx + 2] : (idx === -1 ? lines[1] : null);

        document.getElementById('lPrev2').textContent = p2 ? p2.text : '';
        document.getElementById('lPrev1').textContent = p1 ? p1.text : '';
        document.getElementById('lNext1').textContent = n1 ? n1.text : '';
        document.getElementById('lNext2').textContent = n2 ? n2.text : '';

        const mainEl = document.getElementById('lMain');
        const activeKey = cur ? (t.id + '::' + cur.startMs) : 'idle';
        if (activeKey !== lastActiveKey) {
          lastActiveKey = activeKey;
          if (!cur) {
            mainEl.textContent = '♪';
          } else if (cur.words && cur.words.length > 0) {
            mainEl.innerHTML = cur.words.map((w, wi) => '<span class="word" data-i="' + wi + '">' + w.text.replace(/</g, '&lt;') + '</span>').join('');
          } else {
            mainEl.textContent = cur.text;
          }
          const showRom = !(s && s.lyrics && s.lyrics.showRomanized === false);
          const showTr = Boolean(s && s.lyrics && s.lyrics.showTranslation);
          document.getElementById('lRom').textContent = showRom && cur && cur.romanized ? cur.romanized : '';
          document.getElementById('lTr').textContent = showTr && cur && cur.translation ? cur.translation : '';
        }

        // Update word-by-word highlight classes at 60 FPS!
        if (cur && cur.words && cur.words.length > 0) {
          const spans = mainEl.children;
          for (let wi = 0; wi < cur.words.length && wi < spans.length; wi++) {
            const w = cur.words[wi];
            const cls = smoothMs >= w.endMs ? 'word done' : (smoothMs >= w.startMs ? 'word singing' : 'word');
            if (spans[wi].className !== cls) spans[wi].className = cls;
          }
        }
      }
      requestAnimationFrame(renderFrame);
    }
    setInterval(poll, 350); poll(); requestAnimationFrame(renderFrame);
  </script>
</body>
</html>`

export function getLanIp(): string {
  const nets = os.networkInterfaces()
  for (const name of Object.keys(nets)) {
    for (const iface of nets[name] ?? []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address
      }
    }
  }
  return '127.0.0.1'
}

export interface RemoteActionHandlers {
  onMedia: (cmd: MediaCommand) => void
  onToggleGlow: () => void
  onToggleLyrics: () => void
  onToggleStandby: () => void
  onApplyPreset: (presetId: string) => void
}

/**
 * Unified local HTTP server powering BOTH:
 * - OBS Studio transparent Browser Source (/obs)
 * - Phone QR Wi-Fi Remote Control Web App (/remote)
 */
export class ObsServer {
  private server: http.Server | null = null
  private currentPort = 0
  private getState: () => {
    track: TrackInfo | null
    lyrics: LyricsPayload | null
    audio: AudioMetrics | null
    settings: AuraSettings
  }
  private actions: RemoteActionHandlers

  constructor(
    getState: () => {
      track: TrackInfo | null
      lyrics: LyricsPayload | null
      audio: AudioMetrics | null
      settings: AuraSettings
    },
    actions: RemoteActionHandlers
  ) {
    this.getState = getState
    this.actions = actions
  }

  public sync(enabled: boolean, port: number): void {
    const safePort = Math.max(1024, Math.min(65535, Math.round(port || 3847)))
    if (!enabled) {
      this.stop()
      return
    }
    if (this.server && this.currentPort === safePort) return
    this.stop()

    this.server = http.createServer((req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
      if (req.method === 'OPTIONS') {
        res.writeHead(204)
        res.end()
        return
      }

      if (req.url === '/api/ping') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ app: 'aura', version: '4.0.0', ip: getLanIp(), port: safePort }))
        return
      }

      if (req.url === '/api/state') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(this.getState()))
        return
      }

      if (req.url === '/api/action' && req.method === 'POST') {
        let body = ''
        req.on('data', (chunk) => {
          body += chunk
        })
        req.on('end', () => {
          try {
            const { type, value } = JSON.parse(body) as { type: string; value?: string }
            if (type === 'playPause' || type === 'next' || type === 'previous') {
              this.actions.onMedia(type)
            } else if (type === 'toggleGlow') {
              this.actions.onToggleGlow()
            } else if (type === 'toggleLyrics') {
              this.actions.onToggleLyrics()
            } else if (type === 'toggleStandby') {
              this.actions.onToggleStandby()
            } else if (type === 'preset' && value) {
              this.actions.onApplyPreset(value)
            }
          } catch {
            // Ignore malformed body
          }
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end('{"ok":true}')
        })
        return
      }

      if (req.url?.startsWith('/tv')) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(TV_HTML)
        return
      }

      if (req.url?.startsWith('/remote')) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(REMOTE_HTML)
        return
      }

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(OBS_HTML)
    })

    this.server.on('error', (err) => {
      console.warn('[LocalServer] Could not bind port:', err.message)
    })

    // Bind 0.0.0.0 so phones on the same Wi-Fi can open /remote
    this.server.listen(safePort, '0.0.0.0', () => {
      this.currentPort = safePort
    })
  }

  public stop(): void {
    if (this.server) {
      try {
        this.server.close()
      } catch {
        // Ignore
      }
      this.server = null
      this.currentPort = 0
    }
  }
}
