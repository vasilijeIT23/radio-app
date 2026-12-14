import { useState } from "react"

const KEY = "volume"

// The volume the listener last picked, on any station, or null before they pick one
export function rememberedVolume() {
  try {
    const value = parseFloat(localStorage.getItem(KEY))
    return value >= 0 && value <= 1 ? value : null   // NaN fails both
  } catch {
    return null   // private window
  }
}

export function rememberVolume(value) {
  try { localStorage.setItem(KEY, String(value)) } catch { /* private window */ }
}

// The volume the listener last picked, on any station. Until they pick one,
// each player starts at its own level.
export function useVolume(startAt) {
  const [volume, setVolume] = useState(() => rememberedVolume() ?? startAt)

  const pickVolume = (value) => {
    setVolume(value)
    rememberVolume(value)
  }

  return [volume, pickVolume]
}
