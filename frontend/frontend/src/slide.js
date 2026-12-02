const calm = window.matchMedia("(prefers-reduced-motion: reduce)")

// Slide a row by most of what is visible. dir: -1 left, 1 right
export function slide(el, dir) {
  el?.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: calm.matches ? "auto" : "smooth" })
}

// Left and right arrow keys, for a row that slides
export function slideWithKeys(e) {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
  if (e.currentTarget.scrollWidth <= e.currentTarget.clientWidth) return
  e.preventDefault()
  slide(e.currentTarget, e.key === "ArrowLeft" ? -1 : 1)
}
