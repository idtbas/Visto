// Alle Symbole sind selbst gezeichnet (48er-Raster, Kontur), Vorbild sind die Pressefotos.
const P = {
  home: '<path d="M24 7.5 5.5 22H11v18.5h26V22h5.5z"/>',
  nav: '<path d="M24 5 37 42 24 34.6 11 42z"/>',
  radio: '<path d="M24 5v9M21 16.5a3 3 0 0 1 6 0V22a3 3 0 0 1-6 0zM21.6 25h4.8L27 43h-6z"/><path d="M15.5 13.5a13 13 0 0 0 0 16M32.500 13.500a13 13 0 0 1 0 16M10.500 9.500a20 20 0 0 0 0 24M37.500 9.500a20 20 0 0 1 0 24" opacity=".8"/>',
  phone: '<rect x="13.500" y="5" width="21" height="38" rx="2.600"/><path d="M20.500 10h7M19.500 38.200h9"/>',
  charge: '<rect x="3.500" y="8" width="13.500" height="30" rx="3.500"/><path d="M11 15.500 7.800 22.500h4.800L9.500 30"/><path d="M21.500 37V20.500c0-3.400 4-3.400 4 0V37"/><path d="M45 11.500c-7 .4-10 5.500-12 11-3 .8-4 2.600-4 5.500v10h16M33 22.500h12M29.500 28l6.500 1.800M45 28.500h-5l1.200 5.500H45M29 34.500h6"/>',
  car: '<path d="M14.500 11h19l4 10c2.500 1.500 3.500 3 3.500 6v11h-6.500v-3.500h-21V38H7V27c0-3 1-4.500 3.500-6zM10.500 21h27M10 27l6 1.500M38 27l-6 1.500M18 28.500h12l-2 5h-8z"/>',
  carSmall: '<path d="M15 13h18l4 9c2 1 3 2.500 3 5v9h-5.500v-3h-21v3H8v-9c0-2.500 1-4 3-5zM11 22h26M12 27h4M32 27h4"/>',
  grid: '<rect x="6" y="6" width="15" height="15"/><rect x="27" y="6" width="15" height="15"/><rect x="6" y="27" width="15" height="15"/><rect x="27" y="27" width="15" height="15"/>',
  bell: '<path d="M24 6v3M24 9c-7 0-9.500 5-9.500 11v9l-4.500 6h28l-4.500-6v-9c0-6-2.500-11-9.500-11zM20.500 38.500a3.500 3.500 0 0 0 7 0"/>',
  signal: '<path d="M27 6H11.500v36H27M16.500 11h6M16.500 37h6M33 8h9M33 15.500h9M33 23h6.500M33 30.500h4.500M33 38h2.500"/>',
  search: '<circle cx="29" cy="18" r="12.500"/><path d="M20 27 6.500 41.500"/>',
  gear: '<path d="M24 4.500l3 1 .8 4 3 1.200 3.500-2.200 3 1.800.8 1.800-2 3.600 1.600 2.900 4 .700 1 2.900v3.600l-1 2.900-4 .700-1.600 2.900 2 3.600-.800 1.800-3 1.800-3.500-2.200-3 1.200-.800 4-3 1-3-1-.800-4-3-1.200-3.500 2.200-3-1.800-.800-1.800 2-3.600-1.600-2.900-4-.700-1-2.900v-3.600l1-2.900 4-.700 1.600-2.900-2-3.600.800-1.800 3-1.800 3.500 2.200 3-1.200.800-4z" transform="translate(0 -.2)"/><circle cx="24" cy="23.800" r="4"/>',
  back: '<path d="M12 6.500 5 14l7 7.500M5 14h36v22h-9"/>',
  chev: '<path d="M18 11l12 13-12 13"/>',
  chevL: '<path d="M30 11 18 24l12 13"/>',
  chevD: '<path d="M11 17l13 15 13-15"/>',
  chevU: '<path d="M11 31l13-15 13 15"/>',
  tri: '<path d="M10 17h28L24 33z" fill="currentColor"/>',
  close: '<path d="M9 9l30 30M39 9 9 39"/>',
  check: '<path d="M9 25l10 10 20-22"/>',
  plus: '<path d="M24 8v32M8 24h32"/>',
  minus: '<path d="M8 24h32"/>',
  info: '<circle cx="24" cy="24" r="17"/><path d="M24 21v13"/><circle cx="24" cy="14.500" r="1.600" fill="currentColor"/>',
  menu: '<path d="M8 14h32M8 24h32M8 34h32"/>',
  star: '<path d="M24 6l5.500 12 13 1.500-9.600 9 2.600 13L24 35l-11.500 6.500 2.600-13-9.600-9 13-1.500z"/>',
  starF: '<path d="M24 6l5.500 12 13 1.500-9.600 9 2.600 13L24 35l-11.500 6.500 2.600-13-9.600-9 13-1.500z" fill="currentColor"/>',
  // Medien
  prev: '<path d="M10 9v30M39 9 14 24l25 15z"/>',
  next: '<path d="M38 9v30M9 9l25 15L9 39z"/>',
  play: '<path d="M12 7l28 17-28 17z"/>',
  pause: '<path d="M16 8v32M32 8v32"/>',
  shuffle: '<path d="M5 14h7c9 0 13 20 23 20h7M5 34h7c4 0 7-4 9.500-8.500M42 14h-7c-3.500 0-6 2.500-8.500 6M36 8l6 6-6 6M36 28l6 6-6 6"/>',
  repeat: '<path d="M8 22v-4c0-4 2-6 6-6h26M34 6l6 6-6 6M40 26v4c0 4-2 6-6 6H8M14 42l-6-6 6-6"/>',
  usb: '<path d="M24 41V9M20 13l4-6 4 6M24 34l-9-6v-6M24 28l9-6v-5"/><circle cx="24" cy="41" r="3.200"/><circle cx="15" cy="19.500" r="2.800"/><path d="M30.500 11.500h5v5h-5z"/>',
  bt: '<path d="M14 15l20 18L24 42V6l10 9-20 18"/>',
  folder: '<path d="M5 12h14l4 5h20v22H5z"/>',
  note: '<path d="M17 36V11l22-4v25"/><circle cx="12" cy="36" r="5"/><circle cx="34" cy="32" r="5"/>',
  list: '<path d="M16 12h26M16 24h26M16 36h26"/><path d="M6 12h2M6 24h2M6 36h2"/>',
  speaker: '<path d="M8 17h8L30 7v34L16 31H8z"/>',
  mute: '<path d="M8 17h8L30 7v34L16 31H8zM35 18l9 12M44 18l-9 12"/>',
  vol: '<path d="M6 17h7L25 8v32L13 31H6zM32 16a11 11 0 0 1 0 16M37 10a19 19 0 0 1 0 28"/>',
  video: '<rect x="4" y="12" width="28" height="24" rx="2"/><path d="M32 21l12-7v20l-12-7"/>',
  camera: '<path d="M5 14h9l4-5h12l4 5h9v25H5z"/><circle cx="24" cy="26" r="8"/>',
  warn: '<path d="M24 7 44 41H4zM24 19v11"/><circle cx="24" cy="35.500" r="1.300" fill="currentColor"/>',
  // Telefon
  handset: '<path d="M12 5c-4 2-7 5-6 9 3 14 14 25 28 28 4 1 7-2 9-6l-9-8-6 4c-5-2-9-6-11-11l4-6z"/>',
  hangup: '<path d="M4 28c0-14 40-14 40 0v4l-11 2-1-8c-5-2-11-2-16 0l-1 8-11-2z" fill="currentColor"/>',
  dial: '<g fill="currentColor" stroke="none"><circle cx="11" cy="9" r="3.400"/><circle cx="24" cy="9" r="3.400"/><circle cx="37" cy="9" r="3.400"/><circle cx="11" cy="21" r="3.400"/><circle cx="24" cy="21" r="3.400"/><circle cx="37" cy="21" r="3.400"/><circle cx="11" cy="33" r="3.400"/><circle cx="24" cy="33" r="3.400"/><circle cx="37" cy="33" r="3.400"/><circle cx="24" cy="43.500" r="3.400"/></g>',
  contact: '<circle cx="24" cy="15" r="8"/><path d="M8 42c0-10 6-15 16-15s16 5 16 15z"/>',
  message: '<path d="M5 9h38v26H22l-10 8v-8H5z"/>',
  callIn: '<path d="M38 10 12 36M12 16v20h20"/>', callOut: '<path d="M10 38 36 12M16 12h20v20"/>', callMiss: '<path d="M6 12l16 16 20-18M30 10h12v12"/>',
  mic: '<rect x="17" y="5" width="14" height="24" rx="7"/><path d="M10 22c0 9 5 14 14 14s14-5 14-14M24 36v8M16 44h16"/>',
  micOff: '<rect x="17" y="5" width="14" height="24" rx="7"/><path d="M10 22c0 9 5 14 14 14s14-5 14-14M24 36v8M16 44h16M6 6l36 36"/>',
  // Klima
  recirc: '<path d="M3 32c0-6 2-8 8-9l8-8c1-1 2-1.500 4-1.500h7c2 0 3.500.5 5 2l6 6.500c3 .8 4 3 4 6v4h-5M3 32h4M15 34h18"/><circle cx="11" cy="33" r="4"/><circle cx="37" cy="33" r="4"/><path d="M30 26a6.500 3.600 0 1 1-2-3.600M31 19.500l-2.500 3.400-4-.7"/>',
  seatHeat: '<circle cx="12" cy="7.500" r="3.400"/><path d="M9.500 14.500h5l3.500 16h-6.500zM12 31.500c0 4 2 7 6 7"/><path d="M22 41c-3-3 3-6 0-10.500M29 41c-3-3 3-6 0-10.500M36 41c-3-3 3-6 0-10.500M19.500 32l2.500-3.500 2.500 3.500M26.500 32l2.500-3.500 2.500 3.500M33.500 32l2.500-3.500 2.500 3.500M18 44h20"/>',
  seatVent: '<circle cx="10" cy="7.500" r="3.200"/><path d="M8 14h4.500L16 31H9.500zM10 32c0 5 3 8 7 8h16c3 0 3-6 0-6.500H20"/><g transform="translate(31 14)"><path d="M0 0c-6-1-8-9-1.500-10C4-10 3-3 0 0zM0 0c1-6 9-8 10-1.500C10 4 3 3 0 0zM0 0c6 1 8 9 1.500 10C-4 10-3 3 0 0zM0 0c-1 6-9 8-10 1.500C-10-4-3-3 0 0z"/></g>',
  fan: '<g transform="translate(24 24)"><path d="M0-1.500C-9-3-12-19-1-20.500 9-21 6-7 0-1.500zM1.500 0C3-9 19-12 20.500-1 21 9 7 6 1.500 0zM0 1.500C9 3 12 19 1 20.500-9 21-6 7 0 1.500zM-1.500 0C-3 9-19 12-20.500 1-21-9-7-6-1.500 0z"/></g>',
  defrost: '<path d="M4 11c12-7 28-7 40 0l-7 19c-8-3-18-3-26 0z"/><path d="M16.500 37c-2.500-3 2.500-6 0-9.500s2.500-6 0-10M24 37c-2.500-3 2.500-6 0-9.500s2.500-6 0-10M31.500 37c-2.500-3 2.500-6 0-9.500s2.500-6 0-10M13.500 20l3-3.500 3 3.500M21 20l3-3.500 3 3.500M28.500 20l3-3.500 3 3.500"/>',
  rear: '<path d="M25 30H5V7h36v14"/><path d="M15 34c-2.500-3 2.500-6 0-9s2.500-6 0-9.500M23 34c-2.500-3 2.500-6 0-9s2.500-6 0-9.500M31 26c-2-3 2-5 0-10.500M12 18l3-3.500 3 3.500M20 18l3-3.500 3 3.500M28 18l3-3.500 3 3.500"/><path d="M29 28h12c3 0 4 2 4 5s-1 5-4 5h-9c-3 0-4-2-4-5zM29 38l-4 4"/>',
  wheelHeat: '<circle cx="24" cy="26" r="16"/><circle cx="24" cy="26" r="4.500"/><path d="M8.500 24.500h11M28.500 24.500h11M24 30.500V42"/><path d="M17 12c-2-2.500 2-4 0-8M24 11c-2-2.500 2-4 0-8M31 12c-2-2.500 2-4 0-8"/>',
  vent: '<path d="M9 14c5-5 10 5 15 0s10-5 15 0M9 24c5-5 10 5 15 0s10-5 15 0M9 34c5-5 10 5 15 0s10-5 15 0"/>',
  fChest: '<circle cx="24" cy="8" r="5"/><path d="M17 40V22c0-3 2-5 7-5s7 2 7 5v18M24 40V26M20 30l4-5 4 5"/>',
  fWide: '<circle cx="24" cy="8" r="5"/><path d="M17 27v-5c0-3 2-5 7-5s7 2 7 5v5M20 40l-9-9M10 37v-7h7M28 40l9-9M38 37v-7h-7"/>',
  fScreen: '<circle cx="31" cy="15" r="4.500"/><path d="M31 23l-3 12H14l-3 9M28 35h6l2-12"/><path d="M4 8c6-4 12-4 18 0l-3 8H7zM11 21v-9M16 21v-9"/>',
  fFace: '<circle cx="33" cy="10" r="4.500"/><path d="M33 18l-3 14H16l-3 11M30 32h6l2-13"/><path d="M6 14h14M14 8l7 6-7 6" fill="currentColor"/>',
  fFeet: '<circle cx="33" cy="10" r="4.500"/><path d="M33 18l-3 14H16l-3 11M30 32h6l2-13"/><path d="M6 26v12M1 32l5 7 5-7" fill="currentColor"/>',
  leaf: '<path d="M8 40C8 18 20 8 42 7c1 22-8 33-27 31M8 40C14 28 22 21 31 17"/>',
  // Fahrzeug
  ev: '<path d="M4 31c0-5 2-7 7-8l6-7c1-1 2-1.500 4-1.500h7c2 0 3 .5 4 1.500l6 7c4 .8 6 3 6 7v2H4z"/>',
  battery: '<rect x="5" y="14" width="34" height="22" rx="2"/><path d="M12 14v-4h5v4M27 14v-4h5v4M12 24h6M27 24h6M30 21v6M43 18v22H12" />',
  batt2: '<path d="M8 13h4v-3h5v3h9v-3h5v3h4v20H8zM12.500 21h6M26 21h5M28.500 18.500v5"/><path d="M39 17v20H13M43 21v20H17"/>',
  fuel: '<path d="M8 42V10c0-3 1-4 4-4h12c3 0 4 1 4 4v32zM8 20h20M5 42h26M28 24h4c2 0 3 1 3 3v7c0 5 7 5 7 0V18l-7-7"/>',
  exhaust: '<path d="M5 35 25 17l9 4-18 17zM29 14l8-7M35 20l9-5M34 13l6-4"/>',
  plug: '<path d="M4 30c8 8 12-8 18-6M22 18c0-4 3-6 7-6h4v24h-4c-4 0-7-2-7-6zM33 18h9M33 30h9"/>',
  bolt: '<path d="M27 4 10 27h12l-3 17 19-25H25z"/>',
  steering: '<circle cx="24" cy="24" r="18"/><circle cx="24" cy="25" r="5"/><path d="M6.500 21c8-3 27-3 35 0M24 30v12"/>',
  damper: '<path d="M24 4v7M18 11h12v14H18zM20 25h8v12h-8zM24 37v7M16 15h16M16 20h16"/>',
  quattro: '<path d="M8 6v12M8 30v12M40 6v12M40 30v12M8 12h32M8 36h32M24 12v24M20 22h8v6h-8z"/>',
  engine: '<path d="M14 15h16l4 5h4v-3h5v18h-5v-3h-3l-4 6H17l-5-5H8v5H4V18h4v5h4v-4zM18 15V9h10v6M14 9h18"/>',
  sound: '<path d="M4 24h5l4-12 6 26 6-32 6 30 4-12h9"/>',
  seat: '<circle cx="16" cy="8" r="4"/><path d="M12 16h8l4 16h14c4 0 4 9 0 9H18c-3 0-4-2-4.500-4z"/>',
  massage: '<circle cx="14" cy="8" r="4"/><path d="M10 16h8l3 16h13c4 0 4 9 0 9H16c-3 0-4-2-4.500-4z"/><path d="M26 14c4 0 4 4 8 4s4-4 8-4M27 22c4 0 4 4 8 4"/>',
  tire: '<circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="10"/><path d="M24 6v8M24 34v8M6 24h8M34 24h8M24 20v8M20 24h8"/>',
  wrench: '<path d="M41 11l-7 7-5-5 7-7c-7-3-15 3-12 12L7 35c-3 4 2 9 6 6l17-17c9 3 15-5 11-13z"/>',
  service: '<path d="M41 11l-7 7-5-5 7-7c-7-3-15 3-12 12L7 35c-3 4 2 9 6 6l17-17c9 3 15-5 11-13z"/>',
  oil: '<path d="M4 20h10v-5h8v5h8l12-6 2 3-10 9v9H14l-6-8H4zM43 30c2 3 2 5 0 5s-2-2 0-5"/>',
  bulb: '<path d="M17 33c0-5-7-7-7-15a14 14 0 0 1 28 0c0 8-7 10-7 15zM18 38h12M20 43h8"/>',
  doors: '<path d="M12 42V8c0-2 1-3 3-3h18c2 0 3 1 3 3v34zM17 11h14v12H17zM12 28 3 34M36 28l9 6"/>',
  lock: '<rect x="9" y="21" width="30" height="21" rx="2"/><path d="M15 21v-6a9 9 0 0 1 18 0v6M24 29v6"/>',
  unlock: '<rect x="9" y="21" width="30" height="21" rx="2"/><path d="M15 21v-6a9 9 0 0 1 17-4M24 29v6"/>',
  wiper: '<path d="M4 16c12-9 28-9 40 0l-7 18c-8-4-18-4-26 0zM24 36l12-17"/><circle cx="24" cy="38" r="3"/>',
  mirror: '<path d="M8 12h28c5 0 7 5 7 12s-3 12-8 12H18C10 36 6 30 6 22zM18 36l-5 7"/>',
  trunk: '<path d="M5 34c0-7 3-9 8-10l6-8h16l6 8v10zM30 16l8-9 5 2"/><circle cx="14" cy="35" r="4"/><circle cx="36" cy="35" r="4"/>',
  trailer: '<path d="M4 12h24v20H4zM28 28h12l4-6M40 28v8M36 36h8"/><circle cx="14" cy="34" r="5"/>',
  suspension: '<path d="M10 20c0-4 2-6 6-7l4-5h10l5 5c4 1 6 3 6 7v4H10zM24 30v14M18 36l6-6 6 6M18 38l6 6 6-6"/>',
  tempHi: '<path d="M20 28V9a5 5 0 0 1 10 0v19a9 9 0 1 1-10 0zM25 16v18M36 10h7M36 17h7M36 24h7"/>',
  gmeter: '<circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="9"/><path d="M24 2v10M24 36v10M2 24h10M36 24h10"/>',
  // Assistenz
  lane: '<path d="M10 42 17 8M38 42 31 8M16 30h16v8H16zM18 30l2-6h8l2 6"/>',
  acc: '<path d="M8 38a18 18 0 1 1 32 0M24 26l8-9"/><circle cx="24" cy="28" r="3"/>',
  front: '<path d="M4 34V22l4-8h12l4 8v12zM30 14l4 6-5 4 5 4-4 6M38 12l6 6M38 36l6-6"/>',
  sign: '<circle cx="24" cy="17" r="12"/><path d="M24 29v15M18 17h12"/>',
  side: '<path d="M6 12h22c4 0 6 4 6 10s-3 10-7 10H14C8 32 5 27 5 20zM38 14l6-4M39 22h6M38 30l6 4"/>',
  coffee: '<path d="M8 18h26v12c0 6-4 10-9 10h-8c-5 0-9-4-9-10zM34 21h4c6 0 6 11-1 11h-4M15 13c-3-3 3-4 0-8M22 13c-3-3 3-4 0-8M29 13c-3-3 3-4 0-8"/>',
  parkP: '<rect x="6" y="6" width="36" height="36" rx="4"/><path d="M18 35V13h8c9 0 9 12 0 12h-8"/>',
  parkAssist: '<path d="M6 22V5h6c8 0 8 10 0 10H6"/><circle cx="31" cy="30" r="13"/><circle cx="31" cy="31" r="4"/><path d="M18.500 28c7-2 18-2 25 0M31 35v8"/>',
  parkTrain: '<path d="M5 20V5h5c7 0 7 9 0 9H5"/><circle cx="14" cy="35" r="8"/><circle cx="14" cy="35" r="2"/><path d="M6 33h16"/><path d="M19 13c8-6 14-2 15 6" stroke-dasharray="3 3"/><rect x="29" y="22" width="14" height="22" rx="4"/><path d="M31 29h10M31 38h10"/>',
  unpark: '<path d="M4 18c0-5 3-7 8-8l5-5h12l7 6c4 1 6 3 6 7z"/><circle cx="12" cy="34" r="8"/><path d="M5 32h14M27 28l6 6-6 6M37 28l6 6-6 6"/>',
  tow: '<rect x="15" y="4" width="18" height="14" rx="3"/><path d="M24 18v10M10 28h28M14 28v14M34 28v14M10 36h8M30 36h8"/>',
  brakeCone: '<circle cx="17" cy="18" r="9"/><path d="M8 10a14 14 0 0 0 0 16M26 10a14 14 0 0 1 0 16M14 22l3-8 3 8M15 20h4"/><path d="M30 42h16M33 42l5-15 5 15M35 36h6"/>',
  cam360: '<rect x="16" y="6" width="16" height="28" rx="6"/><path d="M18 15h12M18 27h12M10 28c-6 4-4 14 14 14s20-10 14-14M34 36l4 4-3 5"/>',
  ghostCar: '<path d="M4 30c0-6 3-8 9-9l6-7h13l7 7c4 1 6 4 6 9z" stroke-dasharray="3 3.500"/><circle cx="14" cy="32" r="4" stroke-dasharray="3 2.500"/><circle cx="36" cy="32" r="4" stroke-dasharray="3 2.500"/>',
  privacy: '<path d="M4 41v-9l3-8h16l3 8v9h-5v-3H9v3zM4 32h22M9 35h2M19 35h2"/><path d="M36 31c-6-6-9-10-9-15a9 9 0 0 1 18 0c0 5-3 9-9 15zM32 16h8"/>',
  // Navigation
  flag: '<path d="M10 44V6h28v22H10M10 6h7v7h-7M24 6h7v7h-7M17 13h7v7h-7M31 13h7v7h-7M10 20h7v8h-7M24 20h7v8h-7"/>',
  compass: '<circle cx="24" cy="24" r="18"/><path d="M24 10l6 14-6 14-6-14z"/><path d="M18 24h12"/>',
  layers: '<path d="M24 6l19 10-19 10L5 16zM5 25l19 10 19-10M5 33l19 10 19-10"/>',
  navMute: '<path d="M6 19h6l14-9v28l-14-9H6zM33 18l9 12M42 18l-9 12"/>',
  navSound: '<path d="M6 19h6l14-9v28l-14-9H6zM33 17a9 9 0 0 1 0 14"/>',
  pin: '<path d="M24 44C14 32 9 26 9 18a15 15 0 0 1 30 0c0 8-5 14-15 26z"/><circle cx="24" cy="18" r="5"/>',
  work: '<rect x="5" y="15" width="38" height="25" rx="2"/><path d="M17 15V8h14v7M5 26h38"/>',
  history: '<circle cx="25" cy="24" r="17"/><path d="M25 13v12l8 5"/>',
  route: '<circle cx="11" cy="38" r="5"/><circle cx="37" cy="10" r="5"/><path d="M16 38h14c10 0 10-14 0-14H18c-10 0-10-14 0-14h14"/>',
  mountain: '<path d="M3 38 18 14l9 13 5-6 13 17z"/>',
  mapPlus: '<path d="M6 12l12-5 12 5 12-5v29l-12 5-12-5-12 5zM18 7v29M30 12v29"/>',
  food: '<path d="M14 5v38M8 5v10c0 6 12 6 12 0V5M34 43V5c-6 3-8 10-7 20h7"/>',
  hotel: '<path d="M5 40V10M5 32h38v8M43 32v-6c0-4-2-6-6-6H18v12"/><circle cx="11" cy="24" r="3.500"/>',
  parking: '<rect x="6" y="6" width="36" height="36" rx="4"/><path d="M18 35V13h8c9 0 9 12 0 12h-8"/>',
  shop: '<path d="M8 15h32l3 27H5zM16 20v-6a8 8 0 0 1 16 0v6"/>',
  // System
  user: '<circle cx=\"24\" cy=\"16\" r=\"8\"/><path d=\"M9 41c1-10 7-14 15-14s14 4 15 14\"/>',
  expand: '<path d=\"M18 8H8v10M30 8h10v10M18 40H8V30M30 40h10V30\"/>',
  display: '<rect x="4" y="8" width="40" height="26" rx="2"/><path d="M18 42h12M24 34v8"/>',
  dispOff: '<path d="M14 34H4V8h40v26H34"/><path d="M19 24a8 8 0 1 0 10 0M24 20v9"/>',
  headset: '<path d="M8 30v-6a16 16 0 0 1 32 0v6M8 28h6v12H8zM34 28h6v12h-6z"/>',
  brightness: '<circle cx="24" cy="24" r="8"/><path d="M24 4v7M24 37v7M4 24h7M37 24h7M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5"/>',
  clock: '<circle cx="24" cy="24" r="18"/><path d="M24 12v13l9 5"/>',
  globe: '<circle cx="24" cy="24" r="18"/><path d="M6 24h36M24 6c-12 12-12 24 0 36M24 6c12 12 12 24 0 36"/>',
  wifi: '<path d="M4 18c12-11 28-11 40 0M11 26c8-7 18-7 26 0M18 33c4-3 8-3 12 0"/><circle cx="24" cy="39" r="2" fill="currentColor"/>',
  shield: '<path d="M24 4l17 6v12c0 11-7 18-17 22C14 40 7 33 7 22V10z"/>',
  update: '<path d="M40 24a16 16 0 1 1-5-11.500M41 5v10H31"/>',
  resetI: '<path d="M8 24a16 16 0 1 0 5-11.500M7 5v10h10"/>',
  trash: '<path d="M8 13h32M18 13V7h12v6M12 13l2 30h20l2-30M20 21v14M28 21v14"/>',
  power: '<path d="M15 12a17 17 0 1 0 18 0M24 5v18"/>',
  theme: '<path d="M30 5 14 25l8 8 21-15zM14 25c-7 1-5 10-11 14 8 4 18 1 19-6"/>',
  acces: '<circle cx="24" cy="24" r="18"/><circle cx="24" cy="13.500" r="2.500"/><path d="M13 20c7 2 15 2 22 0M24 21v8l-5 9M24 29l5 9"/>',
  sos: '<path d="M24 5a19 19 0 1 0 .1 0M13 19h-4v5h4v5H9M22 19h4v10h-4zM39 19h-4v5h4v5h-4"/>',
  cloud: '<path d="M12 38c-10 0-10-14 0-14 0-14 20-16 23-4 11 0 11 18 0 18z"/>',
  sun: '<circle cx="24" cy="24" r="9"/><path d="M24 3v7M24 38v7M3 24h7M38 24h7M9 9l5 5M34 34l5 5M39 9l-5 5M14 34l-5 5"/>',
  rain: '<path d="M12 30c-9 0-9-13 0-13 0-13 20-15 23-3 10 0 10 16 0 16zM15 36l-2 7M24 36l-2 7M33 36l-2 7"/>',
  snow: '<path d="M24 4v40M7 14l34 20M41 14 7 34M24 12l-5-5M24 12l5-5M24 36l-5 5M24 36l5 5"/>',
  edit: '<path d="M8 40l3-11L33 7l8 8-22 22zM28 12l8 8"/>',
  send: '<path d="M5 24 43 6 31 43l-8-15z"/>',
  help: '<path d="M6 8h36v26H28l-8 8v-8H6z"/><path d="M20 17c0-6 9-6 9 0 0 4-5 4-5 8"/><circle cx="24" cy="29" r="1.300" fill="currentColor"/>',
  eye: '<path d="M4 24c9-15 31-15 40 0-9 15-31 15-40 0z"/><circle cx="24" cy="24" r="6"/>',
  book: '<path d="M24 11C19 7 12 6 5 7v32c7-1 14 0 19 4 5-4 12-5 19-4V7c-7-1-14 0-19 4zM24 11v32"/>',
  fragrance: '<path d="M17 20h14v22H17zM20 20v-7h8v7M24 13V8M31 8l5-3M32 12h6M31 16l5 3"/>',
  air: '<path d="M4 18h26c8 0 8-11 1-11-4 0-6 3-5 6M4 26h34c8 0 8 12 0 12-4 0-6-3-5-6M4 34h18c6 0 6 9 0 9"/>',
  timer: '<circle cx="24" cy="27" r="16"/><path d="M24 17v10l7 4M19 4h10M24 4v7"/>',
  calendar: '<rect x="6" y="9" width="36" height="33" rx="2"/><path d="M6 19h36M15 5v8M33 5v8"/>',
  rs: '<path d="M8 38a18 18 0 1 1 32 0M24 28l9-12"/><path d="M7 10h13l-3 9H4z" fill="#f5003c" stroke="none"/>',
  track: '<path d="M8 32c-4-8 2-22 12-22 9 0 6 11 13 11s10 4 7 11-13 9-19 6-9 2-13-6z"/><path d="M19 20l6 4-6 4z"/>',
  hazard: '<path d="M24 7 44 41H4z"/><path d="M24 18 34 36H14z"/>',
};

export function icon(name) {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 48 48" class="ic ic-${name}" aria-hidden="true">${P[name] || P.info}</svg>`;
  return t.content.firstChild;
}
export const hasIcon = n => n in P;
export const iconMarkup = name => P[name] || '';

// ---- App-Symbole: weisse Kachel, schwarzes Motiv mit feinem Verlauf ----
const G = '<defs><linearGradient id="ag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#55575e"/><stop offset=".48" stop-color="#26272b"/><stop offset=".5" stop-color="#08080a"/><stop offset="1" stop-color="#000"/></linearGradient><linearGradient id="agf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9cad0"/><stop offset="1" stop-color="#e9e9ee"/></linearGradient></defs>';
const K = 'fill="url(#ag)" stroke="none"';
const CARF = `<path ${K} d="M36 40h43l9 20c6 3 8 6 8 13v20H82v-6H33v6H19V73c0-7 2-10 8-13z"/><path d="M39 45h37l6 14H33z" fill="#3a3c42" stroke="none"/><path d="M26 68l13 3v4l-13-2zM89 68l-13 3v4l13-2z" fill="#fff" stroke="none"/><path d="M42 72h31l-4 11H46z" fill="#fff" stroke="none"/><path d="M46 75h23l-2.500 5h-18z" fill="#141518" stroke="none"/>`;
const A = {
  nav: `<path ${K} d="M57.500 28v58l-0 0z"/><path d="M57.500 27 37 88l20.500-10z" fill="#4b4c52" stroke="none"/><path d="M57.500 27 78 88 57.500 78z" fill="#0a0a0c" stroke="none"/>`,
  radio: `<path d="M44 36c-9 12-9 24 0 36M71 36c9 12 9 24 0 36" stroke="#8f9097" stroke-width="2.600"/><path d="M36 31c-12 15-12 31 0 46M79 31c12 15 12 31 0 46" stroke="#c9cad0" stroke-width="2.600"/><path ${K} d="M56 27h3v14c5 0 6 3 6 7s-1 7-4 8l1 32h-9l1-32c-3-1-4-4-4-8s1-7 6-7z"/>`,
  phone: `<rect ${K} x="41" y="26" width="33" height="63" rx="3"/><path d="M50 34h15M48 81h19" stroke="#fff" stroke-width="3"/>`,
  charge: `<rect x="24" y="33" width="20" height="46" rx="4" fill="url(#agf)" stroke="none"/><path d="M36 45l-6 12h6l-3 9" stroke="#fff" stroke-width="2.600"/><path d="M49 79V52c0-5 6-5 6 0v27" stroke="#c4c5cb" stroke-width="2.400"/><path ${K} d="M94 36c-13 1-18 8-22 18-7 2-10 5-10 11v17h32z"/><path d="M75 58l19-2M68 66l12 3v5l-13 0M84 68h10M86 74h8" stroke="#fff" stroke-width="2.200"/>`,
  vehicle: CARF,
  assist: `<ellipse cx="57.500" cy="67" rx="38" ry="13" stroke="#c4c5cb" stroke-width="2.400"/><g transform="translate(13 5) scale(.77)">${CARF}</g>`,
  legal: `<rect ${K} x="37" y="27" width="41" height="61" rx="2"/><text x="57.500" y="72" text-anchor="middle" font-size="44" fill="#fff" stroke="none" font-weight="400">§</text>`,
  manual: `<path d="M30 28h37v60H30z" fill="#17181b" stroke="none"/><path ${K} d="M67 34h19v54H42l25-4z"/><path d="M79 48v2M79 56v18" stroke="#fff" stroke-width="3.400"/>`,
  search: `<path d="M27 38h12M27 48h10M27 58h9M27 68h11" stroke="#9fa0a7" stroke-width="3"/><circle cx="60" cy="54" r="19" stroke="#17181b" stroke-width="4.500"/><circle cx="60" cy="54" r="11" fill="#c8c9cf" stroke="none"/><path d="M73 69l14 15" stroke="#17181b" stroke-width="6"/>`,
  settings: `<g ${K}><path d="M46 34l4 1 1 5 4 2 5-3 5 5-3 5 2 4 5 1v7l-5 1-2 4 3 5-5 5-5-3-4 2-1 5h-7l-1-5-4-2-5 3-5-5 3-5-2-4-5-1v-7l5-1 2-4-3-5 5-5 5 3 4-2 1-5z"/></g><circle cx="46.500" cy="57.500" r="7" fill="#fff" stroke="none"/><path d="M82 46l3 1 .5 4 3 1.500 4-2 3 4-2 3.500 1 3 4 1v5l-4 1-1 3 2 3.500-3 4-4-2-3 1.500-.5 4h-5l-.5-4-3-1.500-4 2-3-4 2-3.500-1-3" fill="#8b8c93" stroke="none" transform="translate(-4 -4)"/><circle cx="80" cy="60" r="4.500" fill="#fff" stroke="none"/>`,
  experience: `<path d="M30 32l22 24M85 32 30 87M63 64l22 23" stroke="#c4c5cb" stroke-width="6"/><path d="M57 58l10-3 3 3-3 10-10 3-3-3z" fill="#17181b" stroke="none"/><circle cx="31" cy="33" r="5" fill="#8b8c93" stroke="none"/><circle cx="84" cy="33" r="5" fill="#17181b" stroke="none"/><circle cx="31" cy="85" r="5" fill="#17181b" stroke="none"/><circle cx="84" cy="86" r="5" fill="#8b8c93" stroke="none"/>`,
  store: `<path ${K} d="M33 45h49l3 42H30z"/><path d="M45 52v-9c0-15 25-15 25 0v9" stroke="#5d5e65" stroke-width="4"/><g fill="#fff" stroke="none"><rect x="47" y="60" width="8" height="8"/><rect x="60" y="60" width="8" height="8"/><rect x="47" y="72" width="8" height="8"/><rect x="60" y="72" width="8" height="8"/></g>`,
  themes: `<path ${K} d="M75 26 45 58l13 13 32-30zM43 60c-14 3-9 18-20 26 17 6 34 0 33-13z"/>`,
  dashcam: `<rect ${K} x="25" y="40" width="46" height="37" rx="4"/><path ${K} d="M73 54l18-11v31L73 63z"/><circle cx="37" cy="51" r="4" fill="#f5003c" stroke="none"/>`,
  roadside: `<path ${K} d="M63 27c-12-1-19 9-16 19L27 66c-6 8 4 18 12 12l19-20c5 1 9 1 13-2l-9-9-7 3-5-5 3-8z"/><path d="M71 56 90 89H52z" fill="#17181b" stroke="#fff" stroke-width="3"/><path d="M71 68v9M71 82v1" stroke="#fff" stroke-width="3"/>`,
  access: `<circle cx="57.500" cy="57.500" r="31" ${K}/><circle cx="57.500" cy="41" r="4.500" fill="#fff" stroke="none"/><path d="M40 51c12 3 23 3 35 0M57.500 53v13l-8 14M57.500 66l8 14" stroke="#fff" stroke-width="4"/>`,
  media: `<path ${K} d="M44 35l38-8v44h-7V43l-24 5v32h-7z"/><circle cx="41" cy="80" r="10" ${K}/><circle cx="73" cy="72" r="10" ${K}/>`,
  parking: `<rect ${K} x="29" y="29" width="57" height="57" rx="7"/><path d="M48 75V40h13c14 0 14 19 0 19H48" stroke="#fff" stroke-width="6"/>`,
  adx: `<path d="M32 72c-8-14 2-39 20-39 15 0 11 19 23 19s18 7 12 19-23 16-33 11-16 4-22-10z" stroke="#17181b" stroke-width="6"/><path d="M28 26h20l-4 13H24z" fill="#f5003c" stroke="none"/>`,
  offroad: `<path d="M20 84 45 44l15 22 9-11 27 29z" fill="#c8c9cf" stroke="none"/><g transform="translate(17 22) scale(.7)">${CARF}</g>`,
  climate: `<g transform="translate(57.500 57.500) scale(1.500)" fill="url(#ag)" stroke="none"><path d="M0-1.500C-9-3-12-19-1-20.500 9-21 6-7 0-1.500zM1.500 0C3-9 19-12 20.500-1 21 9 7 6 1.500 0zM0 1.500C9 3 12 19 1 20.500-9 21-6 7 0 1.500zM-1.500 0C-3 9-19 12-20.500 1-21-9-7-6-1.500 0z"/></g>`,
  sound: `<path d="M27 57h8l7-20 10 43 10-54 10 50 7-19h9" stroke="#17181b" stroke-width="5"/>`,
  weather: `<circle cx="47" cy="47" r="14" fill="#c8c9cf" stroke="none"/><path ${K} d="M44 80c-16 0-16-22 0-22 1-21 30-22 34-4 16 0 16 26 0 26z"/>`,
};
export function appIcon(name) {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 115 115" class="ai" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${G}${A[name] || A.settings}</svg>`;
  return t.content.firstChild;
}
// Fremdsysteme: eigene, vereinfachte Zeichnungen
export function carplayIcon() {
  const t = document.createElement('template');
  t.innerHTML = '<svg viewBox="0 0 115 115" class="ai gcp" fill="none"><path d="M83 38a33 33 0 1 0 0 39" stroke="#fff" stroke-width="6.500" stroke-linecap="round"/><path d="M49 43v29l26-14.500z" fill="#fff"/></svg>';
  return t.content.firstChild;
}
export function androidAutoIcon() {
  const t = document.createElement('template');
  t.innerHTML = '<svg viewBox="0 0 115 115" class="ai gaa" fill="none"><path d="M57.500 10c4 0 7 2 9 6l37 71c3 6-3 11-9 10L57.500 34 20 97c-6 1-12-4-9-10l37-71c2-4 5-6 9.500-6z" fill="#0b8fd0"/><path d="M57.500 42 88 104c-9 0-20-4-30.500-9-10 5-21 9-30 9z" fill="#c9ccd2"/></svg>';
  return t.content.firstChild;
}
export const rings = (cls = '') => {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 92 34" class="rings ${cls}" fill="none" stroke="currentColor" stroke-width="3.400" aria-hidden="true"><circle cx="17" cy="17" r="13.500"/><circle cx="36" cy="17" r="13.500"/><circle cx="55" cy="17" r="13.500"/><circle cx="74" cy="17" r="13.500"/></svg>`;
  return t.content.firstChild;
};
