const NOTES = {
  none:    "Lyrics show here when a song is playing",
  loading: "Loading lyrics...",
  missing: "No lyrics available",
  error:   "Couldn't load the lyrics",
}

// Splits on [Chorus]-style labels and keeps the empty lines between verses
function parseSections(text) {
  const sections = [{ label: null, lines: [] }]
  for (const line of text.trim().split("\n")) {
    const match = line.trim().match(/^\[([^\]]+)\]$/)
    if (match) sections.push({ label: match[1], lines: [] })
    else sections[sections.length - 1].lines.push(line.trim())
  }
  for (const section of sections) {
    while (section.lines.length && !section.lines.at(-1)) section.lines.pop()
  }
  return sections.filter(s => s.label || s.lines.length > 0)
}

function Lyrics({ open, lyrics }) {
  let body
  if (!open) {
    body = <p className="lyrics-note">Press Lyrics to show them here</p>
  } else if (lyrics.status !== "ready") {
    body = <p className="lyrics-note">{NOTES[lyrics.status]}</p>
  } else {
    body = parseSections(lyrics.text).map((section, i) => (
      <div key={i}>
        {section.label && <p className="lyrics-section-label">{section.label}</p>}
        {section.lines.map((line, j) => <p key={j} className="lyrics-line">{line}</p>)}
      </div>
    ))
  }

  return (
    <div className={open ? "lyrics" : "lyrics closed"} tabIndex={0} role="region" aria-label="Lyrics">
      {body}
    </div>
  )
}

export default Lyrics
