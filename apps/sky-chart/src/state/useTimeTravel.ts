// Playback state: offset of the displayed moment from the birth, play/pause, speed and direction.
import { useCallback, useEffect, useRef, useState } from 'react'
import { MAX_UTC_MS, MIN_UTC_MS } from '../astro/time'
import { SPEEDS } from './timeTravel'

/** Minimum delay between two displayed frames during playback: about 30 frames per second. */
const FRAME_MS = 33

export interface TimeTravel {
  offsetMs: number
  playing: boolean
  speedIndex: number
  direction: 1 | -1
  setOffset: (offsetMs: number) => void
  setPlaying: (playing: boolean) => void
  setSpeedIndex: (index: number) => void
  setDirection: (direction: 1 | -1) => void
}

export function useTimeTravel(birthMs: number): TimeTravel {
  const [offsetMs, setOffsetMs] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speedIndex, setSpeedIndex] = useState(2)
  const [direction, setDirection] = useState<1 | -1>(1)
  const offsetRef = useRef(0)

  const setOffset = useCallback((value: number) => {
    const clamped = Math.min(MAX_UTC_MS - birthMs, Math.max(MIN_UTC_MS - birthMs, value))
    offsetRef.current = clamped
    setOffsetMs(clamped)
  }, [birthMs])

  useEffect(() => {
    if (!playing) return undefined
    let frame = 0
    let last = performance.now()
    let shown = last
    const tick = (now: number) => {
      const elapsed = Math.min(now - last, 100)
      last = now
      const next = offsetRef.current + (elapsed / 1000) * SPEEDS[speedIndex].msPerSecond * direction
      const limit = direction > 0 ? MAX_UTC_MS - birthMs : MIN_UTC_MS - birthMs
      const reached = direction > 0 ? next >= limit : next <= limit
      offsetRef.current = reached ? limit : next
      if (reached) {
        setOffsetMs(limit)
        setPlaying(false)
        return
      }
      if (now - shown >= FRAME_MS) {
        shown = now
        setOffsetMs(offsetRef.current)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, speedIndex, direction, birthMs])

  return { offsetMs, playing, speedIndex, direction, setOffset, setPlaying, setSpeedIndex, setDirection }
}
