import { useRef, useState } from "react"
import { BIG, useMediaQuery, usePanel } from "../hooks/useScreen"
import { slideWithKeys } from "../slide"
import ArrowButton from "./ArrowButton"
import Cover from "./Cover"
import SaveButton from "./SaveButton"
import TrackInfoButtons from "./TrackInfoButtons"

const NOTES = {
  loading: "Loading...",
  error:   "Couldn't load recent tracks.",
  ready:   "No recent tracks found.",
}

function RecentTracks({ recent, stationId }) {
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
                <div key={i} className="recent-card">
                  <Cover track={t} />
                  <div className="recent-card-body">
                    <TrackInfoButtons track={t} />
                    <SaveButton track={t} stationId={stationId} onOpenChange={setSaving} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default RecentTracks
