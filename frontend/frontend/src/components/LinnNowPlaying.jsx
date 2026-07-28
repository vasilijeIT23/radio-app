import { useState, useEffect } from "react"
import { getLinnLive } from "../api"
import SaveButton from "./SaveButton"
import SpotifyPlayButton from "./SpotifyPlayButton"
import TrackInfoButtons from "./TrackInfoButtons"
import LyricsPanel from "./LyricsPanel"
import StreamPlayer from "./StreamPlayer"

// Linn's streaminfo endpoint gives no song timing, so there's nothing to
// schedule against — just poll on a fixed interval.
const POLL_INTERVAL = 20000

function LinnNowPlaying({ channel }) {
  const [track, setTrack]     = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let timeout
    let active = true

    const fetchTrack = async () => {
      try {
        const res = await getLinnLive(channel.id)
        if (!active) return
        setTrack(res.data)
        setLoading(false)
      } catch {
        if (!active) return
        setTrack(null)
        setLoading(false)
      }
      if (active) timeout = setTimeout(fetchTrack, POLL_INTERVAL)
    }

    fetchTrack()

    return () => {
      active = false
      clearTimeout(timeout)
    }
  }, [channel.id])

  return (
    <div className="now-playing-wrap">
      <div className="track-card">
        {track?.image
          ? <img className="track-card-image" src={track.image} alt={track.title} />
          : <div className="track-card-placeholder">♪</div>
        }

        <div className="track-card-body">
          <p className="track-card-label">
            {loading ? "Loading..." : track ? "Now playing" : "Nothing playing"}
          </p>

          {/* No ProgressBar — Linn provides no starts_at/ends_at */}

          <TrackInfoButtons track={track || { title: "—", artist: "—", album: "—" }} />

          <div className="track-card-actions">
            <StreamPlayer station={channel} onPlayingChange={() => {}} autoPlay />
          </div>

          {track && (
            <>
              <div className="track-card-actions">
                <SaveButton track={track} stationId={channel.id} />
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
  )
}

export default LinnNowPlaying