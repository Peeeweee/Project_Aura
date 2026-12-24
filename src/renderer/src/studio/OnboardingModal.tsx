import React, { useState } from 'react'
import { Check, ChevronRight } from 'lucide-react'
import { MusicNote2, Star } from 'jiggicons-react'
import { AURA_PRESETS, AuraPreset } from '@shared/presets'

export function OnboardingModal({
  onSelectPreset,
  onComplete
}: {
  onSelectPreset: (preset: AuraPreset) => void
  onComplete: () => void
}): React.ReactElement {
  const [step, setStep] = useState(0)
  const [pickedId, setPickedId] = useState(AURA_PRESETS[0].id)

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xl flex items-center justify-center p-6">
      <div className="w-[520px] rounded-[26px] bg-[#121218] border border-white/15 shadow-[0_32px_90px_rgba(0,0,0,0.85)] p-7 text-white space-y-6">
        {step === 0 && (
          <div className="text-center space-y-4 py-2">
            <div className="w-16 h-16 rounded-[20px] mx-auto bg-gradient-to-br from-[#38BDF8] via-[#818CF8] to-[#F472B6] flex items-center justify-center shadow-2xl">
              <MusicNote2 variant="solid" size={34} sound volume={0.25} className="text-white" />
            </div>
            <div>
              <h2 className="text-[24px] font-bold tracking-tight">Welcome to Aura</h2>
              <p className="text-[13.5px] text-white/60 mt-1.5 max-w-[380px] mx-auto leading-relaxed">
                Beat-synced ambient monitor lighting, 17 word-by-word lyric scenes, Dynamic Island,
                and live Wrapped stats — all in one app.
              </p>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Star variant="duotone" size={18} sound volume={0.25} className="text-[#5AC8FA]" />
              <h2 className="text-[19px] font-bold tracking-tight">Pick Your Starting Vibe</h2>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {AURA_PRESETS.slice(0, 4).map((p) => {
                const active = pickedId === p.id
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      setPickedId(p.id)
                      onSelectPreset(p)
                    }}
                    className={`text-left p-3.5 rounded-[14px] border transition ${
                      active
                        ? 'bg-white/[0.15] border-[#5AC8FA]'
                        : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.09]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex gap-1">
                        {p.swatch.map((c, i) => (
                          <span
                            key={i}
                            className="w-3 h-3 rounded-full"
                            style={{ background: c }}
                          />
                        ))}
                      </div>
                      {active && <Check className="w-3.5 h-3.5 text-[#5AC8FA]" />}
                    </div>
                    <div className="text-[13px] font-semibold">{p.name}</div>
                    <div className="text-[11px] text-white/50 mt-0.5">{p.tagline}</div>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-[19px] font-bold tracking-tight">2 Shortcuts to Remember</h2>
            <div className="space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between p-3.5 rounded-[14px] bg-white/[0.05] border border-white/10">
                <span>Shrink Island to Compact Tab</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-white/10 font-mono text-[11.5px]">
                  Ctrl + Shift + H
                </kbd>
              </div>
              <div className="flex items-center justify-between p-3.5 rounded-[14px] bg-white/[0.05] border border-white/10">
                <span>Fullscreen StandBy Poster Mode</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-white/10 font-mono text-[11.5px]">
                  Ctrl + Shift + S
                </kbd>
              </div>
            </div>
            <p className="text-[12px] text-white/50">
              You can rebind any shortcut or connect your phone via QR Remote anytime in{' '}
              <strong className="text-white/80">System &amp; RGB</strong>.
            </p>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? 'w-6 bg-white' : 'w-1.5 bg-white/25'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onComplete}
              className="px-3.5 py-2 rounded-full text-[12.5px] text-white/55 hover:text-white transition"
            >
              Skip
            </button>
            {step < 2 ? (
              <button
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-white text-black font-semibold text-[12.5px] hover:opacity-90 transition"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={onComplete}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#0A84FF] text-white font-semibold text-[12.5px] hover:brightness-110 transition shadow-lg"
              >
                Start Listening
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
