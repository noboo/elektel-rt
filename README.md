# [ELEKI] ELEKTEL-RT

A browser-based Real-Time Analyzer (RTA), 3-band oscilloscope, and acoustic event logger.  
Live Demo: https://noboo.github.io/elektel-rt/

[English](#english-eleki-elektel-rt) | [日本語](#日本語エレキ-エレキテル-rt)

---

## English ([ELEKI] ELEKTEL-RT)

**ELEKTEL-RT** is a browser-based Real-Time Analyzer (RTA), 3-band oscilloscope, and acoustic event logger built purely with HTML, CSS, JavaScript, and the Web Audio API.

Built as a companion to [`ELEKTEL-TU`](https://noboo.github.io/elektel-tu/), this is a personal hobby project experimenting with how far browser-only raw microphone analysis can go—visualizing room modes, mains hum, transient decay, and spoken voice transcripts in real time. Since features are still being explored and tested, the specs and UI are subject to frequent rewrites.

### Implemented Features

#### 1. 3-Band Color Architecture (`LOW` / `MID` / `HIGH`)
Audio is split in parallel into three bands and color-coded consistently across all views and logs:
- **LOW (`< 250Hz` / Amber):** Room modes, standing waves, AC/appliance hum, kick/floor thumps.
- **MID (`250–2500Hz` / Green):** Guitar/vocal fundamentals, snare body, human voice.
- **HIGH (`> 2500Hz` / Cyan):** Attacks, transients, cymbals, metallic reflections, electronic beeps.
- *Tip:* Tap `LOW`, `MID`, or `HIGH` in the top meter to mute/unmute each band on the display.

#### 2. Three Visual Modes (`SCOPE` / `STROBE` / `WHEEL`)
- **SCOPE:** Coaxial 3-band oscilloscope. All three bands share the same zero-line, and the dominant band illuminates in the foreground.
- **STROBE:** 4-lane vertical strobe display for tracking pitch drift and steady resonance.
- **WHEEL:** 3-ring concentric wheel (Outer: LOW, Mid: MID, Inner: HIGH) that reacts independently to each band's energy and pitch drift.
- **2-Second Peak Hold & `HOLD` Freeze:** Meters retain peak markers for 2 seconds. Tap `HOLD` to freeze the display on the spot.

#### 3. Pitch, Mains Hum & Relative Level (`SET REF`)
- **Autocorrelation Pitch Engine:** Displays note name, cents, and Hz.
- **Mains Hum Flag (`MAINS HUM`):** Automatically flags steady tones near 50Hz / 60Hz (and 100Hz / 120Hz harmonics).
- **Relative ΔdB (`SET REF`):** Sets the current room level as `0.0 dB` to compare level differences (`+ / - dB`) while walking around a room or moving mic positions.

#### 4. Physical Event Log & Waveform Snapshots (`EVENT LOG`)
Instead of guessing sound sources with heavy AI models, events are logged strictly by physical behavior:
- **`IMPULSE`:** Sudden transients (drums, claps, knocks). Automatically measures **decay time (`DECAY ms`)** until the sound drops back down.
- **`HUM`:** Sustained low-frequency mains hum.
- **`TONE`:** Sustained pitched notes.
- **`BROADBAND`:** Non-pitched continuous noise.
- **Waveform Snapshot:** Each row shows a dominant-band color border and a mini L/M/H ratio bar. **Tap any row** to inspect the frozen 3-band waveform snapshot captured at that moment.

#### 5. Optional Live Voice Transcript (`TXT: ON / OFF`)
- Uses the browser's Web Speech API to listen for spoken words and display them in a live subtitle bar above the log.
- Finalized phrases are recorded directly into the `EVENT LOG` with a **`VOICE`** tag alongside the acoustic events.
- Off by default (`TXT: OFF`) so it stays out of the way during pure instrument/room testing.

#### 6. Bench Tools Drawer (`TOOLS`)
- **Signal Generator (`SIG OUT`):** Outputs test signals directly from the device speaker/audio out with a volume slider:
  - `1kHz TONE` (sine wave)
  - `PINK NOISE`
  - `LOW SWEEP` (40Hz–200Hz sweep for finding room resonance / rattling)
  - `IMPULSE` (short click for consistent decay testing)
- **Mic Calibration (`MIC CAL`):** Manual `-20 dB` to `+20 dB` offset slider to compensate for device mic sensitivity differences.
- **Internal Simulator (`SIM`):** Silent dummy signal generator for testing the UI and waveforms without microphone access.
- **CSV Export (`COPY CSV` / `DL CSV`):** Copy or download the recorded event log as CSV.

### Technical Notes
- **Raw Audio Capture:** Explicitly disables browser audio processing (`echoCancellation: false`, `noiseSuppression: false`, `autoGainControl: false`) so AGC doesn't crush decay curves or filter out low-end hum.
- **Zero Dependencies:** Plain HTML, CSS, and Vanilla JS. No frameworks or external CDNs.
- **Offline PWA:** Includes `manifest.json` and `sw.js` so it can be added to a home screen and launched offline (e.g., basement studios without signal). *Note: `TXT` voice recognition requires an active internet connection depending on the browser.*

### Status
Still experimenting with detection thresholds, decay calculation accuracy, and UI layout. Breaking changes and rewrites are expected.

---

## 日本語（[エレキ] エレキテル-RT）

**ELEKTEL-RT（エレキテル-RT）** は、HTML・CSS・JavaScript と Web Audio API だけで組んだ、ブラウザ動作のリアルタイム音響アナライザー（RTA）・3帯域オシロスコープ・イベントロガーです。

チューナー（[`ELEKTEL-TU`](https://noboo.github.io/elektel-tu/)）の仕組みを応用して、部屋の定在波や電源ハム、ドラム等の減衰時間、会話の聞き取りなどをブラウザ単体でどこまで可視化できるか試している個人的な趣味の実験ツールです。思いついた機能を模索しながら組んでいる段階なので、仕様やUIは今後も作り直す予定です。

### 実装した機能

#### 1. 3帯域カラー設計（`LOW` / `MID` / `HIGH`）
入力音を並列フィルターで3つの帯域に分割し、全モード・ログで色を統一しています。
- **LOW（`< 250Hz` / アンバー）：** 部屋の定在波、空調・家電の唸り、バスドラや床の振動。
- **MID（`250–2500Hz` / グリーン）：** ギターやボーカルの芯、スネアの胴鳴り、人の話し声。
- **HIGH（`> 2500Hz` / シアン）：** アタック、トランジェント、シンバル、金属的な反射音、電子音。
- ※ 上部メーターの `LOW` / `MID` / `HIGH` をタップすると、表示上で各帯域を個別にオン・オフできます。

#### 2. 3つの表示モード（`SCOPE` / `STROBE` / `WHEEL`）
- **SCOPE：** 同軸3帯域オシロスコープ。3つの帯域を同じゼロライン上に重ねて描画し、今一番強い帯域だけが前面に発光します。
- **STROBE：** ピッチの揺れや定常的な共振を見るための4レーン縦ストロボ。
- **WHEEL：** 3重同心リング（外輪：LOW、中輪：MID、内輪：HIGH）。帯域ごとのエネルギーとピッチのズレに応じて独立して回転します。
- **2秒ピークホールド & `HOLD` フリーズ：** メーターの最大値を2秒間残像表示。`HOLD` ボタンでその場の波形をピタッと一時停止できます。

#### 3. ピッチ・電源ハム判定 & 相対レベル（`SET REF`）
- **自己相関ピッチ検出：** 音名・セント・Hzをリアルタイム表示。
- **電源ハム判定（`MAINS HUM`）：** 50Hz / 60Hz（および倍音の 100Hz / 120Hz）付近の定常音を自動でフラグ表示します。
- **相対 ΔdB（`SET REF`）：** 現在の音量を基準（`0.0 dB`）として記憶し、部屋を歩き回ったりマイク位置を変えたときの増減（`+ / - dB`）を比較できます。

#### 4. 物理イベントログ & 波形スナップショット（`EVENT LOG`）
重いAIで「車」「ドラム」などと当てずっぽうに推測するのではなく、物理的な振る舞いだけを記録します。
- **`IMPULSE`：** 突発的な衝撃音（ドラム、拍手、ドアなど）。音が減衰して戻るまでの**減衰時間（`DECAY ms`）**を自動計測します。
- **`HUM`：** 連続する低域の電源ハム。
- **`TONE`：** 音程が安定した持続音。
- **`BROADBAND`：** 特定の音程を持たない広帯域ノイズ。
- **波形スナップショット：** 各行に支配帯域のカラーラインとL/M/Hミニ比率バーを表示。**行をタップすると、その瞬間に冷凍保存された3帯域波形スナップショット**を確認できます。

#### 5. ライブ文字起こし（`TXT: ON / OFF`）
- ブラウザの Web Speech API を使い、話し言葉を拾ってログ上部の字幕バーにリアルタイム表示します。
- 確定したフレーズは **`VOICE`** タグ付きで `EVENT LOG` にそのまま記録されます。
- デフォルトは `TXT: OFF` にしてあり、楽器や部屋の測定だけのときは邪魔になりません。

#### 6. ベンチツール（`TOOLS` ドロワー）
- **テスト信号ジェネレーター（`SIG OUT`）：** 端末のスピーカーやオーディオ出力から測定用の音を直接鳴らせます（音量スライダー付き）。
  - `1kHz TONE`（サイン波）
  - `PINK NOISE`（ピンクノイズ）
  - `LOW SWEEP`（40Hz〜200Hzの低音スイープ。部屋の共振やビビり探し用）
  - `IMPULSE`（単発クリック音。毎回同じ条件で残響・減衰を測る用）
- **マイク感度補正（`MIC CAL`）：** 端末ごとのマイク感度の違いを `-20 dB` 〜 `+20 dB` で手動オフセット。
- **内部シミュレーター（`SIM`）：** マイクを使わず無音のままダミー波形を流し、UIや挙動を確認するテストモード。
- **CSV書き出し（`COPY CSV` / `DL CSV`）：** 記録したイベントログをクリップボードへコピー、またはCSVファイルとしてダウンロード。

### 技術メモ
- **生オーディオ入力：** ブラウザの自動補正（`echoCancellation: false`, `noiseSuppression: false`, `autoGainControl: false`）を明示的にオフにし、残響の減衰カーブや低音ハムが勝手に潰されないようにしています。
- **ゼロ依存：** 外部フレームワークやCDNを使わない純粋な HTML / CSS / Vanilla JS 構成。
- **オフラインPWA対応：** `manifest.json` と `sw.js` を同梱しており、ホーム画面に追加すれば地下スタジオなど圏外の環境でも起動できます（※ `TXT` の音声認識のみブラウザ仕様により通信が必要です）。

### 今後の予定
検知のしきい値、減衰時間の計測精度、UIレイアウトなどはまだ試行錯誤中です。破壊的な変更や作り直しが入る前提でいじっています。

---

## License

MIT License
