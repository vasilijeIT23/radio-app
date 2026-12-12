import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { getPlaylists, playLikes, setLikesPlaylist, syncLikes, SPOTIFY_LOGIN_URL } from "../api"
import LikeButton, { LikeNotice } from "../components/LikeButton"
import SpotifyConnect from "../components/SpotifyConnect"
import { loadLikes, say, setLikes, useLikes } from "../hooks/useLikes"
import { PLAY } from "../icons"
import { errorCode } from "../spotifyMessages"

const PLAY_ERRORS = {
  not_found:      "None of these songs is on Spotify",
  no_device:      "Open Spotify on a device first",
  not_connected:  "Spotify isn't connected",
  refused:        "Playing on Spotify needs Premium",
  device_refused: "That Spotify device refused to play",
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`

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

const clock = (date) => date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })

// Newest first, one group per day
function byDay(songs) {
  const days = []
  for (const song of [...songs].sort((a, b) => (b.liked_at || 0) - (a.liked_at || 0))) {
    const when = new Date((song.liked_at || 0) * 1000)
    const key = startOfDay(when).getTime()
    if (days.at(-1)?.key !== key) days.push({ key, date: when, songs: [] })
    days.at(-1).songs.push({ song, when })
  }
  return days
}

// One line of the log: when it was liked, the song, where it was heard.
// Pressing the song plays it on Spotify, then the rest of the liked songs.
function LogRow({ song, when, onPlay }) {
  const playable = Boolean(song.track_uri)
  const Song = playable ? "button" : "div"
  return (
    <li className="log-row">
      <Song
        className="log-song"
        {...(playable
          ? { onClick: () => onPlay(song), "aria-label": `Play ${song.title}${song.artist ? ` by ${song.artist}` : ""} on Spotify` }
          : { title: "Not on Spotify" })}
      >
        <time className="log-time" dateTime={when.toISOString()} title={when.toLocaleString()}>{clock(when)}</time>
        <span className="log-cover">
          {song.image ? <img src={song.image} alt="" loading="lazy" /> : <span aria-hidden="true">♪</span>}
          {playable && <span className="log-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={PLAY} /></svg></span>}
        </span>
        <span className="log-text">
          <span className="log-title">{song.title}</span>
          <span className="log-sub">
            {song.artist && <span className="log-artist">{song.artist}</span>}
            {song.station_name && <span className="log-where">{song.station_name}</span>}
          </span>
        </span>
      </Song>
      <LikeButton track={song} />
    </li>
  )
}

// Which Spotify playlist liked songs go in
function PlaylistPicker({ current, onClose }) {
  const [playlists, setPlaylists] = useState([])
  // loading | ready | not_connected | error
  const [listState, setListState] = useState("loading")
  const [saving, setSaving] = useState(null)
  const [problem, setProblem] = useState(null)
  const modalRef = useRef(null)

  useEffect(() => { modalRef.current?.focus() }, [])

  useEffect(() => {
    let active = true
    getPlaylists()
      .then(res => { if (active) { setPlaylists(res.data || []); setListState("ready") } })
      .catch(err => { if (active) setListState(errorCode(err) === "not_connected" ? "not_connected" : "error") })
    return () => { active = false }
  }, [])

  const pick = async (pl) => {
    if (saving) return
    setSaving(pl.id)
    setProblem(null)
    try {
      const { data } = await setLikesPlaylist(pl.id, pl.name)
      setLikes({ playlist: data.playlist, waiting: data.waiting })
      loadLikes()
      if (data.spotify !== "ok") say(`Liked songs go in ${pl.name} · Spotify didn't take them all, try again later`)
      else if (data.added) say(`${plural(data.added, "liked song")} added to ${pl.name}`)
      else say(`Liked songs go in ${pl.name}`)
      onClose()
    } catch {
      setSaving(null)
      setProblem("Couldn't change the playlist. Try again.")
    }
  }

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" ref={modalRef} tabIndex={-1} role="dialog" aria-label="Spotify playlist for liked songs" onClick={e => e.stopPropagation()}>
        <p className="modal-title">Spotify playlist for liked songs</p>
        <p className="modal-note">Every song you like goes in this playlist too. The songs liked so far are added to it.</p>

        {listState === "loading" && <p className="modal-note">Loading playlists...</p>}
        {listState === "error" && <p className="modal-error">Couldn't load your playlists.</p>}
        {listState === "not_connected" && (
          <p className="modal-error">
            Spotify isn't connected.{" "}
            <a className="spotify-connect" href={SPOTIFY_LOGIN_URL}>Connect Spotify</a>
          </p>
        )}
        {listState === "ready" && playlists.length === 0 && (
          <p className="modal-note">You have no playlists yet. Create one in Spotify first.</p>
        )}

        <ul className="playlist-list">
          {playlists.map(pl => (
            <li key={pl.id} className={pl.id === (saving || current) ? "active" : ""} onClick={() => pick(pl)}>
              {pl.name}{saving === pl.id ? " · adding songs..." : ""}
            </li>
          ))}
        </ul>
        {problem && <p className="modal-error">{problem}</p>}
      </div>
    </div>,
    document.body
  )
}

// The Liked tab of the home page: every liked song, day by day
function LikedTab() {
  const { status, songs, playlist, waiting } = useLikes()
  const [picking, setPicking] = useState(false)
  const [syncing, setSyncing] = useState(false)

  // Fresh from the server each visit: songs may have been liked on the phone
  useEffect(() => { loadLikes() }, [])

  const play = async (song) => {
    try {
      await playLikes(song?.track_uri)
      say(song ? `Playing ${song.title} on Spotify` : "Playing liked songs on Spotify")
    } catch (err) {
      say(PLAY_ERRORS[errorCode(err)] || "Spotify didn't answer")
    }
  }

  const addWaiting = async () => {
    setSyncing(true)
    try {
      const { data } = await syncLikes()
      setLikes({ waiting: data.waiting })
      loadLikes()
      say(data.waiting ? `${plural(data.added, "song")} added · Spotify didn't take the rest, try again later` : `${plural(data.added, "song")} added to ${playlist.name}`)
    } catch {
      say("Couldn't reach the server, try again")
    } finally {
      setSyncing(false)
    }
  }

  const days = byDay(songs)

  return (
    <div className="app liked-tab">
      <header className="top">
        <span className="app-logo">Liked</span>
        {status === "ready" && songs.length > 0 && <span className="liked-count">{plural(songs.length, "song")}</span>}
        <SpotifyConnect />
      </header>

      <div className="liked-actions">
        <button className="liked-play" onClick={() => play(null)} disabled={!songs.some(s => s.track_uri)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={PLAY} /></svg>
          Play on Spotify
        </button>
        <button className="liked-pick" onClick={() => setPicking(true)} title="Spotify playlist for liked songs">
          {playlist ? `Playlist: ${playlist.name}` : "Pick a Spotify playlist"}
        </button>
        {playlist && waiting > 0 && (
          <span className="liked-waiting">
            {plural(waiting, "song")} not in {playlist.name} yet ·{" "}
            <button onClick={addWaiting} disabled={syncing}>{syncing ? "Adding..." : "Add them"}</button>
          </span>
        )}
      </div>

      <div className="log">
        {days.map(day => (
          <section key={day.key} className="log-day">
            <h2 className={`log-day-name${dayName(day.date) === "Today" ? " today" : ""}`}>{dayName(day.date)}</h2>
            <div className="log-card">
              <ul className="log-rows">
                {day.songs.map(({ song, when }) => <LogRow key={song.id} song={song} when={when} onPlay={play} />)}
              </ul>
            </div>
          </section>
        ))}
        {songs.length === 0 && (
          <p className="liked-empty">
            {status === "loading" ? "Loading liked songs..."
              : status === "error" ? "Couldn't load liked songs."
              : "No liked songs yet. Press the heart next to a song on any radio and it shows up here."}
          </p>
        )}
      </div>

      {picking && <PlaylistPicker current={playlist?.id} onClose={() => setPicking(false)} />}
      <LikeNotice />
    </div>
  )
}

export default LikedTab
