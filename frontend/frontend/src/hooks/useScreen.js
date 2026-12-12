import { useState, useCallback, useSyncExternalStore } from "react"

// These match the @container sizes in App.css
export const WIDE = "(min-width: 640px), (max-height: 519.98px)"   // lyrics have their own box
export const BIG  = "(min-width: 1024px) and (min-height: 561px)"  // history has its own box
// A phone, upright or sideways: the home page has a bar at the bottom
export const PHONE = "(max-width: 639.98px), (max-height: 519.98px)"

export function useMediaQuery(query) {
  const subscribe = useCallback((onChange) => {
    const media = window.matchMedia(query)
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [query])
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}

// An open/closed panel. Where the screen has room it starts open and the choice
// is remembered; where it would cover other things it always starts closed.
export function usePanel(storageKey, hasRoom) {
  const [roomyOpen, setRoomyOpen] = useState(() => {
    try { return localStorage.getItem(storageKey) !== "closed" } catch { return true }
  })
  const [smallOpen, setSmallOpen] = useState(false)

  const open = hasRoom ? roomyOpen : smallOpen
  const toggle = () => {
    if (!hasRoom) return setSmallOpen(!smallOpen)
    setRoomyOpen(!roomyOpen)
    try { localStorage.setItem(storageKey, roomyOpen ? "closed" : "open") } catch { /* private window */ }
  }
  return [open, toggle]
}
