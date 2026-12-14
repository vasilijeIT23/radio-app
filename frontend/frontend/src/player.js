import { useSyncExternalStore } from "react"
import { sendHeartbeat } from "./api"
import { rememberedVolume, rememberVolume } from "./hooks/useVolume"
import { startRecognizing, stopRecognizing } from "./recognizer"

// The one stream the app plays. It keeps playing when its page is left, and
// the home page shows it in a bar at the bottom (NowPlayingBar). Opening
// another station's page changes it.
//
// A station, as the pages give it (see PlayerLayout):
//   key          the id songs are liked with: "FIP_ROCK", "RP_1", "SOMA_groovesalad"
//   name         "FIP Rock", "SomaFM · Groove Salad"
//   page         where its page is: "/fip"
//   logo         the radio's logo, for when there is no cover
//   stream_url, stream_type ("hls" or not)
//   volume       how loud it starts, until the listener picks a volume
//   live         { id, load, options }: how to ask what plays (useLiveTrack)
//   recognize    the id of a station whose songs are found by listening
//   heartbeat    Radio France: tell the server someone listens, while it plays

const BUFFER_DELAY_S = 15    // HLS only: sit 15s behind live so the card
                             // updates before you hear the song
const HEARTBEAT_MS   = 30000

let audio  = null
let hls    = null
let tuning = 0     // counts the stations tuned to, so a slow start can tell it is too late
// seen: the song the station's page showed last, until the bar has its own
let state = { station: null, playing: false, volume: rememberedVolume(), seen: null }
const listeners = new Set()

function set(patch) {
  state = { ...state, ...patch }
  follow()
  listeners.forEach(l => l())
}

// Songs of stations.json are found only while the station plays
function follow() {
  const id = state.station?.recognize
  if (id && state.playing) startRecognizing(id)
  else stopRecognizing()
}

const volumeFor = (station) => state.volume ?? station?.volume ?? 0.5

// The <audio>, made the first time something plays. It is not part of any
// page, so leaving a page doesn't stop it.
function media() {
  if (audio) return audio
  audio = document.createElement("audio")
  audio.preload = "auto"
  document.body.append(audio)
  // From the element itself: a pause from the station before can arrive after the next one started
  const sync = () => { if (state.playing === audio.paused) set({ playing: !audio.paused }) }
  audio.addEventListener("play",  sync)
  audio.addEventListener("pause", sync)
  setInterval(() => {
    if (state.playing && state.station?.heartbeat) sendHeartbeat().catch(() => {})
  }, HEARTBEAT_MS)
  return audio
}

function stopStream() {
  hls?.destroy()
  hls = null
  audio.pause()
  audio.removeAttribute("src")
  audio.load()   // stops downloading the old stream
}

// Resolves false when another station was picked while hls.js loaded
async function startStream(station, n) {
  if (station.stream_type !== "hls") {
    audio.src = station.stream_url
    return true
  }
  const { default: Hls } = await import("hls.js")
  if (n !== tuning) return false
  if (Hls.isSupported()) {
    hls = new Hls()
    hls.loadSource(station.stream_url)
    hls.attachMedia(audio)
  } else if (audio.canPlayType("application/vnd.apple.mpegurl")) {
    audio.src = station.stream_url
  }
  return true
}

// Plays the station, unless it is the one playing already. autoPlay: start it
// at once (browsers may block that until the page has been clicked).
export function tune(station, { autoPlay = true } = {}) {
  if (state.station?.key === station.key) {
    // Its name may arrive after its stream (the channels load later)
    if (state.station.name !== station.name) set({ station: { ...state.station, name: station.name } })
    return
  }
  media()
  stopStream()
  audio.volume = volumeFor(station)
  set({ station, playing: false, seen: null })
  const n = ++tuning
  startStream(station, n).then(ok => { if (ok && autoPlay && n === tuning) play() })
}

export function play() {
  if (!audio || !state.station) return
  if (state.station.stream_type === "hls") {
    const duration = audio.duration
    if (duration && isFinite(duration)) {
      audio.currentTime = Math.max(duration - BUFFER_DELAY_S, 0)
    }
  }
  audio.play().catch(() => set({ playing: false }))
}

export function pause() {
  audio?.pause()
}

export function toggle() {
  if (state.playing) pause()
  else play()
}

export function setVolume(value) {
  rememberVolume(value)
  if (audio) audio.volume = value
  set({ volume: value })
}

// The song a station's page shows, so the bar has it at once
export function noteTrack(key, track) {
  if (state.station?.key === key && state.seen !== track) set({ seen: track })
}

const subscribe = (onChange) => {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

// { station, playing, volume, seen }
export function usePlayer() {
  const now = useSyncExternalStore(subscribe, () => state)
  return { ...now, volume: volumeFor(now.station) }
}
