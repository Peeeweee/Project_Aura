import { powerMonitor } from 'electron'
import { EventEmitter } from 'events'
import { AuraSettings } from '@shared/types'

/**
 * Smart Atmosphere & Auto-Screensaver Engine:
 * 1. Auto-Screensaver StandBy: uses Electron's native powerMonitor.getSystemIdleTime()
 *    (0% CPU!) to smoothly launch StandBy Poster Mode when music is playing and you're idle,
 *    and wakes back to desktop the moment you move your mouse or press a key.
 * 2. Late-Night Wind-Down: detects nighttime hours (e.g. 10 PM – 6 AM) and notifies overlays
 *    to gently soften brightness & warm the ambient aura without overwriting user settings.
 */
export class SmartAtmosphere extends EventEmitter {
  private timer: NodeJS.Timeout | null = null
  private autoTriggeredStandby = false
  private isNightActive = false

  constructor(
    private getSettings: () => AuraSettings,
    private isPlaying: () => boolean,
    private isStandbyOpen: () => boolean
  ) {
    super()
  }

  public start(): void {
    if (this.timer) return
    this.tick()
    this.timer = setInterval(() => this.tick(), 2500)
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  public isNightModeActive(): boolean {
    return this.isNightActive
  }

  private tick(): void {
    const s = this.getSettings()
    const idleSec = powerMonitor.getSystemIdleTime()

    // 1. Auto-Screensaver StandBy logic
    const ssEnabled = Boolean(s.standby?.autoScreensaverEnabled)
    const thresholdSec = Math.max(30, (s.standby?.autoScreensaverMinutes ?? 3) * 60)

    if (ssEnabled && this.isPlaying()) {
      if (!this.isStandbyOpen() && idleSec >= thresholdSec) {
        this.autoTriggeredStandby = true
        this.emit('open-standby')
      } else if (this.autoTriggeredStandby && this.isStandbyOpen() && idleSec < 2) {
        this.autoTriggeredStandby = false
        this.emit('close-standby')
      }
    } else if (!this.isStandbyOpen()) {
      this.autoTriggeredStandby = false
    }

    // 2. Late-Night Wind-Down logic (e.g. 22:00 to 05:59)
    const nightEnabled = Boolean(s.atmosphere?.nightModeEnabled)
    const startHour = s.atmosphere?.nightStartHour ?? 22
    const hour = new Date().getHours()
    const inNightWindow = nightEnabled && (hour >= startHour || hour < 6)

    if (inNightWindow !== this.isNightActive) {
      this.isNightActive = inNightWindow
      this.emit('night-changed', inNightWindow)
    }
  }
}
