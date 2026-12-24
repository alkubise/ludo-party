# CROWNIX realistic Foley bank

27 short generated game sound effects, created for this project using Sound.
These are generated Foley-style effects, **not documented recordings of real
horses or real weapons**. No third-party sound packs were purchased or sampled
for these new banks. The existing music asset and music control are unchanged.

The two JSON banks contain base64-encoded mono MP3 clips (24 kHz, 48 kbps).
They are split into combat and interface groups, trimmed and faded, peak
normalized, decoded after loading, and gain-scaled by the Web Audio mixer.
The arrow and spear share one shortened flyby source with different timing;
the wall uses a low-pitched wooden impact source.

Sound effects are played on animation cues: sword swing/contact, arrow
release/impact, spear release/impact, shield block, traps, wall placement,
heal, horn, horse movement and memory card handling. No game rules depend
on audio availability.

The source WAVs were measured for clipping, silence and cue boundaries.
All 27 exported clips were decoded by Chromium in an isolated mobile-sized
browser test, including mute/unmute; auditory review was not available in
the execution environment.
