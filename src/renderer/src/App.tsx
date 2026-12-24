import React, { useMemo } from 'react'
import { StudioView } from './studio/StudioView'
import { IslandView } from './island/IslandView'
import { AudioEngineView } from './audio/AudioEngineView'
import { LyricsOverlayView } from './lyrics/LyricsOverlayView'
import { StandbyView } from './standby/StandbyView'
import { VinylWidgetView } from './widget/VinylWidgetView'
import { WallpaperView } from './wallpaper/WallpaperView'
import { UnifiedOverlayView } from './overlay/UnifiedOverlayView'
import { LockScreenView } from './lockscreen/LockScreenView'

export default function App(): React.ReactElement {
  const route = useMemo(() => {
    const raw = window.location.hash.replace(/^#/, '')
    return raw.split('?')[0] || 'studio'
  }, [])

  if (route === 'audio') {
    return <AudioEngineView />
  }

  if (route === 'glow') {
    return <UnifiedOverlayView />
  }

  if (route === 'island') {
    return <IslandView />
  }

  if (route === 'lyrics') {
    return <LyricsOverlayView />
  }

  if (route === 'standby') {
    return <StandbyView />
  }

  if (route === 'vinyl') {
    return <VinylWidgetView />
  }

  if (route === 'wallpaper') {
    return <WallpaperView />
  }

  if (route === 'lockscreen') {
    return <LockScreenView />
  }

  return <StudioView />
}
