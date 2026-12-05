import { useCallback, useEffect, useState } from 'react'

import type { StaffMember } from '@/features/ordering/domain/ordering'

const IDLE_TIMEOUT = 60_000
const activityEvents = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'click'] as const

export function useOrderingStaffSelection() {
  const [staff, setStaff] = useState<StaffMember>()
  const lock = useCallback(() => setStaff(undefined), [])

  useEffect(() => {
    if (!staff) return
    let deadline = Date.now() + IDLE_TIMEOUT
    let timer = setTimeout(lock, IDLE_TIMEOUT)
    function checkDeadline() {
      if (Date.now() < deadline) return false
      lock()
      return true
    }
    function activity(event: Event) {
      // Capture the first interaction too, when background-tab timers were delayed.
      if (checkDeadline()) {
        event.preventDefault()
        event.stopImmediatePropagation()
        return
      }
      deadline = Date.now() + IDLE_TIMEOUT
      clearTimeout(timer)
      timer = setTimeout(lock, IDLE_TIMEOUT)
    }
    for (const event of activityEvents) window.addEventListener(event, activity, { capture: true })
    window.addEventListener('focus', checkDeadline)
    document.addEventListener('visibilitychange', checkDeadline)
    return () => {
      clearTimeout(timer)
      for (const event of activityEvents)
        window.removeEventListener(event, activity, { capture: true })
      window.removeEventListener('focus', checkDeadline)
      document.removeEventListener('visibilitychange', checkDeadline)
    }
  }, [staff, lock])

  return { staff, selectStaff: setStaff, lock }
}
