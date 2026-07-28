import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getLinnChannels, getLinnRecent, getLinnRecentAll } from "../api"
import LinnNowPlaying from "../components/LinnNowPlaying"
import RadioCard from "../components/RadioCard"
import SaveButton from "../components/SaveButton"
import TrackInfoButtons from "../components/TrackInfoButtons"
import "../App.css"

function LinnPage() {
  const navigate = useNavigate()
  const [channels, setChannels]     = useState([])
  const [cid, setCid]               = useState(() => localStorage.getItem("lastLinnChan") || "LINN")
  const [lastPlayed, setLastPlayed] = useState({})
  const [recentTracks, setRecent]   = useState([])
  const [showRecent, setShowRecent] = useState(false)

  useEffect(() => {
    getLinnChannels().then(res => setChannels(res.data)).catch(() => {})
  }, [])

  useEffect(() => {
    getLinnRecentAll().then(res => setLastPlayed(res.data)).catch(() => {})
    getLinnRecent(cid).then(res => setRecent(res.data)).catch(() => {})
  }, [cid])

  const channel = channels.find(c => c.id === cid)

  return (
    <div className="app">
      <header className="app-header">
        <button className="back-btn" onClick={() => navigate('/')}>← Back</button>
        <span className="app-logo">LINN</span>
      </header>

      <main className="app-main">
        <div className="two-col">
          <div className="col-left">
            {channel && <LinnNowPlaying key={channel.id} channel={channel} />}
          </div>

          <div className="col-right">
            <nav className="station-list">
              {channels.map(c => (
                <RadioCard
                  key={c.id}
                  station={{ id: c.id, title: c.name }}
                  selected={cid}
                  lastTrack={lastPlayed[c.id]}
                  onSelect={(id) => {
                    setCid(id)
                    localStorage.setItem("lastLinnChan", id)
                    setShowRecent(false)
                  }}
                />
              ))}
            </nav>
          </div>
        </div>

        <button className="unsaved-toggle" onClick={() => setShowRecent(!showRecent)}>
          {showRecent ? "▲ Hide recent" : "▼ Recently played"}
        </button>

        {showRecent && (
          recentTracks.length === 0
            ? <p className="recent-panel-header">No recent tracks found.</p>
            : (
              <div>
                <p className="recent-panel-header">Recently played · {recentTracks.length} tracks</p>
                <div className="recent-grid">
                  {recentTracks.map((t, i) => (
                    <div key={i} className="track-card">
                      {t.image
                        ? <img className="track-card-image" src={t.image} alt={t.title} />
                        : <div className="track-card-placeholder">♪</div>}
                      <div className="track-card-body">
                        <TrackInfoButtons track={t} vertical />
                        <div className="track-card-actions">
                          <SaveButton track={t} stationId={cid} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
        )}
      </main>
    </div>
  )
}

export default LinnPage