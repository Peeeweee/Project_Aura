import type { AuraApi } from './index'

declare global {
  interface Window {
    aura: AuraApi
  }
}
