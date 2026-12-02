import { slide } from "../slide"

function ArrowButton({ dir, target, label }) {
  return (
    <button className="arrow-btn" aria-label={label} onClick={() => slide(target.current, dir)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={dir < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
      </svg>
    </button>
  )
}

export default ArrowButton
