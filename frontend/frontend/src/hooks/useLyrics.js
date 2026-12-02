import { useState, useEffect, useRef } from "react"
import { getLyrics } from "../api"
import { songKey } from "./useLiveTrack"

// Lyrics of the current song, loaded only while the lyrics are open.
// status: "none" | "loading" | "ready" | "missing" | "error"
export function useLyrics(track, open) {
  const [state, setState] = useState({ key: null, text: "", status: "none" })
  const loadedKey  = useRef(null)
  const pendingKey = useRef(null)
  const currentKey = useRef(null)

  const key    = songKey(track)
  const title  = track?.title
  const artist = track?.artist

  useEffect(() => { currentKey.current = key }, [key])

  useEffect(() => {
    // The server can't search without an artist
    if (!open || !title || !artist) return
    if (loadedKey.current === key || pendingKey.current === key) return
    pendingKey.current = key
    const done = () => { if (pendingKey.current === key) pendingKey.current = null }

    // Closing the panel doesn't cancel the search: a search is slow, and the
    // answer is still right when the panel opens again for the same song.
    getLyrics(title, artist)
      .then(res => {
        done()
        if (currentKey.current !== key) return
        loadedKey.current = key
        const text = res.data.lyrics || ""
        setState({ key, text, status: text ? "ready" : "missing" })
      })
      .catch(() => {
        done()
        if (currentKey.current === key) setState({ key, text: "", status: "error" })
      })
  }, [open, key, title, artist])

  if (!title) return { text: "", status: "none" }
  if (!artist) return { text: "", status: "missing" }
  if (state.key !== key) return { text: "", status: "loading" }
  return { text: state.text, status: state.status }
}
