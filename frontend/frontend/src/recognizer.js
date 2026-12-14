import { useSyncExternalStore } from "react"
import { recognizeCustom } from "./api"

// What plays on a station of the server's stations.json, found by listening to
// it. It runs while the station plays, on its page or not (see player.js):
// asked again shortly before each song ends, and after a while when it fails.
// status: idle | recognizing | retrying | playing | failed | ratelimit

const SCHEDULE_AHEAD  = 15000
const MAX_FAILURES    = 5
const RETRY_DELAY     = 30000
const NO_TIMING_DELAY = 15000

export const RECOGNITION_LABELS = {
  idle:        "Press play to start",
  recognizing: "Recognizing...",
  retrying:    "Retrying...",
  playing:     "Now playing",
  failed:      "Recognition failed",
  ratelimit:   "Daily limit reached",
}

const IDLE = { id: null, status: "idle", track: null }

let state = IDLE
const listeners = new Set()
let running    = false
let generation = 0      // a new one for each start, so loops from before stop
let timeout    = null
let failures   = 0

function set(patch) {
  state = { ...state, ...patch }
  listeners.forEach(l => l())
}

function nextDelay(endsAt) {
  const msLeft = endsAt ? (endsAt * 1000) - Date.now() : null
  return msLeft !== null ? Math.max(msLeft - SCHEDULE_AHEAD, 5000) : NO_TIMING_DELAY
}

export function startRecognizing(id) {
  if (running && state.id === id) return
  stopRecognizing()
  // The last song stays while it is the same station
  if (state.id !== id) set({ id, status: "idle", track: null })
  running  = true
  failures = 0
  recognize(false, ++generation)
}

export function stopRecognizing() {
  if (!running) return
  running = false
  generation += 1
  clearTimeout(timeout)
  set({ status: "idle" })
}

async function recognize(isRetry, gen) {
  const stale = () => !running || gen !== generation
  if (stale()) return
  set({ status: isRetry ? "retrying" : "recognizing" })

  const again = (delay, retry) => {
    clearTimeout(timeout)
    timeout = setTimeout(() => recognize(retry, gen), delay)
  }

  try {
    const { data } = await recognizeCustom(state.id)
    if (stale()) return

    if (!data.recognized) {
      failures += 1
      if (failures >= MAX_FAILURES) return set({ status: "failed" })
      again(RETRY_DELAY, true)
      return set({ status: state.track ? "playing" : "retrying" })
    }

    failures = 0
    set({ track: data.track, status: "playing" })
    again(nextDelay(data.track.ends_at), false)
  } catch (err) {
    if (stale()) return
    // Recognition limit reached (HTTP 429). Keep retrying: the limit is on
    // the backup service only, so Shazam may still name the next song.
    const limited = err.response?.status === 429
    if (limited) set({ status: "ratelimit" })
    failures += 1
    if (failures >= MAX_FAILURES) return set({ status: limited ? "ratelimit" : "failed" })
    again(RETRY_DELAY, true)
  }
}

const subscribe = (onChange) => {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

// { status, track } of one station; idle and no song for any other
export function useRecognition(id) {
  const now = useSyncExternalStore(subscribe, () => state)
  return now.id === id ? now : IDLE
}
