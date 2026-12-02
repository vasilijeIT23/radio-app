import { spotifyLabel } from "../spotifyMessages"

// Fills a box of fixed size. The whole picture shows, whatever its shape, with
// a blurred copy behind it to fill the rest.
function Cover({ track }) {
  if (track?.image) {
    return (
      <div className="cover">
        <img className="cover-backdrop" src={track.image} alt="" />
        <img className="cover-art" src={track.image} alt={track.title} />
      </div>
    )
  }

  const label = spotifyLabel(track)
  return (
    <div className="cover">
      <div className={label ? "cover-empty" : "cover-empty note"}>{label || "♪"}</div>
    </div>
  )
}

export default Cover
