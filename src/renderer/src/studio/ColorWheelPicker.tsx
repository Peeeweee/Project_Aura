import React, { useEffect, useRef } from 'react'

function hexToHsv(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16)
  const r = ((num >> 16) & 255) / 255
  const g = ((num >> 8) & 255) / 255
  const b = (num & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h = (h * 60 + 360) % 360
  }
  const s = max === 0 ? 0 : d / max
  return [h, s, max]
}

function hsvToHex(h: number, s: number, v: number): string {
  h = ((h % 360) + 360) % 360
  const c = v * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - c
  let r = 0
  let g = 0
  let b = 0
  if (h < 60) [r, g, b] = [c, x, 0]
  else if (h < 120) [r, g, b] = [x, c, 0]
  else if (h < 180) [r, g, b] = [0, c, x]
  else if (h < 240) [r, g, b] = [0, x, c]
  else if (h < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  const toHex = (n: number) =>
    Math.round(Math.max(0, Math.min(255, (n + m) * 255)))
      .toString(16)
      .padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase()
}

export function ColorWheelPicker({
  label,
  sublabel,
  value,
  onChange
}: {
  label: string
  sublabel?: string
  value: string
  onChange: (hex: string) => void
}): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const draggingRef = useRef(false)
  const [h, s, v] = hexToHsv(value)
  const size = 128
  const radius = size / 2

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const img = ctx.createImageData(size, size)

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - radius
        const dy = y - radius
        const dist = Math.hypot(dx, dy)
        const idx = (y * size + x) * 4
        if (dist > radius) {
          img.data[idx + 3] = 0
          continue
        }
        const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360
        const sat = Math.min(1, dist / radius)
        const hex = hsvToHex(angle, sat, Math.max(0.12, v))
        img.data[idx] = parseInt(hex.slice(1, 3), 16)
        img.data[idx + 1] = parseInt(hex.slice(3, 5), 16)
        img.data[idx + 2] = parseInt(hex.slice(5, 7), 16)
        img.data[idx + 3] = dist > radius - 1.5 ? Math.round(((radius - dist) / 1.5) * 255) : 255
      }
    }
    ctx.putImageData(img, 0, 0)
  }, [v])

  const pickAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const dx = clientX - rect.left - radius
    const dy = clientY - rect.top - radius
    const dist = Math.min(radius, Math.hypot(dx, dy))
    const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360
    const sat = dist / radius
    onChange(hsvToHex(angle, sat, Math.max(0.15, v)))
  }

  const rad = (h * Math.PI) / 180
  const thumbX = radius + Math.cos(rad) * s * (radius - 6)
  const thumbY = radius + Math.sin(rad) * s * (radius - 6)

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex items-center gap-1.5 text-[12px]">
        <span className="font-semibold text-white/90">{label}</span>
        {sublabel && <span className="text-white/45 font-mono text-[11px]">{sublabel}</span>}
      </div>

      <div
        className="relative select-none cursor-crosshair rounded-full shadow-[0_8px_24px_rgba(0,0,0,0.55)] ring-1 ring-white/15"
        style={{ width: size, height: size }}
        onPointerDown={(e) => {
          draggingRef.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          pickAt(e.clientX, e.clientY)
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) pickAt(e.clientX, e.clientY)
        }}
        onPointerUp={() => {
          draggingRef.current = false
        }}
      >
        <canvas ref={canvasRef} width={size} height={size} className="rounded-full block" />
        <div
          className="pointer-events-none absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white shadow-[0_0_6px_rgba(0,0,0,0.85)]"
          style={{ left: thumbX, top: thumbY, background: value }}
        />
      </div>

      {/* Brightness slider */}
      <input
        type="range"
        min={0.15}
        max={1}
        step={0.02}
        value={v}
        onChange={(e) => onChange(hsvToHex(h, s, Number(e.target.value)))}
        className="aura-slider w-28"
        title="Brightness"
      />
    </div>
  )
}
