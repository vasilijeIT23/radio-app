import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useNavigate } from "react-router-dom"
import { getPlaylists, playLikes, setLikesPlaylist, syncLikes, SPOTIFY_LOGIN_URL } from "../api"
import LikeButton, { LikeNotice } from "../components/LikeButton"
import LikedTile from "../components/LikedTile"
import SpotifyConnect from "../components/SpotifyConnect"
import { loadLikes, say, setLikes, useLikes } from "../hooks/useLikes"
import { PLAY } from "../icons"
import { openSpotify } from "../spotifyLinks"
import { errorCode } from "../spotifyMessages"

const PLAY_ERRORS = {
  not_found:      "None of these songs is on Spotify",
  no_device:      "Open Spotify on a device first",
  not_connected:  "Spotify isn't connected",
  refused:        "Playing on Spotify needs Premium",
  device_refused: "That Spotify device refused to play",
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`

// When a song was liked, the way Spotify says when a song was added
function ago(seconds) {
  const s = Date.now() / 1000 - seconds
  if (s < 60) return "just now"
  if (s < 3600) return plural(Math.floor(s / 60), "minute") + " ago"
  if (s < 86400) return plural(Math.floor(s / 3600), "hour") + " ago"
  if (s < 7 * 86400) return plural(Math.floor(s / 86400), "day") + " ago"
  if (s < 30 * 86400) return plural(Math.floor(s / (7 * 86400)), "week") + " ago"
  return new Date(seconds * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

const length = (ms) => {
  if (!ms) return ""
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

function totalLength(songs) {
  const s = Math.round(songs.reduce((sum, x) => sum + (x.duration_ms || 0), 0) / 1000)
  if (!s) return ""
  if (s >= 3600) return `${Math.floor(s / 3600)} hr ${Math.floor((s % 3600) / 60)} min`
  return `${Math.floor(s / 60)} min ${s % 60} sec`
}

// Text that opens Spotify when there is a link for it
function SpotifyText({ uri, text, className }) {
  if (!uri) return <span className={`liked-link ${className}`}>{text || "—"}</span>
  return (
    <button className={`liked-link ${className}`} title={text} onClick={() => openSpotify(uri)}>
      {text || "—"}
    </button>
  )
}

function LikedRow({ song, n, onPlay }) {
  const playable = Boolean(song.track_uri)
  return (
    <div className="liked-row" role="row">
      <span className="liked-n" role="cell">
        <span className="liked-n-text">{n}</span>
        <button className="liked-row-play" onClick={() => onPlay(song)} disabled={!playable} aria-label={`Play ${song.title} on Spotify`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={PLAY} /></svg>
        </button>
      </span>
      <span className="liked-song" role="cell">
        <button className="liked-cover" onClick={() => onPlay(song)} disabled={!playable} aria-label={`Play ${song.title} on Spotify`}>
          {song.image ? <img src={song.image} alt="" loading="lazy" /> : <span>♪</span>}
        </button>
        <span className="liked-song-text">
          <SpotifyText className="liked-song-title" uri={song.track_uri} text={song.title} />
          <span className="liked-song-sub">
            <SpotifyText className="liked-song-artist" uri={song.artist_uri} text={song.artist} />
            {song.station_name && <span className="liked-song-where">· {song.station_name}</span>}
          </span>
        </span>
      </span>
      <span className="liked-album" role="cell"><SpotifyText uri={song.album_uri} text={song.album} /></span>
      <span className="liked-where" role="cell" title={song.station_name}>{song.station_name || "—"}</span>
      <span className="liked-when" role="cell" title={new Date(song.liked_at * 1000).toLocaleString()}>{ago(song.liked_at)}</span>
      <span className="liked-heart" role="cell"><LikeButton track={song} /></span>
      <span className="liked-time" role="cell">{length(song.duration_ms)}</span>
    </div>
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

function LikedPage() {
  const navigate = useNavigate()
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

  const total = totalLength(songs)

  return (
    <div className="screen">
      <div className="scroll">
        <div className="app liked">
          <header className="top">
            <button className="back-btn" onClick={() => navigate("/")}>← Back</button>
            <span className="top-space" />
            <SpotifyConnect />
          </header>

          <section className="liked-hero">
            <LikedTile />
            <div className="liked-hero-text">
              <p className="liked-kind">Playlist</p>
              <h1 className="liked-title">Liked songs</h1>
              <p className="liked-sub">
                {playlist ? <>In Spotify as <b>{playlist.name}</b> · </> : null}
                {plural(songs.length, "song")}{total ? `, ${total}` : ""}
              </p>
            </div>
          </section>

          <div className="liked-bar">
            <button
              className="liked-play"
              onClick={() => play(null)}
              disabled={!songs.some(s => s.track_uri)}
              aria-label="Play liked songs on Spotify"
              title="Play on Spotify"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={PLAY} /></svg>
            </button>
            <button className="liked-pick" onClick={() => setPicking(true)}>
              {playlist ? `Spotify playlist: ${playlist.name}` : "Pick a Spotify playlist"}
            </button>
            {playlist && waiting > 0 && (
              <span className="liked-waiting">
                {plural(waiting, "song")} not in {playlist.name} yet ·{" "}
                <button onClick={addWaiting} disabled={syncing}>{syncing ? "Adding..." : "Add them"}</button>
              </span>
            )}
          </div>

          <div className="liked-table" role="table" aria-label="Liked songs">
            {songs.length > 0 && (
              <div className="liked-head" role="row">
                <span className="liked-n" role="columnheader">#</span>
                <span role="columnheader">Title</span>
                <span className="liked-album" role="columnheader">Album</span>
                <span className="liked-where" role="columnheader">Heard on</span>
                <span className="liked-when" role="columnheader">Liked</span>
                <span className="liked-heart" role="columnheader" />
                <span className="liked-time" role="columnheader" aria-label="Length">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                </span>
              </div>
            )}
            {songs.map((s, i) => <LikedRow key={s.id} song={s} n={i + 1} onPlay={play} />)}
            {songs.length === 0 && (
              <p className="liked-empty">
                {status === "loading" ? "Loading liked songs..."
                  : status === "error" ? "Couldn't load liked songs."
                  : "No liked songs yet. Press the heart next to a song on any station and it shows up here."}
              </p>
            )}
          </div>
        </div>
      </div>
      {picking && <PlaylistPicker current={playlist?.id} onClose={() => setPicking(false)} />}
      <LikeNotice />
    </div>
  )
}

export default LikedPage
