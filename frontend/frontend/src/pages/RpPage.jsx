import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getRpChannels, getRpRecent, getRpRecentAll } from "../api"
import RpNowPlaying from "../components/RpNowPlaying"
import RadioCard from "../components/RadioCard"
import SaveButton from "../components/SaveButton"
import TrackInfoButtons from "../components/TrackInfoButtons"
import "../App.css"

function RpPage() {
  const navigate = useNavigate()
  const [channels, setChannels]     = useState([])
  const [chan, setChan] = useState(() => localStorage.getItem("lastRpChan") || "3")
  const [lastPlayed, setLastPlayed] = useState({})
  const [recentTracks, setRecent]   = useState([])
  const [showRecent, setShowRecent] = useState(false)

  useEffect(() => {
    getRpChannels().then(res => setChannels(res.data)).catch(() => {})
  }, [])

  useEffect(() => {
    getRpRecentAll().then(res => setLastPlayed(res.data)).catch(() => {})
    getRpRecent(chan).then(res => setRecent(res.data)).catch(() => {})
  }, [chan])

  const channel = channels.find(c => String(c.chan) === String(chan))

  return (
    <div className="app">
      <header className="app-header">
        <button className="back-btn" onClick={() => navigate('/')}>← Back</button>
        <span className="app-logo">RP</span>
      </header>

      <main className="app-main">
        <div className="two-col">
          <div className="col-left">
            {channel && <RpNowPlaying key={channel.chan} channel={channel} />}
          </div>

          <div className="col-right">
            <nav className="station-list">
              {channels.map(c => (
                <RadioCard
                  key={c.chan}
                  station={{ id: String(c.chan), title: c.title }}
                  selected={String(chan)}
                  lastTrack={lastPlayed[String(c.chan)]}
                  onSelect={(id) => {
                    setChan(id)
                    localStorage.setItem("lastRpChan", id)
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
                          <SaveButton track={t} stationId={`RP_${chan}`} />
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

export default RpPage