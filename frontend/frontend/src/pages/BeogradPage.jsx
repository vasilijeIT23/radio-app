import { useState, useRef, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getBeogradRecent, recognizeBeograd } from "../api"
import SaveButton from "../components/SaveButton"
import SpotifyPlayButton from "../components/SpotifyPlayButton"
import ProgressBar from "../components/ProgressBar"
import BeogradPlayer from "../components/BeogradPlayer"
import TrackInfoButtons from "../components/TrackInfoButtons"
import LyricsPanel from "../components/LyricsPanel"

const MAX_FAILURES   = 5      // stop after 5 consecutive failures
const RETRY_DELAY    = 30000  // wait 30s before retry on speech/fail



function BeogradPage() {
  const navigate                  = useNavigate()
  const [status, setStatus]       = useState("idle")
  const [track, setTrack]         = useState(null)
  const [recentTracks, setRecent] = useState([])
  const [showRecent, setShowRecent] = useState(false)
  const timeoutRef                = useRef(null)
  const failureCount              = useRef(0)
  const currentTrackRef           = useRef(null)
  const activeRef = useRef(true)
  
  // Load persisted recent tracks on mount
  useEffect(() => {
    getBeogradRecent()
      .then(res => setRecent(res.data))
      .catch(() => {})
  }, [])

  useEffect(() => {
  activeRef.current = true
  return () => {
    activeRef.current = false
    clearTimeout(timeoutRef.current)
  }
}, [])

  useEffect(() => {
  return () => clearTimeout(timeoutRef.current)
}, [])

const recognize = async (isRetry = false) => {
  if (!activeRef.current) return
  setStatus(isRetry ? "retrying" : "recognizing")
  try {
    const res = await recognizeBeograd()
    if (!activeRef.current) return  // bailed out while request was in flight
    // ... rest
      const { recognized, track: newTrack, error } = res.data

      if (error === "rate_limit") {
        setStatus("ratelimit")
        return
      }

      if (!recognized) {
        failureCount.current += 1
        if (failureCount.current >= MAX_FAILURES) {
          setStatus("failed")
          return
        }
        // Speech or silence — retry after delay, keep showing last track
        if (activeRef.current) {
          timeoutRef.current = setTimeout(() => recognize(true), RETRY_DELAY)
        }
        if (track) setStatus("playing")
        else setStatus("retrying")
        return
      }

      // Success
      failureCount.current = 0

      if (currentTrackRef.current && currentTrackRef.current.title !== newTrack.title) {
        // Backend already persists this to recent_tracks/BEOGRAD_202.json,
        // just refresh local state from there to stay in sync
        getBeogradRecent()
          .then(res => setRecent(res.data))
          .catch(() => {})
      }

      currentTrackRef.current = newTrack
      setTrack(newTrack)
      setStatus("playing")

 } catch {
      failureCount.current += 1
      if (failureCount.current >= MAX_FAILURES) {
        setStatus("failed")
        return
      }
      if (activeRef.current) {
        timeoutRef.current = setTimeout(() => recognize(true), RETRY_DELAY)
      }
    }
  }

  const start = () => {
    failureCount.current = 0
    recognize(false)
  }

  const stop = () => {
    clearTimeout(timeoutRef.current)
    setStatus("idle")
  }

  useEffect(() => {
    return () => clearTimeout(timeoutRef.current)
  }, [])

  const buttonLabel = {
    idle:       "▶ Start recognition",
    recognizing:"Recognizing...",
    retrying:   "Retrying...",
    playing:    "● Stop",
    failed:     "Recognition failed — try again",
    ratelimit:  "Daily limit reached",
  }[status]

  return (
    <div className="app">
      <header className="app-header">
        <button className="back-btn" onClick={() => { stop(); navigate("/") }}>← Back</button>
        <span className="app-logo">202</span>
      </header>

      <main className="app-main">
        {/* Audio Player */}
                                      <div>
                  <button
                    className={`recognition-btn ${status}`}
                    onClick={status === "idle" || status === "failed" ? start : stop}
                    disabled={status === "recognizing" || status === "retrying" || status === "ratelimit"}
                  >
                  {buttonLabel}
                </button>
                </div>

        {/* Now playing card */}
        {track && (
          <div className="now-playing-wrap">
            <div className="track-card">
              {track?.image
                ? <img className="track-card-image" src={track.image} alt={track.title} />
                : (
                  <div className="track-card-placeholder">
                    {track && !track.track_uri
                      ? <span className="not-on-spotify-label">Not on Spotify</span>
                      : "♪"
                    }
                  </div>
                )
              }
              <div className="track-card-body">
                <p className="track-card-label">
                  {status === "recognizing" ? "Recognizing..."
                    : status === "retrying" ? "Retrying..."
                    : status === "idle" ? "Not started"
                    : status === "failed" ? "Recognition failed"
                    : status === "ratelimit" ? "Daily limit reached"
                    : "Now playing"}
                </p>

                <ProgressBar startsAt={track?.starts_at} endsAt={track?.ends_at} />

                {track
                  ? <TrackInfoButtons track={track} />
                  : (
                    <div className="track-info-row">
                      <div className="track-info-btn artist">
                        <span className="track-info-label">Artist</span>
                        <span className="track-info-value">—</span>
                      </div>
                      <div className="track-info-btn title">
                        <span className="track-info-label">Title</span>
                        <span className="track-info-value">—</span>
                      </div>
                      <div className="track-info-btn album">
                        <span className="track-info-label">Album</span>
                        <span className="track-info-value">—</span>
                      </div>
                    </div>
                  )
                }

                <div>
                  <BeogradPlayer />
                </div>

                <div className="track-card-actions">
                  <SaveButton track={track || { title: "", artist: "" }} stationId="BEOGRAD_202" />
                  <SpotifyPlayButton track={track || { title: "", artist: "" }} />
                </div>
                <div className="track-card-actions">
                  <LyricsPanel key={`${track.title}-${track.artist}`} track={track} />
                </div>
                
              </div>
            </div>
          </div>
        )}

        {/* Recently played */}
        {recentTracks.length > 0 && (
          <>
            <button className="unsaved-toggle" onClick={() => setShowRecent(!showRecent)}>
              {showRecent ? "▲ Hide recent" : "▼ Recently played"}
            </button>
            {showRecent && (
              <div>
                <p className="recent-panel-header">Recently played · {recentTracks.length} tracks</p>
                <div className="recent-grid">
                  {recentTracks.map((t, i) => (
                    <div key={i} className="track-card">
                      {t.image
                        ? <img className="track-card-image" src={t.image} alt={t.title} />
                        : <div className="track-card-placeholder">♪</div>
                      }
                      <div className="track-card-body">
                        <TrackInfoButtons track={t} vertical />
                        <div className="track-card-actions">
                          <SaveButton track={t} stationId="BEOGRAD_202" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default BeogradPage
