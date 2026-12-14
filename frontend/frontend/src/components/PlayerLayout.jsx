import { useEffect } from "react"
import { useLocation } from "react-router-dom"
import { WIDE, useMediaQuery, usePanel } from "../hooks/useScreen"
import { songKey } from "../hooks/useLiveTrack"
import { useLyrics } from "../hooks/useLyrics"
import ChannelList from "./ChannelList"
import Cover from "./Cover"
import FilterRow from "./FilterRow"
import LikeButton, { LikeNotice } from "./LikeButton"
import Lyrics from "./Lyrics"
import { noteTrack } from "../player"
import ProgressBar from "./ProgressBar"
import RadioPlayer from "./RadioPlayer"
import RecentTracks from "./RecentTracks"
import SaveButton from "./SaveButton"
import SpotifyPlayButton from "./SpotifyPlayButton"
import TrackInfoButtons from "./TrackInfoButtons"

// One layout for every station page. Everything is always on the page, also
// without a song, so nothing moves when songs change. See App.css.
// stream: what the player plays, see player.js; null while there's nothing to play.
//   The page's station is playing on, after the page is left.
// filter: optional buttons above the stations that narrow them (SomaFM's genres)
function PlayerLayout({ name, onBack, label, track, stream, autoPlay = true, stationId, channels, filter, recent }) {
  const wide = useMediaQuery(WIDE)
  const [lyricsOpen, toggleLyrics] = usePanel("lyricsPanel", wide)
  const lyrics = useLyrics(track, lyricsOpen)
  const stationName = nameOf(name, channels)
  const { pathname } = useLocation()
  const station = stream && { ...stream, key: stationId, name: stationName, page: pathname }

  // So the bar on the home page shows the song at once
  useEffect(() => { noteTrack(stationId, track) }, [stationId, track])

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

              <div className="player">
                <RadioPlayer station={station} autoPlay={autoPlay} />
                <LikeButton track={track} stationId={stationId} stationName={stationName} />
              </div>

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

          {channels && (filter
            ? (
              <div className="channels-area">
                <FilterRow {...filter} />
                {/* A new list for each filter, so it opens on the station playing */}
                <ChannelList key={filter.selected ?? ""} {...channels} />
              </div>
            )
            : <ChannelList {...channels} />)}

          <RecentTracks key={stationId} recent={recent} stationId={stationId} stationName={stationName} />
        </div>
      </div>
      <LikeNotice />
    </div>
  )
}

// Where a song was heard, for the liked songs and the bar on the home page:
// "SomaFM · Groove Salad", or just the channel when its name says the radio
// already ("FIP Rock")
function nameOf(name, channels) {
  const channel = channels?.channels.find(c => c.id === channels.selected)?.title
  if (!channel) return name
  return channel.toLowerCase().includes(name.toLowerCase()) ? channel : `${name} · ${channel}`
}

export default PlayerLayout
