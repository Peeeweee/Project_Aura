import { IslandTheme } from '@shared/types'

export interface IslandThemeMeta {
  id: IslandTheme
  name: string
  tagline: string
  previewBg: string
  previewBorder: string
  previewAccent: string
  isLight?: boolean
}

export const ISLAND_THEMES: IslandThemeMeta[] = [
  {
    id: 'liquid-glass',
    name: 'Liquid Glass',
    tagline: 'iOS 18 obsidian glass + specular rim',
    previewBg: 'linear-gradient(180deg, #1b1b24 0%, #07070b 100%)',
    previewBorder: 'rgba(255,255,255,0.22)',
    previewAccent: '#38BDF8'
  },
  {
    id: 'apple-midnight',
    name: 'Apple Midnight',
    tagline: 'Pure OLED pitch-black hardware pill',
    previewBg: '#000000',
    previewBorder: 'rgba(255,255,255,0.12)',
    previewAccent: '#FFFFFF'
  },
  {
    id: 'frosted-ice',
    name: 'Frosted Ice',
    tagline: 'Bright visionOS pearlescent light glass',
    previewBg: 'linear-gradient(180deg, rgba(248,250,255,0.92) 0%, rgba(226,232,245,0.88) 100%)',
    previewBorder: 'rgba(255,255,255,0.85)',
    previewAccent: '#0A84FF',
    isLight: true
  },
  {
    id: 'cyber-hud',
    name: 'J.A.R.V.I.S. HUD',
    tagline: 'Sci-fi chamfered telemetry & scanline',
    previewBg: 'linear-gradient(180deg, rgba(6,22,34,0.95) 0%, rgba(2,10,18,0.98) 100%)',
    previewBorder: 'rgba(56,189,248,0.55)',
    previewAccent: '#38BDF8'
  },
  {
    id: 'neon-prism',
    name: 'Neon Prism',
    tagline: 'Luminous multi-color neon halo ring',
    previewBg: 'linear-gradient(135deg, #120b24 0%, #090910 100%)',
    previewBorder: '#C084FC',
    previewAccent: '#F472B6'
  },
  {
    id: 'vinyl-lounge',
    name: 'Vinyl Lounge',
    tagline: 'Warm espresso hi-fi & brushed brass',
    previewBg: 'linear-gradient(180deg, #241913 0%, #110b08 100%)',
    previewBorder: 'rgba(245,194,107,0.45)',
    previewAccent: '#F5C26B'
  },
  {
    id: 'retro-winamp',
    name: 'Retro Hi-Fi',
    tagline: 'Classic metallic deck & phosphor LED',
    previewBg: 'linear-gradient(180deg, #252b33 0%, #11151b 100%)',
    previewBorder: 'rgba(148,163,184,0.45)',
    previewAccent: '#4ADE80'
  },
  {
    id: 'minimal-whisper',
    name: 'Minimal Whisper',
    tagline: 'Ultra-clean frameless floating smoke',
    previewBg: 'rgba(10,10,14,0.58)',
    previewBorder: 'rgba(255,255,255,0.08)',
    previewAccent: '#A1A1AA'
  },
  {
    id: 'aurora-silk',
    name: 'Aurora Silk',
    tagline: 'Vivid flowing album-color silk wash',
    previewBg: 'linear-gradient(135deg, #3b1d60 0%, #153459 55%, #0c1926 100%)',
    previewBorder: 'rgba(255,255,255,0.28)',
    previewAccent: '#818CF8'
  },
  {
    id: 'monochrome-ink',
    name: 'Editorial Ink',
    tagline: 'Swiss matte charcoal, ivory frame & serif',
    previewBg: 'linear-gradient(180deg, #161618 0%, #0e0e10 100%)',
    previewBorder: 'rgba(245,245,240,0.42)',
    previewAccent: '#F5F5F0'
  },
  {
    id: 'titanium-edge',
    name: 'Brushed Titanium',
    tagline: 'Machined Apple Titanium metallic sheen',
    previewBg: 'linear-gradient(180deg, #383633 0%, #1c1b19 52%, #100f0e 100%)',
    previewBorder: 'rgba(224,216,204,0.42)',
    previewAccent: '#E0D8CC'
  }
]

export interface IslandThemeComputed {
  isLight: boolean
  radiusClass: string
  compactRadiusClass: string
  fontClass: string
  titleFontStyle?: string
  showAlbumBackdrop: boolean
  albumBackdropOpacity: string
  showTopSpecular: boolean
  showHudGrid: boolean
  surfaceStyle: React.CSSProperties
  miniStyle: React.CSSProperties
  primaryTextClass: string
  secondaryTextClass: string
  dockBgClass: string
  buttonHoverClass: string
  playBtnClass: string
  progressTrackClass: string
  progressFillGradient: string
  accentDotColor: string
}

export function getIslandThemeStyles(
  theme: IslandTheme | undefined,
  palette: [string, string, string, string],
  expanded: boolean
): IslandThemeComputed {
  const t: IslandTheme = theme ?? 'liquid-glass'
  const c0 = palette[0]
  const c1 = palette[1]

  const baseDark = {
    isLight: false,
    radiusClass: 'rounded-[28px]',
    compactRadiusClass: 'rounded-full',
    fontClass: '',
    showAlbumBackdrop: true,
    albumBackdropOpacity: expanded ? 'opacity-[0.22]' : 'opacity-[0.18]',
    showTopSpecular: true,
    showHudGrid: false,
    primaryTextClass: 'text-white',
    secondaryTextClass: 'text-white/55',
    dockBgClass:
      'bg-white/[0.05] border border-white/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
    buttonHoverClass: 'hover:bg-white/[0.14] text-white/75 hover:text-white',
    playBtnClass: 'bg-white text-black',
    progressTrackClass: 'bg-white/[0.12]',
    progressFillGradient: `linear-gradient(90deg, ${c0}, ${c1})`,
    accentDotColor: c0
  }

  switch (t) {
    case 'apple-midnight':
      return {
        ...baseDark,
        showAlbumBackdrop: false,
        showTopSpecular: false,
        surfaceStyle: {
          background: '#000000',
          border: '1px solid rgba(255,255,255,0.12)',
          boxShadow: expanded
            ? '0 8px 18px rgba(0,0,0,0.34)'
            : '0 4px 10px rgba(0,0,0,0.28)'
        },
        miniStyle: {
          background: '#000000',
          border: '1px solid rgba(255,255,255,0.14)',
          boxShadow: '0 3px 8px rgba(0,0,0,0.28)'
        }
      }

    case 'frosted-ice':
      return {
        ...baseDark,
        isLight: true,
        albumBackdropOpacity: expanded ? 'opacity-[0.16]' : 'opacity-[0.14]',
        primaryTextClass: 'text-[#0B0C10]',
        secondaryTextClass: 'text-black/55',
        dockBgClass:
          'bg-black/[0.05] border border-black/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]',
        buttonHoverClass: 'hover:bg-black/[0.10] text-black/70 hover:text-black',
        playBtnClass: 'bg-[#0B0C10] text-white',
        progressTrackClass: 'bg-black/[0.12]',
        surfaceStyle: {
          background: expanded
            ? 'linear-gradient(175deg, rgba(252,253,255,0.93) 0%, rgba(232,237,248,0.92) 100%)'
            : 'linear-gradient(180deg, rgba(250,252,255,0.92) 0%, rgba(228,234,246,0.90) 100%)',
          border: '1px solid rgba(255,255,255,0.88)',
          boxShadow: expanded
            ? `0 8px 18px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,1)`
            : `0 4px 10px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,1)`
        },
        miniStyle: {
          background: 'linear-gradient(180deg, rgba(250,252,255,0.94) 0%, rgba(226,232,244,0.92) 100%)',
          border: '1px solid rgba(255,255,255,0.9)',
          boxShadow: `0 3px 8px rgba(0,0,0,0.16)`
        }
      }

    case 'cyber-hud':
      return {
        ...baseDark,
        radiusClass: 'rounded-[16px]',
        compactRadiusClass: 'rounded-[12px]',
        fontClass: 'font-mono',
        showAlbumBackdrop: false,
        showHudGrid: true,
        progressFillGradient: `linear-gradient(90deg, #00F0FF, ${c0})`,
        surfaceStyle: {
          background: 'linear-gradient(180deg, rgba(5,18,28,0.95) 0%, rgba(2,9,16,0.98) 100%)',
          border: `1px solid ${c0}88`,
          boxShadow: expanded
            ? `0 8px 18px rgba(0,0,0,0.34), 0 0 12px ${c0}33, inset 0 0 18px ${c0}18`
            : `0 4px 10px rgba(0,0,0,0.28), 0 0 8px ${c0}33, inset 0 0 12px ${c0}15`
        },
        miniStyle: {
          background: 'linear-gradient(180deg, rgba(5,18,28,0.96) 0%, rgba(2,9,16,0.98) 100%)',
          border: `1px solid ${c0}88`,
          boxShadow: `0 3px 8px rgba(0,0,0,0.28), 0 0 8px ${c0}33`
        }
      }

    case 'neon-prism':
      return {
        ...baseDark,
        albumBackdropOpacity: expanded ? 'opacity-[0.26]' : 'opacity-[0.22]',
        surfaceStyle: {
          background: `linear-gradient(#0b0b12, #07070c) padding-box, linear-gradient(125deg, ${c0}, ${c1}, #F472B6, ${c0}) border-box`,
          border: '1.5px solid transparent',
          boxShadow: expanded
            ? `0 8px 18px rgba(0,0,0,0.34), 0 0 14px ${c0}44`
            : `0 4px 10px rgba(0,0,0,0.28), 0 0 10px ${c0}44`
        },
        miniStyle: {
          background: `linear-gradient(#0b0b12, #07070c) padding-box, linear-gradient(125deg, ${c0}, ${c1}, #F472B6) border-box`,
          border: '1.5px solid transparent',
          boxShadow: `0 3px 8px rgba(0,0,0,0.28), 0 0 8px ${c0}44`
        }
      }

    case 'vinyl-lounge':
      return {
        ...baseDark,
        accentDotColor: '#F5C26B',
        progressFillGradient: 'linear-gradient(90deg, #D99B43, #F7D388)',
        surfaceStyle: {
          background: 'linear-gradient(175deg, rgba(36,24,18,0.95) 0%, rgba(16,10,7,0.98) 100%)',
          border: '1px solid rgba(245,194,107,0.34)',
          boxShadow: expanded
            ? '0 8px 18px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,224,166,0.24)'
            : '0 4px 10px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,224,166,0.22)'
        },
        miniStyle: {
          background: 'linear-gradient(180deg, rgba(36,24,18,0.96) 0%, rgba(16,10,7,0.98) 100%)',
          border: '1px solid rgba(245,194,107,0.4)',
          boxShadow: '0 3px 8px rgba(0,0,0,0.28)'
        }
      }

    case 'retro-winamp':
      return {
        ...baseDark,
        radiusClass: 'rounded-[14px]',
        compactRadiusClass: 'rounded-[10px]',
        fontClass: 'font-mono',
        showAlbumBackdrop: false,
        accentDotColor: '#4ADE80',
        progressFillGradient: 'linear-gradient(90deg, #22C55E, #A3E635)',
        surfaceStyle: {
          background: 'linear-gradient(180deg, #2b313a 0%, #191d24 46%, #0f1217 100%)',
          border: '1px solid rgba(186,198,214,0.34)',
          boxShadow: expanded
            ? '0 8px 18px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -1px 0 rgba(0,0,0,0.7)'
            : '0 4px 10px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.28)'
        },
        miniStyle: {
          background: 'linear-gradient(180deg, #2b313a 0%, #12151b 100%)',
          border: '1px solid rgba(186,198,214,0.38)',
          boxShadow: '0 3px 8px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.26)'
        }
      }

    case 'minimal-whisper':
      return {
        ...baseDark,
        showAlbumBackdrop: false,
        showTopSpecular: false,
        surfaceStyle: {
          background: expanded ? 'rgba(10,10,14,0.78)' : 'rgba(10,10,14,0.58)',
          border: '1px solid rgba(255,255,255,0.09)',
          boxShadow: expanded
            ? '0 6px 14px rgba(0,0,0,0.24)'
            : '0 3px 8px rgba(0,0,0,0.18)'
        },
        miniStyle: {
          background: 'rgba(10,10,14,0.62)',
          border: '1px solid rgba(255,255,255,0.10)',
          boxShadow: '0 2px 6px rgba(0,0,0,0.18)'
        }
      }

    case 'aurora-silk':
      return {
        ...baseDark,
        albumBackdropOpacity: expanded ? 'opacity-[0.34]' : 'opacity-[0.3]',
        surfaceStyle: {
          background: `linear-gradient(135deg, ${c0}99 0%, ${c1}77 48%, rgba(10,12,20,0.92) 100%)`,
          border: '1px solid rgba(255,255,255,0.26)',
          boxShadow: expanded
            ? `0 8px 18px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.35)`
            : `0 4px 10px rgba(0,0,0,0.26), inset 0 1px 0 rgba(255,255,255,0.3)`
        },
        miniStyle: {
          background: `linear-gradient(135deg, ${c0}aa 0%, ${c1}88 100%)`,
          border: '1px solid rgba(255,255,255,0.32)',
          boxShadow: `0 3px 8px rgba(0,0,0,0.26)`
        }
      }

    case 'monochrome-ink':
      return {
        ...baseDark,
        radiusClass: 'rounded-[20px]',
        titleFontStyle: "'Instrument Serif', Georgia, serif",
        showAlbumBackdrop: false,
        showTopSpecular: false,
        accentDotColor: '#F5F5F0',
        progressFillGradient: 'linear-gradient(90deg, #FFFFFF, #A1A1AA)',
        surfaceStyle: {
          background: 'linear-gradient(180deg, #171719 0%, #0d0d0f 100%)',
          border: '1px solid rgba(245,245,240,0.34)',
          boxShadow: expanded
            ? '0 8px 18px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.16)'
            : '0 4px 10px rgba(0,0,0,0.28)'
        },
        miniStyle: {
          background: '#141416',
          border: '1px solid rgba(245,245,240,0.38)',
          boxShadow: '0 3px 8px rgba(0,0,0,0.28)'
        }
      }

    case 'titanium-edge':
      return {
        ...baseDark,
        accentDotColor: '#E5DDD0',
        progressFillGradient: `linear-gradient(90deg, #E5DDD0, ${c0})`,
        surfaceStyle: {
          background:
            'linear-gradient(175deg, rgba(64,61,57,0.95) 0%, rgba(28,27,25,0.97) 52%, rgba(16,15,14,0.98) 100%)',
          border: '1px solid rgba(229,221,208,0.34)',
          boxShadow: expanded
            ? '0 8px 18px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,250,242,0.34), inset 0 -1px 0 rgba(0,0,0,0.55)'
            : '0 4px 10px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,250,242,0.32)'
        },
        miniStyle: {
          background: 'linear-gradient(180deg, rgba(64,61,57,0.96) 0%, rgba(20,19,18,0.98) 100%)',
          border: '1px solid rgba(229,221,208,0.38)',
          boxShadow: '0 3px 8px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,250,242,0.32)'
        }
      }

    case 'liquid-glass':
    default:
      return {
        ...baseDark,
        surfaceStyle: {
          background: expanded
            ? 'linear-gradient(175deg, rgba(22,22,29,0.94) 0%, rgba(9,9,13,0.97) 58%, rgba(6,6,9,0.98) 100%)'
            : 'linear-gradient(180deg, rgba(22,22,28,0.94) 0%, rgba(7,7,10,0.97) 100%)',
          border: expanded
            ? '1px solid rgba(255,255,255,0.16)'
            : '1px solid rgba(255,255,255,0.14)',
          boxShadow: expanded
            ? `0 8px 18px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(255,255,255,0.05)`
            : `0 4px 10px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(255,255,255,0.04)`
        },
        miniStyle: {
          background: 'linear-gradient(180deg, rgba(24,24,30,0.95) 0%, rgba(8,8,11,0.97) 100%)',
          border: `1px solid ${c0}45`,
          boxShadow: `0 3px 8px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.22)`
        }
      }
  }
}
