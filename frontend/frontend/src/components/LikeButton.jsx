import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { likeId, say, toggleLike, useLikes } from "../hooks/useLikes"
import { PHONE, useMediaQuery } from "../hooks/useScreen"
import { HEART } from "../icons"

// What happened in Spotify, said in a short note after the heart is pressed
const LIKED = {
  added:         (pl) => `Liked · added to ${pl}`,
  in_playlist:   (pl) => `Liked · already in ${pl}`,
  no_playlist:   (pl, where) => `Liked · pick a Spotify playlist for liked songs ${where}`,
  not_found:     ()   => "Liked · this song isn't on Spotify",
  not_connected: ()   => "Liked · Spotify isn't connected, it goes in the playlist later",
  error:         ()   => "Liked · Spotify didn't answer, it goes in the playlist later",
}
const UNLIKED = {
  not_connected: (pl) => `Removed · still in ${pl}, Spotify isn't connected`,
  error:         (pl) => `Removed · still in ${pl}, Spotify didn't answer`,
}

// The heart: likes the song, or unlikes it if it is liked.
// stationId and stationName say where it was heard.
function LikeButton({ track, stationId, stationName, className = "" }) {
  const { songs, playlist } = useLikes()
  const [busy, setBusy] = useState(false)
  const id = likeId(track)
  const liked = Boolean(track?.title) && songs.some(s => s.id === id)
  const name = playlist?.name || "the playlist"
  // Where the playlist is picked
  const pickIn = useMediaQuery(PHONE) ? "in the Liked tab" : "on the Liked songs page"

  const press = async () => {
    if (busy) return
    setBusy(true)
    try {
      const { liked: now, spotify } = await toggleLike(track, { stationId, stationName })
      if (now) say((LIKED[spotify] || LIKED.error)(name, pickIn))
      else say(UNLIKED[spotify]?.(name) || "Removed from liked songs")
    } catch {
      say("Couldn't reach the server, try again")
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      className={`like-btn${liked ? " liked" : ""} ${className}`}
      onClick={press}
      disabled={!track?.title}
      aria-pressed={liked}
      aria-label={liked ? "Remove from liked songs" : "Like"}
      title={liked ? "Remove from liked songs" : "Like"}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={HEART} /></svg>
    </button>
  )
}

// The last note, for a few seconds. One per page.
export function LikeNotice() {
  const { notice } = useLikes()
  const [hidden, setHidden] = useState(0)

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setHidden(notice.n), 3200)
    return () => clearTimeout(t)
  }, [notice])

  if (!notice || notice.n === hidden) return null
  return createPortal(<p key={notice.n} className="like-note" role="status">{notice.text}</p>, document.body)
}

export default LikeButton
