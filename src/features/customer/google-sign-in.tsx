import { useLingui } from '@lingui/react/macro'
import { useEffect, useRef, useState } from 'react'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string
            callback: (response: { credential: string }) => void
          }) => void
          renderButton: (element: HTMLElement, options: { theme: string; size: string }) => void
        }
      }
    }
  }
}

export function GoogleSignIn({ onCredential }: { onCredential: (credential: string) => void }) {
  const { t } = useLingui()
  const target = useRef<HTMLDivElement>(null)
  const callback = useRef(onCredential)
  const [failed, setFailed] = useState(false)
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

  useEffect(() => {
    callback.current = onCredential
  }, [onCredential])
  useEffect(() => {
    if (!clientId) return
    let active = true
    let script = document.querySelector<HTMLScriptElement>('script[data-google-identity]')
    if (!script) {
      script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.dataset.googleIdentity = 'true'
      document.head.appendChild(script)
    }
    const renderButton = () => {
      if (!active || !target.current || !window.google) return
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: response => callback.current(response.credential),
      })
      target.current.replaceChildren()
      window.google.accounts.id.renderButton(target.current, { theme: 'outline', size: 'large' })
    }
    const fail = () => {
      if (active) setFailed(true)
    }
    script.addEventListener('load', renderButton)
    script.addEventListener('error', fail)
    if (window.google) renderButton()
    return () => {
      active = false
      script.removeEventListener('load', renderButton)
      script.removeEventListener('error', fail)
    }
  }, [clientId])

  if (!clientId || failed)
    return <p role="alert">{t`Google sign-in is unavailable. Please try again later.`}</p>
  return <div ref={target} />
}
