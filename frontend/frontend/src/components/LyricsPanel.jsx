import { useState } from "react"
import { getLyrics } from "../api"

function parseLyricsSections(text) {
  if (!text) return []
  const lines = text.split("\n")
  const sections = []
  let current = { label: null, lines: [] }

  for (const line of lines) {
    const match = line.trim().match(/^\[([^\]]+)\]$/)
    if (match) {
      if (current.label || current.lines.length > 0) sections.push(current)
      current = { label: match[1], lines: [] }
    } else if (line.trim() !== "") {
      current.lines.push(line)
    }
  }
  if (current.label || current.lines.length > 0) sections.push(current)
  return sections
}

function LyricsPanel({ track }) {
  const [open, setOpen]       = useState(false)
  const [lyrics, setLyrics]   = useState(null)
  const [loading, setLoading] = useState(false)

  const handleToggle = async () => {
    if (open) {
      setOpen(false)
      return
    }
    setOpen(true)
    if (lyrics === null) {
      setLoading(true)
      try {
        const res = await getLyrics(track.title, track.artist)
        setLyrics(res.data.lyrics || "")
      } catch {
        setLyrics("")
      }
      setLoading(false)
    }
  }

  return (
    <div className="lyrics-wrap">
      <button
        className={`lyrics-toggle-btn ${open ? "open" : ""}`}
        onClick={handleToggle}
      >
        Lyrics
      </button>
      {open && (
        <div className="lyrics-panel">
          {loading ? (
            <p className="recent-panel-header">Loading lyrics...</p>
          ) : lyrics ? (
            parseLyricsSections(lyrics).map((section, i) => (
              <div key={i} className="lyrics-section">
                {section.label && (
                  <p className="lyrics-section-label">{section.label}</p>
                )}
                {section.lines.map((line, j) => (
                  <p key={j} className="lyrics-line">{line}</p>
                ))}
              </div>
            ))
          ) : (
            <p className="recent-panel-header">No lyrics available</p>
          )}
        </div>
      )}
    </div>
  )
}

export default LyricsPanel