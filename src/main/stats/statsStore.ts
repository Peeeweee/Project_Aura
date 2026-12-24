import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { ListeningStats, TrackInfo } from '@shared/types'

function createEmptyStats(): ListeningStats {
  return {
    totalListenedMs: 0,
    totalPlays: 0,
    hourlyMs: new Array(24).fill(0),
    dailyMs: {},
    sources: {},
    tracks: {}
  }
}

function getLocalDateKey(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * 100% private, local-only Aura Wrapped stats engine.
 * Tracks cross-platform plays, listening minutes, 24-hour listening clock,
 * daily streaks, source apps (Spotify/YouTube/Apple Music), and album palettes.
 */
export class StatsStore {
  private filePath: string
  private stats: ListeningStats
  private lastTrackId = ''
  private lastTickAt = 0
  private saveCounter = 0

  constructor() {
    this.filePath = join(app.getPath('userData'), 'aura-stats.json')
    this.stats = this.load()
  }

  private load(): ListeningStats {
    try {
      if (existsSync(this.filePath)) {
        const parsed = JSON.parse(readFileSync(this.filePath, 'utf-8')) as Partial<ListeningStats>
        const base = createEmptyStats()
        return {
          totalListenedMs: parsed.totalListenedMs ?? 0,
          totalPlays: parsed.totalPlays ?? 0,
          hourlyMs:
            Array.isArray(parsed.hourlyMs) && parsed.hourlyMs.length === 24
              ? parsed.hourlyMs
              : base.hourlyMs,
          dailyMs: parsed.dailyMs ?? {},
          sources: parsed.sources ?? {},
          tracks: parsed.tracks ?? {}
        }
      }
    } catch {
      // Fall back to empty stats
    }
    return createEmptyStats()
  }

  private save(): void {
    try {
      mkdirSync(dirname(this.filePath), { recursive: true })
      writeFileSync(this.filePath, JSON.stringify(this.stats, null, 2), 'utf-8')
    } catch {
      // Ignore transient disk errors
    }
  }

  public get(): ListeningStats {
    return this.stats
  }

  public clear(): ListeningStats {
    this.stats = createEmptyStats()
    this.lastTrackId = ''
    this.save()
    return this.stats
  }

  public recordTick(track: TrackInfo | null): void {
    const now = Date.now()
    if (!track || !track.isPlaying || !track.title) {
      this.lastTickAt = 0
      return
    }

    const isNewTrack = track.id !== this.lastTrackId
    const deltaMs = this.lastTickAt > 0 ? Math.min(3000, Math.max(0, now - this.lastTickAt)) : 0
    this.lastTickAt = now

    const existing = this.stats.tracks[track.id] ?? {
      id: track.id,
      title: track.title,
      artist: track.artist,
      coverDataUrl: track.coverDataUrl,
      palette: track.palette,
      plays: 0,
      listenedMs: 0,
      lastPlayedAt: now
    }

    if (isNewTrack) {
      this.lastTrackId = track.id
      existing.plays += 1
      this.stats.totalPlays += 1
    }

    existing.listenedMs += deltaMs
    existing.lastPlayedAt = now
    if (track.coverDataUrl) existing.coverDataUrl = track.coverDataUrl
    if (track.palette) existing.palette = track.palette

    this.stats.totalListenedMs += deltaMs
    this.stats.tracks[track.id] = existing

    // Update 24-hour clock, daily streak map, and platform breakdown
    if (deltaMs > 0) {
      const d = new Date(now)
      const hour = d.getHours()
      this.stats.hourlyMs[hour] = (this.stats.hourlyMs[hour] || 0) + deltaMs

      const dateKey = getLocalDateKey(d)
      this.stats.dailyMs[dateKey] = (this.stats.dailyMs[dateKey] || 0) + deltaMs

      const src = track.sourceApp || 'Media'
      this.stats.sources[src] = (this.stats.sources[src] || 0) + deltaMs
    }

    this.saveCounter++
    if (isNewTrack || this.saveCounter % 15 === 0) {
      this.save()
    }
  }
}
