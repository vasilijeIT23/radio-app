import { useRef, useEffect, useState } from "react"

const openSpotify = (uri) => {
  const tab = window.open(uri, "_blank")
  setTimeout(() => tab?.close(), 3000)
}

function MarqueeText({ text }) {
  const containerRef = useRef(null)
  const textRef       = useRef(null)
  const [overflowing, setOverflowing] = useState(false)

  useEffect(() => {
    const check = () => {
      if (containerRef.current && textRef.current) {
        setOverflowing(textRef.current.scrollWidth > containerRef.current.clientWidth)
      }
    }
    check()
    window.addEventListener("resize", check)
    return () => window.removeEventListener("resize", check)
  }, [text])

  return (
    <span className="track-info-value-wrap" ref={containerRef}>
      <span
        className={`track-info-value ${overflowing ? "can-marquee" : ""}`}
        ref={textRef}
      >
        {text}
        {overflowing && <span className="marquee-gap">&nbsp;&nbsp;&nbsp;&nbsp;</span>}
        {overflowing && text}
      </span>
    </span>
  )
}

function TrackInfoButtons({ track, vertical = false }) {
  if (!track) return null

  return (
    <div className={vertical ? "track-info-col" : "track-info-row"}>
      <button
        className="track-info-btn artist"
        onClick={() => track.artist_uri && openSpotify(track.artist_uri)}
        disabled={!track.artist_uri}
      >
        <span className="track-info-label">Artist</span>
        <MarqueeText text={track.artist || "—"} />
      </button>

      <button
        className="track-info-btn title"
        onClick={() => track.track_uri && openSpotify(track.track_uri)}
        disabled={!track.track_uri}
      >
        <span className="track-info-label">Title</span>
        <MarqueeText text={track.title || "—"} />
      </button>

      <button
        className="track-info-btn album"
        onClick={() => track.album_uri && openSpotify(track.album_uri)}
        disabled={!track.album_uri}
      >
        <span className="track-info-label">Album</span>
        <MarqueeText text={track.album || "—"} />
      </button>
    </div>
  )
}

export default TrackInfoButtons
