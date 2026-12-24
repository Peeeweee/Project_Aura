import { nativeImage } from 'electron'

const FALLBACK_PALETTE: [string, string, string, string] = [
  '#38BDF8',
  '#818CF8',
  '#C084FC',
  '#F472B6'
]

// Rich violet-indigo-cyan-silver aura for pure black & white covers
const MONOCHROME_PALETTE: [string, string, string, string] = [
  '#818CF8',
  '#C084FC',
  '#38BDF8',
  '#E2E8F0'
]

function srgbToLinear(c: number): number {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

function linearToSrgb(v: number): number {
  const clamped = Math.max(0, Math.min(1, v))
  const s = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055
  return Math.round(Math.max(0, Math.min(255, s * 255)))
}

function rgbToOklch(r: number, g: number, b: number): [number, number, number] {
  const lr = srgbToLinear(r)
  const lg = srgbToLinear(g)
  const lb = srgbToLinear(b)

  const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
  const bVal = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_

  const C = Math.sqrt(a * a + bVal * bVal)
  const H = ((Math.atan2(bVal, a) * 180) / Math.PI + 360) % 360
  return [L, C, H]
}

function oklchToHex(L: number, C: number, H: number): string {
  const rad = (((H % 360) + 360) % 360) * (Math.PI / 180)
  const a = C * Math.cos(rad)
  const b = C * Math.sin(rad)

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b

  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_

  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const bVal = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s

  const toHex = (n: number) => linearToSrgb(n).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(bVal)}`.toUpperCase()
}

export function extractPaletteFromDataUrl(
  dataUrl: string | null
): [string, string, string, string] {
  if (!dataUrl) return FALLBACK_PALETTE
  try {
    const img = nativeImage.createFromDataURL(dataUrl)
    if (img.isEmpty()) return FALLBACK_PALETTE

    const small = img.resize({ width: 32, height: 32, quality: 'good' })
    const bitmap = small.toBitmap() // BGRA
    const totalPixels = bitmap.length / 4

    interface Bucket {
      count: number
      hSin: number
      hCos: number
      cSum: number
      lSum: number
    }

    const buckets = new Map<number, Bucket>()
    let colorfulPixels = 0

    for (let i = 0; i < bitmap.length; i += 4) {
      const b = bitmap[i]
      const g = bitmap[i + 1]
      const r = bitmap[i + 2]
      const a = bitmap[i + 3]
      if (a < 128) continue

      const [L, C, H] = rgbToOklch(r, g, b)
      if (L < 0.16 || L > 0.95 || C < 0.05) continue

      colorfulPixels++
      const sector = Math.floor(H / 20) % 18
      const rad = (H * Math.PI) / 180
      const existing = buckets.get(sector) ?? { count: 0, hSin: 0, hCos: 0, cSum: 0, lSum: 0 }
      existing.count += 1
      existing.hSin += Math.sin(rad)
      existing.hCos += Math.cos(rad)
      existing.cSum += C
      existing.lSum += L
      buckets.set(sector, existing)
    }

    // Only fall back to monochrome aura if < 1.5% of pixels have real color
    // (preserves bold red/violet/cyan accents on dark or minimalist album covers!)
    if (colorfulPixels < totalPixels * 0.015 || buckets.size === 0) {
      return MONOCHROME_PALETTE
    }

    const ranked = Array.from(buckets.values())
      .map((b) => {
        const avgC = b.cSum / b.count
        const avgL = b.lSum / b.count
        const avgH = ((Math.atan2(b.hSin, b.hCos) * 180) / Math.PI + 360) % 360
        // Strongly penalize muddy yellow/olive tones so violets, blues, reds & cyans shine
        const olivePenalty = avgH > 85 && avgH < 130 && avgL < 0.7 ? 0.35 : 1.0
        const score = b.count * (0.3 + avgC * 8.5) * olivePenalty
        return { L: avgL, C: avgC, H: avgH, score }
      })
      .sort((a, b) => b.score - a.score)

    const primary = ranked[0]
    const secondary = ranked.find((item) => {
      const diff = Math.abs(item.H - primary.H)
      const dist = Math.min(diff, 360 - diff)
      return dist >= 38 && dist <= 155
    })

    // Vibrant studio OKLCH chroma with wide multi-tone depth (violets, cyans, magentas, golds)
    const baseL = Math.min(0.72, Math.max(0.56, primary.L))
    const baseC = Math.min(0.24, Math.max(0.17, primary.C * 1.28))
    const baseH = primary.H

    const secH = secondary ? secondary.H : (baseH + 55) % 360
    const secC = secondary ? Math.min(0.23, Math.max(0.16, secondary.C * 1.2)) : baseC * 0.96

    return [
      oklchToHex(baseL, baseC, baseH),
      oklchToHex(Math.min(0.74, baseL + 0.03), secC, secH),
      oklchToHex(Math.max(0.52, baseL - 0.04), baseC * 0.95, (baseH - 48 + 360) % 360),
      oklchToHex(Math.min(0.76, baseL + 0.04), Math.max(0.16, secC), (secH + 85) % 360)
    ]
  } catch {
    return FALLBACK_PALETTE
  }
}
