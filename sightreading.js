(function () {
  "use strict";

  const Engine = window.SightreadingEngine;
  const Renderer = window.SightreadingRenderer;

  const STORAGE_KEY = "sightline-sightreading-profile-v1";
  const SETTINGS_KEY = "sightline-sightreading-settings-v1";
  const SYSTEMS_PER_PAGE = 4;
  const MEASURES_PER_SYSTEM = 2;
  const MEASURES_PER_PAGE = SYSTEMS_PER_PAGE * MEASURES_PER_SYSTEM;

  const GRADE_ORDER = { D: 0, C: 1, B: 2, A: 3, S: 4 };

  const els = {
    midiStatus: document.getElementById("midiStatus"),
    midiInputs: document.getElementById("midiInputs"),
    connectMidi: document.getElementById("connectMidi"),

    lobbyView: document.getElementById("lobbyView"),
    profileRank: document.getElementById("profileRank"),
    profileRating: document.getElementById("profileRating"),
    profileXp: document.getElementById("profileXp"),
    profilePieces: document.getElementById("profilePieces"),
    profileAvgAcc: document.getElementById("profileAvgAcc"),
    profileBestStreak: document.getElementById("profileBestStreak"),
    profileHighestGrade: document.getElementById("profileHighestGrade"),
    resetProgress: document.getElementById("resetProgress"),

    sectionTabs: document.getElementById("sectionTabs"),
    levelsTitle: document.getElementById("levelsTitle"),
    levelsSubtitle: document.getElementById("levelsSubtitle"),

    optMeasures: document.getElementById("optMeasures"),
    optKey: document.getElementById("optKey"),
    optHand: document.getElementById("optHand"),
    optShowLabels: document.getElementById("optShowLabels"),
    optShowChords: document.getElementById("optShowChords"),
    optSynthAudio: document.getElementById("optSynthAudio"),
    optDemoMode: document.getElementById("optDemoMode"),

    levelGrid: document.getElementById("levelGrid"),
    scoreChartSection: document.getElementById("scoreChartSection"),
    chartSectionFilter: document.getElementById("chartSectionFilter"),
    chartKeyFilter: document.getElementById("chartKeyFilter"),
    chartLevelFilter: document.getElementById("chartLevelFilter"),
    chartMetricToggle: document.getElementById("chartMetricToggle"),
    chartSummaryStats: document.getElementById("chartSummaryStats"),
    chartReadout: document.getElementById("chartReadout"),
    scoreChartContainer: document.getElementById("scoreChartContainer"),

    keyStatsSection: document.getElementById("keyStatsSection"),
    keyTabToggle: document.getElementById("keyTabToggle"),
    keyStatsGrid: document.getElementById("keyStatsGrid"),

    historySection: document.getElementById("historySection"),
    historyCount: document.getElementById("historyCount"),
    toggleAllHistory: document.getElementById("toggleAllHistory"),
    historyBody: document.getElementById("historyBody"),

    playerView: document.getElementById("playerView"),
    backToLobby: document.getElementById("backToLobby"),
    playerKicker: document.getElementById("playerKicker"),
    pieceTitle: document.getElementById("pieceTitle"),
    hudScore: document.getElementById("hudScore"),
    hudStreakWrap: document.getElementById("hudStreakWrap"),
    hudStreak: document.getElementById("hudStreak"),
    hudAccuracy: document.getElementById("hudAccuracy"),
    hudTimer: document.getElementById("hudTimer"),
    hudProgress: document.getElementById("hudProgress"),
    feedback: document.getElementById("feedback"),
    score: document.getElementById("score"),

    newPieceBtn: document.getElementById("newPieceBtn"),
    retryPieceBtn: document.getElementById("retryPieceBtn"),
    demoModeBtn: document.getElementById("demoModeBtn"),
    synthToggleBtn: document.getElementById("synthToggleBtn"),
    focusModeBtn: document.getElementById("focusModeBtn"),
    keyboardHint: document.getElementById("keyboardHint"),

    resultsModal: document.getElementById("resultsModal"),
    resGrade: document.getElementById("resGrade"),
    resultsTitle: document.getElementById("resultsTitle"),
    resSubtitle: document.getElementById("resSubtitle"),
    resScore: document.getElementById("resScore"),
    resNewBest: document.getElementById("resNewBest"),
    resKeyBest: document.getElementById("resKeyBest"),
    resRatingDelta: document.getElementById("resRatingDelta"),
    resNoteAcc: document.getElementById("resNoteAcc"),
    resCleanBars: document.getElementById("resCleanBars"),
    resBestStreak: document.getElementById("resBestStreak"),
    resBpm: document.getElementById("resBpm"),
    resTime: document.getElementById("resTime"),
    resMistakes: document.getElementById("resMistakes"),
    resBreakdown: document.getElementById("resBreakdown"),
    resNextPiece: document.getElementById("resNextPiece"),
    resLevelUp: document.getElementById("resLevelUp"),
    resRetry: document.getElementById("resRetry"),
    resBackLobby: document.getElementById("resBackLobby")
  };

  // ============================================================================
  // PERSISTENCE
  // ============================================================================
  function defaultProfile() {
    return {
      rating: 100,
      xp: 0,
      piecesCompleted: 0,
      totalAccuracySum: 0,
      bestStreak: 0,
      highestGrade: "",
      recommendedLevel: 1,
      levels: {},
      keys: {},
      history: []
    };
  }

  function inferKeyIdFromTitle(title) {
    if (!title || typeof title !== "string") return "";
    // Match longest key name first (e.g. "F# minor", "Bb major", "C major")
    const entries = Object.entries(Engine.KEY_SPECS)
      .sort((a, b) => b[1].name.length - a[1].name.length);
    for (const [id, spec] of entries) {
      if (title.includes(spec.name)) return id;
    }
    return "";
  }

  function rebuildKeyStatsFromHistory(history) {
    const keys = {};
    // Process oldest to newest so lastScore / lastPlayedAt reflect most recent run
    const chronological = [...(history || [])].reverse();
    chronological.forEach((item) => {
      const kId = item.keyId || inferKeyIdFromTitle(item.title);
      if (!kId || !Engine.KEY_SPECS[kId]) return;
      if (!item.keyId) {
        item.keyId = kId;
        item.keyName = Engine.KEY_SPECS[kId].name;
      }
      const prev = keys[kId] || {
        plays: 0,
        bestScore: 0,
        lastScore: 0,
        totalScoreSum: 0,
        bestGrade: "D",
        bestStars: 0,
        bestAccuracy: 0,
        totalAccuracySum: 0,
        lastPlayedAt: null
      };
      const grade = item.grade || "D";
      const stars = grade === "S" || grade === "A" ? 3 : grade === "B" ? 2 : grade === "C" ? 1 : 0;
      keys[kId] = {
        plays: prev.plays + 1,
        bestScore: Math.max(prev.bestScore, item.totalScore || 0),
        lastScore: item.totalScore || 0,
        totalScoreSum: prev.totalScoreSum + (item.totalScore || 0),
        bestGrade: (GRADE_ORDER[grade] ?? 0) >= (GRADE_ORDER[prev.bestGrade] ?? 0) ? grade : prev.bestGrade,
        bestStars: Math.max(prev.bestStars, stars),
        bestAccuracy: Math.max(prev.bestAccuracy, item.noteAccuracyPct || 0),
        totalAccuracySum: prev.totalAccuracySum + (item.noteAccuracyPct || 0),
        lastPlayedAt: item.completedAt || prev.lastPlayedAt
      };
    });
    return keys;
  }

  function loadProfile() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!parsed || typeof parsed !== "object") return defaultProfile();
      const merged = { ...defaultProfile(), ...parsed };
      if (!merged.keys || typeof merged.keys !== "object") merged.keys = {};
      if (!Array.isArray(merged.history)) merged.history = [];
      // Backfill per-key stats from any pre-existing history entries
      if (!Object.keys(merged.keys).length && merged.history.length) {
        merged.keys = rebuildKeyStatsFromHistory(merged.history);
      }
      return merged;
    } catch {
      return defaultProfile();
    }
  }

  function saveProfile(profile) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }

  function defaultSettings() {
    return {
      settingsVersion: 2,
      section: "pieces",
      measureCount: 32,
      keyId: "auto",
      handMode: "treble",
      showLabels: true,
      showChords: false,
      synthAudio: false,
      demoMode: false
    };
  }

  function loadSettings() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY));
      const merged = { ...defaultSettings(), ...(parsed || {}) };
      if (parsed && (parsed.settingsVersion || 1) < 2) {
        merged.measureCount = 32;
        merged.settingsVersion = 2;
        saveSettings(merged);
      }
      return merged;
    } catch {
      return defaultSettings();
    }
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }

  // ============================================================================
  // SOFT WEB AUDIO PIANO SYNTH (Optional)
  // ============================================================================
  let audioCtx = null;
  function playSynthNotes(midiList) {
    if (!state.settings.synthAudio || !midiList.length) return;
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;
      if (!audioCtx) audioCtx = new AudioContextCtor();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const now = audioCtx.currentTime;
      const gainScale = Math.min(0.18, 0.34 / Math.sqrt(midiList.length));

      midiList.forEach((midi) => {
        const freq = 440 * Math.pow(2, (midi - 69) / 12);
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const filter = audioCtx.createBiquadFilter();

        osc1.type = "triangle";
        osc2.type = "sine";
        osc1.frequency.setValueAtTime(freq, now);
        osc2.frequency.setValueAtTime(freq * 2, now);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(Math.min(4800, freq * 5), now);
        filter.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 1.4), now + 0.55);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainScale, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.9);
        osc2.stop(now + 0.9);
      });
    } catch {
      // Audio playback is optional
    }
  }

  // ============================================================================
  // APPLICATION STATE
  // ============================================================================
  const state = {
    profile: loadProfile(),
    settings: loadSettings(),
    midiAccess: null,
    midiInput: null,
    midiConnectPending: false,
    heldMidi: new Set(),

    activeScore: null,
    flatTargets: [],         // [{ target, measureIndex, globalIndex }]
    playableIndices: [],     // list of globalIndex with required notes
    currentGlobalIndex: -1,
    currentPageIndex: 0,
    totalPages: 1,
    renderedTargetNotes: new Map(),

    // Run scoring state
    startedAt: null,
    elapsedMs: 0,
    timerId: null,
    completed: false,
    points: 0,
    streak: 0,
    bestStreak: 0,
    cleanTargets: 0,
    completedTargets: 0,
    mistakes: 0,

    demoMode: false,
    focusMode: false,

    // Analytics view state
    chartSectionFilter: "all",
    chartKeyFilter: "all",
    chartLevelFilter: "all",
    chartMetric: "totalScore",
    keyStatsTab: "played",
    showAllHistory: false
  };

  function formatDuration(ms) {
    if (!Number.isFinite(ms)) return "0:00.0";
    const totalSeconds = Math.max(0, ms) / 1000;
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = (totalSeconds % 60).toFixed(1).padStart(4, "0");
    return `${minutes}:${seconds}`;
  }

  function midiToName(midi) {
    const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    return `${names[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
  }

  function setFeedback(message, kind = "") {
    els.feedback.textContent = message;
    els.feedback.classList.remove("good", "bad", "info");
    if (kind) els.feedback.classList.add(kind);
  }

  // ============================================================================
  // LOBBY RENDERING
  // ============================================================================
  function populateKeyOptions() {
    const keys = Object.entries(Engine.KEY_SPECS);
    const fillSelect = (selectEl, defaultLabel, defaultValue) => {
      if (!selectEl) return;
      selectEl.innerHTML = `<option value="${defaultValue}">${defaultLabel}</option>`;
      const majorGroup = document.createElement("optgroup");
      majorGroup.label = "Major keys";
      const minorGroup = document.createElement("optgroup");
      minorGroup.label = "Minor keys";

      keys.forEach(([id, spec]) => {
        const opt = document.createElement("option");
        opt.value = id;
        opt.textContent = spec.name;
        if (spec.mode === "major") majorGroup.append(opt);
        else minorGroup.append(opt);
      });

      selectEl.append(majorGroup, minorGroup);
    };

    fillSelect(els.optKey, "Auto (level appropriate)", "auto");
    fillSelect(els.chartKeyFilter, "All starting keys", "all");

    if (els.chartLevelFilter) {
      els.chartLevelFilter.innerHTML = `<option value="all">All levels</option>`;
      Engine.DIFFICULTY_LEVELS.forEach((lvl) => {
        const opt = document.createElement("option");
        opt.value = String(lvl.level);
        opt.textContent = `Level ${lvl.level} — ${lvl.name}`;
        els.chartLevelFilter.append(opt);
      });
    }
  }

  function activeSection() {
    return state.settings.section === "patterns" ? "patterns" : "pieces";
  }

  function sectionDisplayName(section) {
    return section === "patterns" ? "Patterns" : "Pieces";
  }

  function levelStatsKey(section, level) {
    return `${section === "patterns" ? "patterns" : "pieces"}:${level}`;
  }

  function getLevelStats(section, level) {
    const levels = state.profile.levels || {};
    const scoped = levels[levelStatsKey(section, level)];
    if (scoped) return scoped;
    // Backwards-compatible read of legacy unscoped level keys for the "pieces" section
    if (section !== "patterns" && levels[String(level)]) return levels[String(level)];
    return null;
  }

  function syncSettingsUI() {
    const sec = activeSection();
    if (els.sectionTabs) {
      els.sectionTabs.querySelectorAll(".section-tab").forEach((btn) => {
        const isCurrent = btn.getAttribute("data-section") === sec;
        btn.classList.toggle("active", isCurrent);
        btn.setAttribute("aria-selected", String(isCurrent));
      });
    }
    if (els.levelsTitle) {
      els.levelsTitle.textContent = sec === "patterns"
        ? "Scale & Chord Patterns — Choose a difficulty level"
        : "Pieces — Choose a difficulty level";
    }
    if (els.levelsSubtitle) {
      els.levelsSubtitle.textContent = sec === "patterns"
        ? "Click any level to generate a 32-bar scale, arpeggio, or cadence study"
        : "Click any level to generate a cohesive 32-bar piece";
    }
    els.optMeasures.value = String(state.settings.measureCount);
    els.optKey.value = state.settings.keyId;
    els.optHand.value = state.settings.handMode;
    els.optShowLabels.checked = Boolean(state.settings.showLabels);
    els.optShowChords.checked = Boolean(state.settings.showChords);
    els.optSynthAudio.checked = Boolean(state.settings.synthAudio);
    if (els.optDemoMode) els.optDemoMode.checked = Boolean(state.settings.demoMode);
    state.demoMode = Boolean(state.settings.demoMode);
    els.keyboardHint.hidden = !state.demoMode;
    els.demoModeBtn.textContent = state.demoMode ? "Disable computer keys" : "Use computer keys";
    els.demoModeBtn.classList.toggle("active-toggle", state.demoMode);
    els.synthToggleBtn.textContent = `Synth audio: ${state.settings.synthAudio ? "On" : "Off"}`;
    els.synthToggleBtn.classList.toggle("active-toggle", Boolean(state.settings.synthAudio));
  }

  function renderProfileBanner() {
    const p = state.profile;
    els.profileRank.textContent = Engine.rankForRating(p.rating);
    els.profileRating.textContent = String(p.rating);
    els.profileXp.textContent = `${p.xp.toLocaleString()} XP · Recommended: Level ${p.recommendedLevel}`;
    els.profilePieces.textContent = String(p.piecesCompleted);
    els.profileAvgAcc.textContent = p.piecesCompleted
      ? `${Math.round(p.totalAccuracySum / p.piecesCompleted)}%`
      : "—";
    els.profileBestStreak.textContent = String(p.bestStreak);
    els.profileHighestGrade.textContent = p.highestGrade || "—";
  }

  function starsText(count) {
    if (!count) return "☆☆☆";
    return "★".repeat(count) + "☆".repeat(Math.max(0, 3 - count));
  }

  function renderLevelGrid() {
    els.levelGrid.innerHTML = "";
    const sec = activeSection();
    const levels = Engine.levelsForSection ? Engine.levelsForSection(sec) : Engine.DIFFICULTY_LEVELS;
    const rec = state.profile.recommendedLevel || 1;

    levels.forEach((lvl) => {
      const stats = getLevelStats(sec, lvl.level);
      const card = document.createElement("button");
      card.type = "button";
      card.className = `level-card${lvl.level === rec ? " recommended" : ""}`;
      card.innerHTML = `
        <div class="level-card-top">
          <span class="level-num">Level ${lvl.level} · x${lvl.scoreMultiplier.toFixed(2).replace(/\.00$/, ".0")} pts</span>
          ${lvl.level === rec ? `<span class="rec-pill">Recommended</span>` : ""}
        </div>
        <div>
          <h3>${lvl.name}</h3>
          <p>${lvl.subtitle}</p>
        </div>
        <div class="tag-row">
          ${lvl.tags.map((t) => `<span class="tag">${t}</span>`).join("")}
        </div>
        <div class="level-card-footer">
          ${stats ? `
            <span>Best: <strong>${stats.bestScore.toLocaleString()}</strong> · ${stats.plays} ${stats.plays === 1 ? "run" : "runs"}</span>
            <span style="display:flex;align-items:center;gap:0.4rem">
              <span class="stars">${starsText(stats.bestStars)}</span>
              <span class="grade-chip grade-${stats.bestGrade}">${stats.bestGrade}</span>
            </span>
          ` : `
            <span>Not attempted yet</span>
            <span style="color:var(--accent);font-weight:600">Play →</span>
          `}
        </div>
      `;
      card.addEventListener("click", () => startNewPiece(lvl.level, sec));
      els.levelGrid.append(card);
    });
  }

  const GRADE_COLORS = {
    S: "#b45309",
    A: "#15803d",
    B: "#0f766e",
    C: "#475569",
    D: "#b91c1c"
  };

  function keySignatureBadgeText(fifths) {
    if (!fifths) return "0";
    return fifths > 0 ? `${fifths}♯` : `${Math.abs(fifths)}♭`;
  }

  function formatShortDate(iso) {
    if (!iso) return "";
    try {
      const d = new Date(iso);
      return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch {
      return "";
    }
  }

  function renderScoreChart() {
    if (!els.scoreChartContainer) return;

    const allChronological = [...(state.profile.history || [])]
      .reverse()
      .map((item, idx) => ({
        ...item,
        section: item.section === "patterns" ? "patterns" : "pieces",
        attemptNum: idx + 1,
        keyId: item.keyId || inferKeyIdFromTitle(item.title) || "",
        keyName: item.keyName || (item.keyId && Engine.KEY_SPECS[item.keyId]?.name) || "—"
      }));

    const filtered = allChronological.filter((item) => {
      if (state.chartSectionFilter !== "all" && item.section !== state.chartSectionFilter) return false;
      if (state.chartKeyFilter !== "all" && item.keyId !== state.chartKeyFilter) return false;
      if (state.chartLevelFilter !== "all" && String(item.level) !== state.chartLevelFilter) return false;
      return true;
    });

    const metric = state.chartMetric || "totalScore";
    const metricMeta = {
      totalScore: { label: "Score", unit: " pts", fmt: (v) => `${Math.round(v).toLocaleString()} pts`, axisFmt: (v) => Math.round(v).toLocaleString(), minFloor: 0 },
      noteAccuracyPct: { label: "Accuracy", unit: "%", fmt: (v) => `${Math.round(v)}%`, axisFmt: (v) => `${Math.round(v)}%`, minFloor: 0, fixedMax: 100 },
      bpm: { label: "Tempo", unit: " BPM", fmt: (v) => `${Math.round(v)} BPM`, axisFmt: (v) => `${Math.round(v)}`, minFloor: 0 }
    }[metric] || { label: "Score", unit: " pts", fmt: (v) => `${Math.round(v)}`, axisFmt: (v) => `${Math.round(v)}`, minFloor: 0 };

    if (!filtered.length) {
      const hasAny = allChronological.length > 0;
      els.chartSummaryStats.innerHTML = `<span>Attempts: <strong>0</strong></span>`;
      els.chartReadout.textContent = "";
      els.scoreChartContainer.innerHTML = `
        <div class="chart-empty">
          ${hasAny
            ? "No attempts match this key/level filter yet."
            : "Complete your first sight-reading piece to plot your score history across every attempt."}
        </div>
      `;
      return;
    }

    const values = filtered.map((d) => Number(d[metric]) || 0);
    const bestVal = Math.max(...values);
    const avgVal = values.reduce((s, v) => s + v, 0) / values.length;
    const latestVal = values[values.length - 1];
    const firstVal = values[0];
    const delta = values.length > 1 ? latestVal - firstVal : null;
    const deltaText = delta === null
      ? ""
      : ` (${delta >= 0 ? "+" : ""}${Math.round(delta).toLocaleString()}${metricMeta.unit} vs #1)`;

    els.chartSummaryStats.innerHTML = `
      <span>Attempts: <strong>${filtered.length}</strong></span>
      <span>Best: <strong>${metricMeta.fmt(bestVal)}</strong></span>
      <span>Avg: <strong>${metricMeta.fmt(avgVal)}</strong></span>
      <span>Latest: <strong>${metricMeta.fmt(latestVal)}</strong>${deltaText}</span>
    `;

    const describePoint = (d) => (
      `Attempt #${d.attemptNum} · ${sectionDisplayName(d.section)} · Lv.${d.level} · ${d.keyName} · ${d.totalScore.toLocaleString()} pts (${d.grade}) · ${d.noteAccuracyPct}% · ${d.bpm} BPM${d.completedAt ? ` · ${formatShortDate(d.completedAt)}` : ""}`
    );
    els.chartReadout.textContent = describePoint(filtered[filtered.length - 1]);

    // Build responsive SVG line + area chart
    const W = 760;
    const H = 225;
    const padL = 56;
    const padR = 18;
    const padT = 18;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const rawMax = metricMeta.fixedMax || Math.max(bestVal * 1.12, 100);
    // Nice rounded ceiling
    const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(rawMax, 1))));
    const niceStep = magnitude / 2;
    const yMax = metricMeta.fixedMax || Math.ceil(rawMax / niceStep) * niceStep;
    const yMin = 0;

    const xFor = (i) => (
      filtered.length === 1
        ? padL + (plotW / 2)
        : padL + (i / (filtered.length - 1)) * plotW
    );
    const yFor = (val) => padT + plotH - ((clamp(val, yMin, yMax) - yMin) / Math.max(yMax - yMin, 1)) * plotH;

    const coords = filtered.map((d, i) => ({
      d,
      i,
      x: xFor(i),
      y: yFor(Number(d[metric]) || 0)
    }));

    const linePath = coords.map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const areaPath = coords.length > 1
      ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : "";

    const gridTicks = 4;
    const gridLinesSvg = [];
    for (let t = 0; t <= gridTicks; t += 1) {
      const v = yMin + ((yMax - yMin) * (t / gridTicks));
      const y = yFor(v);
      gridLinesSvg.push(`
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#64748b">${metricMeta.axisFmt(v)}</text>
      `);
    }

    // X-axis labels (up to 8 evenly spaced ticks)
    const xTicksSvg = [];
    const maxXTicks = Math.min(filtered.length, 8);
    const xIndices = new Set();
    if (maxXTicks === 1) {
      xIndices.add(0);
    } else {
      for (let k = 0; k < maxXTicks; k += 1) {
        xIndices.add(Math.round((k / (maxXTicks - 1)) * (filtered.length - 1)));
      }
    }
    xIndices.forEach((idx) => {
      const p = coords[idx];
      xTicksSvg.push(`
        <text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#64748b">#${p.d.attemptNum}</text>
      `);
    });

    const bestY = yFor(bestVal);
    const dotRadius = filtered.length > 60 ? 3 : filtered.length > 25 ? 4 : 5;
    const pointsSvg = coords.map((p, idx) => {
      const color = GRADE_COLORS[p.d.grade] || "#0f766e";
      return `
        <circle class="chart-point" data-idx="${idx}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${dotRadius}" fill="${color}" stroke="#ffffff" stroke-width="1.5">
          <title>${describePoint(p.d)}</title>
        </circle>
      `;
    }).join("");

    els.scoreChartContainer.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Historical ${metricMeta.label} chart">
        <defs>
          <linearGradient id="scoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0f766e" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#0f766e" stop-opacity="0.01"/>
          </linearGradient>
        </defs>
        ${gridLinesSvg.join("")}
        <line x1="${padL}" y1="${bestY.toFixed(1)}" x2="${W - padR}" y2="${bestY.toFixed(1)}" stroke="#d97706" stroke-width="1" stroke-dasharray="4 4" opacity="0.7"/>
        ${areaPath ? `<path d="${areaPath}" fill="url(#scoreAreaGrad)"/>` : ""}
        ${coords.length > 1 ? `<path d="${linePath}" fill="none" stroke="#0f766e" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"/>` : ""}
        ${xTicksSvg.join("")}
        ${pointsSvg}
      </svg>
    `;

    els.scoreChartContainer.querySelectorAll(".chart-point").forEach((circle) => {
      const show = () => {
        const idx = Number(circle.getAttribute("data-idx"));
        if (coords[idx]) els.chartReadout.textContent = describePoint(coords[idx].d);
      };
      circle.addEventListener("mouseenter", show);
      circle.addEventListener("click", show);
    });
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function renderKeyStats() {
    if (!els.keyStatsGrid) return;
    const keyStats = state.profile.keys || {};
    const allKeyEntries = Object.entries(Engine.KEY_SPECS);
    const tab = state.keyStatsTab || "played";

    let entries;
    if (tab === "played") {
      entries = allKeyEntries
        .filter(([id]) => Boolean(keyStats[id]?.plays))
        .sort((a, b) => (keyStats[b[0]]?.bestScore || 0) - (keyStats[a[0]]?.bestScore || 0));
    } else {
      entries = allKeyEntries.filter(([, spec]) => spec.mode === tab);
    }

    if (!entries.length) {
      els.keyStatsGrid.innerHTML = `
        <div class="chart-empty" style="grid-column:1/-1;padding:1.25rem">
          No starting keys recorded yet. Complete a piece or switch to Major/Minor tabs to view all keys.
        </div>
      `;
      return;
    }

    els.keyStatsGrid.innerHTML = "";
    entries.forEach(([keyId, spec]) => {
      const s = keyStats[keyId];
      const isFiltered = state.chartKeyFilter === keyId;
      const tile = document.createElement("div");
      tile.className = `key-tile${s ? "" : " unplayed"}${isFiltered ? " active-filter" : ""}`;
      tile.setAttribute("role", "button");
      tile.tabIndex = 0;
      const avgAcc = s && s.plays ? Math.round((s.totalAccuracySum || 0) / s.plays) : null;

      tile.innerHTML = `
        <div class="key-tile-top">
          <span class="key-tile-name">${spec.name}</span>
          <span class="key-sig-badge">${keySignatureBadgeText(spec.fifths)}</span>
        </div>
        ${s ? `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem">
            <span class="key-tile-score">${s.bestScore.toLocaleString()} <span style="font-size:0.72rem;font-weight:600;color:var(--muted)">best</span></span>
            <span class="grade-chip grade-${s.bestGrade}">${s.bestGrade}</span>
          </div>
          <div class="key-tile-meta">
            <span>Last: ${s.lastScore.toLocaleString()}</span>
            <span>${avgAcc !== null ? `${avgAcc}%` : "—"} · ${s.plays} ${s.plays === 1 ? "run" : "runs"}</span>
          </div>
        ` : `
          <div class="key-tile-meta" style="margin:0.35rem 0">Not played yet</div>
        `}
        <div class="key-tile-actions">
          <span style="color:var(--muted)">${isFiltered ? "Filtering chart ✓" : "Filter chart"}</span>
          <span class="key-practice-link" data-practice-key="${keyId}">Practice →</span>
        </div>
      `;

      const toggleFilter = () => {
        state.chartKeyFilter = state.chartKeyFilter === keyId ? "all" : keyId;
        if (els.chartKeyFilter) els.chartKeyFilter.value = state.chartKeyFilter;
        renderScoreChart();
        renderKeyStats();
      };

      tile.addEventListener("click", (event) => {
        const practiceBtn = event.target.closest("[data-practice-key]");
        if (practiceBtn) {
          event.stopPropagation();
          state.settings.keyId = keyId;
          saveSettings(state.settings);
          syncSettingsUI();
          const lvl = state.profile.recommendedLevel || 1;
          startNewPiece(lvl);
          return;
        }
        toggleFilter();
      });
      tile.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggleFilter();
        }
      });

      els.keyStatsGrid.append(tile);
    });
  }

  function renderHistory() {
    const history = state.profile.history || [];
    if (!history.length) {
      els.historySection.hidden = true;
      return;
    }
    els.historySection.hidden = false;
    const total = history.length;
    const visible = state.showAllHistory ? history : history.slice(0, 15);
    els.historyCount.textContent = state.showAllHistory
      ? `All ${total} attempts`
      : `Showing ${visible.length} of ${total} attempts`;
    if (els.toggleAllHistory) {
      els.toggleAllHistory.hidden = total <= 15;
      els.toggleAllHistory.textContent = state.showAllHistory ? "Show latest 15" : `Show all (${total})`;
    }
    els.historyBody.innerHTML = visible.map((item, idx) => {
      const attemptNum = total - idx;
      const keyLabel = item.keyName || (item.keyId && Engine.KEY_SPECS[item.keyId]?.name) || "—";
      const secLabel = sectionDisplayName(item.section);
      return `
        <tr>
          <td style="color:var(--muted)">#${attemptNum}</td>
          <td><span class="tag">${secLabel}</span></td>
          <td><strong>Lv. ${item.level}</strong></td>
          <td>${keyLabel}</td>
          <td>${item.title}</td>
          <td><span class="grade-chip grade-${item.grade}">${item.grade}</span></td>
          <td><strong>${item.totalScore.toLocaleString()}</strong></td>
          <td>${item.noteAccuracyPct}%</td>
          <td>${item.cleanMeasures}/${item.totalMeasures}</td>
          <td>${item.bpm} BPM</td>
        </tr>
      `;
    }).join("");
  }

  function showLobby() {
    stopTimer();
    els.resultsModal.hidden = true;
    document.body.classList.remove("player-active");
    els.playerView.hidden = true;
    els.lobbyView.hidden = false;
    renderProfileBanner();
    renderLevelGrid();
    renderScoreChart();
    renderKeyStats();
    renderHistory();
  }

  function showPlayer() {
    els.resultsModal.hidden = true;
    els.lobbyView.hidden = true;
    els.playerView.hidden = false;
    document.body.classList.add("player-active");
    if (!history.state || history.state.view !== "player") {
      try {
        history.pushState({ view: "player" }, "");
      } catch {
        // Ignore history restrictions on file:// origins
      }
    }
  }

  // ============================================================================
  // SCORE PREPARATION & PAGINATION
  // ============================================================================
  function indexScoreTargets(score) {
    const flatTargets = [];
    const playableIndices = [];
    let globalIdx = 0;

    score.measures.forEach((measure, measureIndex) => {
      measure.targets.forEach((target) => {
        target._globalIndex = globalIdx;
        target._measureIndex = measureIndex;
        delete target.missed;
        delete target.corrected;
        if (Array.isArray(target.playedMidi)) target.playedMidi.length = 0;

        flatTargets.push({ target, measureIndex, globalIndex: globalIdx });
        if (Renderer.requiredTargetNotes(target).length > 0) {
          playableIndices.push(globalIdx);
        }
        globalIdx += 1;
      });
    });

    return { flatTargets, playableIndices };
  }

  function resetRunState() {
    stopTimer();
    state.startedAt = null;
    state.elapsedMs = 0;
    state.completed = false;
    state.points = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.cleanTargets = 0;
    state.completedTargets = 0;
    state.mistakes = 0;
    state.heldMidi.clear();

    if (state.activeScore) {
      const indexed = indexScoreTargets(state.activeScore);
      state.flatTargets = indexed.flatTargets;
      state.playableIndices = indexed.playableIndices;
      state.currentGlobalIndex = indexed.playableIndices[0] ?? -1;
      state.currentPageIndex = 0;
      state.totalPages = Math.max(1, Math.ceil(state.activeScore.measureCount / MEASURES_PER_PAGE));
    }

    updateHud();
  }

  function startNewPiece(level, sectionOverride) {
    const sec = sectionOverride || activeSection();
    const score = Engine.generateSightreadingScore({
      section: sec,
      level,
      measureCount: state.settings.measureCount,
      keyId: state.settings.keyId,
      handMode: state.settings.handMode
    });

    state.activeScore = score;
    resetRunState();
    showPlayer();

    els.pieceTitle.textContent = score.title;
    setFeedback("Play the highlighted note");
    renderCurrentPage();
    updateHud();
  }

  function retryCurrentPiece() {
    if (!state.activeScore) return;
    els.resultsModal.hidden = true;
    resetRunState();
    showPlayer();
    setFeedback("Ready — play the highlighted note");
    renderCurrentPage();
    updateHud();
  }

  function pageForMeasure(measureIndex) {
    return Math.floor(measureIndex / MEASURES_PER_PAGE);
  }

  function renderCurrentPage() {
    const score = state.activeScore;
    if (!score) return;

    const startMeasure = state.currentPageIndex * MEASURES_PER_PAGE;
    const pageMeasures = score.measures.slice(startMeasure, startMeasure + MEASURES_PER_PAGE);
    const prevPageLastMeasure = startMeasure > 0 ? score.measures[startMeasure - 1] : null;

    state.renderedTargetNotes = Renderer.drawScorePage(els.score, pageMeasures, {
      staffMode: score.staffMode,
      measuresPerSystem: MEASURES_PER_SYSTEM,
      systemCount: Math.max(1, Math.ceil(pageMeasures.length / MEASURES_PER_SYSTEM)),
      currentGlobalIndex: state.currentGlobalIndex,
      showLabels: state.settings.showLabels,
      showChords: state.settings.showChords,
      prevPageLastMeasure,
      fitViewport: true
    });

    updateNextSystemPreview();
  }

  function updateNextSystemPreview() {
    const existing = els.score.querySelector(".next-system-preview");
    const score = state.activeScore;
    if (!score || state.currentPageIndex + 1 >= state.totalPages || state.currentGlobalIndex < 0) {
      existing?.remove();
      return;
    }

    const curEntry = state.flatTargets[state.currentGlobalIndex];
    if (!curEntry) {
      existing?.remove();
      return;
    }

    const pageStartMeasure = state.currentPageIndex * MEASURES_PER_PAGE;
    const measureInPage = curEntry.measureIndex - pageStartMeasure;
    const finalSystemStartMeasure = (SYSTEMS_PER_PAGE - 1) * MEASURES_PER_SYSTEM;

    if (measureInPage < finalSystemStartMeasure) {
      existing?.remove();
      return;
    }

    if (existing) return;

    const nextPageStart = (state.currentPageIndex + 1) * MEASURES_PER_PAGE;
    const previewMeasures = score.measures.slice(nextPageStart, nextPageStart + MEASURES_PER_SYSTEM);
    if (!previewMeasures.length) return;

    const mainSvg = els.score.querySelector(":scope > svg");
    const vbParts = (mainSvg?.getAttribute("viewBox") || "").split(/\s+/).map(Number);
    const mainLogicalWidth = Number.isFinite(vbParts[2]) && vbParts[2] > 0 ? vbParts[2] : 900;
    const mainLogicalHeight = Number.isFinite(vbParts[3]) && vbParts[3] > 0 ? vbParts[3] : 1000;
    const previewHeight = score.staffMode === "grand" ? 260 : 155;
    const preview = document.createElement("div");
    preview.className = "next-system-preview";
    preview.style.height = `${Math.min(40, (previewHeight / mainLogicalHeight) * 100)}%`;
    preview.setAttribute("aria-label", "Preview of the first system on the next page");
    els.score.append(preview);

    Renderer.drawScorePage(preview, previewMeasures, {
      staffMode: score.staffMode,
      measuresPerSystem: MEASURES_PER_SYSTEM,
      systemCount: 1,
      logicalWidth: mainLogicalWidth,
      height: previewHeight,
      fitViewport: true,
      currentGlobalIndex: -1,
      showLabels: state.settings.showLabels,
      showChords: state.settings.showChords,
      prevPageLastMeasure: score.measures[nextPageStart - 1] || null
    });
  }

  // ============================================================================
  // LIVE TIMER & HUD
  // ============================================================================
  function startTimer() {
    if (state.startedAt !== null || state.completed) return;
    state.startedAt = performance.now();
    state.timerId = window.setInterval(updateTimerDisplay, 100);
    updateTimerDisplay();
  }

  function stopTimer() {
    if (state.timerId !== null) {
      window.clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function updateTimerDisplay() {
    const elapsed = state.startedAt === null ? state.elapsedMs : performance.now() - state.startedAt;
    els.hudTimer.textContent = formatDuration(elapsed);
  }

  function updateHud() {
    const score = state.activeScore;
    if (!score) return;

    const curEntry = state.currentGlobalIndex >= 0 ? state.flatTargets[state.currentGlobalIndex] : null;
    const activeMeasureIdx = curEntry ? curEntry.measureIndex : score.measureCount - 1;
    const activeMeasure = score.measures[activeMeasureIdx] || score.measures[0];

    els.playerKicker.textContent = `Level ${score.level} · ${activeMeasure.keyName} · ${activeMeasure.timeSignature} · Page ${state.currentPageIndex + 1} of ${state.totalPages}`;
    els.hudScore.textContent = Math.round(state.points).toLocaleString();

    const mult = Engine.streakMultiplier(state.streak);
    els.hudStreak.textContent = `${state.streak} · x${mult.toFixed(mult % 1 === 0 ? 1 : 2)}`;
    els.hudStreakWrap.classList.toggle("streak-hot", state.streak >= 7);

    const accPct = state.completedTargets > 0
      ? Math.round((state.cleanTargets / state.completedTargets) * 100)
      : null;
    els.hudAccuracy.textContent = accPct === null ? "—" : `${accPct}%`;
    els.hudProgress.textContent = `Bar ${Math.min(activeMeasureIdx + 1, score.measureCount)} / ${score.measureCount}`;
    updateTimerDisplay();
  }

  // ============================================================================
  // NOTE MATCHING & SCORING LOGIC
  // ============================================================================
  function nextPlayableGlobalIndex(afterGlobalIndex) {
    for (let i = afterGlobalIndex + 1; i < state.flatTargets.length; i += 1) {
      if (Renderer.requiredTargetNotes(state.flatTargets[i].target).length > 0) {
        return i;
      }
    }
    return -1;
  }

  function countCleanMeasures() {
    if (!state.activeScore) return 0;
    return state.activeScore.measures.filter(
      (m) => !m.targets.some((t) => t.missed)
    ).length;
  }

  function completePiece() {
    if (state.completed || !state.activeScore) return;
    state.completed = true;
    state.elapsedMs = state.startedAt !== null ? performance.now() - state.startedAt : 0;
    stopTimer();

    const score = state.activeScore;
    const cleanMeasures = countCleanMeasures();
    const summary = Engine.computeFinalRunSummary({
      level: score.level,
      basePoints: state.points,
      cleanMeasures,
      totalMeasures: score.measureCount,
      cleanTargets: state.cleanTargets,
      totalTargets: state.playableIndices.length,
      mistakes: state.mistakes,
      bestStreak: state.bestStreak,
      elapsedMs: state.elapsedMs,
      totalQuarterNoteBeats: score.totalQuarterNoteBeats,
      currentRating: state.profile.rating
    });

    // Persist into profile (scoped per section + level)
    const runSection = score.section === "patterns" ? "patterns" : "pieces";
    const lvlKey = levelStatsKey(runSection, score.level);
    const prevLvl = getLevelStats(runSection, score.level) || {
      plays: 0,
      bestScore: 0,
      bestGrade: "D",
      bestStars: 0,
      bestAccuracy: 0
    };
    const isNewBest = summary.totalScore > prevLvl.bestScore;
    const bestGrade = (GRADE_ORDER[summary.grade] ?? 0) >= (GRADE_ORDER[prevLvl.bestGrade] ?? 0)
      ? summary.grade
      : prevLvl.bestGrade;

    state.profile.levels[lvlKey] = {
      plays: prevLvl.plays + 1,
      bestScore: Math.max(prevLvl.bestScore, summary.totalScore),
      bestGrade,
      bestStars: Math.max(prevLvl.bestStars, summary.stars),
      bestAccuracy: Math.max(prevLvl.bestAccuracy, summary.noteAccuracyPct)
    };

    // Track score for each starting key individually
    const startKeyId = score.initialKeyId || score.measures[0]?.keyId || "C";
    const startKeyName = Engine.KEY_SPECS[startKeyId]?.name || startKeyId;
    if (!state.profile.keys || typeof state.profile.keys !== "object") state.profile.keys = {};
    const prevKey = state.profile.keys[startKeyId] || {
      plays: 0,
      bestScore: 0,
      lastScore: 0,
      totalScoreSum: 0,
      bestGrade: "D",
      bestStars: 0,
      bestAccuracy: 0,
      totalAccuracySum: 0,
      lastPlayedAt: null
    };
    const isNewKeyBest = summary.totalScore > prevKey.bestScore;
    const keyBestGrade = (GRADE_ORDER[summary.grade] ?? 0) >= (GRADE_ORDER[prevKey.bestGrade] ?? 0)
      ? summary.grade
      : prevKey.bestGrade;

    state.profile.keys[startKeyId] = {
      plays: prevKey.plays + 1,
      bestScore: Math.max(prevKey.bestScore, summary.totalScore),
      lastScore: summary.totalScore,
      totalScoreSum: (prevKey.totalScoreSum || 0) + summary.totalScore,
      bestGrade: keyBestGrade,
      bestStars: Math.max(prevKey.bestStars, summary.stars),
      bestAccuracy: Math.max(prevKey.bestAccuracy, summary.noteAccuracyPct),
      totalAccuracySum: (prevKey.totalAccuracySum || 0) + summary.noteAccuracyPct,
      lastPlayedAt: new Date().toISOString()
    };

    state.profile.rating = summary.newRating;
    state.profile.xp += summary.xpGained;
    state.profile.piecesCompleted += 1;
    state.profile.totalAccuracySum += summary.noteAccuracyPct;
    state.profile.bestStreak = Math.max(state.profile.bestStreak, summary.bestStreak);
    if (!state.profile.highestGrade || (GRADE_ORDER[summary.grade] > GRADE_ORDER[state.profile.highestGrade])) {
      state.profile.highestGrade = summary.grade;
    }

    if (summary.recommendLevelUp && score.level >= state.profile.recommendedLevel) {
      state.profile.recommendedLevel = Math.min(Engine.DIFFICULTY_LEVELS.length, score.level + 1);
    }

    state.profile.history.unshift({
      section: runSection,
      level: score.level,
      keyId: startKeyId,
      keyName: startKeyName,
      title: score.title,
      grade: summary.grade,
      totalScore: summary.totalScore,
      noteAccuracyPct: summary.noteAccuracyPct,
      cleanMeasures: summary.cleanMeasures,
      totalMeasures: summary.totalMeasures,
      bpm: summary.bpm,
      completedAt: new Date().toISOString()
    });
    // Retain up to 1000 historical attempts for the score history graph
    if (state.profile.history.length > 1000) {
      state.profile.history = state.profile.history.slice(0, 1000);
    }
    saveProfile(state.profile);

    updateHud();
    showResultsModal(summary, isNewBest, isNewKeyBest, startKeyName, runSection, score.levelDef?.name);
  }

  function showResultsModal(summary, isNewBest, isNewKeyBest, startKeyName, runSection, customLevelName) {
    const secLabel = sectionDisplayName(runSection);
    const levelName = customLevelName || summary.levelName;
    els.resGrade.textContent = summary.grade;
    els.resGrade.className = `big-grade grade-${summary.grade}`;
    els.resultsTitle.textContent = `${summary.gradeLabel}! ${starsText(summary.stars)}`;
    els.resSubtitle.textContent = `${secLabel} · Level ${summary.level} — ${levelName} · ${startKeyName} · Rank: ${summary.newRank}`;
    els.resScore.textContent = summary.totalScore.toLocaleString();
    els.resNewBest.hidden = !isNewBest;
    if (els.resKeyBest) {
      els.resKeyBest.hidden = !isNewKeyBest;
      els.resKeyBest.textContent = `New ${startKeyName} Best`;
    }

    const deltaSign = summary.ratingDelta >= 0 ? "+" : "";
    els.resRatingDelta.textContent = `${deltaSign}${summary.ratingDelta} Rating (+${summary.xpGained} XP)`;
    els.resRatingDelta.classList.toggle("negative", summary.ratingDelta < 0);

    els.resNoteAcc.textContent = `${summary.noteAccuracyPct}%`;
    els.resCleanBars.textContent = `${summary.cleanMeasures} / ${summary.totalMeasures}`;
    els.resBestStreak.textContent = String(summary.bestStreak);
    els.resBpm.textContent = `${summary.bpm} BPM`;
    els.resTime.textContent = formatDuration(summary.elapsedMs);
    els.resMistakes.textContent = String(summary.mistakes);

    els.resBreakdown.innerHTML = `
      <span>Notes &amp; Streak: <strong>+${summary.basePoints.toLocaleString()}</strong></span>
      <span>Clean Bars: <strong>+${summary.cleanMeasureBonus.toLocaleString()}</strong></span>
      <span>Flow Bonus: <strong>+${summary.flowBonus.toLocaleString()}</strong></span>
    `;

    const levelsList = Engine.levelsForSection ? Engine.levelsForSection(runSection) : Engine.DIFFICULTY_LEVELS;
    const hasNextLevel = summary.level < levelsList.length;
    els.resLevelUp.hidden = !hasNextLevel;
    if (hasNextLevel) {
      els.resLevelUp.textContent = `Level ${summary.level + 1}: ${levelsList[summary.level].name} →`;
      els.resLevelUp.className = summary.recommendLevelUp ? "btn" : "btn secondary";
      els.resNextPiece.className = summary.recommendLevelUp ? "btn secondary" : "btn";
    } else {
      els.resNextPiece.className = "btn";
    }

    els.resultsModal.hidden = false;
  }

  function handlePlayedNote(midi) {
    if (!state.activeScore || state.completed || state.currentGlobalIndex < 0) return;

    const curEntry = state.flatTargets[state.currentGlobalIndex];
    if (!curEntry) return;
    const target = curEntry.target;

    startTimer();
    playSynthNotes([midi]);

    const expectedNotes = Renderer.requiredTargetNotes(target);
    const expectedMidi = expectedNotes.map((n) => n.midi);
    const isExpected = expectedMidi.includes(midi);

    if (!isExpected) {
      state.mistakes += 1;
      state.streak = 0;
      target.missed = true;
      setFeedback(`Heard ${midiToName(midi)}`, "bad");
      Renderer.refreshRenderedTargetStyle(
        state.renderedTargetNotes,
        state.currentGlobalIndex,
        target,
        state.currentGlobalIndex
      );
      updateHud();
      return;
    }

    const isComplete = expectedMidi.every((m) => state.heldMidi.has(m));
    if (!isComplete) {
      const remaining = expectedMidi.filter((m) => !state.heldMidi.has(m)).length;
      setFeedback(`${remaining} ${remaining === 1 ? "note" : "notes"} left`, "info");
      return;
    }

    // Target completed!
    const prevGlobalIdx = state.currentGlobalIndex;
    const prevMeasureIdx = curEntry.measureIndex;
    const levelMult = state.activeScore.levelDef.scoreMultiplier;
    const chordBonus = Math.max(1, expectedMidi.length * 0.45 + 0.55);
    let earnedPts;

    state.completedTargets += 1;
    if (target.missed) {
      target.corrected = true;
      earnedPts = Math.round(6 * levelMult);
      setFeedback(`Corrected (+${earnedPts})`, "good");
    } else {
      state.cleanTargets += 1;
      state.streak += 1;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      const mult = Engine.streakMultiplier(state.streak);
      earnedPts = Math.round(20 * chordBonus * levelMult * mult);
      setFeedback(state.streak >= 7 ? `Streak ${state.streak}! (+${earnedPts})` : `Correct (+${earnedPts})`, "good");
    }
    state.points += earnedPts;

    // Advance to next playable target
    state.currentGlobalIndex = nextPlayableGlobalIndex(prevGlobalIdx);

    if (state.currentGlobalIndex < 0) {
      Renderer.refreshRenderedTargetStyle(
        state.renderedTargetNotes,
        prevGlobalIdx,
        target,
        Infinity
      );
      completePiece();
      return;
    }

    const nextEntry = state.flatTargets[state.currentGlobalIndex];
    const nextMeasure = state.activeScore.measures[nextEntry.measureIndex];
    const prevMeasure = state.activeScore.measures[prevMeasureIdx];

    // Alert subtly on mid-piece key modulation!
    if (nextEntry.measureIndex !== prevMeasureIdx && nextMeasure.keyId !== prevMeasure.keyId) {
      setFeedback(`Key change → ${nextMeasure.keyName}`, "info");
    }

    const targetPage = pageForMeasure(nextEntry.measureIndex);
    if (targetPage !== state.currentPageIndex) {
      state.currentPageIndex = targetPage;
      renderCurrentPage();
    } else {
      Renderer.refreshRenderedTargetStyle(
        state.renderedTargetNotes,
        prevGlobalIdx,
        target,
        state.currentGlobalIndex
      );
      Renderer.refreshRenderedTargetStyle(
        state.renderedTargetNotes,
        state.currentGlobalIndex,
        nextEntry.target,
        state.currentGlobalIndex
      );
      updateNextSystemPreview();
    }

    updateHud();
  }

  // ============================================================================
  // WEB MIDI + COMPUTER KEYS
  // ============================================================================
  const attachedMidiInputs = new Map();
  let selectedMidiInputId = "";
  let midiSyncInProgress = false;
  let midiSyncQueued = false;
  let midiStateChangeTimer = null;

  function onMidiMessage(event) {
    const data = event.data;
    if (!data || data.length < 2) return;
    const status = data[0];
    if (status >= 0xf0) return; // Ignore system real-time / clock / active sensing
    const command = status & 0xf0;
    const note = data[1];
    const velocity = data.length > 2 ? data[2] : 0;
    if (command === 0x90 && velocity > 0) {
      state.heldMidi.add(note);
      handlePlayedNote(note);
    } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
      state.heldMidi.delete(note);
    }
  }

  function isMidiPortConnected(input) {
    return Boolean(input && input.state === "connected");
  }

  function isMidiPortOpen(input) {
    return isMidiPortConnected(input) && input.connection === "open";
  }

  function hasMidiConnection() {
    if (!attachedMidiInputs.size) return false;
    for (const input of attachedMidiInputs.values()) {
      if (isMidiPortOpen(input)) return true;
    }
    return false;
  }

  function detachMidiInput(inputId) {
    const input = attachedMidiInputs.get(inputId);
    if (!input) return;
    try {
      input.removeEventListener("midimessage", onMidiMessage);
    } catch {
      input.onmidimessage = null;
    }
    attachedMidiInputs.delete(inputId);
  }

  function detachAllMidiInputs() {
    for (const inputId of [...attachedMidiInputs.keys()]) {
      detachMidiInput(inputId);
    }
    state.midiInput = null;
    state.heldMidi.clear();
  }

  async function attachMidiInput(input) {
    if (!isMidiPortConnected(input)) return false;
    const existing = attachedMidiInputs.get(input.id);
    if (existing && existing !== input) {
      detachMidiInput(input.id);
    }

    if (!attachedMidiInputs.has(input.id)) {
      try {
        input.removeEventListener("midimessage", onMidiMessage);
        input.addEventListener("midimessage", onMidiMessage);
      } catch {
        input.onmidimessage = onMidiMessage;
      }
      attachedMidiInputs.set(input.id, input);
    }

    if (input.connection !== "open" && typeof input.open === "function") {
      try {
        await input.open();
      } catch {
        // Port may still be initializing; periodic sync or onstatechange will retry.
      }
    }

    return isMidiPortOpen(input);
  }

  function renderMidiInputsDropdown(connectedInputs) {
    if (selectedMidiInputId && !connectedInputs.some((i) => i.id === selectedMidiInputId)) {
      selectedMidiInputId = "";
    }

    els.midiInputs.innerHTML = "";
    if (!connectedInputs.length) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "No MIDI inputs";
      els.midiInputs.append(opt);
      return;
    }

    if (connectedInputs.length > 1) {
      const allOpt = document.createElement("option");
      allOpt.value = "";
      allOpt.textContent = `All MIDI inputs (${connectedInputs.length})`;
      els.midiInputs.append(allOpt);
    }

    connectedInputs.forEach((input) => {
      const opt = document.createElement("option");
      opt.value = input.id;
      opt.textContent = input.name || `MIDI input ${input.id}`;
      els.midiInputs.append(opt);
    });

    els.midiInputs.value = connectedInputs.length === 1 ? connectedInputs[0].id : selectedMidiInputId;
  }

  function updateMidiStatusUi(desiredCount) {
    const openInputs = [...attachedMidiInputs.values()].filter(isMidiPortOpen);
    state.midiInput = openInputs[0] || null;

    if (openInputs.length > 0) {
      els.midiStatus.textContent = openInputs.length > 1
        ? `MIDI connected (${openInputs.length})`
        : "MIDI connected";
      els.midiStatus.classList.add("connected");
      els.connectMidi.textContent = "Reconnect MIDI";
    } else if (desiredCount > 0) {
      els.midiStatus.textContent = "MIDI opening…";
      els.midiStatus.classList.remove("connected");
      els.connectMidi.textContent = "Reconnect MIDI";
    } else {
      els.midiStatus.textContent = "MIDI disconnected";
      els.midiStatus.classList.remove("connected");
      els.connectMidi.textContent = "Connect MIDI";
    }
  }

  async function syncMidiConnections() {
    if (!state.midiAccess) return;
    if (midiSyncInProgress) {
      midiSyncQueued = true;
      return;
    }

    midiSyncInProgress = true;
    try {
      const connectedInputs = Array.from(state.midiAccess.inputs.values()).filter(isMidiPortConnected);
      renderMidiInputsDropdown(connectedInputs);

      const desiredInputs = selectedMidiInputId
        ? connectedInputs.filter((i) => i.id === selectedMidiInputId)
        : connectedInputs;
      const desiredIds = new Set(desiredInputs.map((i) => i.id));

      for (const [inputId, input] of [...attachedMidiInputs.entries()]) {
        if (!desiredIds.has(inputId) || !isMidiPortConnected(input)) {
          detachMidiInput(inputId);
          state.heldMidi.clear();
        }
      }

      await Promise.all(desiredInputs.map((input) => attachMidiInput(input)));
      updateMidiStatusUi(desiredInputs.length);
    } finally {
      midiSyncInProgress = false;
      if (midiSyncQueued) {
        midiSyncQueued = false;
        syncMidiConnections();
      }
    }
  }

  function scheduleMidiSync() {
    if (midiStateChangeTimer !== null) window.clearTimeout(midiStateChangeTimer);
    midiStateChangeTimer = window.setTimeout(() => {
      midiStateChangeTimer = null;
      syncMidiConnections();
    }, 80);
  }

  function handleMidiStateChange(event) {
    const port = event?.port;
    // Ignore benign self-triggered open completion on an already-attached open port.
    if (port && port.type === "input" && attachedMidiInputs.get(port.id) === port && isMidiPortOpen(port)) {
      updateMidiStatusUi(attachedMidiInputs.size);
      return;
    }
    scheduleMidiSync();
  }

  function selectMidiInput() {
    if (!state.midiAccess) return;
    selectedMidiInputId = els.midiInputs.value || "";
    state.heldMidi.clear();
    syncMidiConnections();
  }

  async function connectMidi(force = false) {
    if (state.midiConnectPending) return;
    if (!force && hasMidiConnection()) return;
    if (!navigator.requestMIDIAccess) {
      els.midiStatus.textContent = "Web MIDI unsupported";
      return;
    }

    // Reuse existing MIDIAccess during automatic retries to avoid racing port open handles.
    if (!force && state.midiAccess) {
      await syncMidiConnections();
      return;
    }

    state.midiConnectPending = true;
    try {
      if (force) {
        if (state.midiAccess) state.midiAccess.onstatechange = null;
        detachAllMidiInputs();
        state.midiAccess = null;
      }
      state.midiAccess = await navigator.requestMIDIAccess();
      state.midiAccess.onstatechange = handleMidiStateChange;
      await syncMidiConnections();
    } catch {
      els.midiStatus.textContent = "MIDI blocked";
      els.midiStatus.classList.remove("connected");
    } finally {
      state.midiConnectPending = false;
    }
  }

  function toggleDemoMode() {
    state.demoMode = !state.demoMode;
    els.keyboardHint.hidden = !state.demoMode;
    els.demoModeBtn.textContent = state.demoMode ? "Disable computer keys" : "Use computer keys";
    els.demoModeBtn.classList.toggle("active-toggle", state.demoMode);
    if (state.demoMode && !hasMidiConnection() && !state.settings.synthAudio) {
      // Conveniently turn on soft synth audio when practicing with Space bar and no MIDI piano
      state.settings.synthAudio = true;
      saveSettings(state.settings);
      syncSettingsUI();
    }
    setFeedback(state.demoMode ? "Computer keys enabled (Space)" : "Waiting for MIDI input");
  }

  function handleComputerKey(event) {
    if (event.code === "Escape" && !els.playerView.hidden) {
      event.preventDefault();
      showLobby();
      return;
    }
    if (event.repeat || !state.demoMode || els.playerView.hidden || !els.resultsModal.hidden) return;
    if (!state.activeScore || state.completed || state.currentGlobalIndex < 0) return;

    if (event.code === "Space") {
      event.preventDefault();
      const entry = state.flatTargets[state.currentGlobalIndex];
      if (!entry) return;
      const notes = Renderer.requiredTargetNotes(entry.target);
      if (!notes.length) return;
      const midis = notes.map((n) => n.midi);
      // Play full chord sound if synth enabled, then trigger final note while holding all
      if (state.settings.synthAudio && midis.length > 1) {
        playSynthNotes(midis.slice(0, -1));
      }
      midis.forEach((m) => state.heldMidi.add(m));
      handlePlayedNote(midis[midis.length - 1]);
      midis.forEach((m) => state.heldMidi.delete(m));
    } else if (event.code === "KeyX") {
      event.preventDefault();
      const entry = state.flatTargets[state.currentGlobalIndex];
      if (!entry) return;
      const notes = Renderer.requiredTargetNotes(entry.target);
      const wrongMidi = notes.length ? notes[0].midi + 1 : 61;
      handlePlayedNote(wrongMidi);
    }
  }

  // ============================================================================
  // EVENT WIRING
  // ============================================================================
  els.connectMidi.addEventListener("click", () => connectMidi(true));
  els.midiInputs.addEventListener("change", selectMidiInput);

  const onSettingChange = () => {
    state.settings.measureCount = Number(els.optMeasures.value) || 32;
    state.settings.keyId = els.optKey.value;
    state.settings.handMode = els.optHand.value;
    state.settings.showLabels = els.optShowLabels.checked;
    state.settings.showChords = els.optShowChords.checked;
    state.settings.synthAudio = els.optSynthAudio.checked;
    if (els.optDemoMode) state.settings.demoMode = els.optDemoMode.checked;
    saveSettings(state.settings);
    syncSettingsUI();
  };

  if (els.sectionTabs) {
    els.sectionTabs.addEventListener("click", (event) => {
      const btn = event.target.closest(".section-tab[data-section]");
      if (!btn) return;
      state.settings.section = btn.getAttribute("data-section") === "patterns" ? "patterns" : "pieces";
      saveSettings(state.settings);
      syncSettingsUI();
      renderLevelGrid();
    });
  }

  [
    els.optMeasures,
    els.optKey,
    els.optHand,
    els.optShowLabels,
    els.optShowChords,
    els.optSynthAudio,
    els.optDemoMode
  ].filter(Boolean).forEach((el) => el.addEventListener("change", onSettingChange));

  els.resetProgress.addEventListener("click", () => {
    if (!window.confirm("Reset all sight-reading scores, per-key stats, rating, and history?")) return;
    state.profile = defaultProfile();
    state.chartSectionFilter = "all";
    state.chartKeyFilter = "all";
    state.chartLevelFilter = "all";
    state.showAllHistory = false;
    if (els.chartSectionFilter) els.chartSectionFilter.value = "all";
    if (els.chartKeyFilter) els.chartKeyFilter.value = "all";
    if (els.chartLevelFilter) els.chartLevelFilter.value = "all";
    saveProfile(state.profile);
    renderProfileBanner();
    renderLevelGrid();
    renderScoreChart();
    renderKeyStats();
    renderHistory();
  });

  if (els.chartSectionFilter) {
    els.chartSectionFilter.addEventListener("change", () => {
      state.chartSectionFilter = els.chartSectionFilter.value || "all";
      renderScoreChart();
    });
  }

  if (els.chartKeyFilter) {
    els.chartKeyFilter.addEventListener("change", () => {
      state.chartKeyFilter = els.chartKeyFilter.value || "all";
      renderScoreChart();
      renderKeyStats();
    });
  }

  if (els.chartLevelFilter) {
    els.chartLevelFilter.addEventListener("change", () => {
      state.chartLevelFilter = els.chartLevelFilter.value || "all";
      renderScoreChart();
    });
  }

  if (els.chartMetricToggle) {
    els.chartMetricToggle.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-metric]");
      if (!btn) return;
      state.chartMetric = btn.getAttribute("data-metric") || "totalScore";
      els.chartMetricToggle.querySelectorAll("button").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      renderScoreChart();
    });
  }

  if (els.keyTabToggle) {
    els.keyTabToggle.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-tab]");
      if (!btn) return;
      state.keyStatsTab = btn.getAttribute("data-tab") || "played";
      els.keyTabToggle.querySelectorAll("button").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      renderKeyStats();
    });
  }

  if (els.toggleAllHistory) {
    els.toggleAllHistory.addEventListener("click", () => {
      state.showAllHistory = !state.showAllHistory;
      renderHistory();
    });
  }

  els.backToLobby.addEventListener("click", showLobby);
  els.newPieceBtn.addEventListener("click", () => {
    if (state.activeScore) startNewPiece(state.activeScore.level, state.activeScore.section);
  });
  els.retryPieceBtn.addEventListener("click", retryCurrentPiece);
  els.demoModeBtn.addEventListener("click", toggleDemoMode);
  els.synthToggleBtn.addEventListener("click", () => {
    state.settings.synthAudio = !state.settings.synthAudio;
    saveSettings(state.settings);
    syncSettingsUI();
  });

  window.addEventListener("popstate", () => {
    if (!els.playerView.hidden) {
      showLobby();
    }
  });

  els.resNextPiece.addEventListener("click", () => {
    if (state.activeScore) startNewPiece(state.activeScore.level, state.activeScore.section);
  });
  els.resLevelUp.addEventListener("click", () => {
    if (state.activeScore) {
      const levelsList = Engine.levelsForSection
        ? Engine.levelsForSection(state.activeScore.section)
        : Engine.DIFFICULTY_LEVELS;
      const nextLvl = Math.min(levelsList.length, state.activeScore.level + 1);
      startNewPiece(nextLvl, state.activeScore.section);
    }
  });
  els.resRetry.addEventListener("click", retryCurrentPiece);
  els.resBackLobby.addEventListener("click", showLobby);

  document.addEventListener("keydown", handleComputerKey);

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (els.playerView.hidden || !state.activeScore) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(renderCurrentPage, 160);
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && navigator.requestMIDIAccess && !hasMidiConnection()) {
      connectMidi(false);
    }
  });

  window.addEventListener("focus", () => {
    if (navigator.requestMIDIAccess && !hasMidiConnection()) {
      connectMidi(false);
    }
  });

  window.setInterval(() => {
    if (navigator.requestMIDIAccess && !hasMidiConnection() && !state.midiConnectPending) {
      connectMidi(false);
    }
  }, 2000);

  // Initialize VexFlow fonts and boot UI
  populateKeyOptions();
  syncSettingsUI();
  if (navigator.requestMIDIAccess) connectMidi(false);

  const initReady = window.MusicAppNotation?.initializeVexFlow
    ? window.MusicAppNotation.initializeVexFlow()
    : Promise.resolve();

  initReady.then(() => {
    showLobby();
  });
}());
