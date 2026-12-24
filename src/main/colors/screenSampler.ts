import { desktopCapturer } from 'electron'
import { EventEmitter } from 'events'
import { extractPaletteFromDataUrl } from './palette'

/**
 * Real-Time Desktop / Screen Ambilight Color Sampler.
 * Captures a tiny 48x28 thumbnail of the primary screen every 900ms (near-zero CPU)
 * ONLY when Screen Color Mode is enabled, runs it through our OKLCH perceptual
 * color engine, and broadcasts the live 4-color palette to Glow, Lyrics, Island,
 * Studio, and WLED/Govee room strips!
 */
export class ScreenSampler extends EventEmitter {
  private timer: NodeJS.Timeout | null = null
  private currentPalette: [string, string, string, string] = [
    '#38BDF8',
    '#818CF8',
    '#C084FC',
    '#F472B6'
  ]
  private currentIsLight = false
  private sampling = false

  public getPalette(): [string, string, string, string] {
    return this.currentPalette
  }

  public isLightScreen(): boolean {
    return this.currentIsLight
  }

  public setEnabled(enabled: boolean): void {
    if (!enabled) {
      this.stop()
      return
    }
    if (this.timer) return
    this.sampleOnce()
    // Sample every 2.8s so DXGI screen capture never causes micro-stutters on Windows GPUs
    this.timer = setInterval(() => this.sampleOnce(), 2800)
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  private async sampleOnce(): Promise<void> {
    if (this.sampling) return
    this.sampling = true
    try {
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 48, height: 28 }
      })
      const thumb = sources[0]?.thumbnail
      if (thumb && !thumb.isEmpty()) {
        // Sample bottom-center brightness (where floating lyrics sit) in ~0.05ms
        const { width, height } = thumb.getSize()
        const bmp = thumb.toBitmap() // BGRA
        if (width > 0 && height > 0 && bmp.length >= width * height * 4) {
          const x0 = Math.floor(width * 0.22)
          const x1 = Math.floor(width * 0.78)
          const y0 = Math.floor(height * 0.58)
          const y1 = Math.floor(height * 0.94)
          let sumLum = 0
          let count = 0
          for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
              const i = (y * width + x) * 4
              const b = bmp[i]
              const g = bmp[i + 1]
              const r = bmp[i + 2]
              sumLum += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
              count++
            }
          }
          if (count > 0) {
            const avgLum = sumLum / count
            const nextLight = avgLum > 0.62
            if (nextLight !== this.currentIsLight) {
              this.currentIsLight = nextLight
              this.emit('luminance', nextLight)
            }
          }
        }

        const next = extractPaletteFromDataUrl(thumb.toDataURL())
        if (next.join(',') !== this.currentPalette.join(',')) {
          this.currentPalette = next
          this.emit('palette', next)
        }
      }
    } catch {
      // Ignore transient capture errors
    } finally {
      this.sampling = false
    }
  }
}
