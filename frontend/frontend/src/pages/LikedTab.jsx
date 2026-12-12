import { useEffect, useState } from "react"
import LikeButton, { LikeNotice } from "../components/LikeButton"
import LikesPlaylistPicker from "../components/LikesPlaylistPicker"
import SpotifyConnect from "../components/SpotifyConnect"
import { addWaitingLikes, loadLikes, playLiked, plural, useLikes } from "../hooks/useLikes"
import { PLAY } from "../icons"

const DAY = 86400 * 1000
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

// "Today", "Yesterday", or "Wed 9 Dec" (with the year if it isn't this one)
function dayName(date, now = new Date()) {
  // Rounded: a day with a clock change is an hour short or long
  const daysAgo = Math.round((startOfDay(now) - startOfDay(date)) / DAY)
  if (daysAgo === 0) return "Today"
  if (daysAgo === 1) return "Yesterday"
  const part = (o) => date.toLocaleDateString("en-GB", o)
  const year = date.getFullYear() === now.getFullYear() ? "" : ` ${date.getFullYear()}`
  return `${part({ weekday: "short" })} ${date.getDate()} ${part({ month: "short" })}${year}`
}

// Newest first, one group per day
function byDay(songs) {
  const days = []
  for (const song of [...songs].sort((a, b) => (b.liked_at || 0) - (a.liked_at || 0))) {
    const when = new Date((song.liked_at || 0) * 1000)
    const key = startOfDay(when).getTime()
    if (days.at(-1)?.key !== key) days.push({ key, date: when, songs: [] })
    days.at(-1).songs.push(song)
  }
  return days
}

// One song: its cover, title and artist, and the heart. Pressing the song
// plays it on Spotify, then the rest of the liked songs. Where it was heard
// is kept with it, but not shown for now.
function LogRow({ song }) {
  const playable = Boolean(song.track_uri)
  const Song = playable ? "button" : "div"
  return (
    <li className="log-row">
      <Song
        className="log-song"
        {...(playable
          ? { onClick: () => playLiked(song), "aria-label": `Play ${song.title}${song.artist ? ` by ${song.artist}` : ""} on Spotify` }
          : { title: "Not on Spotify" })}
      >
        <span className="log-cover">
          {song.image ? <img src={song.image} alt="" loading="lazy" /> : <span aria-hidden="true">♪</span>}
          {playable && <span className="log-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={PLAY} /></svg></span>}
        </span>
        <span className="log-text">
          <span className="log-title">{song.title}</span>
          {song.artist && <span className="log-artist">{song.artist}</span>}
        </span>
      </Song>
      <LikeButton track={song} />
    </li>
  )
}

// The phone's Liked tab of the home page: every liked song, day by day
function LikedTab() {
  const { status, songs, playlist, waiting } = useLikes()
  const [picking, setPicking] = useState(false)
  const [syncing, setSyncing] = useState(false)

  // Fresh from the server each visit: songs may have been liked on the computer
  useEffect(() => { loadLikes() }, [])

  const addWaiting = async () => {
    setSyncing(true)
    await addWaitingLikes()
    setSyncing(false)
  }

  const days = byDay(songs)

  return (
    <div className="app log-tab">
      <header className="top">
        <span className="app-logo">Liked</span>
        {status === "ready" && songs.length > 0 && <span className="log-count">{plural(songs.length, "song")}</span>}
        <SpotifyConnect />
      </header>

      <div className="log-actions">
        <button className="log-play-all" onClick={() => playLiked(null)} disabled={!songs.some(s => s.track_uri)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={PLAY} /></svg>
          Play on Spotify
        </button>
        <button className="log-pick" onClick={() => setPicking(true)} title="Spotify playlist for liked songs">
          {playlist ? `Playlist: ${playlist.name}` : "Pick a Spotify playlist"}
        </button>
        {playlist && waiting > 0 && (
          <span className="log-waiting">
            {plural(waiting, "song")} not in {playlist.name} yet ·{" "}
            <button onClick={addWaiting} disabled={syncing}>{syncing ? "Adding..." : "Add them"}</button>
          </span>
        )}
      </div>

      <div className="log">
        {days.map(day => {
          const name = dayName(day.date)
          return (
            <section key={day.key} className="log-day">
              <h2 className={`log-day-name${name === "Today" ? " today" : ""}`}>{name}</h2>
              <ul className="log-card">
                {day.songs.map(song => <LogRow key={song.id} song={song} />)}
              </ul>
            </section>
          )
        })}
        {songs.length === 0 && (
          <p className="log-empty">
            {status === "loading" ? "Loading liked songs..."
              : status === "error" ? "Couldn't load liked songs."
              : "No liked songs yet. Press the heart next to a song on any radio and it shows up here."}
          </p>
        )}
      </div>

      {picking && <LikesPlaylistPicker current={playlist?.id} onClose={() => setPicking(false)} />}
      <LikeNotice />
    </div>
  )
}

export default LikedTab
