import { useState, useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { getPlaylists, getDefaults, saveTrack, setDefault, SPOTIFY_LOGIN_URL } from "../api"
import { errorCode } from "../spotifyMessages"

const SAVE_ERRORS = {
  not_found:     "This song isn't on Spotify, so it wasn't saved.",
  not_connected: "Spotify isn't connected.",
}

function SaveButton({ track, stationId, onOpenChange }) {
  const [open, setOpen]           = useState(false)
  const [playlists, setPlaylists] = useState([])
  const [selected, setSelected]   = useState(null)
  const [remember, setRemember]   = useState(false)
  const [status, setStatus]       = useState(null)
  const [error, setError]         = useState(null)
  // null | "loading" | "ready" | "not_connected" | "error"
  const [listState, setListState] = useState(null)
  // The song the window was opened for. The radio moves on while it is open,
  // and the window must not switch to the next song.
  const [song, setSong] = useState(null)
  // Goes up on every open and close, so an answer that arrives late can't
  // change a window that was opened for another song.
  const windowId = useRef(0)
  const modalRef = useRef(null)

  // Move the keyboard into the window, so Enter doesn't press what is behind it
  useEffect(() => {
    if (open) modalRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    let active = true

    getPlaylists()
      .then(res => {
        if (!active) return
        setPlaylists(res.data || [])
        setListState("ready")
      })
      .catch(err => {
        if (!active) return
        setListState(errorCode(err) === "not_connected" ? "not_connected" : "error")
      })

    getDefaults()
      .then(res => {
        const def = res.data[stationId]
        // Don't override a playlist that was picked while this was loading
        if (active && def) setSelected(current => current ?? def)
      })
      .catch(() => {})

    return () => { active = false }
  }, [open, stationId])

  const handleClose = () => {
    windowId.current += 1
    setOpen(false)
    setStatus(null)
    onOpenChange?.(false)
  }

  const handleOpen = () => {
    if (open) return
    onOpenChange?.(true)
    windowId.current += 1
    setSong({ title: track.title, artist: track.artist })
    setSelected(null)
    setRemember(false)
    setStatus(null)
    setError(null)
    setPlaylists([])
    setListState("loading")
    setOpen(true)
  }

  const handleSave = async () => {
    if (!selected) return
    const id = windowId.current
    setStatus("saving")
    setError(null)
    try {
      if (remember) await setDefault(stationId, selected)
      const res = await saveTrack(song.title, song.artist, selected)
      if (id !== windowId.current) return
      // The server answers 200 even when the song isn't on Spotify
      if (!res.data.saved) {
        setError(SAVE_ERRORS.not_found)
        setStatus("error")
        return
      }
      setStatus("saved")
      setTimeout(() => { if (id === windowId.current) handleClose() }, 1500)
    } catch (err) {
      if (id !== windowId.current) return
      setError(SAVE_ERRORS[errorCode(err)] || "Something went wrong. Try again.")
      setStatus("error")
    }
  }

  return (
    <>
      <button className="save-btn" onClick={handleOpen} disabled={!track}>
        Save to Spotify
      </button>

      {open && createPortal(
        <div className="modal-overlay" onClick={handleClose}>
          <div className="modal" ref={modalRef} tabIndex={-1} role="dialog" aria-label="Save to playlist" onClick={e => e.stopPropagation()}>
            <p className="modal-title">Save to playlist</p>
            <p className="modal-track">{song.artist} — {song.title}</p>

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
                <li
                  key={pl.id}
                  className={pl.id === selected ? "active" : ""}
                  onClick={() => setSelected(pl.id)}
                >
                  {pl.name}
                </li>
              ))}
            </ul>

            <div className="modal-footer">
              <label className="modal-default-label">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={e => setRemember(e.target.checked)}
                />
                Set as default for this station
              </label>

              <button
                className="modal-save-btn"
                onClick={handleSave}
                disabled={!selected || status === "saving" || status === "saved"}
              >
                {status === "saving" ? "Saving..." : status === "saved" ? "Saved ✓" : "Save"}
              </button>

              {status === "error" && <p className="modal-error">{error}</p>}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}

export default SaveButton
