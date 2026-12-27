// Eintraege im Store. Fremde Dienste sind nur Verweise auf deren Webseite, eigene Kacheln ohne Logos.
export const STORE = [
  { id: 'x-weather', name: 'Wetter', cat: 'Information', by: 'Simulator', bg: 'linear-gradient(#5aa9ff,#2b62d9)', glyph: '☀', own: 'weather', text: 'Aktuelles Wetter und Vorhersage für Ihren Standort (Open-Meteo).' },
  { id: 'x-video', name: 'Video-Player', cat: 'Unterhaltung', by: 'Simulator', bg: 'linear-gradient(#394057,#12151f)', glyph: '▶', own: 'video', text: 'Spielt Videodateien von diesem Gerät ab. Auf dem MMI nur im Stand.' },
  { id: 'x-stones', name: 'Vier in Reihe', cat: 'Spiele', by: 'Simulator', bg: 'linear-gradient(#ffb63d,#e8531f)', glyph: '●●', own: 'game', text: 'Zwei Spieler oder gegen das Fahrzeug. Nur im Stand spielbar.' },
  { id: 'x-notes', name: 'Notizen', cat: 'Produktivität', by: 'Simulator', bg: 'linear-gradient(#fff5b8,#f0d34a)', fg: '#2a2408', glyph: 'N', own: 'notes', text: 'Kurze Notizen, bleiben auf diesem Gerät gespeichert.' },
  { id: 'x-spotify', name: 'Spotify', cat: 'Musik', by: 'Spotify AB', bg: '#1db954', fg: '#06210f', glyph: 'Sp', url: 'https://open.spotify.com' },
  { id: 'x-amusic', name: 'Amazon Music', cat: 'Musik', by: 'Amazon', bg: '#25d1da', fg: '#06232a', glyph: 'am', url: 'https://music.amazon.de' },
  { id: 'x-ytm', name: 'YouTube Music', cat: 'Musik', by: 'Google', bg: '#e8112d', glyph: 'YM', url: 'https://music.youtube.com' },
  { id: 'x-yt', name: 'YouTube', cat: 'Unterhaltung', by: 'Google', bg: '#fff', fg: '#e8112d', glyph: 'YT', url: 'https://www.youtube.com' },
  { id: 'x-prime', name: 'Prime Video', cat: 'Unterhaltung', by: 'Amazon', bg: '#1a98ff', glyph: 'PV', url: 'https://www.primevideo.com' },
  { id: 'x-ard', name: 'ARD Audiothek', cat: 'Musik', by: 'ARD', bg: '#0a1f44', glyph: 'AA', url: 'https://www.ardaudiothek.de' },
  { id: 'x-vivaldi', name: 'Vivaldi', cat: 'Produktivität', by: 'Vivaldi', bg: '#ef3939', glyph: 'V', url: 'https://vivaldi.com' },
  { id: 'x-zoom', name: 'Zoom', cat: 'Produktivität', by: 'Zoom', bg: '#0b5cff', glyph: 'zo', url: 'https://zoom.us' },
  { id: 'x-webex', name: 'Webex', cat: 'Produktivität', by: 'Cisco', bg: '#0f1b2a', fg: '#5fe0c0', glyph: 'wx', url: 'https://www.webex.com' },
  { id: 'x-easypark', name: 'EasyPark', cat: 'Information', by: 'EasyPark', bg: '#c81eae', glyph: 'P', url: 'https://www.easypark.com' },
  { id: 'x-tagesschau', name: 'tagesschau', cat: 'Information', by: 'ARD', bg: '#003480', glyph: 't', url: 'https://www.tagesschau.de' },
];
export const storeApp = id => STORE.find(s => s.id === id);
