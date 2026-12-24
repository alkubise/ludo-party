# CROWNIX realistic Foley bank

27 short generated game sound effects, created for this project using Sound.
These are generated Foley-style effects, **not documented recordings of real
horses or real weapons**. No third-party sound packs were purchased or sampled
for these new banks. The original music asset is retained as a repository asset but is no longer played by the game; its former control now controls natural ambience.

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


## Natural castle ambience

A separate generated nonmusical environment bed was requested: quiet wind,
subtle natural rustling and distant torch texture, no instruments, melody,
speech or chants. A stable portion was filtered, gain-balanced and crossfaded
into a 22.5-second mono loop. The old music playback and oscillator fallback
are removed. The ambience defaults on after interaction, can be disabled
independently from effects, and stops along with effects on blur, page hiding,
freeze and exit. A failed asset load remains silent.

The export was technically decoded and measured, but auditory verification
is not available in this environment. No religious ruling is asserted.
