import { AuraSettings } from './types'

export interface AuraPreset {
  id: string
  name: string
  tagline: string
  swatch: [string, string, string]
  patch: {
    glow: Partial<AuraSettings['glow']>
    lyrics: Partial<AuraSettings['lyrics']>
    island: Partial<AuraSettings['island']>
  }
}

export const AURA_PRESETS: AuraPreset[] = [
  {
    id: 'apple-minimal',
    name: 'Apple Minimal',
    tagline: 'Silky liquid glow, SF Pro fluid lyrics & sleek Dynamic Island',
    swatch: ['#38BDF8', '#818CF8', '#E2E8F0'],
    patch: {
      glow: {
        enabled: true,
        style: 'apple-ambient',
        thickness: 48,
        opacity: 0.82,
        intensity: 1.05,
        speed: 0.9,
        colorMode: 'album'
      },
      lyrics: {
        enabled: true,
        style: 'apple-fluid',
        fontFamily: 'sf-pro',
        fontSize: 34,
        adaptiveScrim: true
      },
      island: { enabled: true, artworkMode: 'original', showCompactProgress: true }
    }
  },
  {
    id: 'late-night-lofi',
    name: 'Late Night Lo-Fi',
    tagline: 'Cozy analog amber warmth, vinyl disc & soft serif lyrics',
    swatch: ['#F59E0B', '#EA580C', '#FDE68A'],
    patch: {
      glow: {
        enabled: true,
        style: 'vinyl-warmth',
        thickness: 64,
        opacity: 0.72,
        intensity: 0.85,
        speed: 0.65,
        colorMode: 'album'
      },
      lyrics: {
        enabled: true,
        style: 'minimal-desktop',
        fontFamily: 'editorial-serif',
        fontSize: 30,
        adaptiveScrim: true
      },
      island: { enabled: true, artworkMode: 'vinyl', showCompactProgress: true }
    }
  },
  {
    id: 'concert-pulse',
    name: 'Concert Pulse',
    tagline: 'High-energy drop-reactive glow + live bottom spectrum bars',
    swatch: ['#FF3B8D', '#8B5CF6', '#06B6D4'],
    patch: {
      glow: {
        enabled: true,
        style: 'spectrum-edge',
        thickness: 76,
        opacity: 0.95,
        intensity: 1.65,
        speed: 1.4,
        beatReactive: true,
        colorMode: 'album'
      },
      lyrics: {
        enabled: true,
        style: 'editorial',
        fontFamily: 'poster-bold',
        fontSize: 38,
        adaptiveScrim: true
      },
      island: { enabled: true, artworkMode: 'mesh', showWaveform: true }
    }
  },
  {
    id: 'study-focus',
    name: 'Study Focus',
    tagline: 'Distraction-free whisper halo & compact glass karaoke pill',
    swatch: ['#34D399', '#2DD4BF', '#60A5FA'],
    patch: {
      glow: {
        enabled: true,
        style: 'minimal-whisper',
        thickness: 28,
        opacity: 0.52,
        intensity: 0.6,
        speed: 0.5,
        colorMode: 'album'
      },
      lyrics: {
        enabled: true,
        style: 'karaoke-pill',
        fontFamily: 'inter-display',
        fontSize: 22,
        adaptiveScrim: false
      },
      island: { enabled: true, artworkMode: 'original', showCompactProgress: true }
    }
  },
  {
    id: 'cinema-glow',
    name: 'Cinema Glow',
    tagline: 'Aurora ribbons with movie-style bottom subtitles',
    swatch: ['#6366F1', '#EC4899', '#14B8A6'],
    patch: {
      glow: {
        enabled: true,
        style: 'aurora-flow',
        thickness: 68,
        opacity: 0.85,
        intensity: 1.2,
        speed: 0.85,
        colorMode: 'album'
      },
      lyrics: {
        enabled: true,
        style: 'cinema-subtitle',
        fontFamily: 'sf-pro',
        fontSize: 26,
        adaptiveScrim: true
      },
      island: { enabled: true, artworkMode: 'original', showCompactProgress: true }
    }
  },
  {
    id: 'monochrome-editorial',
    name: 'Monochrome Editorial',
    tagline: 'Crisp silver-ice prism aura & monospace studio typography',
    swatch: ['#F8FAFC', '#94A3B8', '#93C5FD'],
    patch: {
      glow: {
        enabled: true,
        style: 'prism-wave',
        thickness: 44,
        opacity: 0.78,
        intensity: 1.0,
        speed: 0.75,
        colorMode: 'custom',
        customColors: ['#F8FAFC', '#93C5FD', '#C4B5FD', '#E2E8F0']
      },
      lyrics: {
        enabled: true,
        style: 'floating-card',
        fontFamily: 'minimal-mono',
        fontSize: 24,
        colorMode: 'white'
      },
      island: { enabled: true, artworkMode: 'microdots', showCompactProgress: true }
    }
  }
]
