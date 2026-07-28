import { useState, useRef, useEffect, useCallback } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { getCustomStations, recognizeCustom, getCustomRecent } from "../api"
import SaveButton from "../components/SaveButton"
import SpotifyPlayButton from "../components/SpotifyPlayButton"
import ProgressBar from "../components/ProgressBar"
import StreamPlayer from "../components/StreamPlayer"
import TrackInfoButtons from "../components/TrackInfoButtons"
import LyricsPanel from "../components/LyricsPanel"

const SCHEDULE_AHEAD  = 15000
const MAX_FAILURES    = 5
const RETRY_DELAY     = 30000
const NO_TIMING_DELAY = 15000

const PLACEHOLDER_TRACK = { title: "—", artist: "—", album: "—" }

function computeNextDelay(endsAt) {
  const msLeft = endsAt ? (endsAt * 1000) - Date.now() : null
  return msLeft !== null ? Math.max(msLeft - SCHEDULE_AHEAD, 5000) : NO_TIMING_DELAY
}

function StationPage() {
  const { stationId } = useParams()
  const navigate = useNavigate()

  const [station, setStation]       = useState(null)
  const [status, setStatus]         = useState("idle")
  const [track, setTrack]           = useState(null)
  const [recentTracks, setRecent]   = useState([])
  const [showRecent, setShowRecent] = useState(false)

  const timeoutRef      = useRef(null)
  const failureCount    = useRef(0)
  const currentTrackRef = useRef(null)
  const activeRef       = useRef(false)  // true only while the stream is playing
  const generationRef   = useRef(0)
  const recognizeRef    = useRef(null)   // always holds the latest recognize()

  useEffect(() => {
    getCustomStations()
      .then(res => setStation(res.data.find(s => s.id === stationId) || null))
      .catch(() => setStation(null))
  }, [stationId])

  useEffect(() => {
    getCustomRecent(stationId).then(res => setRecent(res.data)).catch(() => {})
  }, [stationId])

  useEffect(() => {
    return () => {
      activeRef.current = false
      generationRef.current += 1
      clearTimeout(timeoutRef.current)
    }
  }, [])

  const recognize = async (isRetry = false, generation) => {
    // Any loop from a previous start is stale — let it die here.
    if (!activeRef.current || generation !== generationRef.current) return
    setStatus(isRetry ? "retrying" : "recognizing")

    const schedule = (delay, retry) => {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = setTimeout(
        () => recognizeRef.current?.(retry, generation),
        delay
      )
    }

    try {
      const res = await recognizeCustom(stationId)
      if (!activeRef.current || generation !== generationRef.current) return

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
        schedule(RETRY_DELAY, true)
        setStatus(currentTrackRef.current ? "playing" : "retrying")
        return
      }

      failureCount.current = 0

      if (currentTrackRef.current && currentTrackRef.current.title !== newTrack.title) {
        getCustomRecent(stationId).then(res => setRecent(res.data)).catch(() => {})
      }

      currentTrackRef.current = newTrack
      setTrack(newTrack)
      setStatus("playing")

      schedule(computeNextDelay(newTrack.ends_at), false)

    } catch {
      if (!activeRef.current || generation !== generationRef.current) return
      failureCount.current += 1
      if (failureCount.current >= MAX_FAILURES) {
        setStatus("failed")
        return
      }
      schedule(RETRY_DELAY, true)
    }
  }

  useEffect(() => {
    recognizeRef.current = recognize
  })

  // Stable identity — StreamPlayer holds this in a ref, but keeping it
  // stable avoids any chance of re-triggering effects that depend on it.
  const handlePlayingChange = useCallback((playing) => {
    if (playing) {
      if (activeRef.current) return   // already running — don't start a second loop
      failureCount.current = 0
      activeRef.current = true
      const generation = ++generationRef.current
      recognizeRef.current?.(false, generation)
    } else {
      if (!activeRef.current) return  // already stopped — nothing to do
      activeRef.current = false
      generationRef.current += 1      // invalidates every in-flight loop
      clearTimeout(timeoutRef.current)
      setStatus("idle")
    }
  }, [])

  if (!station) {
    return (
      <div className="app">
        <header className="app-header">
          <button className="back-btn" onClick={() => navigate("/")}>← Back</button>
        </header>
        <main className="app-main">
          <p className="recent-panel-header">Loading station…</p>
        </main>
      </div>
    )
  }

  const displayTrack = track || PLACEHOLDER_TRACK

  const cardLabel = {
    idle:        "Press play to start",
    recognizing: "Recognizing...",
    retrying:    "Retrying...",
    playing:     "Now playing",
    failed:      "Recognition failed",
    ratelimit:   "Daily limit reached",
  }[status]

  return (
    <div className="app">
      <header className="app-header">
        <button className="back-btn" onClick={() => { handlePlayingChange(false); navigate("/") }}>
          ← Back
        </button>
        <span className="app-logo">{station.name}</span>
      </header>

      <main className="app-main">
        <div className="now-playing-wrap">
          <div className="track-card">
            {track?.image
              ? <img className="track-card-image" src={track.image} alt={track.title} />
              : (
                <div className="track-card-placeholder">
                  {track && !track.track_uri
                    ? <span className="not-on-spotify-label">Not on Spotify</span>
                    : "♪"}
                </div>
              )
            }

            <div className="track-card-body">
              <p className="track-card-label">{cardLabel}</p>

              <ProgressBar startsAt={track?.starts_at} endsAt={track?.ends_at} />

              <TrackInfoButtons track={displayTrack} />

              <div className="track-card-actions">
                <StreamPlayer station={station} onPlayingChange={handlePlayingChange} />
              </div>

              {track && (
                <>
                  <div className="track-card-actions">
                    <SaveButton track={track} stationId={stationId} />
                    <SpotifyPlayButton track={track} />
                  </div>
                  <div className="track-card-actions">
                    <LyricsPanel key={`${track.title}-${track.artist}`} track={track} />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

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
                        : <div className="track-card-placeholder">♪</div>}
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
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default StationPage