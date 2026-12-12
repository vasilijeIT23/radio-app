import { useRef, useState } from "react"
import { BIG, useMediaQuery, usePanel } from "../hooks/useScreen"
import { useSpotifyLookup } from "../hooks/useSpotifyLookup"
import { slideWithKeys } from "../slide"
import ArrowButton from "./ArrowButton"
import Cover from "./Cover"
import LikeButton from "./LikeButton"
import SaveButton from "./SaveButton"
import TrackInfoButtons from "./TrackInfoButtons"

const NOTES = {
  loading: "Loading...",
  error:   "Couldn't load recent tracks.",
  ready:   "No recent tracks found.",
}

// One song. A SomaFM song gets its Spotify cover once the card is in view.
function RecentCard({ track, stationId, stationName, onOpenChange }) {
  const [ref, shown] = useSpotifyLookup(track)
  return (
    <div className="recent-card" ref={ref}>
      <Cover track={shown} />
      <div className="recent-card-body">
        <TrackInfoButtons track={shown} />
        <div className="recent-card-actions">
          <SaveButton track={shown} stationId={stationId} onOpenChange={onOpenChange} />
          <LikeButton track={shown} stationId={stationId} stationName={stationName} />
        </div>
      </div>
    </div>
  )
}

function RecentTracks({ recent, stationId, stationName }) {
  const { tracks, status } = recent
  const gridRef = useRef(null)
  const big = useMediaQuery(BIG)
  const [panelOpen, toggle] = usePanel("recentPanel", big)
  // Turning a tablet can close the panel; not while saving one of its songs
  const [saving, setSaving] = useState(false)
  const open = panelOpen || saving

  return (
    <section className={open ? "recent open" : "recent"}>
      <div className="recent-bar">
        <button className="recent-toggle" onClick={toggle} aria-expanded={open}>
          {!open ? "▼ Recently played" : status === "ready" ? `▲ Hide recent · ${tracks.length} tracks` : "▲ Hide recent"}
        </button>
        <ArrowButton dir={-1} target={gridRef} label="Newer songs" />
        <ArrowButton dir={1} target={gridRef} label="Older songs" />
      </div>

      {open && (
        <div className="recent-list">
          {tracks.length === 0 ? (
            <p className="recent-empty">{NOTES[status]}</p>
          ) : (
            <div
              className="recent-grid"
              ref={gridRef}
              tabIndex={0}
              role="group"
              aria-label="Recently played songs"
              onKeyDown={slideWithKeys}
            >
              {tracks.map((t, i) => (
                <RecentCard key={i} track={t} stationId={stationId} stationName={stationName} onOpenChange={setSaving} />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default RecentTracks
