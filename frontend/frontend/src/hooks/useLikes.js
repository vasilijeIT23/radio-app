import { useEffect, useSyncExternalStore } from "react"
import { getLikes, likeSong, unlikeSong } from "../api"

// The liked songs, shared by every heart and the Liked songs page.
// status: idle | loading | ready | error
let state = { status: "idle", playlist: null, songs: [], waiting: 0 }
const listeners = new Set()

function update(patch) {
  state = { ...state, ...patch }
  listeners.forEach(l => l())
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }
const snapshot = () => state

// Same as the server's id: the song in any letter case is one song
export const likeId = (track) =>
  `${(track?.title || "").trim().toLowerCase()}|${(track?.artist || "").trim().toLowerCase()}`

let loading = null
export function loadLikes() {
  if (!loading) {
    if (state.status !== "ready") update({ status: "loading" })
    loading = getLikes()
      .then(({ data }) => update({ status: "ready", ...data }))
      .catch(() => { if (state.status !== "ready") update({ status: "error" }) })
      .finally(() => { loading = null })
  }
  return loading
}

export function useLikes() {
  const likes = useSyncExternalStore(subscribe, snapshot)
  // Asked once for the whole app; again on a later page if it failed
  useEffect(() => { if (state.status === "idle" || state.status === "error") loadLikes() }, [])
  return likes
}

export const setLikes = update

// A short note at the top of the screen (see LikeNotice)
let noteCount = 0
export const say = (text) => update({ notice: { text, n: ++noteCount } })

// Like or unlike, showing the change at once. Returns what happened in
// Spotify (see the server's likes.like); throws if the server couldn't be reached.
export async function toggleLike(track, where = {}) {
  const id = likeId(track)
  const index = state.songs.findIndex(s => s.id === id)

  if (index >= 0) {
    const song = state.songs[index]
    update({ songs: state.songs.filter(s => s.id !== id) })
    try {
      const { data } = await unlikeSong(song.id)
      update({ waiting: data.waiting })
      return { liked: false, spotify: data.spotify }
    } catch (err) {
      const songs = [...state.songs]
      songs.splice(Math.min(index, songs.length), 0, song)
      update({ songs })
      throw err
    }
  }

  const song = {
    title: track.title, artist: track.artist || "", album: track.album || "", image: track.image || null,
    station_id: where.stationId || null, station_name: where.stationName || null,
  }
  update({ songs: [{ ...song, id, liked_at: Date.now() / 1000 }, ...state.songs] })
  try {
    const { data } = await likeSong(song)
    update({ songs: state.songs.map(s => (s.id === id ? data.song : s)), waiting: data.waiting })
    return { liked: true, spotify: data.spotify }
  } catch (err) {
    update({ songs: state.songs.filter(s => s.id !== id) })
    throw err
  }
}
