(() => {
  'use strict';

  // Register Service Worker for offline PWA
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // DOM Elements
  const canvas = document.getElementById('main-canvas');
  const ctx = canvas.getContext('2d');
  const snapCanvas = document.getElementById('snap-canvas');
  const snapCtx = snapCanvas.getContext('2d');

  const elLed = document.getElementById('status-led');
  const elStatus = document.getElementById('status-text');
  const elNote = document.getElementById('val-note');
  const elCents = document.getElementById('val-cents');
  const elHz = document.getElementById('val-hz');
  const elHum = document.getElementById('badge-hum');
  const elDb = document.getElementById('val-db');
  const elDelta = document.getElementById('val-delta');
  const elState = document.getElementById('state-indicator');
  const elHoldOverlay = document.getElementById('hold-overlay');

  const elMeter = {
    low: document.getElementById('meter-low'),
    mid: document.getElementById('meter-mid'),
    high: document.getElementById('meter-high')
  };
  const elPeak = {
    low: document.getElementById('peak-low'),
    mid: document.getElementById('peak-mid'),
    high: document.getElementById('peak-high')
  };
  const elPct = {
    low: document.getElementById('pct-low'),
    mid: document.getElementById('pct-mid'),
    high: document.getElementById('pct-high')
  };

  const elTxBar = document.getElementById('transcript-bar');
  const elTxLive = document.getElementById('tx-live');
  const elLogList = document.getElementById('log-list');
  const elLogCount = document.getElementById('log-count');

  const btnMic = document.getElementById('btn-mic');
  const btnHold = document.getElementById('btn-hold');
  const btnRef = document.getElementById('btn-ref');
  const btnTxt = document.getElementById('btn-txt');
  const btnTools = document.getElementById('btn-tools');
  const btnCloseTools = document.getElementById('btn-close-tools');
  const btnClearLog = document.getElementById('btn-clear-log');
  const btnSim = document.getElementById('btn-sim');
  const btnCopyCsv = document.getElementById('btn-copy-csv');
  const btnDlCsv = document.getElementById('btn-dl-csv');

  const drawer = document.getElementById('tools-drawer');
  const drawerBackdrop = document.getElementById('drawer-backdrop');
  const snapModal = document.getElementById('snap-modal');
  const snapBackdrop = document.getElementById('snap-backdrop');
  const btnCloseSnap = document.getElementById('btn-close-snap');
  const snapTitle = document.getElementById('snap-title');
  const snapMeta = document.getElementById('snap-meta');

  const sigVol = document.getElementById('sig-vol');
  const sigVolVal = document.getElementById('sig-vol-val');
  const micCal = document.getElementById('mic-cal');
  const micCalVal = document.getElementById('mic-cal-val');

  // App State
  let audioCtx = null;
  let micStream = null;
  let analyserMain, analyserLow, analyserMid, analyserHigh;
  let bufMain, bufLow, bufMid, bufHigh;

  let isRunning = false;
  let isSim = false;
  let isHold = false;
  let isTxt = false;
  let mode = 'scope'; // scope | strobe | wheel
  let refDb = null;
  let calOffset = 0;

  const bandVisible = { low: true, mid: true, high: true };
  const peakHold = {
    low: { val: 0, ts: 0 },
    mid: { val: 0, ts: 0 },
    high: { val: 0, ts: 0 }
  };

  let strobePhase = [0, 0, 0, 0];
  let wheelAngle = { low: 0, mid: 0, high: 0 };

  // Event Detection & Logging
  const logs = [];
  let prevDb = -80;
  let impulseActive = false;
  let impulseStart = 0;
  let impulsePeakDb = -80;
  let impulseSnap = null;
  let lastLogTime = 0;
  let humFrames = 0;

  // Signal Generator
  let genNode = null;
  let genGain = null;
  let activeSig = null;

  // Speech Recognition
  let recognition = null;

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  // Resize Canvas
  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // Audio Initialization (Raw Mic)
  async function startMic() {
    if (isSim) stopSim();
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') await audioCtx.resume();

    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });
    } catch (err) {
      alert('Microphone access denied or unavailable.');
      return;
    }

    const src = audioCtx.createMediaStreamSource(micStream);
    const fftSize = 2048;

    analyserMain = audioCtx.createAnalyser();
    analyserMain.fftSize = fftSize;

    // 3-Band Parallel Filters
    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 250;

    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 800;
    bp.Q.value = 0.7;

    const hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;

    analyserLow = audioCtx.createAnalyser();
    analyserMid = audioCtx.createAnalyser();
    analyserHigh = audioCtx.createAnalyser();
    analyserLow.fftSize = analyserMid.fftSize = analyserHigh.fftSize = fftSize;

    src.connect(analyserMain);
    src.connect(lp); lp.connect(analyserLow);
    src.connect(bp); bp.connect(analyserMid);
    src.connect(hp); hp.connect(analyserHigh);

    bufMain = new Float32Array(fftSize);
    bufLow = new Float32Array(fftSize);
    bufMid = new Float32Array(fftSize);
    bufHigh = new Float32Array(fftSize);

    isRunning = true;
    btnMic.classList.add('active');
    btnMic.textContent = 'MIC: ON';
    elLed.className = 'led active';
    elStatus.textContent = 'LIVE RAW';
    if (isTxt) startSpeech();
  }

  function stopMic() {
    isRunning = false;
    if (micStream) {
      micStream.getTracks().forEach(t => t.stop());
      micStream = null;
    }
    btnMic.classList.remove('active');
    btnMic.textContent = 'MIC IN';
    elLed.className = 'led';
    elStatus.textContent = 'STANDBY';
    stopSpeech();
  }

  // Silent Internal Simulator
  let simPhase = 0;
  function startSim() {
    if (isRunning) stopMic();
    isSim = true;
    const n = 2048;
    bufMain = new Float32Array(n);
    bufLow = new Float32Array(n);
    bufMid = new Float32Array(n);
    bufHigh = new Float32Array(n);
    btnSim.classList.add('active');
    btnSim.textContent = 'SIM: ON';
    elLed.className = 'led sim';
    elStatus.textContent = 'INTERNAL SIM';
  }

  function stopSim() {
    isSim = false;
    btnSim.classList.remove('active');
    btnSim.textContent = 'SIM: OFF';
    elLed.className = 'led';
    elStatus.textContent = 'STANDBY';
  }

  function fillSimBuffers() {
    simPhase += 0.05;
    const cycle = Math.floor(simPhase / 8) % 3; // 0: Hum, 1: Tone A2, 2: Impulse
    const pulse = cycle === 2 && (simPhase % 8) < 0.25 ? Math.exp(-(simPhase % 8) * 14) : 0;
    const sr = 48000;

    for (let i = 0; i < bufMain.length; i++) {
      const t = (i / sr) + simPhase * 0.02;
      const l = (cycle === 0 ? 0.35 : 0.08) * Math.sin(2 * Math.PI * 60 * t) + pulse * 0.5 * Math.sin(2 * Math.PI * 90 * t);
      const m = (cycle === 1 ? 0.4 : 0.05) * Math.sin(2 * Math.PI * 110 * t) + pulse * 0.4 * (Math.random() * 2 - 1);
      const h = (pulse * 0.6 + 0.02) * (Math.random() * 2 - 1);
      bufLow[i] = l;
      bufMid[i] = m;
      bufHigh[i] = h;
      bufMain[i] = l + m + h;
    }
  }

  // DSP Helpers
  function calcRMS(buf) {
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    return Math.sqrt(sum / buf.length);
  }

  function autoCorrelate(buf, sampleRate) {
    const size = buf.length;
    let rms = 0;
    for (let i = 0; i < size; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / size);
    if (rms < 0.012) return -1;

    let bestOffset = -1;
    let bestCorr = 0;
    const minLag = Math.floor(sampleRate / 1200);
    const maxLag = Math.floor(sampleRate / 40);

    for (let lag = minLag; lag < maxLag; lag++) {
      let corr = 0;
      for (let i = 0; i < size - lag; i += 2) {
        corr += buf[i] * buf[i + lag];
      }
      if (corr > bestCorr) {
        bestCorr = corr;
        bestOffset = lag;
      }
    }
    if (bestOffset === -1 || bestCorr < 0.1) return -1;
    return sampleRate / bestOffset;
  }

  function freqToNote(freq) {
    const noteNum = 12 * (Math.log(freq / 440) / Math.log(2)) + 69;
    const rounded = Math.round(noteNum);
    const cents = Math.round((noteNum - rounded) * 100);
    const name = NOTE_NAMES[((rounded % 12) + 12) % 12];
    const octave = Math.floor(rounded / 12) - 1;
    return { name: `${name}${octave}`, cents };
  }

  function checkMainsHum(freq) {
    if (freq <= 0) return false;
    const targets = [50, 60, 100, 120];
    return targets.some(t => Math.abs(freq - t) <= 1.8);
  }

  // Event Logging
  function addLog(type, detail, db, ratios, snap) {
    const now = new Date();
    const timeStr = now.toTimeString().slice(0, 8);
    const dom = ratios.low >= ratios.mid && ratios.low >= ratios.high
      ? 'low' : (ratios.mid >= ratios.high ? 'mid' : 'high');

    const entry = {
      id: Date.now() + Math.random(),
      time: timeStr,
      type,
      detail,
      db: Number(db.toFixed(1)),
      ratios,
      dom,
      snap
    };
    logs.unshift(entry);
    if (logs.length > 80) logs.pop();
    renderLogs();
  }

  function renderLogs() {
    elLogCount.textContent = `(${logs.length})`;
    if (logs.length === 0) {
      elLogList.innerHTML = '<div class="log-empty">NO EVENTS RECORDED</div>';
      return;
    }
    elLogList.innerHTML = logs.map((l, idx) => `
      <div class="log-row dom-${l.dom}" data-idx="${idx}">
        <span class="log-time">${l.time}</span>
        <span class="log-type">${l.type}</span>
        <span class="log-detail">${escapeHtml(l.detail)}</span>
        <span class="log-db">${l.db > -70 ? l.db.toFixed(1) + 'dB' : '--'}</span>
        <div class="mini-ratio">
          <span class="mr-low" style="width:${l.ratios.low}%"></span>
          <span class="mr-mid" style="width:${l.ratios.mid}%"></span>
          <span class="mr-high" style="width:${l.ratios.high}%"></span>
        </div>
      </div>
    `).join('');
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function captureSnapshot() {
    const step = 8;
    const len = Math.floor(bufMain.length / step);
    const l = new Float32Array(len);
    const m = new Float32Array(len);
    const h = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      l[i] = bufLow[i * step];
      m[i] = bufMid[i * step];
      h[i] = bufHigh[i * step];
    }
    return { l, m, h };
  }

  // Drawing Modes
  function drawScope(w, h, dom) {
    ctx.clearRect(0, 0, w, h);
    // Grid
    ctx.strokeStyle = 'rgba(35, 43, 52, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
    ctx.moveTo(0, h / 4); ctx.lineTo(w, h / 4);
    ctx.moveTo(0, (3 * h) / 4); ctx.lineTo(w, (3 * h) / 4);
    ctx.stroke();

    const drawWave = (buf, color, isDom) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = isDom ? 2.2 : 1.1;
      ctx.globalAlpha = isDom ? 1.0 : 0.35;
      if (isDom) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
      }
      ctx.beginPath();
      const slice = w / 512;
      for (let i = 0; i < 512; i++) {
        const v = buf[i * 2] || 0;
        const y = h / 2 + v * (h * 0.42);
        if (i === 0) ctx.moveTo(0, y);
        else ctx.lineTo(i * slice, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    if (bandVisible.low) drawWave(bufLow, '#ffb000', dom === 'low');
    if (bandVisible.mid) drawWave(bufMid, '#00ff88', dom === 'mid');
    if (bandVisible.high) drawWave(bufHigh, '#00e5ff', dom === 'high');
  }

  function drawStrobe(w, h, cents, rms) {
    ctx.clearRect(0, 0, w, h);
    const lanes = 4;
    const laneH = h / lanes;
    const speed = rms > 0.01 ? (cents / 50) * 4 : 0;
    const colors = ['#ffb000', '#00ff88', '#00ff88', '#00e5ff'];

    for (let i = 0; i < lanes; i++) {
      strobePhase[i] = (strobePhase[i] + speed * (i + 1) * 0.5 + 1000) % 40;
      const y = i * laneH;
      ctx.fillStyle = colors[i];
      ctx.globalAlpha = rms > 0.01 ? 0.85 : 0.2;
      for (let x = -40 + strobePhase[i]; x < w; x += 40) {
        ctx.fillRect(x, y + 6, 18, laneH - 12);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawWheel(w, h, rmsL, rmsM, rmsH, cents) {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.min(w, h) * 0.42;

    const drift = (cents / 50) * 0.06;
    wheelAngle.low += rmsL > 0.01 ? (0.01 + drift) : 0.002;
    wheelAngle.mid += rmsM > 0.01 ? (0.02 + drift * 1.4) : 0.002;
    wheelAngle.high += rmsH > 0.01 ? (0.04 + drift * 2) : 0.002;

    const drawRing = (r, segs, angle, color, active, visible) => {
      if (!visible) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.strokeStyle = color;
      ctx.lineWidth = active ? 10 : 6;
      ctx.globalAlpha = active ? 0.95 : 0.28;
      const step = (Math.PI * 2) / segs;
      for (let i = 0; i < segs; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, r, i * step, i * step + step * 0.55);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawRing(maxR, 16, wheelAngle.low, '#ffb000', rmsL > 0.02, bandVisible.low);
    drawRing(maxR * 0.72, 12, wheelAngle.mid, '#00ff88', rmsM > 0.02, bandVisible.mid);
    drawRing(maxR * 0.44, 8, wheelAngle.high, '#00e5ff', rmsH > 0.015, bandVisible.high);
  }

  // Main Animation Loop
  function loop() {
    requestAnimationFrame(loop);
    if ((!isRunning && !isSim) || isHold) return;

    if (isSim) {
      fillSimBuffers();
    } else {
      analyserMain.getFloatTimeDomainData(bufMain);
      analyserLow.getFloatTimeDomainData(bufLow);
      analyserMid.getFloatTimeDomainData(bufMid);
      analyserHigh.getFloatTimeDomainData(bufHigh);
    }

    const rmsMain = calcRMS(bufMain);
    const rmsL = calcRMS(bufLow);
    const rmsM = calcRMS(bufMid);
    const rmsH = calcRMS(bufHigh);

    const db = Math.max(-80, 20 * Math.log10(rmsMain + 1e-6) + 94 + calOffset);
    const totalRms = rmsL + rmsM + rmsH + 1e-6;
    const ratios = {
      low: Math.round((rmsL / totalRms) * 100),
      mid: Math.round((rmsM / totalRms) * 100),
      high: Math.round((rmsH / totalRms) * 100)
    };
    const dom = ratios.low >= ratios.mid && ratios.low >= ratios.high
      ? 'low' : (ratios.mid >= ratios.high ? 'mid' : 'high');

    // Update Meters & 2s Peak Hold
    const now = performance.now();
    ['low', 'mid', 'high'].forEach(b => {
      const val = ratios[b];
      elMeter[b].style.width = `${val}%`;
      elPct[b].textContent = `${val}%`;
      if (val >= peakHold[b].val || now - peakHold[b].ts > 2000) {
        peakHold[b].val = val;
        peakHold[b].ts = now;
      }
      elPeak[b].style.left = `${Math.min(98, peakHold[b].val)}%`;
    });

    // Level & Delta
    elDb.textContent = db > -70 ? db.toFixed(1) : '-∞';
    if (refDb !== null) {
      const diff = db - refDb;
      elDelta.textContent = `Δ ${diff >= 0 ? '+' : ''}${diff.toFixed(1)} dB`;
    }

    // Pitch & Hum
    const sr = audioCtx ? audioCtx.sampleRate : 48000;
    const freq = autoCorrelate(bufMain, sr);
    let cents = 0;
    let noteLabel = '--';
    let isHum = false;

    if (freq > 0) {
      const n = freqToNote(freq);
      noteLabel = n.name;
      cents = n.cents;
      elNote.textContent = n.name;
      elCents.textContent = `${cents >= 0 ? '+' : ''}${cents}¢`;
      elHz.textContent = `${freq.toFixed(1)} Hz`;
      isHum = checkMainsHum(freq);
      elHum.classList.toggle('hidden', !isHum);
    } else {
      elNote.textContent = '--';
      elCents.textContent = '0¢';
      elHz.textContent = '0.0 Hz';
      elHum.classList.add('hidden');
    }

    // Physical State Classification & Logging
    let stateText = 'IDLE';
    if (db > 45) {
      if (db - prevDb > 12 && !impulseActive) {
        impulseActive = true;
        impulseStart = now;
        impulsePeakDb = db;
        impulseSnap = captureSnapshot();
        stateText = 'IMPULSE';
      } else if (impulseActive) {
        if (db > impulsePeakDb) impulsePeakDb = db;
        if (db < impulsePeakDb - 12 || now - impulseStart > 1500) {
          const decayMs = Math.round(now - impulseStart);
          addLog('IMPULSE', `DECAY ${decayMs}ms | ${noteLabel}`, impulsePeakDb, ratios, impulseSnap);
          impulseActive = false;
          lastLogTime = now;
        }
        stateText = 'IMPULSE';
      } else if (isHum) {
        humFrames++;
        stateText = 'HUM';
        if (humFrames === 45 && now - lastLogTime > 3000) {
          addLog('HUM', `MAINS ${freq.toFixed(1)}Hz (${noteLabel})`, db, ratios, captureSnapshot());
          lastLogTime = now;
          humFrames = 0;
        }
      } else if (freq > 0) {
        humFrames = 0;
        stateText = 'TONE';
        if (now - lastLogTime > 3500 && db > 55) {
          addLog('TONE', `${noteLabel} / ${freq.toFixed(1)}Hz`, db, ratios, captureSnapshot());
          lastLogTime = now;
        }
      } else {
        humFrames = 0;
        stateText = 'BROADBAND';
      }
    } else {
      humFrames = 0;
      if (impulseActive) {
        const decayMs = Math.round(now - impulseStart);
        addLog('IMPULSE', `DECAY ${decayMs}ms`, impulsePeakDb, ratios, impulseSnap);
        impulseActive = false;
      }
    }
    elState.textContent = stateText;
    prevDb = db;

    // Render Active Visual
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (mode === 'scope') drawScope(w, h, dom);
    else if (mode === 'strobe') drawStrobe(w, h, cents, rmsMain);
    else drawWheel(w, h, rmsL, rmsM, rmsH, cents);
  }
  loop();

  // Speech Recognition (TXT)
  function startSpeech() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      elTxLive.textContent = 'Speech API not supported in this browser.';
      return;
    }
    recognition = new SR();
    recognition.lang = navigator.language || 'ja-JP';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const txt = e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          addLog('VOICE', txt.trim(), prevDb, { low: 15, mid: 70, high: 15 }, captureSnapshot());
          elTxLive.textContent = txt.trim();
        } else {
          interim += txt;
        }
      }
      if (interim) elTxLive.textContent = interim;
    };
    recognition.onerror = () => {};
    recognition.onend = () => { if (isTxt && isRunning) try { recognition.start(); } catch {} };
    try { recognition.start(); } catch {}
  }

  function stopSpeech() {
    if (recognition) {
      try { recognition.stop(); } catch {}
      recognition = null;
    }
  }

  // Signal Generator
  function stopSignal() {
    if (genNode) {
      try { genNode.stop(); } catch {}
      genNode.disconnect();
      genNode = null;
    }
    if (genGain) {
      genGain.disconnect();
      genGain = null;
    }
    activeSig = null;
    document.querySelectorAll('.sig-btn').forEach(b => b.classList.remove('active'));
  }

  async function toggleSignal(type, btn) {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') await audioCtx.resume();

    if (activeSig === type && type !== 'click') {
      stopSignal();
      return;
    }
    stopSignal();

    genGain = audioCtx.createGain();
    genGain.gain.value = parseFloat(sigVol.value);
    genGain.connect(audioCtx.destination);

    if (type === 'tone1k') {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 1000;
      osc.connect(genGain);
      osc.start();
      genNode = osc;
      activeSig = type;
      btn.classList.add('active');
    } else if (type === 'sweep') {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      const now = audioCtx.currentTime;
      osc.frequency.setValueAtTime(40, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 6);
      osc.connect(genGain);
      osc.start();
      osc.stop(now + 6.1);
      osc.onended = stopSignal;
      genNode = osc;
      activeSig = type;
      btn.classList.add('active');
    } else if (type === 'pink') {
      const bufferSize = audioCtx.sampleRate * 2;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const out = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        out[i] = (b0 + b1 + b2 + w * 0.18) * 0.3;
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(genGain);
      src.start();
      genNode = src;
      activeSig = type;
      btn.classList.add('active');
    } else if (type === 'click') {
      const osc = audioCtx.createOscillator();
      const now = audioCtx.currentTime;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.03);
      genGain.gain.setValueAtTime(parseFloat(sigVol.value), now);
      genGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(genGain);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  }

  // Snapshot Modal
  function openSnapshot(entry) {
    snapTitle.textContent = `${entry.time} // ${entry.type}`;
    snapMeta.innerHTML = `
      DETAIL: <strong>${escapeHtml(entry.detail)}</strong><br>
      PEAK: <strong>${entry.db.toFixed(1)} dB</strong> |
      LOW ${entry.ratios.low}% / MID ${entry.ratios.mid}% / HIGH ${entry.ratios.high}%
    `;
    snapCtx.clearRect(0, 0, snapCanvas.width, snapCanvas.height);
    if (entry.snap) {
      const w = snapCanvas.width;
      const h = snapCanvas.height;
      const drawS = (arr, color) => {
        snapCtx.strokeStyle = color;
        snapCtx.lineWidth = 1.5;
        snapCtx.beginPath();
        for (let i = 0; i < arr.length; i++) {
          const x = (i / arr.length) * w;
          const y = h / 2 + arr[i] * (h * 0.42);
          if (i === 0) snapCtx.moveTo(x, y);
          else snapCtx.lineTo(x, y);
        }
        snapCtx.stroke();
      };
      drawS(entry.snap.l, '#ffb000');
      drawS(entry.snap.m, '#00ff88');
      drawS(entry.snap.h, '#00e5ff');
    }
    snapModal.classList.remove('hidden');
  }

  // CSV Export
  function buildCsv() {
    const header = 'Time,Type,Detail,Peak_dB,Low_Pct,Mid_Pct,High_Pct\n';
    const rows = logs.map(l =>
      `${l.time},${l.type},"${String(l.detail).replace(/"/g, '""')}",${l.db},${l.ratios.low},${l.ratios.mid},${l.ratios.high}`
    ).join('\n');
    return header + rows;
  }

  // UI Listeners
  btnMic.addEventListener('click', () => isRunning ? stopMic() : startMic());

  btnHold.addEventListener('click', () => {
    isHold = !isHold;
    btnHold.classList.toggle('warn', isHold);
    elHoldOverlay.classList.toggle('hidden', !isHold);
  });

  btnRef.addEventListener('click', () => {
    if (refDb === null) {
      refDb = prevDb;
      btnRef.classList.add('active');
      elDelta.textContent = 'Δ 0.0 dB';
    } else {
      refDb = null;
      btnRef.classList.remove('active');
      elDelta.textContent = 'REF: OFF';
    }
  });

  btnTxt.addEventListener('click', () => {
    isTxt = !isTxt;
    btnTxt.classList.toggle('active', isTxt);
    btnTxt.textContent = isTxt ? 'TXT: ON' : 'TXT: OFF';
    elTxBar.classList.toggle('hidden', !isTxt);
    if (isTxt && isRunning) startSpeech();
    else stopSpeech();
  });

  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.mode;
    });
  });

  document.querySelectorAll('.band-row').forEach(row => {
    row.addEventListener('click', () => {
      const b = row.dataset.band;
      bandVisible[b] = !bandVisible[b];
      row.classList.toggle('muted', !bandVisible[b]);
    });
  });

  btnTools.addEventListener('click', () => drawer.classList.remove('hidden'));
  btnCloseTools.addEventListener('click', () => drawer.classList.add('hidden'));
  drawerBackdrop.addEventListener('click', () => drawer.classList.add('hidden'));

  btnCloseSnap.addEventListener('click', () => snapModal.classList.add('hidden'));
  snapBackdrop.addEventListener('click', () => snapModal.classList.add('hidden'));

  btnClearLog.addEventListener('click', () => {
    logs.length = 0;
    renderLogs();
  });

  elLogList.addEventListener('click', (e) => {
    const row = e.target.closest('.log-row');
    if (!row) return;
    const entry = logs[Number(row.dataset.idx)];
    if (entry) openSnapshot(entry);
  });

  btnSim.addEventListener('click', () => isSim ? stopSim() : startSim());

  document.querySelectorAll('.sig-btn').forEach(btn => {
    btn.addEventListener('click', () => toggleSignal(btn.dataset.sig, btn));
  });

  sigVol.addEventListener('input', () => {
    const v = parseFloat(sigVol.value);
    sigVolVal.textContent = `${Math.round(v * 100)}%`;
    if (genGain) genGain.gain.value = v;
  });

  micCal.addEventListener('input', () => {
    calOffset = parseFloat(micCal.value);
    micCalVal.textContent = `${calOffset >= 0 ? '+' : ''}${calOffset.toFixed(1)} dB`;
  });

  btnCopyCsv.addEventListener('click', () => {
    navigator.clipboard.writeText(buildCsv()).then(() => {
      btnCopyCsv.textContent = 'COPIED';
      setTimeout(() => (btnCopyCsv.textContent = 'COPY CSV'), 1200);
    });
  });

  btnDlCsv.addEventListener('click', () => {
    const blob = new Blob([buildCsv()], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `elektel-rt-log-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });
})();
