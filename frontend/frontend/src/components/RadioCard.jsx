const SHORT_NAMES = {
  FIP:                "Main",
  FIP_ROCK:           "Rock",
  FIP_JAZZ:           "Jazz",
  FIP_GROOVE:         "Groove",
  FIP_WORLD:          "Monde",
  FIP_NOUVEAUTES:     "Nouveautés",
  FIP_REGGAE:         "Reggae",
  FIP_ELECTRO:        "Electro",
  FIP_METAL:          "Metal",
  FIP_POP:            "Pop",
  FIP_HIP_HOP:        "Hip-Hop",
  FIP_CULTES:         "Cultes",
  FIP_SACREFRANCAIS:  "Sacré fr.",
  FRANCEMUSIQUE:                    "Main",
  FRANCEMUSIQUE_CLASSIQUE_EASY:     "Easy",
  FRANCEMUSIQUE_CLASSIQUE_PLUS:     "Classique+",
  FRANCEMUSIQUE_CONCERT_RF:         "Concerts",
  FRANCEMUSIQUE_OCORA_MONDE:        "Ocora",
  FRANCEMUSIQUE_LA_JAZZ:            "Jazz",
  FRANCEMUSIQUE_LA_CONTEMPORAINE:   "Contemp.",
  FRANCEMUSIQUE_LA_BO:              "Films",
  FRANCEMUSIQUE_LA_BAROQUE:         "Baroque",
  FRANCEMUSIQUE_OPERA:              "Opéra",
}

// A station of a radio: its name, over its last song's cover
function RadioCard({ station, selected, lastTrack, onSelect }) {
  return (
    <button
      className="channel"
      aria-pressed={station.id === selected}
      onClick={() => onSelect(station.id)}
    >
      {lastTrack?.image && <img src={lastTrack.image} alt="" />}
      <span className="channel-name">{SHORT_NAMES[station.id] || station.title.replace("FIP ", "")}</span>
    </button>
  )
}

export default RadioCard
