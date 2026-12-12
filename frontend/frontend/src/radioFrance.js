// Radio France brands that get their own card: the server lists each brand's
// channels, and the streams are here because the API doesn't give them.
const stream = (mount) => `https://icecast.radiofrance.fr/${mount}-midfi.mp3`

export const FIP = {
  id:           "FIP",
  name:         "FIP",
  path:         "/fip",
  firstStation: "FIP_CULTES",
  lastKey:      "lastStation",
  streams: {
    FIP:               stream("fip"),
    FIP_ROCK:          stream("fiprock"),
    FIP_JAZZ:          stream("fipjazz"),
    FIP_GROOVE:        stream("fipgroove"),
    FIP_WORLD:         stream("fipworld"),
    FIP_REGGAE:        stream("fipreggae"),
    FIP_ELECTRO:       stream("fipelectro"),
    FIP_METAL:         stream("fipmetal"),
    FIP_POP:           stream("fippop"),
    FIP_HIP_HOP:       stream("fiphiphop"),
    FIP_CULTES:        stream("fipcultes"),
    FIP_NOUVEAUTES:    stream("fipnouveautes"),
    FIP_SACREFRANCAIS: stream("fipsacrefrancais"),
  },
}

export const FRANCE_MUSIQUE = {
  id:           "FRANCEMUSIQUE",
  name:         "France Musique",
  path:         "/francemusique",
  firstStation: "FRANCEMUSIQUE_LA_JAZZ",
  lastKey:      "lastFranceMusiqueStation",
  streams: {
    FRANCEMUSIQUE:                  stream("francemusique"),
    FRANCEMUSIQUE_CLASSIQUE_EASY:   stream("francemusiqueeasyclassique"),
    FRANCEMUSIQUE_CLASSIQUE_PLUS:   stream("francemusiqueclassiqueplus"),
    FRANCEMUSIQUE_CONCERT_RF:       stream("francemusiqueconcertsradiofrance"),
    FRANCEMUSIQUE_OCORA_MONDE:      stream("francemusiqueocoramonde"),
    FRANCEMUSIQUE_LA_JAZZ:          stream("francemusiquelajazz"),
    FRANCEMUSIQUE_LA_CONTEMPORAINE: stream("francemusiquelacontemporaine"),
    FRANCEMUSIQUE_LA_BO:            stream("francemusiquelabo"),
    FRANCEMUSIQUE_LA_BAROQUE:       stream("francemusiquebaroque"),
    FRANCEMUSIQUE_OPERA:            stream("francemusiqueopera"),
  },
}

export const STREAM_URLS = { ...FIP.streams, ...FRANCE_MUSIQUE.streams }
