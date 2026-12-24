import React, { useEffect, useRef } from 'react'
import { useAuraSettings, useAuraTrack } from '../shared/useAuraState'

/**
 * Invisible background audio engine window.
 * Captures system output via Electron's built-in WASAPI/CoreAudio loopback,
 * runs a Web Audio API FFT, detects beats + chorus drops, and automatically
 * enters Zero-Power Idle when music has been paused for >10 seconds.
 */
export function AudioEngineView(): React.ReactElement {
  const { settings } = useAuraSettings()
  const track = useAuraTrack()
  const stateRef = useRef({
    zeroPowerIdle: true,
    isPlaying: true,
    pausedSince: 0,
    sensitivity: 1.1,
    autoGain: true
  })

  const isPlaying = Boolean(track?.isPlaying)
  if (!isPlaying && stateRef.current.isPlaying) {
    stateRef.current.pausedSince = performance.now()
  } else if (isPlaying) {
    stateRef.current.pausedSince = 0
  }
  stateRef.current.isPlaying = isPlaying
  stateRef.current.zeroPowerIdle = settings.general.zeroPowerIdle
  stateRef.current.sensitivity = settings.general.audioSensitivity ?? 1.1
  stateRef.current.autoGain = settings.general.audioAutoGain ?? true

  useEffect(() => {
    let stopped = false
    let stream: MediaStream | null = null
    let audioCtx: AudioContext | null = null
    let timerId: number | null = null

    async function startLoopback() {
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true
        })

        stream.getVideoTracks().forEach((t) => t.stop())

        const audioTracks = stream.getAudioTracks()
        if (audioTracks.length === 0 || stopped) return

        const audioOnlyStream = new MediaStream(audioTracks)
        audioCtx = new AudioContext()
        const source = audioCtx.createMediaStreamSource(audioOnlyStream)
        const analyser = audioCtx.createAnalyser()
        analyser.fftSize = 512
        analyser.smoothingTimeConstant = 0.72
        source.connect(analyser)

        const freqData = new Uint8Array(analyser.frequencyBinCount)

        let emaBass = 0
        let emaMid = 0
        let emaHigh = 0
        let rollingPeak = 0.25
        let longTermEnergy = 0.1
        let beatThreshold = 0.18
        let lastBeatAt = 0
        let sentIdleZero = false

        const sample = () => {
          if (stopped) return

          // Zero-Power Idle: skip FFT work when paused > 10s
          const st = stateRef.current
          if (
            st.zeroPowerIdle &&
            !st.isPlaying &&
            st.pausedSince > 0 &&
            performance.now() - st.pausedSince > 10000
          ) {
            if (!sentIdleZero) {
              sentIdleZero = true
              window.aura?.sendAudioMetrics({
                bass: 0,
                mid: 0,
                high: 0,
                energy: 0,
                beat: false,
                drop: false,
                bars: new Array(24).fill(0)
              })
            }
            return
          }
          sentIdleZero = false

          analyser.getByteFrequencyData(freqData)

          const avgRange = (start: number, end: number) => {
            let sum = 0
            const clampedEnd = Math.min(freqData.length, end)
            for (let i = start; i < clampedEnd; i++) sum += freqData[i]
            const count = Math.max(1, clampedEnd - start)
            return sum / (count * 255)
          }

          const rawBass0 = avgRange(0, 4)
          const rawMid0 = avgRange(4, 24)
          const rawHigh0 = avgRange(24, 96)

          // Dynamic Auto-Gain Control (AGC) + User Sensitivity
          const maxBand = Math.max(rawBass0, rawMid0, rawHigh0)
          if (st.autoGain && maxBand > 0.015) {
            rollingPeak =
              maxBand > rollingPeak
                ? rollingPeak * 0.85 + maxBand * 0.15
                : rollingPeak * 0.992 + maxBand * 0.008
          }
          const agcGain = st.autoGain ? Math.min(2.6, Math.max(0.75, 0.55 / Math.max(0.12, rollingPeak))) : 1.0
          const totalGain = agcGain * st.sensitivity

          const rawBass = Math.min(1, rawBass0 * totalGain)
          const rawMid = Math.min(1, rawMid0 * totalGain)
          const rawHigh = Math.min(1, rawHigh0 * totalGain)

          emaBass =
            rawBass > emaBass ? emaBass * 0.45 + rawBass * 0.55 : emaBass * 0.8 + rawBass * 0.2
          emaMid = emaMid * 0.72 + rawMid * 0.28
          emaHigh = emaHigh * 0.72 + rawHigh * 0.28

          const energy = Math.min(1, emaBass * 0.52 + emaMid * 0.32 + emaHigh * 0.16)
          longTermEnergy = longTermEnergy * 0.985 + energy * 0.015

          const now = performance.now()
          const isBeat =
            rawBass > beatThreshold * 1.32 && rawBass > 0.24 && now - lastBeatAt > 170
          if (isBeat) lastBeatAt = now
          beatThreshold = beatThreshold * 0.94 + rawBass * 0.06

          // Chorus / drop surge detection & Auto-Vibe DJ mood classification
          const isDrop = energy > longTermEnergy * 1.45 && energy > 0.36
          const mood: 'chill' | 'groove' | 'hype' =
            longTermEnergy < 0.22 ? 'chill' : longTermEnergy < 0.44 ? 'groove' : 'hype'

          const bars: number[] = []
          for (let i = 0; i < 24; i++) {
            const binStart = Math.floor(Math.pow(1.18, i))
            const binEnd = Math.max(binStart + 1, Math.floor(Math.pow(1.18, i + 1)))
            bars.push(Number(Math.min(1, avgRange(binStart, binEnd) * totalGain).toFixed(3)))
          }

          window.aura?.sendAudioMetrics({
            bass: Number(emaBass.toFixed(3)),
            mid: Number(emaMid.toFixed(3)),
            high: Number(emaHigh.toFixed(3)),
            energy: Number(energy.toFixed(3)),
            beat: isBeat,
            drop: isDrop,
            mood,
            bars
          })
        }

        timerId = window.setInterval(sample, 33)
      } catch (err) {
        console.warn('[AudioEngine] System loopback capture unavailable:', err)
      }
    }

    startLoopback()

    return () => {
      stopped = true
      if (timerId !== null) clearInterval(timerId)
      stream?.getTracks().forEach((t) => t.stop())
      audioCtx?.close().catch(() => {})
    }
  }, [])

  // Live Karaoke Microphone + Studio Reverb Engine (optional, user-toggled)
  useEffect(() => {
    if (!settings.karaoke?.micEnabled) return
    let active = true
    let micStream: MediaStream | null = null
    let micCtx: AudioContext | null = null

    async function startKaraokeMic() {
      try {
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        })
        if (!active) return
        micCtx = new AudioContext()
        const src = micCtx.createMediaStreamSource(micStream)
        const dryGain = micCtx.createGain()
        const wetGain = micCtx.createGain()
        const reverb = settings.karaoke?.micReverb ?? 0.35
        dryGain.gain.value = 0.85
        wetGain.gain.value = reverb * 0.65

        // Procedural warm studio reverb impulse response
        const irLen = micCtx.sampleRate * 1.4
        const ir = micCtx.createBuffer(2, irLen, micCtx.sampleRate)
        for (let ch = 0; ch < 2; ch++) {
          const data = ir.getChannelData(ch)
          for (let i = 0; i < irLen; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.8)
          }
        }
        const convolver = micCtx.createConvolver()
        convolver.buffer = ir

        src.connect(dryGain).connect(micCtx.destination)
        src.connect(convolver).connect(wetGain).connect(micCtx.destination)
      } catch {
        // Mic permission denied or unavailable
      }
    }

    startKaraokeMic()
    return () => {
      active = false
      micStream?.getTracks().forEach((t) => t.stop())
      micCtx?.close().catch(() => {})
    }
  }, [settings.karaoke?.micEnabled, settings.karaoke?.micReverb])

  return <div className="w-full h-full bg-transparent" />
}
