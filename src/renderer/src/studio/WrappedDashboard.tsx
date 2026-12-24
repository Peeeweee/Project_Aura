import React, { useEffect, useMemo, useState } from 'react'
import { Play, Trash2, X, ChevronLeft, ChevronRight, Check } from 'lucide-react'
import { Camera, Megaphone, Trophy, Star } from 'jiggicons-react'
import { ListeningStats, TrackStatEntry } from '@shared/types'

function formatHour(h: number): string {
  if (h === 0) return '12 AM'
  if (h < 12) return `${h} AM`
  if (h === 12) return '12 PM'
  return `${h - 12} PM`
}

function computeStreak(dailyMs: Record<string, number>): number {
  let streak = 0
  const d = new Date()
  for (let i = 0; i < 365; i++) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    if ((dailyMs[key] ?? 0) > 10000) {
      streak++
      d.setDate(d.getDate() - 1)
    } else if (i === 0) {
      // Allow today not started yet if yesterday was active
      d.setDate(d.getDate() - 1)
    } else {
      break
    }
  }
  return streak
}

function computePersonality(
  peakHour: number,
  uniqueArtists: number,
  totalPlays: number,
  sourceCount: number
): { name: string; desc: string } {
  if (peakHour >= 22 || peakHour < 4) {
    return {
      name: 'The Midnight Velvet',
      desc: 'Your deepest listening sessions happen after dark when the world slows down.'
    }
  }
  if (sourceCount >= 2) {
    return {
      name: 'The Sonic Nomad',
      desc: 'You jump effortlessly across Spotify, YouTube, and browsers chasing the right vibe.'
    }
  }
  if (totalPlays > 0 && uniqueArtists / Math.max(1, totalPlays) < 0.35) {
    return {
      name: 'The Replay Architect',
      desc: 'When a track hits your soul, you put it on loop until every lyric is memorized.'
    }
  }
  if (peakHour >= 5 && peakHour < 11) {
    return {
      name: 'The Sunrise Catalyst',
      desc: 'You fuel your mornings with rhythm before everyone else wakes up.'
    }
  }
  return {
    name: 'The Golden Hour Curator',
    desc: 'Balanced, intentional taste — always matching the exact soundtrack to the moment.'
  }
}

async function generateWrappedStoryPng(
  totalMins: number,
  topArtist: string,
  topTracks: TrackStatEntry[],
  personality: string,
  palette: [string, string, string, string]
): Promise<string> {
  const w = 1080
  const h = 1920
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Rich Apple-grade vertical mesh background
  const grad = ctx.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, '#07070C')
  grad.addColorStop(0.45, palette[0])
  grad.addColorStop(0.85, palette[1])
  grad.addColorStop(1, '#09090F')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  ctx.fillStyle = 'rgba(8, 8, 14, 0.64)'
  ctx.fillRect(0, 0, w, h)

  const pad = 88
  ctx.fillStyle = 'rgba(255,255,255,0.65)'
  ctx.font = '700 30px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText('AURA WRAPPED · LIVE EDITION', pad, 130)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 84px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText(`${totalMins} Minutes`, pad, 260)

  ctx.fillStyle = palette[0]
  ctx.font = '700 44px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText(personality, pad, 340)

  // Top Artist Badge
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText('TOP ARTIST', pad, 460)
  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 58px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText(topArtist.slice(0, 24), pad, 535)

  // Top 5 Tracks
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText('TOP TRACKS', pad, 665)

  let y = 745
  for (let i = 0; i < Math.min(5, topTracks.length); i++) {
    const t = topTracks[i]
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.font = '700 42px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    ctx.fillText(`0${i + 1}`, pad, y)

    ctx.fillStyle = '#FFFFFF'
    ctx.font = '700 42px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    ctx.fillText(t.title.slice(0, 26), pad + 88, y)

    ctx.fillStyle = 'rgba(255,255,255,0.6)'
    ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    ctx.fillText(`${t.artist.slice(0, 30)} · ${t.plays} plays`, pad + 88, y + 44)
    y += 145
  }

  // Personal Color Aura Swatches
  let sx = pad
  for (const col of palette) {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(sx + 28, h - 220, 28, 0, Math.PI * 2)
    ctx.fill()
    sx += 78
  }

  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText('GENERATED LOCALLY BY AURA · ZERO CLOUD TRACKING', pad, h - 110)

  return canvas.toDataURL('image/png')
}

export function WrappedDashboard({
  stats,
  onClear
}: {
  stats: ListeningStats | null
  onClear: () => void
}): React.ReactElement {
  const [storyOpen, setStoryOpen] = useState(false)
  const [slide, setSlide] = useState(0)
  const [exported, setExported] = useState(false)

  // Auto-advance Wrapped Story every 5.5s
  useEffect(() => {
    if (!storyOpen) return
    const t = setInterval(() => {
      setSlide((s) => (s < 4 ? s + 1 : 0))
    }, 5500)
    return () => clearInterval(t)
  }, [storyOpen])

  const analytics = useMemo(() => {
    const tracks = Object.values(stats?.tracks ?? {}).sort((a, b) => b.listenedMs - a.listenedMs)
    const artistMap = new Map<string, { artist: string; ms: number; plays: number; cover: string | null }>()
    for (const t of tracks) {
      const prev = artistMap.get(t.artist) ?? {
        artist: t.artist,
        ms: 0,
        plays: 0,
        cover: t.coverDataUrl
      }
      prev.ms += t.listenedMs
      prev.plays += t.plays
      if (!prev.cover && t.coverDataUrl) prev.cover = t.coverDataUrl
      artistMap.set(t.artist, prev)
    }
    const topArtists = Array.from(artistMap.values()).sort((a, b) => b.ms - a.ms)

    const hourly = stats?.hourlyMs ?? new Array(24).fill(0)
    let peakHour = 21
    let maxH = -1
    for (let h = 0; h < 24; h++) {
      if (hourly[h] > maxH) {
        maxH = hourly[h]
        peakHour = h
      }
    }

    // Last 7 days bar data
    const last7: { label: string; mins: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const dayLabel = d.toLocaleDateString([], { weekday: 'short' })
      last7.push({ label: dayLabel, mins: Math.round(((stats?.dailyMs ?? {})[key] ?? 0) / 60000) })
    }

    const sources = Object.entries(stats?.sources ?? {})
      .map(([name, ms]) => ({ name, ms }))
      .sort((a, b) => b.ms - a.ms)
    const totalSrcMs = sources.reduce((acc, s) => acc + s.ms, 0) || 1

    const auraPalette: [string, string, string, string] = tracks[0]?.palette ?? [
      '#38BDF8',
      '#818CF8',
      '#C084FC',
      '#F472B6'
    ]

    const totalMins = Math.round((stats?.totalListenedMs ?? 0) / 60000)
    const streak = computeStreak(stats?.dailyMs ?? {})
    const personality = computePersonality(
      peakHour,
      topArtists.length,
      stats?.totalPlays ?? 0,
      sources.length
    )

    return {
      tracks,
      topArtists,
      peakHour,
      last7,
      sources,
      totalSrcMs,
      auraPalette,
      totalMins,
      streak,
      personality
    }
  }, [stats])

  const handleExportWrapped = async () => {
    const dataUrl = await generateWrappedStoryPng(
      analytics.totalMins,
      analytics.topArtists[0]?.artist ?? 'Your Music',
      analytics.tracks,
      analytics.personality.name,
      analytics.auraPalette
    )
    const out = await window.aura?.exportLyricCard(dataUrl, `Aura-Wrapped-${Date.now()}.png`)
    if (out) {
      setExported(true)
      setTimeout(() => setExported(false), 3000)
    }
  }

  const maxDayMins = Math.max(1, ...analytics.last7.map((d) => d.mins))

  return (
    <div className="space-y-5 relative">
      {/* Personal Color Aura & Archetype Hero Banner */}
      <div className="relative rounded-[20px] overflow-hidden p-5 border border-white/[0.14] bg-[#0B0B10]">
        <div
          className="pointer-events-none absolute -top-20 -left-16 w-72 h-72 rounded-full opacity-35 blur-[80px]"
          style={{ background: analytics.auraPalette[0] }}
        />
        <div
          className="pointer-events-none absolute -bottom-20 -right-16 w-72 h-72 rounded-full opacity-30 blur-[85px]"
          style={{ background: analytics.auraPalette[1] }}
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[10.5px] font-semibold uppercase tracking-wider text-white/80 mb-2">
              <Star variant="duotone" size={12} sound volume={0.2} /> Live Aura Wrapped · 365 Days
            </div>
            <div className="text-[22px] font-bold tracking-tight text-white">
              {analytics.personality.name}
            </div>
            <div className="text-[12.5px] text-white/65 mt-1 max-w-[420px] leading-snug">
              {analytics.personality.desc}
            </div>
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            <button
              onClick={() => {
                setSlide(0)
                setStoryOpen(true)
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-white text-black font-semibold text-[12.5px] hover:scale-[1.03] transition shadow-xl"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Play Wrapped Story
            </button>
            <button
              onClick={handleExportWrapped}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-full bg-white/[0.12] hover:bg-white/[0.2] border border-white/15 text-[12px] font-medium text-white transition"
            >
              {exported ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#30D158]" /> Saved to Pictures!
                </>
              ) : (
                <>
                  <Camera variant="duotone" size={14} sound volume={0.25} /> Export IG Story Card
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-4 gap-3">
        <div className="liquid-card rounded-[15px] p-3.5">
          <div className="text-[11px] text-white/50">Total Listening</div>
          <div className="text-[22px] font-bold mt-0.5 tabular-nums">{analytics.totalMins}m</div>
        </div>
        <div className="liquid-card rounded-[15px] p-3.5">
          <div className="text-[11px] text-white/50">Daily Streak</div>
          <div className="text-[22px] font-bold mt-0.5 tabular-nums">
            {analytics.streak} {analytics.streak === 1 ? 'day' : 'days'}
          </div>
        </div>
        <div className="liquid-card rounded-[15px] p-3.5">
          <div className="text-[11px] text-white/50">Peak Vibe Hour</div>
          <div className="text-[22px] font-bold mt-0.5 tabular-nums">
            {formatHour(analytics.peakHour)}
          </div>
        </div>
        <div className="liquid-card rounded-[15px] p-3.5">
          <div className="text-[11px] text-white/50">Unique Artists</div>
          <div className="text-[22px] font-bold mt-0.5 tabular-nums">
            {analytics.topArtists.length}
          </div>
        </div>
      </div>

      {/* 7-Day Activity Sparkline + Cross-Platform Breakdown */}
      <div className="grid grid-cols-2 gap-3.5">
        <div className="liquid-card rounded-[16px] p-4">
          <div className="text-[12.5px] font-semibold mb-3">Last 7 Days Activity</div>
          <div className="h-24 flex items-end justify-between gap-2 pt-2">
            {analytics.last7.map((day, idx) => {
              const pct = Math.max(8, Math.round((day.mins / maxDayMins) * 100))
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <div className="w-full flex items-end justify-center h-full">
                    <div
                      className="w-full max-w-[22px] rounded-t-md transition-all duration-500"
                      style={{
                        height: `${pct}%`,
                        background: `linear-gradient(180deg, ${analytics.auraPalette[0]}, ${analytics.auraPalette[1]})`
                      }}
                      title={`${day.mins} min`}
                    />
                  </div>
                  <span className="text-[10px] text-white/45">{day.label}</span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="liquid-card rounded-[16px] p-4 flex flex-col justify-between">
          <div>
            <div className="text-[12.5px] font-semibold mb-3">
              Cross-Platform Breakdown
            </div>
            {analytics.sources.length > 0 ? (
              <div className="space-y-2.5">
                {analytics.sources.slice(0, 3).map((src, i) => {
                  const pct = Math.round((src.ms / analytics.totalSrcMs) * 100)
                  return (
                    <div key={src.name} className="space-y-1">
                      <div className="flex justify-between text-[11.5px]">
                        <span className="text-white/85 font-medium">{src.name}</span>
                        <span className="text-white/50 font-mono">{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            background: analytics.auraPalette[i % analytics.auraPalette.length]
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="text-[12px] text-white/40">
                Tracks Spotify, Apple Music, Brave/Chrome YouTube Music automatically.
              </div>
            )}
          </div>

          <button
            onClick={() => window.aura?.openKaraokeSearch()}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/10 text-[12px] font-medium text-white transition"
          >
            <Megaphone variant="duotone" size={14} sound volume={0.25} />
            Sing Current Song on YouTube Karaoke
          </button>
        </div>
      </div>

      {/* Top Artists + Top Songs Side-by-Side */}
      <div className="grid grid-cols-2 gap-3.5">
        <div className="liquid-card rounded-[16px] p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-[13px] font-semibold">
            <Trophy variant="duotone" size={15} sound volume={0.2} /> Top Artists
          </div>
          {analytics.topArtists.length > 0 ? (
            <div className="divide-y divide-white/[0.06]">
              {analytics.topArtists.slice(0, 5).map((a, idx) => (
                <div key={a.artist} className="flex items-center gap-2.5 py-2">
                  <span className="w-4 text-[11px] font-mono text-white/40">#{idx + 1}</span>
                  {a.cover ? (
                    <img src={a.cover} alt="" className="w-8 h-8 rounded-full object-cover" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-white/10" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-medium truncate">{a.artist}</div>
                    <div className="text-[10.5px] text-white/45">{a.plays} plays</div>
                  </div>
                  <span className="text-[11px] font-mono text-white/55">
                    {Math.max(1, Math.round(a.ms / 60000))}m
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-[12px] text-white/40">No artists tracked yet</div>
          )}
        </div>

        <div className="liquid-card rounded-[16px] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-[13px] font-semibold">Top Songs</div>
            <button
              onClick={onClear}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.06] hover:bg-red-500/20 text-[11px] text-white/55 hover:text-red-200 transition"
            >
              <Trash2 className="w-3 h-3" /> Reset
            </button>
          </div>
          {analytics.tracks.length > 0 ? (
            <div className="divide-y divide-white/[0.06]">
              {analytics.tracks.slice(0, 5).map((t, idx) => (
                <div key={t.id} className="flex items-center gap-2.5 py-2">
                  <span className="w-4 text-[11px] font-mono text-white/40">#{idx + 1}</span>
                  {t.coverDataUrl ? (
                    <img src={t.coverDataUrl} alt="" className="w-8 h-8 rounded-[7px] object-cover" />
                  ) : (
                    <div className="w-8 h-8 rounded-[7px] bg-white/10" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-medium truncate">{t.title}</div>
                    <div className="text-[10.5px] text-white/45 truncate">{t.artist}</div>
                  </div>
                  <span className="text-[11px] font-mono text-white/55">{t.plays}×</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-[12px] text-white/40">Play music to build stats</div>
          )}
        </div>
      </div>

      {/* Interactive 5-Slide Wrapped Story Modal (Spotify Wrapped Killer!) */}
      {storyOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-center justify-center p-6">
          <div className="relative w-[360px] h-[560px] rounded-[28px] overflow-hidden border border-white/20 bg-[#0A0A0F] shadow-[0_30px_90px_rgba(0,0,0,0.85)] flex flex-col justify-between p-6 text-white">
            {/* Ambient Slide Gradient */}
            <div
              className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full opacity-45 blur-[90px] transition-all duration-700"
              style={{ background: analytics.auraPalette[slide % 4] }}
            />
            <div
              className="pointer-events-none absolute -bottom-24 -right-24 w-80 h-80 rounded-full opacity-35 blur-[90px] transition-all duration-700"
              style={{ background: analytics.auraPalette[(slide + 1) % 4] }}
            />

            {/* Top IG-Story Progress Bars */}
            <div className="relative z-20 space-y-3">
              <div className="grid grid-cols-5 gap-1.5">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <div key={idx} className="h-1 rounded-full bg-white/20 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-white transition-all duration-300 ${
                        idx <= slide ? 'w-full' : 'w-0'
                      }`}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                  Aura Wrapped Story
                </span>
                <button
                  onClick={() => setStoryOpen(false)}
                  className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Slide Body */}
            <div key={slide} className="relative z-10 animate-lyric-enter text-center space-y-3 my-auto">
              {slide === 0 && (
                <>
                  <div className="text-[13px] uppercase tracking-widest text-white/60">
                    Your Listening Journey
                  </div>
                  <div className="text-[64px] font-black leading-none tabular-nums">
                    {analytics.totalMins}
                  </div>
                  <div className="text-[18px] font-semibold text-white/85">
                    Minutes of Pure Rhythm
                  </div>
                  <div className="text-[13px] text-white/55">
                    {stats?.totalPlays ?? 0} total plays · {analytics.streak}-day streak
                  </div>
                </>
              )}

              {slide === 1 && (
                <>
                  <div className="text-[13px] uppercase tracking-widest text-white/60">
                    Your #1 Top Artist
                  </div>
                  {analytics.topArtists[0]?.cover && (
                    <img
                      src={analytics.topArtists[0].cover}
                      alt=""
                      className="w-28 h-28 rounded-full object-cover mx-auto shadow-2xl border-2 border-white/25"
                    />
                  )}
                  <div className="text-[28px] font-extrabold leading-tight">
                    {analytics.topArtists[0]?.artist ?? 'Start Listening'}
                  </div>
                  <div className="text-[13px] text-white/65">
                    {analytics.topArtists[0]
                      ? `${analytics.topArtists[0].plays} plays across your desktop`
                      : 'Play tracks to reveal your #1 artist'}
                  </div>
                </>
              )}

              {slide === 2 && (
                <>
                  <div className="text-[13px] uppercase tracking-widest text-white/60">
                    Your #1 Obsession Track
                  </div>
                  {analytics.tracks[0]?.coverDataUrl && (
                    <img
                      src={analytics.tracks[0].coverDataUrl}
                      alt=""
                      className="w-32 h-32 rounded-[20px] object-cover mx-auto shadow-2xl border border-white/20"
                    />
                  )}
                  <div className="text-[24px] font-extrabold leading-tight">
                    {analytics.tracks[0]?.title ?? 'No Top Song Yet'}
                  </div>
                  <div className="text-[14px] text-white/65">
                    {analytics.tracks[0]
                      ? `${analytics.tracks[0].artist} · ${analytics.tracks[0].plays} plays`
                      : ''}
                  </div>
                </>
              )}

              {slide === 3 && (
                <>
                  <div className="text-[13px] uppercase tracking-widest text-white/60">
                    Your Sonic Archetype
                  </div>
                  <div className="text-[30px] font-black leading-tight">
                    {analytics.personality.name}
                  </div>
                  <div className="text-[13.5px] text-white/70 px-2">
                    {analytics.personality.desc}
                  </div>
                  <div className="flex justify-center gap-2 pt-2">
                    {analytics.auraPalette.map((c, i) => (
                      <span
                        key={i}
                        className="w-7 h-7 rounded-full border border-white/30 shadow-lg"
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                  <div className="text-[12px] text-white/50">
                    Peak Hour: {formatHour(analytics.peakHour)}
                  </div>
                </>
              )}

              {slide === 4 && (
                <div className="space-y-3 text-left">
                  <div className="text-center text-[13px] uppercase tracking-widest text-white/60">
                    Your Top 5 Summary
                  </div>
                  <div className="space-y-2 bg-black/35 rounded-[18px] p-3.5 border border-white/10">
                    {analytics.tracks.slice(0, 5).map((t, i) => (
                      <div key={t.id} className="flex items-center gap-2.5 text-[12.5px]">
                        <span className="font-mono text-white/45 w-5">0{i + 1}</span>
                        <span className="font-semibold truncate flex-1">{t.title}</span>
                        <span className="text-white/50 font-mono">{t.plays}×</span>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={handleExportWrapped}
                    className="w-full py-2.5 rounded-full bg-white text-black font-semibold text-[13px] hover:opacity-95 transition"
                  >
                    {exported ? 'Saved & Copied to Clipboard!' : 'Save 1080×1920 IG Story PNG'}
                  </button>
                </div>
              )}
            </div>

            {/* Slide Navigation */}
            <div className="relative z-20 flex items-center justify-between pt-2">
              <button
                onClick={() => setSlide((s) => Math.max(0, s - 1))}
                disabled={slide === 0}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-mono text-white/45">{slide + 1} / 5</span>
              <button
                onClick={() => setSlide((s) => (s < 4 ? s + 1 : 0))}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
