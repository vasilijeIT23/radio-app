import { WIDE, useMediaQuery, usePanel } from "../hooks/useScreen"
import { songKey } from "../hooks/useLiveTrack"
import { useLyrics } from "../hooks/useLyrics"
import ChannelList from "./ChannelList"
import Cover from "./Cover"
import Lyrics from "./Lyrics"
import ProgressBar from "./ProgressBar"
import RecentTracks from "./RecentTracks"
import SaveButton from "./SaveButton"
import SpotifyPlayButton from "./SpotifyPlayButton"
import TrackInfoButtons from "./TrackInfoButtons"

// One layout for every station page. Everything is always on the page, also
// without a song, so nothing moves when songs change. See App.css.
function PlayerLayout({ name, onBack, label, track, player, stationId, channels, recent }) {
  const wide = useMediaQuery(WIDE)
  const [lyricsOpen, toggleLyrics] = usePanel("lyricsPanel", wide)
  const lyrics = useLyrics(track, lyricsOpen)

  return (
    <div className="screen">
      <div className="scroll">
        <div className={channels ? "app station" : "app station single"}>
          <header className="top">
            <button className="back-btn" onClick={onBack}>← Back</button>
            <span className="app-logo">{name}</span>
          </header>

          <section className="now">
            <Cover track={track} />

            <div className="controls">
              <div className="meta">
                <p className="now-label">{label}</p>
                <ProgressBar startsAt={track?.starts_at} endsAt={track?.ends_at} />
                <TrackInfoButtons track={track} />
              </div>

              <div className="player">{player}</div>

              <div className="actions">
                <SaveButton track={track} stationId={stationId} />
                <SpotifyPlayButton track={track} />
              </div>

              <button className="lyrics-btn" onClick={toggleLyrics} aria-expanded={lyricsOpen}>
                Lyrics
              </button>
            </div>

            <Lyrics key={songKey(track)} open={lyricsOpen} lyrics={lyrics} />
          </section>

          {channels && <ChannelList {...channels} />}

          <RecentTracks key={stationId} recent={recent} stationId={stationId} />
        </div>
      </div>
    </div>
  )
}

export default PlayerLayout
