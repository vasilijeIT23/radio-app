import { useState, useRef, useEffect, useCallback } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { getCustomStations, recognizeCustom, getCustomRecent } from "../api"
import PlayerLayout from "../components/PlayerLayout"
import StreamPlayer from "../components/StreamPlayer"
import { songKey } from "../hooks/useLiveTrack"
import { useRecent } from "../hooks/useHistory"

const SCHEDULE_AHEAD  = 15000
const MAX_FAILURES    = 5
const RETRY_DELAY     = 30000
const NO_TIMING_DELAY = 15000

const LABELS = {
  idle:        "Press play to start",
  recognizing: "Recognizing...",
  retrying:    "Retrying...",
  playing:     "Now playing",
  failed:      "Recognition failed",
  ratelimit:   "Daily limit reached",
}

function computeNextDelay(endsAt) {
  const msLeft = endsAt ? (endsAt * 1000) - Date.now() : null
  return msLeft !== null ? Math.max(msLeft - SCHEDULE_AHEAD, 5000) : NO_TIMING_DELAY
}

function StationPage() {
  const { stationId } = useParams()
  const navigate = useNavigate()

  const [station, setStation] = useState(null)
  const [problem, setProblem] = useState(null)   // why the station can't be shown
  const [status, setStatus]   = useState("idle")
  const [track, setTrack]     = useState(null)
  const recent = useRecent(stationId, getCustomRecent, songKey(track))

  const timeoutRef      = useRef(null)
  const failureCount    = useRef(0)
  const currentTrackRef = useRef(null)
  const activeRef       = useRef(false)  // true only while the stream is playing
  const generationRef   = useRef(0)
  const recognizeRef    = useRef(null)   // always holds the latest recognize()

  useEffect(() => {
    getCustomStations()
      .then(res => {
        const found = res.data.find(s => s.id === stationId) || null
        setStation(found)
        setProblem(found ? null : "Station not found")
      })
      .catch(() => setProblem("Couldn't load the station"))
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

      const { recognized, track: newTrack } = res.data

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

      currentTrackRef.current = newTrack
      setTrack(newTrack)
      setStatus("playing")

      schedule(computeNextDelay(newTrack.ends_at), false)

    } catch (err) {
      if (!activeRef.current || generation !== generationRef.current) return
      // Recognition limit reached (HTTP 429). Keep retrying: the limit is on
      // the backup service only, so Shazam may still name the next song.
      const limited = err.response?.status === 429
      if (limited) setStatus("ratelimit")
      failureCount.current += 1
      if (failureCount.current >= MAX_FAILURES) {
        setStatus(limited ? "ratelimit" : "failed")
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
      <div className="screen">
        <div className="scroll">
          <div className="app station single">
            <header className="top">
              <button className="back-btn" onClick={() => navigate("/")}>← Back</button>
            </header>
            <p className="page-note">{problem || "Loading station…"}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <PlayerLayout
      name={station.name}
      onBack={() => { handlePlayingChange(false); navigate("/") }}
      label={LABELS[status]}
      track={track}
      player={<StreamPlayer station={station} onPlayingChange={handlePlayingChange} />}
      stationId={stationId}
      recent={recent}
    />
  )
}

export default StationPage