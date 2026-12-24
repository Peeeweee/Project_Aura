import { app } from 'electron'
import { createHash } from 'crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { toRomaji } from 'wanakana'
import { pinyin } from 'pinyin-pro'
import { LyricLine, LyricsPayload, LyricWord, TrackInfo } from '@shared/types'

// eslint-disable-next-line @typescript-eslint/no-var-requires
const aromanize = require('aromanize') as { romanize: (text: string) => string }

interface LrcLibRecord {
  id: number
  trackName?: string
  artistName?: string
  albumName?: string
  duration?: number
  syncedLyrics?: string | null
  plainLyrics?: string | null
}

function cleanQueryString(input: string): string {
  return input
    .replace(
      /\s*[\(\[]\s*(official|lyric|lyrics|music|audio|video|hd|4k|visualizer|remaster|remastered|live|feat\.?|ft\.?|karaoke|instrumental|minus\s*one|sing\s*along|no\s*vocals?|lower\s*key|higher\s*key|female\s*key|male\s*key|piano|acoustic|backing\s*track|cover)[^\)\]]*[\)\]]/gi,
      ''
    )
    .replace(/\s*\|\s*(karaoke|lyrics|instrumental|minus\s*one|coversph|sing\s*king).*$/gi, '')
    .replace(
      /\s*-\s*(karaoke|instrumental|minus\s*one|remastered|single version|radio edit|topic|lyrics).*$/gi,
      ''
    )
    .replace(/\b(karaoke(\s+version)?|instrumental|minus\s*one|no\s+vocals?)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Extracts real (title, artist) from YouTube Karaoke / browser videos
 * where the video title is "Artist - Song (Karaoke Version)" and the SMTC artist
 * is a karaoke channel name (e.g., "CoversPH", "Sing King", "Karaoke Version").
 */
function resolveTrackSearchTerms(rawTitle: string, rawArtist: string): { title: string; artist: string } {
  const cleanedTitle = cleanQueryString(rawTitle)
  const cleanedArtist = cleanQueryString(rawArtist)

  const looksLikeChannel =
    /karaoke|sing\s*king|covers?ph|instrumental|minus\s*one|lyrics|vevo|official|topic|music|tv|channel/i.test(
      rawArtist
    ) || !cleanedArtist

  // Split "Artist - Title" or "Title - Artist" when coming from YouTube/karaoke channels
  const dashSplit = cleanedTitle.split(/\s+[-–—]\s+/)
  if (dashSplit.length >= 2 && looksLikeChannel) {
    return {
      artist: dashSplit[0].trim(),
      title: dashSplit.slice(1).join(' - ').trim()
    }
  }

  return {
    title: cleanedTitle,
    artist: looksLikeChannel ? '' : cleanedArtist
  }
}

function parseTimestampToMs(min: string, sec: string, frac: string): number {
  const m = parseInt(min, 10) || 0
  const s = parseInt(sec, 10) || 0
  const ms =
    frac.length === 2 ? parseInt(frac, 10) * 10 : parseInt(frac.padEnd(3, '0').slice(0, 3), 10)
  return m * 60000 + s * 1000 + (ms || 0)
}

/**
 * Separates parenthesized background vocals like "I gotchu (yeah, oh)"
 * into main text + secondary background vocal line (Apple Music style).
 */
function splitBackgroundVocals(raw: string): { main: string; bgVocal: string | null } {
  const match = raw.match(/^(.*?)\s*\(([^()]{2,48})\)\s*$/)
  if (match && match[1].trim().length >= 2) {
    return { main: match[1].trim(), bgVocal: match[2].trim() }
  }
  return { main: raw.trim(), bgVocal: null }
}

/**
 * Estimates spoken syllable count for accurate vocal diction pacing across languages:
 * - Korean Hangul / Japanese Kana / Chinese Hanzi: 1 syllable per character
 * - Latin scripts (English, Tagalog, Spanish, etc.): vowel-cluster count minus silent trailing 'e'
 */
function countSyllables(word: string): number {
  const cjkMatches = word.match(/[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/g)
  if (cjkMatches && cjkMatches.length > 0) {
    return cjkMatches.length
  }
  const clean = word.toLowerCase().replace(/[^a-zà-öø-ÿ]/g, '')
  if (!clean) return 1
  if (clean.length <= 3) return 1
  const withoutSilentE = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
  const groups = withoutSilentE.match(/[aeiouyà-öø-ÿ]{1,2}/g)
  return Math.max(1, groups ? groups.length : 1)
}

function estimateWordTimings(text: string, startMs: number, endMs: number): LyricWord[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return []

  const lineSpan = Math.max(350, endMs - startMs)
  const syllableCounts = tokens.map(countSyllables)
  const totalSyllables = syllableCounts.reduce((a, b) => a + b, 0)

  // Vocal cadence: ~245ms per spoken syllable, capped at 84% of line span
  // so words finish when the singer finishes—not stretched across instrumental silence!
  const vocalBudget = Math.max(600, Math.min(7200, totalSyllables * 245 + 320))
  const maxSpan = Math.round(lineSpan * 0.84)
  const effectiveDuration = Math.max(350, Math.min(lineSpan, Math.max(Math.min(maxSpan, vocalBudget), Math.min(lineSpan * 0.62, vocalBudget))))

  const weights = tokens.map((word, idx) => {
    const syl = syllableCounts[idx]
    // Short function words ("a", "the", "to", "ng", "sa") move slightly faster in natural singing
    const shortBoost = word.length <= 2 && syl === 1 ? 0.72 : 1.0
    const punctPause = /[,;:]$/.test(word) ? 0.95 : /[.!?…]$/.test(word) ? 1.35 : 0
    // Final word of a phrase is often held slightly longer by the vocalist
    const endHold = idx === tokens.length - 1 ? 0.45 : 0
    return syl * shortBoost + 0.25 + punctPause + endHold
  })

  const totalWeight = weights.reduce((a, b) => a + b, 0)
  let cursor = startMs
  return tokens.map((word, idx) => {
    const dur = (weights[idx] / totalWeight) * effectiveDuration
    const wStart = Math.round(cursor)
    cursor += dur
    const wEnd = Math.round(cursor)
    return { text: word, startMs: wStart, endMs: Math.max(wStart + 70, wEnd) }
  })
}

function parseSyncedLrc(
  rawLrc: string,
  trackDurationMs: number
): { lines: LyricLine[]; isWordSynced: boolean; isEstimated: boolean } {
  const rawLines = rawLrc.split(/\r?\n/)
  const parsed: { startMs: number; content: string }[] = []

  const lineRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g

  for (const row of rawLines) {
    const matches = [...row.matchAll(lineRegex)]
    if (matches.length === 0) continue
    const content = row.replace(lineRegex, '').trim()
    if (!content) continue
    for (const m of matches) {
      parsed.push({
        startMs: parseTimestampToMs(m[1], m[2], m[3] || '0'),
        content
      })
    }
  }

  parsed.sort((a, b) => a.startMs - b.startMs)

  let foundNativeWordTags = false
  const wordTagRegex = /<(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?>([^<]*)/g

  const lines: LyricLine[] = parsed.map((entry, idx) => {
    const nextStart =
      idx < parsed.length - 1
        ? parsed[idx + 1].startMs
        : Math.max(entry.startMs + 4500, trackDurationMs || entry.startMs + 4500)

    const endMs = Math.max(entry.startMs + 600, nextStart)

    const wordMatches = [...entry.content.matchAll(wordTagRegex)]
    if (wordMatches.length > 0) {
      foundNativeWordTags = true
      const words: LyricWord[] = []
      for (let i = 0; i < wordMatches.length; i++) {
        const wm = wordMatches[i]
        const wStart = parseTimestampToMs(wm[1], wm[2], wm[3] || '0')
        const wText = wm[4].trim()
        if (!wText) continue
        const wEnd =
          i < wordMatches.length - 1
            ? parseTimestampToMs(
                wordMatches[i + 1][1],
                wordMatches[i + 1][2],
                wordMatches[i + 1][3] || '0'
              )
            : endMs
        words.push({ text: wText, startMs: wStart, endMs: Math.max(wStart + 80, wEnd) })
      }
      return {
        startMs: entry.startMs,
        endMs,
        text: words.map((w) => w.text).join(' '),
        bgVocal: null,
        words
      }
    }

    const { main, bgVocal } = splitBackgroundVocals(entry.content)
    return {
      startMs: entry.startMs,
      endMs,
      text: main,
      bgVocal,
      words: estimateWordTimings(main, entry.startMs, endMs)
    }
  })

  return {
    lines,
    isWordSynced: foundNativeWordTags,
    isEstimated: !foundNativeWordTags && lines.length > 0
  }
}

const NON_LATIN_REGEX = /[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\u0400-\u04FF\u0600-\u06FF\u0E00-\u0E7F]/
const HANGUL_REGEX = /[\uAC00-\uD7AF]/
const KANA_REGEX = /[\u3040-\u30FF]/
const HANZI_REGEX = /[\u3400-\u9FFF]/

/**
 * Instant, 100% offline romanization powered by open-source libraries:
 * - Korean Hangul → aromanize (Revised Romanization)
 * - Chinese Hanzi (no Kana) → pinyin-pro (Pinyin with tone marks)
 * - Japanese Kana (no Kanji) → wanakana (Hepburn Romaji)
 */
function offlineRomanize(text: string): string | null {
  try {
    if (HANGUL_REGEX.test(text)) {
      const rom = aromanize.romanize(text).trim()
      return rom && rom !== text ? rom : null
    }
    if (HANZI_REGEX.test(text) && !KANA_REGEX.test(text)) {
      const rom = pinyin(text).trim()
      return rom && rom !== text ? rom : null
    }
    if (KANA_REGEX.test(text) && !HANZI_REGEX.test(text)) {
      const rom = toRomaji(text).trim()
      return rom && rom !== text ? rom : null
    }
  } catch {
    // Ignore library edge cases
  }
  return null
}

async function enrichLinesBatch(
  lines: LyricLine[],
  includeTranslation: boolean,
  includeRomanized: boolean,
  targetLang = 'en'
): Promise<void> {
  if (lines.length === 0 || (!includeTranslation && !includeRomanized)) return

  // Pass 1: Instant offline romanization for Korean, Chinese, and Japanese Kana (0ms, zero rate limits!)
  if (includeRomanized) {
    for (const line of lines) {
      if (!line.romanized && NON_LATIN_REGEX.test(line.text)) {
        const offline = offlineRomanize(line.text)
        if (offline) line.romanized = offline
      }
    }
  }

  // Pass 2: Sequential newline-delimited batches (28 lines per request, max ~4 requests per song)
  // Avoids parallel burst rate-limiting while covering full songs in any language (ES, IT, DE, FR, KO, JA, ZH, TL, etc.)
  const sample = lines.slice(0, 120)
  const chunkSize = 28

  for (let start = 0; start < sample.length; start += chunkSize) {
    const chunk = sample.slice(start, start + chunkSize)
    const needsOnlineRom =
      includeRomanized && chunk.some((l) => !l.romanized && NON_LATIN_REGEX.test(l.text))
    if (!includeTranslation && !needsOnlineRom) continue

    try {
      // Use "\n###\n" delimiter: Google Translate strips raw \n inside dt=rm (romanization),
      // but preserves "###" cleanly in BOTH translations (dt=t) and romanizations (dt=rm)!
      const joined = chunk
        .map((l) => l.text.replace(/\r?\n/g, ' ').replace(/###/g, '').trim())
        .join('\n###\n')
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
        targetLang || 'en'
      )}&dt=t&dt=rm&q=${encodeURIComponent(joined)}`

      const res = await fetch(url, { headers: { 'User-Agent': 'Aura/4.0.0' } })
      if (!res.ok) continue
      const data = (await res.json()) as [
        Array<[string | null, string | null, unknown, string | null]>,
        unknown,
        string
      ]
      const segments = data?.[0] ?? []
      const detectedLang = (data?.[2] || '').toLowerCase()
      const normTarget = (targetLang || 'en').toLowerCase()

      if (includeTranslation && detectedLang !== normTarget) {
        const fullTrans = segments
          .filter((s) => typeof s[0] === 'string')
          .map((s) => s[0])
          .join('')
        const transParts = fullTrans.split(/\s*#\s*#\s*#\s*/)
        for (let i = 0; i < Math.min(chunk.length, transParts.length); i++) {
          const tr = transParts[i]?.replace(/\r?\n/g, ' ').trim()
          if (tr && tr.toLowerCase() !== chunk[i].text.trim().toLowerCase()) {
            chunk[i].translation = tr
          }
        }
      }

      if (needsOnlineRom) {
        const fullRom = segments
          .filter((s) => typeof s[3] === 'string')
          .map((s) => s[3])
          .join(' ')
        const romParts = fullRom.split(/\s*#\s*#\s*#\s*/)
        for (let i = 0; i < Math.min(chunk.length, romParts.length); i++) {
          const rm = romParts[i]?.replace(/\r?\n/g, ' ').trim()
          // Guard against collapsed multi-line blocks
          if (
            rm &&
            !chunk[i].romanized &&
            NON_LATIN_REGEX.test(chunk[i].text) &&
            rm.length <= Math.max(120, chunk[i].text.length * 6)
          ) {
            chunk[i].romanized = rm
          }
        }
      }

      if (start + chunkSize < sample.length) {
        await new Promise((r) => setTimeout(r, 80))
      }
    } catch {
      // Graceful fallback: keep offline romanization even if network is unavailable
    }
  }
}

export class LyricsEngine {
  private cacheDir: string
  private currentLyrics: LyricsPayload | null = null
  private inFlightTrackId = ''

  constructor() {
    this.cacheDir = join(app.getPath('userData'), 'lyrics-cache-v2')
    mkdirSync(this.cacheDir, { recursive: true })
  }

  public getCurrentLyrics(): LyricsPayload | null {
    return this.currentLyrics
  }

  private getCachePath(trackId: string, lang = 'en'): string {
    const hash = createHash('sha1').update(`${trackId.toLowerCase()}::${lang}`).digest('hex')
    return join(this.cacheDir, `${hash}.json`)
  }

  public async fetchForTrack(
    track: TrackInfo | null,
    includeTranslation = false,
    includeRomanized = true,
    targetLang = 'en'
  ): Promise<LyricsPayload | null> {
    if (!track || !track.title) {
      this.currentLyrics = null
      return null
    }

    const langKey = includeTranslation ? targetLang || 'en' : 'rom'
    const cacheFile = this.getCachePath(track.id, langKey)
    if (existsSync(cacheFile)) {
      try {
        const cached = JSON.parse(readFileSync(cacheFile, 'utf-8')) as LyricsPayload
        if (cached && cached.lines?.length > 0) {
          const needsTrans = includeTranslation && !cached.lines.some((l) => l.translation)
          const needsRom =
            includeRomanized &&
            cached.lines.some((l) => NON_LATIN_REGEX.test(l.text)) &&
            !cached.lines.some((l) => l.romanized)
          if (needsTrans || needsRom) {
            await enrichLinesBatch(cached.lines, needsTrans, needsRom, targetLang)
            writeFileSync(cacheFile, JSON.stringify(cached), 'utf-8')
          }
          this.currentLyrics = { ...cached, trackId: track.id }
          return this.currentLyrics
        }
      } catch {
        // Ignore corrupted cache entry
      }
    }

    if (this.inFlightTrackId === `${track.id}:${langKey}`) {
      return this.currentLyrics
    }
    this.inFlightTrackId = `${track.id}:${langKey}`

    const resolved = resolveTrackSearchTerms(track.title, track.artist)
    const cleanTitle = resolved.title
    const cleanArtist = resolved.artist
    const durationSec = track.durationMs > 0 ? Math.round(track.durationMs / 1000) : 0

    let record: LrcLibRecord | null = null
    // Try exact raw title first (e.g. "Boy With Luv (feat. Halsey)"), then cleaned title
    for (const candidateTitle of Array.from(new Set([track.title.trim(), cleanTitle]))) {
      if (!candidateTitle || record?.syncedLyrics) break
      try {
        const params = new URLSearchParams({
          track_name: candidateTitle,
          artist_name: cleanArtist
        })
        if (track.album) params.set('album_name', cleanQueryString(track.album))
        if (durationSec > 0) params.set('duration', String(durationSec))

        const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
          headers: { 'User-Agent': 'Aura/4.0.0 (Desktop Music Companion)' }
        })
        if (res.ok) {
          const got = (await res.json()) as LrcLibRecord
          // If /api/get returned Japanese kana for a track that doesn't say "Japanese",
          // still check /api/search so we can prefer an original Korean Hangul version if one exists!
          const gotHasJp = /[\u3040-\u30FF]/.test(got.syncedLyrics || '')
          const wantsJp = /japanese|jp\b/i.test(`${track.title} ${track.album}`)
          if (got.syncedLyrics && (!gotHasJp || wantsJp)) {
            record = got
          }
        }
      } catch {
        // Fall through
      }
    }

function pickBestLrcLibRecord(
  list: LrcLibRecord[],
  rawTitle: string,
  cleanTitle: string,
  rawAlbum: string,
  durationSec: number
): LrcLibRecord | null {
  const candidates = list.filter((item) => Boolean(item.syncedLyrics))
  if (candidates.length === 0) return null

  const wantLower = `${rawTitle} ${rawAlbum}`.toLowerCase()
  const cleanLower = cleanTitle.toLowerCase()
  const albumLower = rawAlbum.toLowerCase()
  const versionTags = [
    'japanese',
    'jpn',
    'jp ver',
    'english ver',
    'chinese ver',
    'spanish ver',
    'remix',
    'acoustic',
    'live',
    'instrumental',
    'sped up',
    'slowed'
  ]

  let best: LrcLibRecord | null = null
  let bestScore = -9999

  for (const item of candidates) {
    let score = 0
    const tName = (item.trackName || '').toLowerCase()
    const aName = (item.albumName || '').toLowerCase()
    const combined = `${tName} ${aName}`

    // Penalize mismatched alternate versions (e.g. "-Japanese ver.-" when playing original Korean)
    for (const tag of versionTags) {
      if (combined.includes(tag) && !wantLower.includes(tag)) {
        score -= 85
      }
    }

    // Duration proximity is the strongest signal for the exact studio master
    if (durationSec > 0 && item.duration) {
      const diff = Math.abs(item.duration - durationSec)
      if (diff <= 2) score += 65
      else if (diff <= 5) score += 40
      else if (diff <= 10) score += 15
      else score -= 35
    }

    if (tName === rawTitle.toLowerCase()) score += 35
    else if (tName === cleanLower) score += 25

    if (albumLower && aName && (aName.includes(albumLower) || albumLower.includes(aName))) {
      score += 35
    }

    // If both Korean Hangul and unlabeled Japanese-version lyrics exist for the same track
    // (common on LRCLIB for K-Pop tracks like BTS/TWICE/SEVENTEEN) and the user's track
    // does not ask for Japanese, prefer the original Korean Hangul master!
    const hasHangul = /[\uAC00-\uD7AF]/.test(item.syncedLyrics || '')
    const hasJpKana = /[\u3040-\u30FF]/.test(item.syncedLyrics || '')
    if (!wantLower.includes('japanese') && !wantLower.includes('jp')) {
      if (hasHangul) score += 45
      if (hasJpKana && candidates.some((c) => /[\uAC00-\uD7AF]/.test(c.syncedLyrics || ''))) {
        score -= 55
      }
    }

    if (score > bestScore) {
      bestScore = score
      best = item
    }
  }

  return best
}

    if (!record?.syncedLyrics) {
      try {
        const q = encodeURIComponent(`${cleanTitle} ${cleanArtist}`.trim())
        const res = await fetch(`https://lrclib.net/api/search?q=${q}`, {
          headers: { 'User-Agent': 'Aura/4.0.0 (Desktop Music Companion)' }
        })
        if (res.ok) {
          const list = (await res.json()) as LrcLibRecord[]
          record = pickBestLrcLibRecord(list, track.title, cleanTitle, track.album, durationSec)
        }
      } catch {
        record = null
      }
    }

    // Tier 2 Fallback: NetEase Cloud Music API (great coverage for OPM, K-Pop, J-Pop & indie)
    let providerName = 'LRCLIB'
    if (!record?.syncedLyrics) {
      const neteaseLrc = await this.fetchFromNetEase(`${cleanTitle} ${cleanArtist}`.trim())
      if (neteaseLrc) {
        record = { id: 0, syncedLyrics: neteaseLrc }
        providerName = 'NetEase'
      }
    }

    this.inFlightTrackId = ''

    if (record?.syncedLyrics) {
      const parsed = parseSyncedLrc(record.syncedLyrics, track.durationMs)
      if (includeTranslation || includeRomanized) {
        await enrichLinesBatch(parsed.lines, includeTranslation, includeRomanized, targetLang)
      }
      const payload: LyricsPayload = {
        trackId: track.id,
        provider: providerName,
        isWordSynced: parsed.isWordSynced,
        isEstimated: parsed.isEstimated,
        lines: parsed.lines
      }
      this.currentLyrics = payload
      try {
        writeFileSync(cacheFile, JSON.stringify(payload), 'utf-8')
      } catch {
        // Ignore cache write errors
      }
      return payload
    }

    this.currentLyrics = null
    return null
  }

  private async fetchFromNetEase(query: string): Promise<string | null> {
    if (!query) return null
    try {
      const searchRes = await fetch(
        `https://music.163.com/api/search/get/web?s=${encodeURIComponent(query)}&type=1&limit=3`,
        { headers: { 'User-Agent': 'Mozilla/5.0' } }
      )
      if (!searchRes.ok) return null
      const searchJson = (await searchRes.json()) as {
        result?: { songs?: Array<{ id: number }> }
      }
      const songId = searchJson?.result?.songs?.[0]?.id
      if (!songId) return null

      const lyrRes = await fetch(
        `https://music.163.com/api/song/lyric?id=${songId}&lv=1&kv=1&tv=-1`,
        { headers: { 'User-Agent': 'Mozilla/5.0' } }
      )
      if (!lyrRes.ok) return null
      const lyrJson = (await lyrRes.json()) as { lrc?: { lyric?: string } }
      const raw = lyrJson?.lrc?.lyric
      return raw && /\[\d{1,2}:\d{2}/.test(raw) ? raw : null
    } catch {
      return null
    }
  }

  public importManualLrc(track: TrackInfo | null, rawLrc: string): LyricsPayload | null {
    if (!track || !rawLrc.trim()) return null
    const parsed = parseSyncedLrc(rawLrc, track.durationMs)
    if (parsed.lines.length === 0) return null
    const payload: LyricsPayload = {
      trackId: track.id,
      provider: 'Manual .lrc',
      isWordSynced: parsed.isWordSynced,
      isEstimated: parsed.isEstimated,
      lines: parsed.lines
    }
    this.currentLyrics = payload
    try {
      writeFileSync(this.getCachePath(track.id), JSON.stringify(payload), 'utf-8')
    } catch {
      // Ignore cache write error
    }
    return payload
  }
}
