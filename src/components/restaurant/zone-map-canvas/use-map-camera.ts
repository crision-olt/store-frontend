import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'

import type { MapSize } from '@/features/restaurant/domain/zone-map'

import { VIEW_PADDING } from './constants'

const clampZoom = (zoom: number) => Math.max(0.75, Math.min(1.5, zoom))

export function useMapCamera(size: MapSize, editing: boolean, disabled: boolean) {
  const [zoom, setZoom] = useState(1)
  const [cameraBusy, setCameraBusy] = useState(false)
  const viewport = useRef<HTMLDivElement>(null)
  const [viewportElement, setViewportElement] = useState<HTMLDivElement | null>(null)
  const scroll = useRef({ left: 0, top: 0 })
  const surface = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const liveZoom = useRef(1)
  const pinching = useRef(false)
  const cancelEdit = useRef<(() => void) | undefined>(undefined)
  const suppressClick = useRef(false)
  const points = useRef(new Map<number, { x: number; y: number }>())
  const touch = useRef<
    | {
        mode: 'pan' | 'edit' | 'pinch'
        x: number
        y: number
        scrollX: number
        scrollY: number
        zoom: number
        distance: number
        worldX: number
        worldY: number
      }
    | undefined
  >(undefined)

  const attachViewport = useCallback((element: HTMLDivElement | null) => {
    viewport.current = element
    if (element) {
      element.scrollLeft = scroll.current.left
      element.scrollTop = scroll.current.top
    }
    setViewportElement(element)
  }, [])

  const rememberScroll = useCallback(() => {
    if (viewport.current)
      scroll.current = {
        left: viewport.current.scrollLeft,
        top: viewport.current.scrollTop,
      }
  }, [])

  const registerEdit = useCallback((cancel?: () => void) => {
    cancelEdit.current = cancel
  }, [])
  const isPinching = useCallback(() => pinching.current, [])

  const writeScale = useCallback(
    (next: number) => {
      liveZoom.current = next
      if (surface.current) surface.current.style.transform = `scale(${next})`
      if (frame.current) {
        frame.current.style.width = `${size.width * next + VIEW_PADDING * 2}px`
        frame.current.style.height = `${size.height * next + VIEW_PADDING * 2}px`
      }
    },
    [size],
  )

  const zoomAt = useCallback(
    (next: number, x: number, y: number, worldX: number, worldY: number) => {
      const element = viewport.current
      if (!element) return
      writeScale(clampZoom(next))
      element.scrollLeft = worldX * liveZoom.current + VIEW_PADDING - x
      element.scrollTop = worldY * liveZoom.current + VIEW_PADDING - y
    },
    [writeScale],
  )

  useEffect(() => {
    const element = viewportElement
    if (!element) return
    let timer: ReturnType<typeof setTimeout> | undefined
    function wheel(event: WheelEvent) {
      if (!event.ctrlKey) return
      event.preventDefault()
      if (!element || disabled || points.current.size) return
      const rect = element.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      const worldX = (element.scrollLeft + x - VIEW_PADDING) / liveZoom.current
      const worldY = (element.scrollTop + y - VIEW_PADDING) / liveZoom.current
      const delta =
        event.deltaY *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1)
      setCameraBusy(true)
      zoomAt(liveZoom.current * Math.exp(-delta * 0.005), x, y, worldX, worldY)
      clearTimeout(timer)
      timer = setTimeout(() => {
        setZoom(liveZoom.current)
        setCameraBusy(false)
      }, 100)
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => {
      element.removeEventListener('wheel', wheel)
      clearTimeout(timer)
    }
  }, [disabled, zoom, zoomAt, viewportElement])

  function down(event: PointerEvent<HTMLDivElement>) {
    const element = viewport.current
    if (disabled || event.pointerType !== 'touch' || !element || points.current.size >= 2) return
    const point = { x: event.clientX, y: event.clientY }
    if (!points.current.size) {
      suppressClick.current = false
      const target = event.target instanceof Element ? event.target.closest('button') : null
      touch.current = {
        mode: editing && target ? 'edit' : 'pan',
        ...point,
        scrollX: element.scrollLeft,
        scrollY: element.scrollTop,
        zoom: liveZoom.current,
        distance: 0,
        worldX: 0,
        worldY: 0,
      }
      setCameraBusy(true)
    }
    points.current.set(event.pointerId, point)
    if (points.current.size !== 2 || !touch.current) return
    cancelEdit.current?.()
    pinching.current = true
    suppressClick.current = true
    const [a, b] = [...points.current.values()]
    const rect = element.getBoundingClientRect()
    const x = (a.x + b.x) / 2 - rect.left
    const y = (a.y + b.y) / 2 - rect.top
    touch.current = {
      ...touch.current,
      mode: 'pinch',
      zoom: liveZoom.current,
      scrollX: element.scrollLeft,
      scrollY: element.scrollTop,
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      worldX: (element.scrollLeft + x - VIEW_PADDING) / liveZoom.current,
      worldY: (element.scrollTop + y - VIEW_PADDING) / liveZoom.current,
    }
    for (const id of points.current.keys()) element.setPointerCapture(id)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const element = viewport.current
    const active = touch.current
    if (!points.current.has(event.pointerId) || !element || !active) return
    points.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pinching.current && points.current.size === 2) {
      const [a, b] = [...points.current.values()]
      const rect = element.getBoundingClientRect()
      zoomAt(
        (active.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / active.distance,
        (a.x + b.x) / 2 - rect.left,
        (a.y + b.y) / 2 - rect.top,
        active.worldX,
        active.worldY,
      )
      event.stopPropagation()
    } else if (active.mode === 'pan') {
      const dx = event.clientX - active.x
      const dy = event.clientY - active.y
      if (Math.hypot(dx, dy) > 5) {
        suppressClick.current = true
        element.setPointerCapture(event.pointerId)
        element.scrollLeft = active.scrollX - dx
        element.scrollTop = active.scrollY - dy
      }
    }
  }

  function end(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    if (!points.current.has(event.pointerId)) return
    points.current.delete(event.pointerId)
    if (pinching.current) {
      if (cancelled && touch.current && viewport.current) {
        writeScale(touch.current.zoom)
        viewport.current.scrollLeft = touch.current.scrollX
        viewport.current.scrollTop = touch.current.scrollY
      }
      pinching.current = false
      setZoom(liveZoom.current)
    }
    if (cancelled) {
      cancelEdit.current?.()
      points.current.clear()
    }
    if (!points.current.size) {
      touch.current = undefined
      setCameraBusy(false)
    }
  }

  return {
    zoom,
    cameraBusy,
    attachViewport,
    rememberScroll,
    surface,
    frame,
    isPinching,
    registerEdit,
    handlers: {
      onPointerDownCapture: down,
      onPointerMoveCapture: move,
      onPointerUpCapture: (event: PointerEvent<HTMLDivElement>) => end(event),
      onPointerCancelCapture: (event: PointerEvent<HTMLDivElement>) => end(event, true),
      onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => {
        if (event.target === event.currentTarget) end(event, true)
      },
      onClickCapture: (event: MouseEvent<HTMLDivElement>) => {
        if (suppressClick.current) {
          event.stopPropagation()
          event.preventDefault()
          suppressClick.current = false
        }
      },
    },
  }
}
