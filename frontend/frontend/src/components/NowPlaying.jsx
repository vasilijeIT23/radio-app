import { useState, useEffect } from "react"
import { getLiveTrack } from "../api"
import SaveButton from "./SaveButton"
import AudioPlayer from "./AudioPlayer"
import SpotifyPlayButton from "./SpotifyPlayButton"
import ProgressBar from "./ProgressBar"
import TrackInfoButtons from "./TrackInfoButtons"
import LyricsPanel from "./LyricsPanel"

function NowPlaying({ stationId }) {
  const [track, setTrack]     = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let timeout
    let currentTitle = null
    let active = true

    const fetchTrack = async (isRetry = false) => {
      try {
        const res = await getLiveTrack(stationId)
        if (!active) return

        const newTrack = res.data

        if (isRetry && newTrack?.title === currentTitle) {
          timeout = setTimeout(() => fetchTrack(true), 15000)
          return
        }

        setTrack(newTrack)
        setLoading(false)
        currentTitle = newTrack?.title || null

        if (newTrack?.ends_at) {
          const msUntilEnd = (newTrack.ends_at * 1000) - Date.now()
          const delay = Math.max(msUntilEnd + 2000, 5000)
          timeout = setTimeout(() => fetchTrack(true), delay)
        }
      } catch {
        if (!active) return
        timeout = setTimeout(() => fetchTrack(true), 15000)
      }
    }

    fetchTrack(false)
    return () => {
      active = false
      clearTimeout(timeout)
    }
  }, [stationId])

  return (
    <div className="now-playing-wrap">
      <div className="track-card">
        {loading ? (
          <div className="track-card-placeholder">♪</div>
        ) : track?.image ? (
          <img className="track-card-image" src={track.image} alt={track.title} />
        ) : (
          <div className="track-card-placeholder">
            {track && !track.track_uri
              ? <span className="not-on-spotify-label">Not on Spotify</span>
              : "♪"
            }
          </div>
        )}

        <div className="track-card-body">
          <p className="track-card-label">Now playing</p>

          {track && (
            <ProgressBar startsAt={track.starts_at} endsAt={track.ends_at} />
          )}

          {track ? (
            <TrackInfoButtons track={track} />
          ) : (
            <h2 className="track-card-title">{loading ? "Loading..." : "Nothing playing"}</h2>
          )}

          {track && (
            <>
              <div className="track-card-actions">
                <AudioPlayer stationId={stationId} />
              </div>
              <div className="track-card-actions">
                <SaveButton track={track} stationId={stationId} />
                <SpotifyPlayButton track={track} />
              </div>
            </>
          )}
          {track && (
            <div className="track-card-actions">
              <LyricsPanel key={`${track.title}-${track.artist}`} track={track} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default NowPlaying
