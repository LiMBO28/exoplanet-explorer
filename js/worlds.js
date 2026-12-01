// Content for every system and world: science facts, honest "known vs imagined" notes, tour scripts, live telemetry.
// Yaw/pitch are radians; fov in radians. Tours loop; `text` appears as a caption while that beat is active.

const D = Math.PI / 180;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const fract = x => x - Math.floor(x);
const hash11 = p => { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); };
const mixv = (a, b, t) => a + (b - a) * t;
const fmt = (n, d = 0) => n.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });

// ---------------------------------------------------------------------------------------------------------------
// Systems (star chart + orbit diagram). `host` is the NASA Exoplanet Archive hostname when it exists;
// otherwise coordinates are given directly (ra/dec in degrees, dist in parsecs).
export const SYSTEMS = {
  sol: {
    id: 'sol', name: 'The Solar System', host: null, pos: { ra: 0, dec: 0, dist: 0 },
    star: { name: 'Sun', type: 'G2 dwarf', teff: 5772, radius: 1, color: '#ffe9b0' },
    summary: 'Home. Two of the strangest places we know are right here: the cloud decks of Jupiter and the buried ocean of its moon Europa.',
    planets: [
      { n: 'Mercury', a: 0.387, r: 0.38 }, { n: 'Venus', a: 0.723, r: 0.95 }, { n: 'Earth', a: 1, r: 1 }, { n: 'Mars', a: 1.524, r: 0.53 },
      { n: 'Jupiter', a: 5.2, r: 11.2, world: 'jupiter' }, { n: 'Saturn', a: 9.58, r: 9.45 }, { n: 'Uranus', a: 19.2, r: 4 }, { n: 'Neptune', a: 30.1, r: 3.9 }
    ],
    extra: 'Europa orbits Jupiter at about 670,000 km.', extraWorld: 'europa'
  },
  proxima: {
    id: 'proxima', name: 'Proxima Centauri', host: 'Proxima Cen',
    star: { name: 'Proxima Centauri', type: 'M5.5 red dwarf', teff: 3000, radius: 0.154, color: '#ff7b4a' },
    summary: 'The nearest star to the Sun, a flaring red dwarf only 4.2 light-years away, with an Earth-mass planet in its habitable zone.',
    planets: [{ n: 'Proxima d', a: 0.0289, r: 0.8, unknown: true }, { n: 'Proxima b', a: 0.0485, r: 1.1, world: 'proxima-b', unknown: true }, { n: 'Proxima c (candidate)', a: 1.49, r: 2.5, unknown: true }]
  },
  hd189733: {
    id: 'hd189733', name: 'HD 189733', host: 'HD 189733',
    star: { name: 'HD 189733 A', type: 'K1 dwarf', teff: 5050, radius: 0.76, color: '#ffc17a' },
    summary: 'A orange star 64 light-years away with a close-in giant that Hubble measured as a deep, cobalt blue.',
    planets: [{ n: 'HD 189733 b', a: 0.0312, r: 12.8, world: 'hd189733b' }]
  },
  cnc55: {
    id: 'cnc55', name: '55 Cancri', host: '55 Cnc',
    star: { name: '55 Cancri A', type: 'G8 dwarf', teff: 5200, radius: 0.94, color: '#ffd28a' },
    summary: 'A five-planet system 41 light-years away whose innermost world orbits in only 17 hours.',
    planets: [{ n: '55 Cnc e', a: 0.0154, r: 1.88, world: '55cnc-e' }, { n: '55 Cnc b', a: 0.1134, r: 11, unknown: true }, { n: '55 Cnc c', a: 0.2373, r: 8, unknown: true }, { n: '55 Cnc f', a: 0.7708, r: 8, unknown: true }, { n: '55 Cnc d', a: 5.74, r: 11, unknown: true }]
  },
  kepler16: {
    id: 'kepler16', name: 'Kepler-16', host: 'Kepler-16',
    star: { name: 'Kepler-16 A', type: 'K dwarf', teff: 4450, radius: 0.65, color: '#ffb56b' },
    binary: { name: 'Kepler-16 B', type: 'M dwarf', radius: 0.226, color: '#ff6a40', sep: 0.2243, massRatio: 0.29, period: 41.08 },
    summary: 'The first confirmed planet orbiting two stars. It circles a binary of a K dwarf and a red dwarf that eclipse each other every 41 days.',
    planets: [{ n: 'Kepler-16 b', a: 0.7048, r: 8.45, world: 'kepler16' }]
  },
  psr1257: {
    id: 'psr1257', name: 'PSR B1257+12', host: 'PSR B1257+12',
    star: { name: 'PSR B1257+12', type: 'Millisecond pulsar', teff: 28000, radius: 0.00002, color: '#9fc4ff', pulsar: true },
    summary: 'A neutron star spinning 160 times a second. Its three planets, found in 1992, were the first confirmed beyond our Solar System.',
    planets: [{ n: 'Draugr (A)', a: 0.19, r: 0.5, unknown: true }, { n: 'Poltergeist (B)', a: 0.36, r: 1.6, world: 'pulsar', unknown: true }, { n: 'Phobetor (C)', a: 0.46, r: 1.6, unknown: true }]
  },
  rrlyr: {
    id: 'rrlyr', name: 'RR Lyrae', host: null, pos: { ra: 291.366, dec: 42.784, dist: 265 },
    star: { name: 'RR Lyrae', type: 'Pulsating variable', teff: 6500, radius: 5, color: '#fff2c8', variable: true },
    summary: 'The star that names a whole class of pulsating giants. No planets are known here, so this world is a thought experiment about what a pulsating sun would do to a landscape.',
    planets: [{ n: 'Hypothetical world', a: 6.5, r: 1.2, world: 'rrlyr-world', hypothetical: true }]
  },
  sgra: {
    id: 'sgra', name: 'Sagittarius A*', host: null, pos: { ra: 266.4168, dec: -29.0078, dist: 8178 },
    star: { name: 'Sagittarius A*', type: 'Supermassive black hole', teff: 0, radius: 0, color: '#000000', blackhole: true },
    summary: 'The 4-million-solar-mass black hole at the centre of the Milky Way. No planet is known to orbit it, so this is a hypothetical world used to show what the physics would look like.',
    planets: [{ n: 'Hypothetical world', a: 1.0, r: 1, world: 'gargantua-like', hypothetical: true }]
  },
  pso: {
    id: 'pso', name: 'PSO J318.5-22', host: null, pos: { ra: 318.5338, dec: -22.8603, dist: 24.6 },
    star: { name: 'No star', type: 'Free-floating planetary-mass object', teff: 885, radius: 0, color: '#000000', rogue: true },
    summary: 'A planet-mass object about 80 light-years away, drifting with no star at all. It is a gas giant; the world you stand on here is a hypothetical rocky rogue planet.',
    planets: [{ n: 'Hypothetical world', a: 0, r: 1, world: 'rogue', hypothetical: true }]
  }
};

// ---------------------------------------------------------------------------------------------------------------
export const WORLDS = [
  {
    id: 'proxima-b', shader: 'eyeball', system: 'proxima', name: 'Proxima b', title: 'The world of endless sunset',
    kind: 'Tidally locked "eyeball" planet', status: 'real', statusText: 'Real planet · surface imagined',
    accent: '#ff7b4a', duration: 80, fov: 1.2,
    intro: 'A red dwarf hangs motionless on the horizon. Ahead: a day side of ocean. Behind: a night side of ice. You are standing on the thin ring in between.',
    facts: [['Distance', '4.24 light-years'], ['Orbit', '11.2 days, 0.049 AU'], ['Mass', '≥ 1.07 Earths'], ['Starlight', '≈ 65% of Earth’s'], ['Host star', 'Flare-prone red dwarf'], ['Status', 'Atmosphere unknown']],
    story: [
      'Proxima b orbits so close to its dim red star that it is probably tidally locked: one side always faces the star, the other always faces away, a bit like the Moon with Earth. Climate models suggest liquid water could survive on a ring near the border between day and night, the so-called “eyeball Earth” idea.',
      'On that ring the star would never rise or set. It would sit about 1.7° wide, three times larger than our Sun looks, a deep orange. Proxima is also a flare star: it can brighten sharply in minutes and blast its planet with X-rays, which may strip an atmosphere away entirely.'
    ],
    known: ['The planet exists and has a minimum mass of about 1.07 Earths.', 'Its orbit puts it in the star’s habitable zone.', 'Proxima Centauri flares regularly and strongly.'],
    imagined: ['Whether it has an atmosphere or any water at all.', 'The terrain, the ocean, the clouds and the ice shelves are all invented from climate-model ideas.'],
    tour: [
      { t: 0, yaw: 0, pitch: 0.05, text: 'Proxima Centauri never moves. This is permanent twilight, if the planet really is locked.' },
      { t: 14, yaw: -0.9, pitch: 0.08, text: 'Land would be glaciers and bare rock near the terminator, where it is cold but not frozen solid.' },
      { t: 28, yaw: 0.6, pitch: 0.42, text: 'Storm clouds would pile up toward the sunlit side, where heat drives rain.' },
      { t: 44, yaw: 3.14, pitch: 0.35, text: 'Turn around: the night side. Starlight on ice, maybe aurora, and a sky that never gets any darker or lighter.' },
      { t: 60, yaw: 2.4, pitch: 0.1, text: 'Sometimes Proxima flares and the whole sky brightens in minutes.' },
      { t: 72, yaw: 0, pitch: 0.05, text: '' }
    ],
    telemetry: t => {
      const e = Math.floor(t / 17), f = (t / 17 - e) * 17;
      const on = hash11(e * 3.3 + 1) >= 0.4;
      const fl = on ? (1 - Math.exp(-f * 5)) * Math.exp(-f * 0.55) : 0;
      return [['Local time', 'Always dusk'], ['Star', fl > 0.12 ? 'FLARING' : 'Calm'], ['Starlight', fmt(65 * (1 + fl * 1.8)) + '% of Earth']];
    }
  },
  {
    id: 'hd189733b', shader: 'hotjupiter', system: 'hd189733', name: 'HD 189733 b', title: 'Rain of glass',
    kind: 'Hot Jupiter', status: 'real', statusText: 'Real planet · scene inferred from data',
    accent: '#5b86ff', duration: 72, fov: 1.2,
    intro: 'Winds of 8,700 km/h drive a cobalt-blue cloud deck. Hubble measured the colour. The glass rain is what the colour suggests.',
    facts: [['Distance', '64 light-years'], ['Orbit', '2.2 days, 0.031 AU'], ['Mass', '1.1 Jupiters'], ['Radius', '1.14 Jupiters'], ['Day side', '≈ 1,000 °C'], ['Winds', '≈ 8,700 km/h']],
    story: [
      'In 2013 Hubble saw HD 189733 b’s colour directly: a deep blue, the first time an exoplanet’s colour was measured. It reflects blue light and absorbs red. The likely reason is silicate particles, tiny grains of glass-like material, suspended in the atmosphere.',
      'The planet is also tidally locked, with a day side far hotter than the night side. Measurements of the temperature pattern imply winds near 8,700 km/h blowing from the day side around to the night side. If glass grains condense in that flow, you would get glittering rain, blown almost sideways.'
    ],
    known: ['Its blue colour (Hubble, 2013).', 'A strong temperature contrast and extreme winds.', 'Evidence for silicate haze in the atmosphere.'],
    imagined: ['“Glass rain” is an inference from the colour and the wind, not something observed.', 'Cloud shapes, the haze depth, the layering and the streaks themselves are artistic.'],
    tour: [
      { t: 0, yaw: 0.33, pitch: 0.35, text: 'You are inside the storm. The star burns through the haze, about 13° wide, roughly 25 times our Sun’s disk.' },
      { t: 12, yaw: 1.5, pitch: 0.05, text: 'Silicate grains are whipped sideways at roughly 2.4 km every second. Nothing here is ever still.' },
      { t: 26, yaw: -1.1, pitch: -0.28, text: 'Below, a bruise-blue cloud deck, torn into streaks by the wind.' },
      { t: 40, yaw: 0.3, pitch: 0.8, text: 'Higher up, a second layer of cloud, thin and pale, ripping past.' },
      { t: 54, yaw: 2.8, pitch: 0.1, text: 'Turn away from the star and the sky goes dark. The wind carries the heat toward the night side.' }
    ],
    telemetry: () => [['Wind', '≈ 8,700 km/h'], ['Day side', '≈ 1,000 °C'], ['Cloud colour', 'Cobalt blue']]
  },
  {
    id: '55cnc-e', shader: 'lava', system: 'cnc55', name: '55 Cancri e', title: 'Ocean of rock',
    kind: 'Lava world', status: 'real', statusText: 'Real planet · surface inferred',
    accent: '#ff6a2a', duration: 72, fov: 1.15,
    intro: 'A world twice Earth’s width that circles its star in 17 hours. The day side is hot enough to melt rock.',
    facts: [['Distance', '41 light-years'], ['Orbit', '17.7 hours, 0.015 AU'], ['Radius', '1.88 Earths'], ['Mass', '≈ 8 Earths'], ['Day side', '≈ 2,000–2,700 °C'], ['Sun’s size', '≈ 60× wider than ours']],
    story: [
      '55 Cancri e is so close to its star that its “year” is shorter than an Earth day. Spitzer measured the brightest spot on its day side and found it offset from the point under the star, and its brightness changed from year to year, which hints at changing, perhaps partly molten surface and possibly a thick atmosphere.',
      'In 2024 JWST observations suggested an atmosphere rich in volatile gases such as carbon dioxide or monoxide. If the atmosphere is real, the sky would glow with vaporised rock and smoke, and the ground beneath would be crusted lava, with plates forming and breaking apart.'
    ],
    known: ['Its tiny orbit and size, and a day side far above rock’s melting point.', 'Variable brightness and a hot spot offset from the substellar point.', 'Likely a volatile-rich atmosphere (JWST, 2024).'],
    imagined: ['The ridges, lava rivers, the volcano and the crust are a plausible picture, not something resolved.', 'Sky colour, smoke, wind and embers are artistic.'],
    tour: [
      { t: 0, yaw: 0.17, pitch: 0.2, text: 'Ridges of black rock vanish into smoke. The star would fill about 33° of sky, over 60 times the width of our Sun.' },
      { t: 14, yaw: -1.0, pitch: -0.3, text: 'Cooling crust cracks open and glows. Temperatures here are above 2,000 °C.' },
      { t: 28, yaw: 1.0, pitch: -0.45, text: 'Rivers of lava cut through the basalt, lighting the smoke from below.' },
      { t: 42, yaw: 0.17, pitch: 0.7, text: 'Smoke and ash from vaporised rock would layer the sky, and the wind never lets it settle.' },
      { t: 56, yaw: 2.6, pitch: 0.05, text: 'On the horizon, a volcano throws a column of fire-lit ash into the dark.' }
    ],
    telemetry: () => [['Surface', '≈ 2,000 °C +'], ['Star in sky', '≈ 33° wide'], ['Year', '17.7 hours']]
  },
  {
    id: 'kepler16', shader: 'binary', system: 'kepler16', name: 'Kepler-16 system', title: 'A sky with two suns',
    kind: 'Circumbinary world (moon of Kepler-16b)', status: 'hypothetical', statusText: 'Real system · hypothetical moon',
    accent: '#ffb56b', duration: 76, fov: 1.25,
    intro: 'The first planet known to circle two stars. Kepler-16b itself is a cold, Saturn-sized gas giant, so this is an imagined moon looking back at it.',
    facts: [['Distance', '245 light-years'], ['Stars', 'K dwarf + red dwarf'], ['Stars orbit', 'Every 41 days'], ['Planet orbit', '229 days, 0.70 AU'], ['Planet', 'Saturn-sized gas giant'], ['Found', '2011 (Kepler)']],
    story: [
      'Kepler-16 is two stars: a K dwarf about 70% the mass of the Sun and a red dwarf about 20%. They orbit each other every 41 days, edge-on to us, so each regularly passes in front of the other. That dimming is how Kepler found them and how it found the planet, which causes extra tiny dips as it crosses too.',
      'The planet is a gas giant near the edge of the system’s habitable zone, so the surface in this scene is a moon, not the planet itself. Seen from there, the red dwarf would be a small, deep-red disk dancing around the brighter orange star. Eclipses happen when it moves in front of the larger star and dims it slightly.'
    ],
    known: ['Two stars, their masses, and their 41-day orbit.', 'A Saturn-sized planet orbiting both at 229 days.', 'The eclipses are real; that is how the system was discovered.'],
    imagined: ['No moon of Kepler-16b has been detected.', 'Star disks are enlarged about 3× so the eclipse is visible. The red dwarf gives only ~2% of the light, so you would see one faint shadow, not two.'],
    tour: [
      { t: 0, yaw: 0.24, pitch: 0.38, text: 'A small red dwarf and a larger orange star. In reality the red one gives only a few percent of the light.' },
      { t: 12, yaw: -0.72, pitch: 0.3, text: 'Kepler-16b would loom overhead as a giant, banded crescent, lit from the stars’ side.' },
      { t: 24, yaw: 0.4, pitch: -0.1, text: 'Frost dunes: this far out it is far colder than Earth.' },
      { t: 34, yaw: 0.24, pitch: 0.4, fov: 0.45, text: 'Watch the red dwarf slide across the orange star: an eclipse, the signal Kepler detected.' },
      { t: 48, yaw: 0.9, pitch: 0.25, text: 'The two stars keep circling each other once every 41 days; here sped up a million-fold.' },
      { t: 62, yaw: -0.4, pitch: 0.15, text: '' }
    ],
    telemetry: t => {
      const ph = t * TAU / 38;
      const x = Math.abs(Math.sin(ph)) * 0.30;
      let s = 'Out of eclipse';
      if (x < 0.0175 && Math.cos(ph) > 0) s = 'Red dwarf transits';
      else if (x < 0.0175 && Math.cos(ph) < 0) s = 'Red dwarf hidden';
      return [['Binary phase', fmt(((ph % TAU) + TAU) % TAU / TAU * 100) + '%'], ['Eclipse', s], ['Stars’ orbit', '41 days']];
    }
  },
  {
    id: 'rogue', shader: 'rogue', system: 'pso', name: 'A rogue planet', title: 'No sun, ever',
    kind: 'Free-floating planet', status: 'hypothetical', statusText: 'Real class of object · hypothetical surface',
    accent: '#7fb6ff', duration: 72, fov: 1.2,
    intro: 'A planet thrown out of its system, drifting between stars. There has never been a sunrise here.',
    facts: [['Nearest example', 'PSO J318.5-22 (80 ly)'], ['Its mass', '≈ 6.5 Jupiters'], ['Temperature', '≈ 885 K (still hot, young)'], ['Sunlight', 'None'], ['How common', 'Possibly very'], ['Heat source', 'Interior only']],
    story: [
      'Planets can be flung out of their systems by close encounters, or form on their own. Microlensing surveys, which watch for a passing planet bending a background star’s light, have found a handful and suggest there may be a lot more of them, possibly outnumbering stars, though the estimates vary.',
      'PSO J318.5-22 is a young free-floating gas giant that still glows with the heat of its formation. This scene is a different thing: a hypothetical rocky rogue. With no star, its surface is lit only by the Milky Way, and heat from its interior (and perhaps a thick atmosphere trapping it) could keep patches of ground warm, or even liquid lakes under ice.'
    ],
    known: ['Free-floating planets are real, and some have been imaged and measured.', 'They have no star to warm them.'],
    imagined: ['The rocky surface, frozen lake and geothermal fissures.', 'Whether any rogue planet could keep liquid water under a thick atmosphere is a debated idea, not an observation.'],
    tour: [
      { t: 0, yaw: 0, pitch: 0.85, text: 'The Milky Way, with no sun to wash it out, is the brightest thing in the sky.' },
      { t: 14, yaw: 0.2, pitch: -0.12, text: 'A still lake mirrors the stars. Liquid is possible only if the planet traps interior heat.' },
      { t: 28, yaw: 0.45, pitch: 0.05, text: 'Geothermal fissures: the only warm light here, powered by the planet’s own heat.' },
      { t: 42, yaw: -0.45, pitch: 0.05, text: 'Radioactive decay in the rock can keep a world warm for billions of years.' },
      { t: 56, yaw: 3.0, pitch: 0.6, text: 'In every direction the nearest star is a long way off, far more than a light-year.' }
    ],
    telemetry: () => [['Sunlight', 'None'], ['Light source', 'Stars + fissures'], ['Day length', 'No day']]
  },
  {
    id: 'pulsar', shader: 'pulsar', system: 'psr1257', name: 'PSR B1257+12 b', title: 'A world under a lighthouse',
    kind: 'Pulsar planet', status: 'real', statusText: 'Real planet · scene imagined',
    accent: '#8fb8ff', duration: 78, fov: 1.2,
    intro: 'The first exoplanets ever confirmed orbit a dead star. This is what its spinning beams could look like, slowed 800 times.',
    facts: [['Distance', '≈ 2,000 light-years'], ['Star', 'Millisecond pulsar'], ['Spin', '6.22 ms (160×/s)'], ['Star mass', '≈ 1.4 Suns'], ['Planets', '3 (found in 1992)'], ['Detected by', 'Pulse timing']],
    story: [
      'A pulsar is the leftover core of a massive star that exploded. It is a neutron star, about 20 km across, spinning rapidly and sweeping beams of radiation like a lighthouse. In 1992 astronomers noticed that the pulses of PSR B1257+12 arrived slightly early and late in a regular pattern. Planets tugging on the star explained it: the first confirmed worlds beyond our Solar System.',
      'These planets were not alive at the time of the supernova. They probably formed afterward from leftover debris. The star puts out almost no visible light but a strong wind of charged particles and X-rays, so the sky, if there were an atmosphere, might glow with auroras. The beams here are drastically slowed so you can watch them sweep past.'
    ],
    known: ['The pulsar and its three planets, detected by pulse timing.', 'Planet masses and orbits.', 'The star’s spin period and mass.'],
    imagined: ['The surface, the aurora and the nebula backdrop.', 'The star’s beam would be 160 flashes a second, impossible to watch and unsafe to animate at that rate, so it is slowed to one every 5.2 s.'],
    tour: [
      { t: 0, yaw: -0.46, pitch: 0.43, text: 'The pulsar is the tiny bright point where the two beams meet.' },
      { t: 14, yaw: -0.2, pitch: 0.1, text: 'Each time a beam sweeps across the planet, the ground lights up.' },
      { t: 28, yaw: 1.4, pitch: 0.5, text: 'A wind of charged particles could drive a ghostly aurora over a thin atmosphere.' },
      { t: 44, yaw: 2.6, pitch: 0.65, text: 'The remnant of the supernova that made the pulsar would still shine as faint filaments.' },
      { t: 60, yaw: -0.46, pitch: 0.3, text: 'In real time the beams would flash 160 times each second.' }
    ],
    telemetry: t => {
      const since = (t % 5.2).toFixed(1);
      return [['Spin (real)', '6.22 ms'], ['Spin (here)', '5.2 s'], ['Last beam', since + ' s ago']];
    }
  },
  {
    id: 'jupiter', shader: 'gasgiant', system: 'sol', name: 'Jupiter', title: 'Falling into a gas giant',
    kind: 'Gas giant descent', status: 'real', statusText: 'Real planet · based on the Galileo probe',
    accent: '#e6b87a', duration: 96, fov: 1.2, journey: true,
    intro: 'In 1995 a probe fell into Jupiter for 58 minutes. This follows its path, from the cloud tops to 22 times Earth’s sea-level pressure.',
    facts: [['Probe', 'Galileo, 7 Dec 1995'], ['Dive', '≈ 156 km below the 1-bar level'], ['Final pressure', '≈ 22 bar'], ['Final temp.', '≈ 153 °C'], ['Winds', '≈ 640 km/h'], ['Transmitted', '58 minutes']],
    story: [
      'Jupiter has no surface. Its atmosphere simply thickens until the hydrogen behaves like a liquid and then a metal. Galileo’s probe entered at about 47 km/s, deployed a parachute, and then fell through layers of cloud for nearly an hour, measuring temperature, pressure, wind and chemistry until it was crushed.',
      'It found stronger winds than expected that kept blowing at depth, less water than models predicted (it probably fell into an unusually dry “hot spot”), and little lightning nearby. Colours in this scene follow the usual picture: pale ammonia-ice clouds up top, brown and orange haze below, blue-grey water clouds deeper, and a dark red glow from the interior heat.'
    ],
    known: ['Pressure, temperature and wind readings down to about 22 bar.', 'Strong, persistent winds at depth and a very dry entry site.'],
    imagined: ['The exact appearance of the clouds. Nothing took pictures during the descent.', 'The lightning bolts and cloud shapes are artistic.'],
    tour: [
      { t: 0, yaw: 0.3, pitch: -0.15, text: 'We start above the cloud tops, where it is only about −130 °C.' },
      { t: 16, yaw: 1.2, pitch: -0.05, text: 'Ammonia-ice clouds. Winds here blow at hundreds of kilometres an hour.' },
      { t: 34, yaw: -0.6, pitch: 0.05, text: 'Deeper, the pressure equals Earth’s sea level at the 1-bar mark, about 165 K.' },
      { t: 52, yaw: 2.4, pitch: -0.1, text: 'Lightning flashes inside the clouds, lighting them from within.' },
      { t: 70, yaw: 0.8, pitch: 0.1, text: 'Past 5 bar there may be water clouds, then warmth rising from the planet’s interior.' },
      { t: 86, yaw: 0.2, pitch: 0.2, text: 'The probe’s last readings: about 153 °C and 22 times Earth’s pressure.' }
    ],
    telemetry: (t, ctx) => {
      const p = clamp(ctx.tour, 0, 1);
      const s = p * p * (3 - 2 * p);
      const depth = mixv(-48, 150, s);
      const P = depth < 0 ? Math.exp(depth / 27) : Math.exp(depth / 50);
      const T = Math.max(110, 165 * Math.pow(P, 0.3));
      const wind = 540 + 100 * clamp((depth + 48) / 200, 0, 1);
      return [['Depth', fmt(depth) + ' km'], ['Pressure', fmt(P, P < 1 ? 2 : 1) + ' bar'], ['Temperature', fmt(T - 273.15) + ' °C'], ['Wind', '≈ ' + fmt(wind) + ' km/h']];
    }
  },
  {
    id: 'europa', shader: 'europa', system: 'sol', name: 'Europa', title: 'The ocean under the ice',
    kind: 'Subsurface ocean moon', status: 'real', statusText: 'Real moon · interior imagined',
    accent: '#59d2e0', duration: 80, fov: 1.2,
    intro: 'Beneath 15–25 km of ice lies a dark global ocean with twice the water of all of Earth’s seas. Nobody has ever seen it. If anything lives there, it has never seen sunlight.',
    facts: [['Ice shell', '≈ 15–25 km'], ['Ocean depth', '≈ 60–150 km (est.)'], ['Water volume', '≈ 2× Earth’s oceans'], ['Pressure at floor', '≈ 1,000+ bar'], ['Surface radiation', '≈ lethal'], ['Mission', 'Europa Clipper, arriving 2030']],
    story: [
      'Europa is slightly smaller than our Moon. Jupiter’s gravity flexes it as it orbits, heating the inside enough to keep a salty ocean liquid beneath a cracked ice crust. Galileo’s magnetometer showed the ocean’s signature; Hubble has hinted at occasional plumes of water vapour.',
      'Sunlight does not reach down through kilometres of ice, so this ocean is black. On Earth, the deep sea is full of life that makes its own light and feeds on chemicals leaking from the rock: glowing jellies, giant tube-worms around hot vents, and animals that dwarf a bus. This scene borrows those ideas for Europa: spires that glow at the tip, drifting lantern-jellies, something enormous moving through the dark, and eyes. It is pure speculation, set in a place we have never imaged.'
    ],
    known: ['A global salty ocean under the ice (magnetic and gravity data).', 'Chaos terrain, ridges and cracks on the surface, and possible plumes.', 'On Earth, deep-sea vents support whole ecosystems with no sunlight at all.'],
    imagined: ['Every creature in this scene: the spire forest, the jellies, the leviathan and the watching eyes. No life has been found beyond Earth.', 'Hydrothermal vents: plausible, not detected.', 'The shaft of light through the ice, and the colours of everything that glows.', 'Whether anything lives there is unknown. Europa Clipper will help us find out.'],
    tour: [
      { t: 0, yaw: 0.1, pitch: 0.05, text: 'Total darkness: sunlight cannot pass through the ice. Keep still. Something out there is watching.' },
      { t: 12, yaw: 0.5, pitch: -0.4, text: 'On the seafloor, a forest of spires, glowing at the tips, feeding on heat and chemistry from the vents.' },
      { t: 24, yaw: -0.55, pitch: 0.12, text: 'Lantern-jellies pulse in the murk, each one a slow beat of cold light.' },
      { t: 34, yaw: -0.05, pitch: -0.2, text: 'Something vast is passing in front of you. You can only see the parts of it that glow.' },
      { t: 48, yaw: -0.23, pitch: 0.85, text: 'Overhead, the underside of the ice: ridged and cracked, maybe leaking a little light where it thins.' },
      { t: 60, yaw: 1.6, pitch: 0.1, text: 'Pairs of pale lights in the dark. They blink. They are not stars.' },
      { t: 70, yaw: 0.4, pitch: -0.5, text: 'Any life here would run on chemical energy from rock and water, with no sun at all.' }
    ],
    telemetry: t => [['Depth', '≈ 80 km (est.)'], ['Light', 'Vents + bioluminescence?'], ['Life signs', ((t % 72) > 26 && (t % 72) < 52) ? 'Large body nearby' : 'Unknown']]
  },
  {
    id: 'gargantua-like', shader: 'blackhole', system: 'sgra', name: 'A black hole’s planet', title: 'Standing beside a black hole',
    kind: 'Planet near a supermassive black hole', status: 'hypothetical', statusText: 'Real black hole · hypothetical planet',
    accent: '#ffa04d', duration: 80, fov: 0.95,
    intro: 'Sagittarius A* is real: 4 million Suns, 26,000 light-years away. This is what light bending around a black hole looks like from a safe distance.',
    facts: [['Mass', '4.3 million Suns'], ['Horizon radius', '≈ 12.7 million km'], ['Your distance', '38 horizon radii (here)'], ['Shadow', '≈ 2.6 horizon radii'], ['Inner disk edge', '3 radii (non-spinning)'], ['Clock drift', '≈ 1.3% slower']],
    story: [
      'A black hole is a region where gravity is so strong that nothing returns, not even light. Its shadow is bigger than the hole itself, because the gravity bends rays of light around it. A glowing disk of gas would be bent too: you see the far side of the disk lifted up over the top and a ghost image of the underside, wrapped beneath, exactly as in this scene. The side of the disk moving toward you is brighter because of relativistic beaming.',
      'The Event Horizon Telescope has imaged the shadows of both M87* and Sagittarius A*. No planet is known to orbit one, and a planet very close to a black hole faces extreme time dilation. This scene stays at a safe distance and simply follows the equations: rays are bent with the Schwarzschild light-bending formula.'
    ],
    known: ['The black hole’s existence, mass and shadow (EHT, 2022).', 'The shape of the light-bending is from relativity.'],
    imagined: ['A planet here and a bright accretion disk. Sagittarius A* is currently very dim.', 'The disk’s colour, texture and speed are approximations.'],
    tour: [
      { t: 0, yaw: -1.4, pitch: 0.1, text: 'You are on the dark side of a planet looking at the horizon.' },
      { t: 12, yaw: 0.1, pitch: 0.17, text: 'The black disk is the shadow. The glow wrapped over its top is the far side of the disk, bent toward you.' },
      { t: 28, yaw: 0.1, pitch: 0.16, fov: 0.55, text: 'Zooming in: a second, thinner image of the disk curls under the shadow.' },
      { t: 44, yaw: 0.6, pitch: 0.2, text: 'The left side of the disk is brighter: it spins toward us, and relativity boosts it.' },
      { t: 60, yaw: 1.8, pitch: 0.3, text: 'Behind you the stars are normal. Light only bends close to the hole.' },
      { t: 72, yaw: -1.4, pitch: 0.1, text: '' }
    ],
    telemetry: () => [['Distance', '38 Rs'], ['Clock rate', '98.7%'], ['Disk speed', 'up to 0.5 c']]
  },
  {
    id: 'rrlyr-world', shader: 'variable', system: 'rrlyr', name: 'A world beneath a pulsating star', title: 'A sun that breathes',
    kind: 'Variable-star world', status: 'hypothetical', statusText: 'Real star · hypothetical planet',
    accent: '#fff2c8', duration: 72, fov: 1.2, flashy: true,
    intro: 'RR Lyrae stars swell and shrink every few hours. Light on the ground would swing between dim and blinding, over and over.',
    facts: [['Star', 'RR Lyrae, ≈ 860 light-years'], ['Real period', '13.6 hours'], ['Brightness swing', '≈ 2.6× (1 magnitude)'], ['Here', 'Sped up to 3.4 s'], ['Planets known', 'None'], ['Class', 'Pulsating giant']],
    story: [
      'RR Lyrae stars are old giants that pulsate in a regular rhythm because of a cycle in how their outer layers hold and release heat. RR Lyrae itself repeats every 13.6 hours, varying by about a factor of 2.6 in brightness, and hotter and bluer as it brightens, a bit like a very slow heartbeat. Astronomers use them as measuring sticks for cosmic distances.',
      'No planet is known there, and pulsating stars are tough environments for planets. But if a world did sit nearby, its landscape would change colour and brightness through each cycle, with shadows swelling and shrinking. The pulsation here is sped up about 15,000 times and capped at a gentle 0.3 flashes per second.'
    ],
    known: ['The star pulsates every 13.6 hours with the amplitude and colour change shown.'],
    imagined: ['The planet, the terrain and the amount of light on the ground.', 'Speed: real pulsations take hours, so this is massively time-lapsed.'],
    tour: [
      { t: 0, yaw: 0.36, pitch: 0.42, text: 'The star swells and shrinks, and brightens and dims, about two and a half times as bright at peak as at minimum.' },
      { t: 14, yaw: -1.1, pitch: 0.0, text: 'The whole landscape breathes with it. Shadows soften when the star is dim.' },
      { t: 28, yaw: 0.36, pitch: 0.7, text: 'At peak it burns blue-white; at minimum, orange.' },
      { t: 44, yaw: 2.6, pitch: 0.1, text: 'Behind you, the glow on the ridges tracks the star’s pulse.' },
      { t: 58, yaw: 0.36, pitch: 0.3, text: 'Real RR Lyrae stars repeat this every 13.6 hours.' }
    ],
    telemetry: (t, ctx) => {
      const w = TAU / 3.4;
      const full = 0.69 + 0.22 * Math.sin(w * t) + 0.08 * Math.sin(2 * w * t + 1.2);
      const L = mixv(0.69, full, ctx.flash);
      return [['Star output', fmt(L / 0.99 * 100) + '% of peak'], ['Colour', L > 0.69 ? 'Blue-white' : 'Orange'], ['Period (here)', '3.4 s']];
    }
  }
];

export const WORLD_BY_ID = Object.fromEntries(WORLDS.map(w => [w.id, w]));
