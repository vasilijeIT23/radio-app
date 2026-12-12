import { HEART } from "../icons"

// The Liked songs picture: a heart on a purple gradient
function LikedTile() {
  return (
    <div className="liked-tile" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d={HEART} /></svg>
    </div>
  )
}

export default LikedTile
