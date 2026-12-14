import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import LikeButton, { LikeNotice } from "../components/LikeButton"
import LikedTile from "../components/LikedTile"
import LikesPlaylistPicker from "../components/LikesPlaylistPicker"
import NowPlayingBar from "../components/NowPlayingBar"
import SpotifyConnect from "../components/SpotifyConnect"
import { addWaitingLikes, loadLikes, playLiked, plural, useLikes } from "../hooks/useLikes"
import { PLAY } from "../icons"
import { openSpotify } from "../spotifyLinks"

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

// Where each song was heard is kept with it, but not shown for now
function LikedRow({ song, n }) {
  const playable = Boolean(song.track_uri)
  return (
    <div className="liked-row" role="row">
      <span className="liked-n" role="cell">
        <span className="liked-n-text">{n}</span>
        <button className="liked-row-play" onClick={() => playLiked(song)} disabled={!playable} aria-label={`Play ${song.title} on Spotify`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={PLAY} /></svg>
        </button>
      </span>
      <span className="liked-song" role="cell">
        <button className="liked-cover" onClick={() => playLiked(song)} disabled={!playable} aria-label={`Play ${song.title} on Spotify`}>
          {song.image ? <img src={song.image} alt="" loading="lazy" /> : <span>♪</span>}
        </button>
        <span className="liked-song-text">
          <SpotifyText className="liked-song-title" uri={song.track_uri} text={song.title} />
          <SpotifyText className="liked-song-artist" uri={song.artist_uri} text={song.artist} />
        </span>
      </span>
      <span className="liked-album" role="cell"><SpotifyText uri={song.album_uri} text={song.album} /></span>
      <span className="liked-when" role="cell" title={new Date(song.liked_at * 1000).toLocaleString()}>{ago(song.liked_at)}</span>
      <span className="liked-heart" role="cell"><LikeButton track={song} /></span>
      <span className="liked-time" role="cell">{length(song.duration_ms)}</span>
    </div>
  )
}

// The liked songs on a computer, laid out like a Spotify playlist.
// A phone has the home page's Liked tab instead.
function LikedPage() {
  const navigate = useNavigate()
  const { status, songs, playlist, waiting } = useLikes()
  const [picking, setPicking] = useState(false)
  const [syncing, setSyncing] = useState(false)

  // Fresh from the server each visit: songs may have been liked on the phone
  useEffect(() => { loadLikes() }, [])

  const addWaiting = async () => {
    setSyncing(true)
    await addWaitingLikes()
    setSyncing(false)
  }

  const total = totalLength(songs)

  return (
    <div className="screen home-screen">
      <div className="scroll">
        <div className="app liked-page">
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
              onClick={() => playLiked(null)}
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
                <span className="liked-when" role="columnheader">Liked</span>
                <span className="liked-heart" role="columnheader" />
                <span className="liked-time" role="columnheader" aria-label="Length">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                </span>
              </div>
            )}
            {songs.map((s, i) => <LikedRow key={s.id} song={s} n={i + 1} />)}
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
      <NowPlayingBar />
      {picking && <LikesPlaylistPicker current={playlist?.id} onClose={() => setPicking(false)} />}
      <LikeNotice />
    </div>
  )
}

export default LikedPage
