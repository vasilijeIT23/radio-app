import { useState } from "react"

const KEY = "volume"

function remembered() {
  try {
    const value = parseFloat(localStorage.getItem(KEY))
    return value >= 0 && value <= 1 ? value : null   // NaN fails both
  } catch {
    return null   // private window
  }
}

// The volume the listener last picked, on any station. Until they pick one,
// each player starts at its own level.
export function useVolume(startAt) {
  const [volume, setVolume] = useState(() => remembered() ?? startAt)

  const pickVolume = (value) => {
    setVolume(value)
    try { localStorage.setItem(KEY, String(value)) } catch { /* private window */ }
  }

  return [volume, pickVolume]
}
