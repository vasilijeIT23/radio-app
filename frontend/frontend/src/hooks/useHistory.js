import { useState, useEffect, useRef } from "react"

const NONE = []
const LOADING = { tracks: NONE, status: "loading" }

// Recently played songs of one station. Reloads when refreshKey changes (a new
// song started) and, if given, every `interval` ms. A failed reload keeps the
// list that is already showing. status: "loading" | "ready" | "error"
export function useRecent(id, load, refreshKey, interval = null) {
  const [state, setState] = useState({ id: null, tracks: NONE, status: "loading" })
  const currentId = useRef(id)
  const asked     = useRef(0)
  const answered  = useRef(0)

  useEffect(() => { currentId.current = id }, [id])

  useEffect(() => {
    if (id == null) return

    const fetchTracks = () => {
      const number = ++asked.current
      // A reload doesn't cancel the one before it: if that one answers first,
      // show it. Only drop answers for another station, or older than shown.
      const isStale = () => currentId.current !== id || number < answered.current
      load(id)
        .then(res => {
          if (isStale()) return
          answered.current = number
          setState({ id, tracks: res.data || NONE, status: "ready" })
        })
        .catch(() => {
          if (isStale()) return
          setState(prev => prev.id === id ? prev : { id, tracks: NONE, status: "error" })
        })
    }

    fetchTracks()
    const timer = interval ? setInterval(fetchTracks, interval) : null
    return () => clearInterval(timer)
  }, [id, load, refreshKey, interval])

  return state.id === id ? state : LOADING
}

// The last song of every station in a group, for the station cards
export function useLastPlayed(load, refreshKey) {
  const [lastPlayed, setLastPlayed] = useState({})

  useEffect(() => {
    let active = true
    load().then(res => { if (active) setLastPlayed(res.data || {}) }).catch(() => {})
    return () => { active = false }
  }, [load, refreshKey])

  return lastPlayed
}
