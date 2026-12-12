import { useEffect, useRef, useState } from "react"
import { lookupSpotify } from "../api"
import { songKey } from "./useLiveTrack"

// Songs looked up so far, shared by every card: songKey -> Spotify's answer
const found = new Map()
const asking = new Map()

function lookUp(track) {
  const key = songKey(track)
  if (!asking.has(key)) {
    const ask = lookupSpotify(track.title, track.artist)
      .then(({ data }) => {
        // A login problem or an outage isn't kept: the card asks again next time
        if (["found", "not_found"].includes(data.spotify_status)) found.set(key, data)
      })
      .catch(() => {})
      .finally(() => asking.delete(key))
    asking.set(key, ask)
  }
  return asking.get(key)
}

// A song marked lookup_pending (SomaFM's recently played) gets its Spotify
// cover and links once its card comes into view, not before. Returns the ref
// for the card and the song to show.
export function useSpotifyLookup(track) {
  const ref = useRef(null)
  const [, answered] = useState(0)
  const key = songKey(track)
  const wanted = Boolean(track?.lookup_pending) && !found.has(key)

  useEffect(() => {
    const card = ref.current
    if (!wanted || !card) return
    let active = true
    const watch = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return
      watch.disconnect()
      lookUp(track).then(() => { if (active) answered(n => n + 1) })
    })
    watch.observe(card)
    return () => { active = false; watch.disconnect() }
    // The song is what matters, not a new object for the same song
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, wanted])

  const answer = found.get(key)
  if (!answer) return [ref, track]
  // No cover on Spotify: keep the picture the song already has
  return [ref, { ...track, ...answer, image: answer.image || track.image, lookup_pending: false }]
}
