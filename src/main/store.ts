import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { AuraSettings, DEFAULT_SETTINGS } from '@shared/types'

function deepMerge<T extends object>(base: T, patch: Partial<T>): T {
  const result = { ...base }
  for (const key of Object.keys(patch) as (keyof T)[]) {
    const val = patch[key]
    const baseVal = base[key]
    if (
      val !== undefined &&
      val !== null &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      typeof baseVal === 'object' &&
      baseVal !== null &&
      !Array.isArray(baseVal)
    ) {
      result[key] = deepMerge(
        baseVal as Record<string, unknown>,
        val as Record<string, unknown>
      ) as T[keyof T]
    } else if (val !== undefined) {
      result[key] = val as T[keyof T]
    }
  }
  return result
}

export class SettingsStore {
  private filePath: string
  private settings: AuraSettings

  constructor() {
    this.filePath = join(app.getPath('userData'), 'aura-settings.json')
    this.settings = this.load()
  }

  private load(): AuraSettings {
    try {
      if (existsSync(this.filePath)) {
        const raw = readFileSync(this.filePath, 'utf-8')
        const parsed = JSON.parse(raw) as Partial<AuraSettings>
        return deepMerge(DEFAULT_SETTINGS, parsed)
      }
    } catch (err) {
      console.error('[SettingsStore] Failed to load settings, using defaults:', err)
    }
    return structuredClone(DEFAULT_SETTINGS)
  }

  private save(): void {
    try {
      mkdirSync(dirname(this.filePath), { recursive: true })
      writeFileSync(this.filePath, JSON.stringify(this.settings, null, 2), 'utf-8')
    } catch (err) {
      console.error('[SettingsStore] Failed to save settings:', err)
    }
  }

  public get(): AuraSettings {
    return this.settings
  }

  public update(patch: Partial<AuraSettings>): AuraSettings {
    this.settings = deepMerge(this.settings, patch)
    this.save()
    return this.settings
  }

  public reset(): AuraSettings {
    this.settings = structuredClone(DEFAULT_SETTINGS)
    this.save()
    return this.settings
  }
}
