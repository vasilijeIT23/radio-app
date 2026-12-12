// Opens a spotify: link in the Spotify app. The browser opens a tab to hand it
// over; close that tab again once it has.
export function openSpotify(uri) {
  const tab = window.open(uri, "_blank")
  setTimeout(() => tab?.close(), 3000)
}
