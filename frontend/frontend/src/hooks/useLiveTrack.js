import { useState, useEffect } from "react"

const LOOKUP_RETRY = 20000

function nextDelay(track, sameAsBefore, noTimingDelay, pastEndDelay) {
  let delay = noTimingDelay
  if (track?.ends_at) {
    const msLeft = (track.ends_at * 1000) - Date.now()
    // Already over: the server doesn't know the next song yet. Ask again soon,
    // and less often if it keeps giving the same song.
    if (msLeft > 0) delay = Math.max(msLeft + 2000, 5000)
    else delay = sameAsBefore ? pastEndDelay : 5000
  }
  // Spotify lookup failed: ask again soon instead of at the end of the song
  const lookupFailed = ["error", "not_connected"].includes(track?.spotify_status)
  return lookupFailed ? Math.min(delay, LOOKUP_RETRY) : delay
}

// Keeps asking the server what is playing on one station.
// status: "loading" | "playing" | "empty" (nothing playing) | "error"
//         "ended" = nothing playing now, still showing the last song
export function useLiveTrack(id, load, {
  noTimingDelay = 20000,
  pastEndDelay  = 15000,
  errorDelay    = 15000,
  keepLast      = false,   // keep showing the last song when there is no new one
} = {}) {
  const [state, setState] = useState({ id: null, track: null, status: "loading" })

  useEffect(() => {
    if (id == null) return
    let timeout
    let active = true
    let lastKey = null

    const fetchTrack = async () => {
      let delay = errorDelay
      try {
        const { data } = await load(id)
        if (!active) return
        setState({ id, track: data, status: "playing" })
        delay = nextDelay(data, songKey(data) === lastKey, noTimingDelay, pastEndDelay)
        lastKey = songKey(data)
      } catch (err) {
        if (!active) return
        const empty = err.response?.status === 404
        setState(prev => {
          if (keepLast && prev.id === id && prev.track) {
            return empty ? { ...prev, status: "ended" } : prev
          }
          return { id, track: null, status: empty ? "empty" : "error" }
        })
      }
      timeout = setTimeout(fetchTrack, delay)
    }

    fetchTrack()
    return () => {
      active = false
      clearTimeout(timeout)
    }
  }, [id, load, noTimingDelay, pastEndDelay, errorDelay, keepLast])

  // Until the new station answers, don't show the previous station's song
  if (state.id !== id) return { track: null, status: "loading" }
  return { track: state.track, status: state.status }
}

export const LIVE_LABELS = {
  loading: "Loading...",
  playing: "Now playing",
  ended:   "Last played",
  empty:   "Nothing playing",
  error:   "Song info unavailable",
}

// Changes when the song changes, and only then
export const songKey = (track) => track ? `${track.title}|${track.artist}` : ""
