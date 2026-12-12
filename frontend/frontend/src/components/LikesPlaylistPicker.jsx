import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { getPlaylists, setLikesPlaylist, SPOTIFY_LOGIN_URL } from "../api"
import { loadLikes, plural, say, setLikes } from "../hooks/useLikes"
import { errorCode } from "../spotifyMessages"

// Which Spotify playlist liked songs go in
function LikesPlaylistPicker({ current, onClose }) {
  const [playlists, setPlaylists] = useState([])
  // loading | ready | not_connected | error
  const [listState, setListState] = useState("loading")
  const [saving, setSaving] = useState(null)
  const [problem, setProblem] = useState(null)
  const modalRef = useRef(null)

  useEffect(() => { modalRef.current?.focus() }, [])

  useEffect(() => {
    let active = true
    getPlaylists()
      .then(res => { if (active) { setPlaylists(res.data || []); setListState("ready") } })
      .catch(err => { if (active) setListState(errorCode(err) === "not_connected" ? "not_connected" : "error") })
    return () => { active = false }
  }, [])

  const pick = async (pl) => {
    if (saving) return
    setSaving(pl.id)
    setProblem(null)
    try {
      const { data } = await setLikesPlaylist(pl.id, pl.name)
      setLikes({ playlist: data.playlist, waiting: data.waiting })
      loadLikes()
      if (data.spotify !== "ok") say(`Liked songs go in ${pl.name} · Spotify didn't take them all, try again later`)
      else if (data.added) say(`${plural(data.added, "liked song")} added to ${pl.name}`)
      else say(`Liked songs go in ${pl.name}`)
      onClose()
    } catch {
      setSaving(null)
      setProblem("Couldn't change the playlist. Try again.")
    }
  }

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" ref={modalRef} tabIndex={-1} role="dialog" aria-label="Spotify playlist for liked songs" onClick={e => e.stopPropagation()}>
        <p className="modal-title">Spotify playlist for liked songs</p>
        <p className="modal-note">Every song you like goes in this playlist too. The songs liked so far are added to it.</p>

        {listState === "loading" && <p className="modal-note">Loading playlists...</p>}
        {listState === "error" && <p className="modal-error">Couldn't load your playlists.</p>}
        {listState === "not_connected" && (
          <p className="modal-error">
            Spotify isn't connected.{" "}
            <a className="spotify-connect" href={SPOTIFY_LOGIN_URL}>Connect Spotify</a>
          </p>
        )}
        {listState === "ready" && playlists.length === 0 && (
          <p className="modal-note">You have no playlists yet. Create one in Spotify first.</p>
        )}

        <ul className="playlist-list">
          {playlists.map(pl => (
            <li key={pl.id} className={pl.id === (saving || current) ? "active" : ""} onClick={() => pick(pl)}>
              {pl.name}{saving === pl.id ? " · adding songs..." : ""}
            </li>
          ))}
        </ul>
        {problem && <p className="modal-error">{problem}</p>}
      </div>
    </div>,
    document.body
  )
}

export default LikesPlaylistPicker
