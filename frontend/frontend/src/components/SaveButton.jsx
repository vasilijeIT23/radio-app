import { useState, useEffect } from "react"
import { getPlaylists, getDefaults, saveTrack, setDefault } from "../api"

function SaveButton({ track, stationId }) {
  const [open, setOpen]           = useState(false)
  const [playlists, setPlaylists] = useState([])
  const [selected, setSelected]   = useState(null)
  const [remember, setRemember]   = useState(false)
  const [status, setStatus]       = useState(null)

  useEffect(() => {
    if (!open) return
    getPlaylists().then(res => setPlaylists(res.data))
    getDefaults().then(res => {
      const def = res.data[stationId]
      if (def) setSelected(def)
    })
  }, [open, stationId])

  const handleSave = async () => {
    if (!selected) return
    setStatus("saving")
    try {
      if (remember) await setDefault(stationId, selected)
      await saveTrack(track.title, track.artist, selected)
      setStatus("saved")
      setTimeout(() => { setOpen(false); setStatus(null) }, 1500)
    } catch {
      setStatus("error")
    }
  }

  return (
    <>
      <button className="save-btn" onClick={() => setOpen(true)}>
        Save to Spotify
      </button>

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <p className="modal-title">Save to playlist</p>
            <p className="modal-track">{track.artist} — {track.title}</p>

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
                disabled={!selected || status === "saving"}
              >
                {status === "saving" ? "Saving..." : status === "saved" ? "Saved ✓" : "Save"}
              </button>

              {status === "error" && (
                <p className="modal-error">Something went wrong. Try again.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default SaveButton
