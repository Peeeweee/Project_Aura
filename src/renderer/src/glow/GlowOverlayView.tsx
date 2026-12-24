import React, { useEffect, useRef } from 'react'
import { GlowAnimationMode, GlowLayout, GlowStyle } from '@shared/types'
import { useActivePalette, useAuraAudio, useAuraSettings, useAuraTrack } from '../shared/useAuraState'

const VERTEX_SHADER = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

/**
 * Aura v2.1 — Multi-Layout, Multi-Animation GPU Lighting Engine
 * Layouts: 0 Full Border | 1 Top & Bottom | 2 Bottom Horizon | 3 Side Pillars | 4 Corner Orbs | 5 Notch Hug
 * Styles:  0 Apple Ambient | 1 Aurora | 2 Neon Pulse | 3 Minimal | 4 Spectrum Edge | 5 Prism | 6 Vinyl Warmth | 7 Drop Pulse
 * Gradients: 1 Color | 2 Colors (weighted by primaryRatio) | 4 Colors
 */
const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_thickness;
uniform float u_softness;
uniform float u_opacity;
uniform float u_intensity;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_drop;
uniform float u_bars[24];
uniform int u_style;
uniform int u_layout;
uniform int u_gradCount;
uniform float u_primaryRatio;
uniform vec3 u_c0;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;

float roundedBoxSDF(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec3 samplePalette(float t) {
  float p = fract(t);
  if (u_gradCount == 1) {
    return u_c0;
  }
  if (u_gradCount == 2) {
    // Weighted 2-color smooth blend (like Lumn's Primary/Secondary %)
    float split = clamp(u_primaryRatio, 0.15, 0.85);
    float blend = smoothstep(split - 0.18, split + 0.18, abs(p * 2.0 - 1.0));
    return mix(u_c0, u_c1, blend);
  }
  float x = p * 4.0;
  float idx = floor(x);
  float f = smoothstep(0.0, 1.0, fract(x));
  if (idx < 0.5) return mix(u_c0, u_c1, f);
  if (idx < 1.5) return mix(u_c1, u_c2, f);
  if (idx < 2.5) return mix(u_c2, u_c3, f);
  return mix(u_c3, u_c0, f);
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

float computeLayoutDistance(vec2 px, vec2 res, vec2 centered, vec2 halfRes) {
  if (u_layout == 1) {
    // Top & Bottom Cinema edges only
    return min(px.y, res.y - px.y);
  }
  if (u_layout == 2) {
    // Bottom Horizon rising upward from bottom bezel
    return px.y;
  }
  if (u_layout == 3) {
    // Side Pillars (Left & Right bezels only)
    return min(px.x, res.x - px.x);
  }
  if (u_layout == 4) {
    // Corner Orbs (4 ambient spotlights in the monitor corners)
    float dBL = length(px);
    float dBR = length(px - vec2(res.x, 0.0));
    float dTL = length(px - vec2(0.0, res.y));
    float dTR = length(px - res);
    return min(min(dBL, dBR), min(dTL, dTR)) * 0.55;
  }
  if (u_layout == 5) {
    // Notch Hug (wraps top-center around the Dynamic Island / MacBook notch)
    vec2 notchCenter = vec2(res.x * 0.5, res.y - 20.0);
    vec2 q = abs(px - notchCenter) - vec2(150.0, 16.0);
    return max(0.0, length(max(q, 0.0)));
  }
  // 0: Full Border (all 4 edges)
  return max(0.0, -roundedBoxSDF(centered, halfRes, 18.0));
}

void main() {
  vec2 px = v_uv * u_resolution;
  vec2 halfRes = u_resolution * 0.5;
  vec2 centered = px - halfRes;

  float dist = computeLayoutDistance(px, u_resolution, centered, halfRes);
  float angle = atan(centered.y, centered.x);
  float perim = angle / 6.2831853 + 0.5;

  float organicWave = 0.0;
  float bassScale = 1.0 + u_bass * 0.55 * u_intensity + u_mid * 0.18 * u_intensity;
  float falloffPower = mix(1.8, 4.2, clamp(u_softness, 0.0, 1.0));

  if (u_style == 0) {
    organicWave = sin(angle * 2.0 + u_time * 0.55) * 0.16 + cos(angle * 3.0 - u_time * 0.42) * 0.11;
  } else if (u_style == 1) {
    organicWave = sin(angle * 4.0 + u_time * 1.05) * 0.24 + sin(angle * 7.0 - u_time * 0.72) * 0.14;
  } else if (u_style == 2) {
    organicWave = sin(angle * 3.0 + u_time * 1.4) * 0.14 + u_high * 0.18;
    bassScale = 1.0 + u_bass * 0.95 * u_intensity;
  } else if (u_style == 3) {
    organicWave = sin(angle * 2.0 + u_time * 0.35) * 0.08;
    bassScale = 0.8 + u_bass * 0.3 * u_intensity;
  } else if (u_style == 4) {
    organicWave = sin(angle * 2.0 + u_time * 0.6) * 0.1;
  } else if (u_style == 5) {
    organicWave = sin(angle * 5.0 + u_time * 0.95) * 0.18 + cos(angle * 3.0 + u_time * 0.6) * 0.1;
  } else if (u_style == 6) {
    organicWave = sin(angle * 2.0 + u_time * 0.32) * 0.12;
    bassScale = 0.9 + u_bass * 0.42 * u_intensity;
  } else {
    organicWave = sin(angle * 4.0 + u_time * (0.7 + u_drop * 1.6)) * (0.12 + u_drop * 0.22);
    bassScale = 0.75 + u_bass * 0.55 * u_intensity + u_drop * 1.15 * u_intensity;
  }

  // Spread scales cleanly with thickness & softness
  float spread = max(18.0, u_thickness * (1.1 + u_softness * 0.9) * bassScale * (1.0 + organicWave));
  float t = clamp(dist / spread, 0.0, 1.0);
  float glow = pow(1.0 - t, falloffPower);
  float wideBloom = pow(1.0 - clamp(dist / (spread * 1.85), 0.0, 1.0), 4.6) * (0.15 + u_softness * 0.35);

  float colorPhase = perim + u_time * 0.032 + sin(u_time * 0.25 + angle * 2.0) * 0.04;
  vec3 colA = samplePalette(colorPhase);
  vec3 colB = samplePalette(colorPhase + 0.28 + u_mid * 0.06);
  vec3 col = mix(colA, colB, (0.5 + 0.5 * sin(angle * 2.0 - u_time * 0.5)) * 0.4);

  if (u_style == 5) {
    vec3 prism = hsv2rgb(vec3(fract(perim * 2.0 + u_time * 0.08), 0.72, 0.96));
    col = mix(col, prism, 0.58);
  } else if (u_style == 6) {
    vec3 amber = vec3(0.98, 0.64, 0.24);
    col = mix(col, amber, 0.45);
  }

  float combined = (glow * 0.82 + wideBloom) * u_opacity * (0.72 + u_bass * 0.28 * u_intensity);

  // Spectrum Edge: add crisp luminous bottom-bezel FFT bars
  if (u_style == 4) {
    float symX = abs(v_uv.x - 0.5) * 2.0;
    int idx = clamp(int(symX * 23.0), 0, 23);
    float barEnergy = u_bars[idx];
    float barHeightPx = 10.0 + barEnergy * u_thickness * 2.4 * u_intensity;
    float bottomDist = px.y;
    if (bottomDist < barHeightPx) {
      float barPos = fract(v_uv.x * 48.0);
      float barMask = smoothstep(0.12, 0.25, barPos) * (1.0 - smoothstep(0.75, 0.88, barPos));
      float vertFade = pow(1.0 - clamp(bottomDist / barHeightPx, 0.0, 1.0), 1.4);
      float barAlpha = barMask * vertFade * (0.35 + barEnergy * 0.65) * u_opacity;
      combined = max(combined, barAlpha);
      col = mix(col, samplePalette(symX * 0.8 + u_time * 0.05) * 1.2, barAlpha);
    }
  }

  // --- 6 MOVING / KINETIC LIGHTING SHADERS ---
  if (u_style == 8) {
    // Orbital Comet: twin high-speed LED comets with glowing trails racing around the monitor!
    float head1 = fract(u_time * 0.26);
    float head2 = fract(u_time * 0.26 + 0.5);
    float d1 = fract(head1 - perim);
    float d2 = fract(head2 - perim);
    float tail1 = exp(-d1 * 7.5) * smoothstep(0.0, 0.015, d1 + 0.01);
    float tail2 = exp(-d2 * 7.5) * smoothstep(0.0, 0.015, d2 + 0.01);
    float comet = clamp(tail1 + tail2, 0.0, 1.2);
    float band = pow(1.0 - clamp(dist / (u_thickness * (1.1 + u_bass * 0.7)), 0.0, 1.0), 2.4);
    float coreLine = exp(-dist / (6.0 + u_bass * 8.0));
    combined = (band * (0.12 + comet * 0.95) + coreLine * comet * 0.85) * u_opacity;
    col = mix(samplePalette(perim + u_time * 0.1), vec3(1.0), clamp(comet * coreLine * 0.7, 0.0, 0.8));
  } else if (u_style == 9) {
    // J.A.R.V.I.S. Iron Man Holographic HUD: cyan/gold segmented perimeter ticks, scanner & corner brackets!
    vec3 jarvisCyan = mix(vec3(0.0, 0.85, 1.0), u_c0, 0.28);
    vec3 jarvisGold = vec3(1.0, 0.72, 0.18);
    float tickWave = step(0.32, fract(perim * 72.0 + u_time * 0.06));
    float innerRing = exp(-abs(dist - 10.0) / 2.2) * tickWave;
    float outerRing = exp(-abs(dist - 22.0) / 1.8) * step(0.55, fract(perim * 36.0 - u_time * 0.12));
    // Rotating holographic radar sweep
    float sweepD = fract(u_time * 0.32 - perim);
    float sweep = exp(-sweepD * 9.0) * exp(-dist / (u_thickness * 1.4));
    // Crisp Stark corner brackets
    vec2 cornerD = min(px, u_resolution - px);
    float inCorner = step(min(cornerD.x, cornerD.y), 9.0) * step(max(cornerD.x, cornerD.y), 68.0 + u_bass * 24.0);
    float hud = clamp(innerRing * 0.85 + outerRing * 0.65 + sweep * 1.1 + inCorner * 0.9, 0.0, 1.0);
    float halo = exp(-dist / (u_thickness * 0.85)) * (0.18 + u_bass * 0.25);
    combined = clamp((hud + halo) * u_opacity, 0.0, 0.95);
    col = mix(jarvisCyan, jarvisGold, clamp(inCorner * 0.7 + sweep * 0.45 + u_drop * 0.5, 0.0, 1.0));
  } else if (u_style == 10) {
    // Cyber Scanner: Knight-Rider dual laser beams bouncing back & forth along all bezels!
    float scanX = 0.5 + 0.46 * sin(u_time * 1.85);
    float scanY = 0.5 + 0.46 * cos(u_time * 1.45);
    float bx = exp(-abs(v_uv.x - scanX) * 14.0) * exp(-min(px.y, u_resolution.y - px.y) / (u_thickness * (1.1 + u_bass * 0.8)));
    float by = exp(-abs(v_uv.y - scanY) * 10.0) * exp(-min(px.x, u_resolution.x - px.x) / (u_thickness * (1.1 + u_bass * 0.8)));
    float laser = clamp(bx + by, 0.0, 1.2);
    combined = clamp((laser * 0.95 + glow * 0.18) * u_opacity, 0.0, 0.95);
    col = mix(col, vec3(1.0), clamp(laser * 0.45, 0.0, 0.6));
  } else if (u_style == 11) {
    // LED Marquee: individual chasing addressable RGB pixel beads around the bezel!
    float ledCount = 96.0;
    float ledIdx = fract(perim * ledCount - u_time * 3.8);
    float bead = smoothstep(0.5, 0.08, abs(ledIdx - 0.5));
    // Exact integer multiple of 2*PI (TAU) guarantees a 100% seamless 360-degree loop
    float chasePulse = 0.45 + 0.55 * sin(perim * 6.2831853 * 4.0 - u_time * 4.5);
    float stripMask = exp(-dist / (14.0 + u_thickness * 0.55));
    float beadCore = exp(-dist / 7.5) * bead;
    combined = clamp((stripMask * 0.35 + beadCore * (0.65 + u_bass * 0.55)) * chasePulse * u_opacity, 0.0, 0.95);
    col = samplePalette(perim * 2.0 - u_time * 0.14);
  } else if (u_style == 12) {
    // Plasma Flame: seamless 360-degree looping tongues of glowing plasma (zero seam!)
    float ang = perim * 6.2831853;
    float n1 = sin(ang * 5.0 + u_time * 2.8) * 0.5 + 0.5;
    float n2 = cos(ang * 9.0 - u_time * 4.2 + dist * 0.04) * 0.5 + 0.5;
    float n3 = sin(ang * 13.0 + u_time * 1.9 - dist * 0.025) * 0.5 + 0.5;
    float flameReach = u_thickness * (0.88 + (n1 * 0.5 + n2 * 0.35 + n3 * 0.25) * (1.0 + u_bass * 1.1));
    float flame = pow(1.0 - clamp(dist / max(16.0, flameReach), 0.0, 1.0), 2.1);
    combined = clamp(flame * u_opacity, 0.0, 0.95);
    col = mix(u_c0, mix(u_c1, vec3(1.0, 0.95, 0.8), 0.35), pow(flame, 2.5));
  } else if (u_style == 13) {
    // Radar Sweep: cinematic 360-degree rotating spotlight beam with soft trailing decay!
    float sweep = fract(u_time * 0.22 - perim);
    float beam = exp(-sweep * 4.2);
    float rimFade = pow(1.0 - clamp(dist / (u_thickness * (1.4 + u_bass * 0.9)), 0.0, 1.0), 2.6);
    combined = clamp(rimFade * (0.1 + beam * 0.95) * u_opacity, 0.0, 0.94);
    col = mix(samplePalette(perim + u_time * 0.06), vec3(1.0), beam * rimFade * 0.35);
  } else if (u_style == 14) {
    // J.A.R.V.I.S. Adaptive: full holographic HUD 100% driven by live Album / Screen / Hybrid colors!
    float tickWave = step(0.32, fract(perim * 72.0 + u_time * 0.06));
    float innerRing = exp(-abs(dist - 10.0) / 2.2) * tickWave;
    float outerRing = exp(-abs(dist - 22.0) / 1.8) * step(0.55, fract(perim * 36.0 - u_time * 0.12));
    float sweep1 = exp(-fract(u_time * 0.32 - perim) * 8.5) * exp(-dist / (u_thickness * 1.45));
    float sweep2 = exp(-fract(u_time * 0.2 - perim + 0.5) * 10.0) * exp(-dist / (u_thickness * 1.1));
    vec2 cornerD = min(px, u_resolution - px);
    float inCorner = step(min(cornerD.x, cornerD.y), 9.0) * step(max(cornerD.x, cornerD.y), 70.0 + u_bass * 26.0);
    float hud = clamp(innerRing * 0.85 + outerRing * 0.65 + (sweep1 + sweep2 * 0.6) * 1.1 + inCorner * 0.95, 0.0, 1.0);
    float halo = exp(-dist / (u_thickness * 0.9)) * (0.2 + u_bass * 0.3);
    combined = clamp((hud + halo) * u_opacity, 0.0, 0.96);
    vec3 baseHud = samplePalette(perim + u_time * 0.04);
    vec3 bracketCol = mix(u_c1, u_c2, 0.45 + u_drop * 0.45);
    col = mix(baseHud, bracketCol, clamp(inCorner * 0.8 + sweep1 * 0.55, 0.0, 1.0));
    col = mix(col, vec3(1.0), clamp(innerRing * sweep1 * 0.55, 0.0, 0.6));
  }

  col *= 1.0 + u_bass * 0.24 * u_intensity + u_drop * 0.22;
  float alpha = clamp(combined, 0.0, 0.92);

  outColor = vec4(col * alpha, alpha);
}
`

function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16)
  if (Number.isNaN(num)) return [0.22, 0.74, 0.97]
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255]
}

function styleToIndex(style: GlowStyle): number {
  const map: Record<GlowStyle, number> = {
    'apple-ambient': 0,
    'aurora-flow': 1,
    'neon-pulse': 2,
    'minimal-whisper': 3,
    'spectrum-edge': 4,
    'prism-wave': 5,
    'vinyl-warmth': 6,
    'drop-pulse': 7,
    'orbital-comet': 8,
    'jarvis-hud': 9,
    'jarvis-adaptive': 14,
    'cyber-scanner': 10,
    'led-marquee': 11,
    'plasma-flame': 12,
    'radar-sweep': 13
  }
  return map[style] ?? 0
}

function layoutToIndex(layout: GlowLayout): number {
  const map: Record<GlowLayout, number> = {
    'full-border': 0,
    'top-bottom': 1,
    'bottom-horizon': 2,
    'side-pillars': 3,
    'corner-orbs': 4,
    'notch-hug': 5
  }
  return map[layout] ?? 0
}

export function GlowOverlayView(): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { settings } = useAuraSettings()
  const track = useAuraTrack()
  const audio = useAuraAudio()

  const settingsRef = useRef(settings)
  const audioRef = useRef(audio)
  const trackRef = useRef(track)
  const targetColorsRef = useRef<[number, number, number][]>([
    [0.22, 0.74, 0.97],
    [0.51, 0.55, 0.97],
    [0.75, 0.52, 0.99],
    [0.96, 0.45, 0.71]
  ])

  settingsRef.current = settings
  audioRef.current = audio
  trackRef.current = track

  const activePalette = useActivePalette(settings, track)
  targetColorsRef.current = activePalette.map(hexToRgbNorm)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      powerPreference: 'low-power'
    })
    if (!gl) return

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, src)
      gl.compileShader(sh)
      return sh
    }

    const program = gl.createProgram()!
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX_SHADER))
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER))
    gl.linkProgram(program)
    gl.useProgram(program)

    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1])
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW)

    const posLoc = gl.getAttribLocation(program, 'a_pos')
    gl.enableVertexAttribArray(posLoc)
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

    const locs = {
      res: gl.getUniformLocation(program, 'u_resolution'),
      time: gl.getUniformLocation(program, 'u_time'),
      thickness: gl.getUniformLocation(program, 'u_thickness'),
      softness: gl.getUniformLocation(program, 'u_softness'),
      opacity: gl.getUniformLocation(program, 'u_opacity'),
      intensity: gl.getUniformLocation(program, 'u_intensity'),
      bass: gl.getUniformLocation(program, 'u_bass'),
      mid: gl.getUniformLocation(program, 'u_mid'),
      high: gl.getUniformLocation(program, 'u_high'),
      drop: gl.getUniformLocation(program, 'u_drop'),
      bars: gl.getUniformLocation(program, 'u_bars'),
      style: gl.getUniformLocation(program, 'u_style'),
      layout: gl.getUniformLocation(program, 'u_layout'),
      gradCount: gl.getUniformLocation(program, 'u_gradCount'),
      primaryRatio: gl.getUniformLocation(program, 'u_primaryRatio'),
      c0: gl.getUniformLocation(program, 'u_c0'),
      c1: gl.getUniformLocation(program, 'u_c1'),
      c2: gl.getUniformLocation(program, 'u_c2'),
      c3: gl.getUniformLocation(program, 'u_c3')
    }

    const currentColors: [number, number, number][] = targetColorsRef.current.map((c) => [...c])
    const smoothBars = new Float32Array(24)
    let smoothBass = 0
    let smoothMid = 0
    let smoothHigh = 0
    let smoothDrop = 0
    let simTime = 0
    let lastTs = performance.now()
    let pausedSince = 0
    let lastEcoDraw = 0
    let lastIdleDraw = 0
    let rafId = 0

    const resize = () => {
      // 1x CSS resolution for soft ambient glow saves 2.25x GPU VRAM & shader load with zero visual loss
      const dpr = 1
      canvas.width = Math.floor(window.innerWidth * dpr)
      canvas.height = Math.floor(window.innerHeight * dpr)
      gl.viewport(0, 0, canvas.width, canvas.height)
    }
    resize()
    window.addEventListener('resize', resize)

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000)
      lastTs = now

      const allSettings = settingsRef.current
      const s = allSettings.glow
      const a = audioRef.current
      const isPlaying = Boolean(trackRef.current?.isPlaying)
      const animMode: GlowAnimationMode = s.animationMode ?? 'music-sync'

      // Laptop Eco Mode: cap to ~30 FPS to cut GPU & battery usage in half
      if (allSettings.general.ecoMode && now - lastEcoDraw < 33) {
        rafId = requestAnimationFrame(render)
        return
      }
      lastEcoDraw = now

      // Zero-Power Idle: throttle to 2 FPS when paused > 10s (unless user chose static/default ambient)
      if (allSettings.general.zeroPowerIdle && !isPlaying && animMode === 'music-sync') {
        if (pausedSince === 0) pausedSince = now
        if (now - pausedSince > 10000) {
          if (now - lastIdleDraw < 500) {
            rafId = requestAnimationFrame(render)
            return
          }
          lastIdleDraw = now
        }
      } else {
        pausedSince = 0
      }

      // Animation mode speed multiplier
      const speedMult =
        animMode === 'static' ? 0 : animMode === 'idle' ? 0.35 : animMode === 'default' ? 0.85 : 1.0
      simTime += dt * s.speed * speedMult

      const lerpRate = Math.min(1, dt * 2.0)
      for (let i = 0; i < 4; i++) {
        const tgt = targetColorsRef.current[i]
        currentColors[i][0] += (tgt[0] - currentColors[i][0]) * lerpRate
        currentColors[i][1] += (tgt[1] - currentColors[i][1]) * lerpRate
        currentColors[i][2] += (tgt[2] - currentColors[i][2]) * lerpRate
      }

      const reactive = animMode === 'music-sync' && s.beatReactive
      const targetBass = reactive ? a.bass : animMode === 'static' ? 0 : 0.12
      const targetMid = reactive ? a.mid : animMode === 'static' ? 0 : 0.06
      const targetHigh = reactive ? a.high : 0
      const targetDrop = reactive && a.drop ? 1.0 : 0.0

      smoothBass += (targetBass - smoothBass) * Math.min(1, dt * 10)
      smoothMid += (targetMid - smoothMid) * Math.min(1, dt * 8)
      smoothHigh += (targetHigh - smoothHigh) * Math.min(1, dt * 8)
      smoothDrop += (targetDrop - smoothDrop) * Math.min(1, dt * (targetDrop > smoothDrop ? 12 : 2.5))

      for (let i = 0; i < 24; i++) {
        const tgtBar = reactive ? a.bars[i] ?? 0 : 0.08
        smoothBars[i] += (tgtBar - smoothBars[i]) * Math.min(1, dt * 14)
      }

      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      const dpr = 1
      const isNightDim = Boolean(
        (window as unknown as { __AURA_NIGHT_MODE__?: boolean }).__AURA_NIGHT_MODE__
      )
      const nightMult = isNightDim ? (allSettings.atmosphere?.nightDimFactor ?? 0.55) : 1.0
      gl.uniform2f(locs.res, canvas.width, canvas.height)
      gl.uniform1f(locs.time, simTime)
      gl.uniform1f(locs.thickness, s.thickness * dpr)
      gl.uniform1f(locs.softness, s.glowSoftness ?? 0.72)
      gl.uniform1f(locs.opacity, s.opacity * nightMult)
      gl.uniform1f(locs.intensity, s.intensity)
      gl.uniform1f(locs.bass, smoothBass)
      gl.uniform1f(locs.mid, smoothMid)
      gl.uniform1f(locs.high, smoothHigh)
      gl.uniform1f(locs.drop, smoothDrop)
      gl.uniform1fv(locs.bars, smoothBars)
      const effectiveStyle: GlowStyle =
        allSettings.general.autoVibeDj && a.mood
          ? a.mood === 'chill'
            ? 'vinyl-warmth'
            : a.mood === 'hype'
              ? 'spectrum-edge'
              : 'apple-ambient'
          : s.style
      gl.uniform1i(locs.style, styleToIndex(effectiveStyle))
      gl.uniform1i(locs.layout, layoutToIndex(s.layout ?? 'full-border'))
      gl.uniform1i(locs.gradCount, s.gradientCount ?? 4)
      gl.uniform1f(locs.primaryRatio, s.primaryRatio ?? 0.6)
      gl.uniform3fv(locs.c0, currentColors[0])
      gl.uniform3fv(locs.c1, currentColors[1])
      gl.uniform3fv(locs.c2, currentColors[2])
      gl.uniform3fv(locs.c3, currentColors[3])

      gl.drawArrays(gl.TRIANGLES, 0, 6)
      rafId = requestAnimationFrame(render)
    }

    rafId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      gl.deleteProgram(program)
      gl.deleteBuffer(buf)
    }
  }, [])

  return <canvas ref={canvasRef} className="w-full h-full block pointer-events-none" />
}
