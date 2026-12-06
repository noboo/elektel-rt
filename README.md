# [ELEKI] ELEKTEL-RT

A browser-based real-time acoustic analyzer, 3-band field oscilloscope, strobe/wheel indicator, and physical event logger.  
Live Demo: https://noboo.github.io/elektel-rt/

---

## Overview / 概要

**[ELEKI] ELEKTEL-RT** is a zero-dependency, offline-capable portable acoustic bench built for musicians, studio engineers, and PA technicians. It visualizes room modes, standing waves, mains hum, and transient decay using raw Web Audio API signals—prioritizing physical truth over AI guesswork.

スタジオの定在波（ルームモード）調査、ドラム・楽器の残響減衰（ディケイ）計測、電源ハム（50/60Hz）の特定などをスマホ・PCのブラウザ単体で行うための、プロ機材仕様のリアルタイム音響アナライザーです。

---

## Features / 主な機能

- **3-Band Coaxial Oscilloscope (`SCOPE`)**: Splits audio into **LOW (`<250Hz` / Amber)**, **MID (`250–2500Hz` / Green)**, and **HIGH (`>2500Hz` / Cyan)** on a shared axis. The dominant band illuminates in the foreground.
- **Strobe & 3-Ring Wheel (`STROBE` / `WHEEL`)**: 4-lane vertical strobe and 3-band concentric wheel (Outer: LOW, Mid: MID, Inner: HIGH) for tracking pitch stability and continuous room resonance.
- **Pitch, Mains Hum & Relative ΔdB (`SET REF`)**: Autocorrelation pitch engine (Note, Hz, Cents), automatic 50/60/100/120Hz `MAINS HUM` flag, and zero-point baseline reference (`ΔdB`).
- **Physical Event Log & Snapshots (`EVENT LOG`)**: Logs physical states (`IMPULSE` with `DECAY ms`, `HUM`, `TONE`, `BROADBAND`) with L/M/H ratio bars. Tap any entry to inspect its frozen 3-band waveform snapshot.
- **Bench Tools (`TOOLS`)**: Built-in signal generator (`1kHz TONE`, `PINK NOISE`, `LOW SWEEP 40–200Hz`, `IMPULSE CLICK`), mic calibration offset (`MIC CAL`), internal silent simulator (`SIM`), and CSV export.
- **Optional Live Transcript (`TXT`)**: Toggleable Web Speech API transcription (`VOICE`) for rehearsals, field notes, or accessibility awareness.
- **Offline PWA**: Zero external dependencies. Installable to home screen for underground studios and offline environments.

---

## License

MIT License
