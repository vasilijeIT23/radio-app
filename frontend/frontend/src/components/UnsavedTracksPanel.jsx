import { useState, useEffect } from "react"
import { getRecentTracks } from "../api"
import SaveButton from "./SaveButton"
import TrackInfoButtons from "./TrackInfoButtons"

function UnsavedTracksPanel({ stationId = "FIP_CULTES" }) {
  const [tracks, setTracks]   = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  useEffect(() => {
    const fetchTracks = () => {
      getRecentTracks(stationId)
        .then(res => { setTracks(res.data); setLoading(false) })
        .catch(err => { setError(err.response?.data?.error || "Failed to load"); setLoading(false) })
    }

    fetchTracks()
    const interval = setInterval(fetchTracks, 30000)
    return () => clearInterval(interval)
  }, [stationId])

  if (loading) return <p className="recent-panel-header">Loading...</p>
  if (error)   return <p style={{ color: "var(--accent)", fontFamily: "var(--font-mono)", fontSize: "0.75rem" }}>{error}</p>
  if (!tracks.length) return <p className="recent-panel-header">No recent tracks found.</p>

  return (
    <div>
      <p className="recent-panel-header">Recently played · {tracks.length} tracks</p>
      <div className="recent-grid">
        {tracks.map((t, i) => (
          <div key={i} className="track-card">
            {t.image
              ? <img className="track-card-image" src={t.image} alt={t.title} />
              : <div className="track-card-placeholder">♪</div>
            }
            <div className="track-card-body">
              <TrackInfoButtons track={t} vertical />
              <div className="track-card-actions">
                <SaveButton track={t} stationId={stationId} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default UnsavedTracksPanel
