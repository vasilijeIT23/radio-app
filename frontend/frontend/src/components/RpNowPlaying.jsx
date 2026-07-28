import { useState, useEffect } from "react"
import { getRpLive } from "../api"
import SaveButton from "./SaveButton"
import SpotifyPlayButton from "./SpotifyPlayButton"
import ProgressBar from "./ProgressBar"
import TrackInfoButtons from "./TrackInfoButtons"
import LyricsPanel from "./LyricsPanel"
import StreamPlayer from "./StreamPlayer"

function RpNowPlaying({ channel }) {
  const [track, setTrack]     = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let timeout
    let active = true

    const fetchTrack = async () => {
      try {
        const res = await getRpLive(channel.chan)
        if (!active) return

        const newTrack = res.data
        setTrack(newTrack)
        setLoading(false)

        // RP gives exact ends_at, so poll right when the song finishes
        const msUntilEnd = newTrack?.ends_at
          ? (newTrack.ends_at * 1000) - Date.now()
          : null
        const delay = msUntilEnd !== null
          ? Math.max(msUntilEnd + 2000, 5000)
          : 20000
        timeout = setTimeout(fetchTrack, delay)
      } catch {
        if (!active) return
        setTrack(null)
        setLoading(false)
        timeout = setTimeout(fetchTrack, 15000)
      }
    }

    fetchTrack()

    return () => {
      active = false
      clearTimeout(timeout)
    }
  }, [channel.chan])

  const stationId = `RP_${channel.chan}`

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

          <ProgressBar startsAt={track?.starts_at} endsAt={track?.ends_at} />

          <TrackInfoButtons track={track || { title: "—", artist: "—", album: "—" }} />

          <div className="track-card-actions">
            <StreamPlayer station={channel} onPlayingChange={() => {}} autoPlay />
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
  )
}

export default RpNowPlaying