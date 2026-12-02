const ignore = () => {}

function PlayerControls({ playing = false, onToggle, volume = 0.5, onVolume = ignore, disabled = false }) {
  return (
    <>
      <button className="play-btn" onClick={onToggle} disabled={disabled} aria-label={playing ? "Pause" : "Play"}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4v16l13-8z"} />
        </svg>
      </button>
      <svg className="volume-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9z" />
        {volume === 0 && <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" />}
        {volume > 0 && <path d="M16.5 8.5a5 5 0 0 1 0 7" />}
        {volume >= 0.7 && <path d="M19 6a9 9 0 0 1 0 12" />}
      </svg>
      <input
        type="range"
        className="volume-slider"
        aria-label="Volume"
        min="0"
        max="1"
        step="0.01"
        value={volume}
        onChange={onVolume}
        disabled={disabled}
        style={{ "--fill": `${volume * 100}%` }}
      />
    </>
  )
}

export default PlayerControls
