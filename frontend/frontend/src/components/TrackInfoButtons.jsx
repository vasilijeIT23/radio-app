import Marquee from "./Marquee"

const openSpotify = (uri) => {
  const tab = window.open(uri, "_blank")
  setTimeout(() => tab?.close(), 3000)
}

const PARTS = [
  { name: "artist", uri: "artist_uri" },
  { name: "title",  uri: "track_uri" },
  { name: "album",  uri: "album_uri" },
]

function TrackInfoButtons({ track }) {
  return (
    <div className="track-buttons">
      {PARTS.map(part => {
        const uri  = track?.[part.uri]
        const text = track?.[part.name] || "—"
        return (
          <button
            key={part.name}
            className={`track-btn ${part.name}`}
            title={text}
            onClick={() => openSpotify(uri)}
            disabled={!uri}
          >
            <span className="track-btn-label">{part.name}</span>
            <Marquee text={text} />
          </button>
        )
      })}
    </div>
  )
}

export default TrackInfoButtons
