import { useLingui } from '@lingui/react/macro'
import { Maximize, Minimize } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { RequireAuth } from '@/components/auth/require-auth'
import { OrderingContent } from '@/components/ordering/ordering-page/ordering-content'
import { StoreLayout } from '@/components/store-layout'
import { Button } from '@/components/ui/button'

export function OrderingPage() {
  const { t } = useLingui()
  const location = useLocation()
  const [fullscreen, setFullscreen] = useState(false)
  const [fullscreenError, setFullscreenError] = useState<string>()
  useEffect(() => {
    function syncFullscreen() {
      const active = document.fullscreenElement === document.documentElement
      setFullscreen(active)
      if (active) setFullscreenError(undefined)
    }
    syncFullscreen()
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [])
  const enterFullscreen = useCallback(async () => {
    if (document.fullscreenElement === document.documentElement) return
    setFullscreenError(undefined)
    const root = document.documentElement
    if (!root.requestFullscreen) {
      setFullscreenError(
        t`Browser fullscreen is unavailable. The ordering page is still usable in this window.`,
      )
      return
    }
    try {
      await root.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      setFullscreenError(
        t`Browser fullscreen is unavailable. The ordering page is still usable in this window.`,
      )
    }
  }, [t])
  const toggleFullscreen = useCallback(async () => {
    setFullscreenError(undefined)
    if (document.fullscreenElement !== document.documentElement) {
      await enterFullscreen()
      return
    }
    try {
      await document.exitFullscreen()
    } catch {
      setFullscreenError(t`Could not exit browser fullscreen. Try again or press Escape.`)
    }
  }, [enterFullscreen, t])
  const fullscreenControl = (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="bg-background min-h-11 min-w-11"
      aria-label={fullscreen ? t`Exit fullscreen` : t`Enter fullscreen`}
      title={fullscreen ? t`Exit fullscreen` : t`Enter fullscreen`}
      onClick={() => void toggleFullscreen()}
    >
      {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
    </Button>
  )
  return (
    <RequireAuth>
      <StoreLayout
        immersive
        fullscreenControl={fullscreenControl}
      >
        <OrderingContent
          key={location.key}
          onEnterFullscreen={() => {
            void enterFullscreen()
          }}
          fullscreenError={fullscreenError}
        />
      </StoreLayout>
    </RequireAuth>
  )
}
