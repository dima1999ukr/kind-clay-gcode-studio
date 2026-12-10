/**
 * Clay Studio — Main Application Controller
 * Clean state management, 100-step Undo/Redo, 9 Studio Presets, 2D Profile Editor,
 * 12-Texture Library, 3D Sculpt Brush & FFD Cage, Designs Gallery, and G-code/STL/OBJ Export.
 */

import { PRINTERS, getPrinter, buildGcode, buildToolpathOBJ, buildBinarySTLFromGeometry } from "./printers.js";
import { TEXTURE_LIST, renderTextureThumbnail, registerCustomTexture } from "./textures.js";
import { num, generateClayToolpath, parseMeshToRings, parseSVGToContour } from "./engine.js";
import { ClayViewport } from "./viewport.js";

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove("show"), 2400);
}

function makeDefaultCageHandles(around = 8, rings = 4) {
  return Array.from({ length: around * rings }, () => ({ dr: 0, dt: 0, dz: 0 }));
}

function makeDefaultConfig() {
  return {
    shape: {
      source: "profile", // profile | mesh | svg
      upAxis: "Z",
      importedMesh: null,
      importedSvg: null,
      height: 130,
      maxDiam: 104,
      sides: 100,
      verticalSmooth: true,
      horizontalSmooth: true,
      twist: 0,
      scaleX: 1.0,
      scaleY: 1.0,
      scaleZ: 1.0,
      nodes: [
        { r: 34, z: 0.0 },
        { r: 52, z: 0.30 },
        { r: 46, z: 0.60 },
        { r: 33, z: 0.84 },
        { r: 40, z: 1.0 },
      ],
    },
    texture: {
      hWave: {
        type: "none",
        ampOut: 3.0,
        ampIn: 0.0,
        reps: 18,
        layerOffset: 0.0,
        startPct: 4,
        endPct: 100,
        fadeInPct: 6,
        fadeOutPct: 5,
        wavedLayers: 1,
        plainLayers: 0,
        seed: 1,
      },
      image: {
        mode: "off", // off | relief | mask | both
        id: "coral",
        depth: 2.8,
        tilesU: 2,
        tilesV: 1,
        posU: 0,
        posV: 0,
        channel: "L",
        invert: false,
        flipV: false,
        hard: false,
        threshold: 0.5,
        maskVertical: false,
      },
      vWave: {
        type: "none",
        amp: 2.0,
        reps: 6,
        startPct: 10,
        endPct: 100,
        fadeInPct: 8,
        fadeOutPct: 0,
        gradient: "even",
      },
    },
    layers: {
      layerH: 1.2,
      layerChange: "spiral",
      seamRampLen: 10,
      seamMode: "fixed",
      seamPos: 0,
      wallCount: 1,
      smoothInnerWall: true,
      pointsPerLayer: 180,
      baseLayers: 1,
      basePattern: "spiral",
      baseSpacing: 2.0,
      baseScale: 1.0,
      baseOutline: true,
      skirtOffset: 0,
      primeMm: 0,
      wipeDist: 8,
      wipeLift: 2,
      physics: {
        adaptiveFlow: true,
        cornerSlowdown: true,
        inrunMm: 12,
        endTaperMm: 8,
        maxOverhangDeg: 38,
      },
    },
    sculpt: {
      brushMode: "off",
      brushSize: 18,
      brushStrength: 2.0,
      brushSymmetry: "none",
      strokes: [],
      cage: {
        enabled: false,
        around: 8,
        rings: 4,
        nonPlanar: true,
        handles: makeDefaultCageHandles(8, 4),
      },
      pattern: {
        enabled: false,
        selectN: 4,
        skipN: 4,
        offset: 0,
        layerShift: 2,
        radialPush: 2.5,
        flowMult: 1.25,
        falloff: true,
      },
      protection: {
        enabled: false,
        bottomPct: 12,
        topPct: 12,
        falloffPct: 10,
        invert: false,
      },
    },
    view: {
      displayMode: "bead",
      finish: "raw",
      clayColor: "#a9776a",
      rimColor: "#f2c9bf",
      colorGradient: true,
      bedStyle: "outline",
      theme: "light",
    },
    printer: {
      id: "wasp_2040",
      nozzle: 2.0,
      speedPct: 100,
      extrusionPct: 100,
      canisterMl: 3000,
      copiesX: 1,
      copiesY: 1,
      copyGap: 20,
    },
  };
}

// All 9 Potterware Studio Presets
const STUDIO_PRESETS = {
  studio_vase: () => makeDefaultConfig(),
  ribbed_tumbler: () => {
    const c = makeDefaultConfig();
    c.shape.height = 105; c.shape.maxDiam = 84;
    c.shape.nodes = [{ r: 34, z: 0 }, { r: 38, z: 0.35 }, { r: 41, z: 0.72 }, { r: 42, z: 1 }];
    c.texture.hWave = { ...c.texture.hWave, type: "sine", ampOut: 2.8, ampIn: 0.0, reps: 24, layerOffset: 0.0, startPct: 5 };
    return c;
  },
  twisted_pentagon: () => {
    const c = makeDefaultConfig();
    c.shape.height = 140; c.shape.maxDiam = 106; c.shape.sides = 5; c.shape.horizontalSmooth = true; c.shape.twist = 110;
    c.shape.nodes = [{ r: 36, z: 0 }, { r: 50, z: 0.4 }, { r: 48, z: 0.75 }, { r: 38, z: 1 }];
    return c;
  },
  spiral_fluted: () => {
    const c = makeDefaultConfig();
    c.shape.height = 145; c.shape.maxDiam = 114;
    c.shape.nodes = [{ r: 36, z: 0 }, { r: 56, z: 0.35 }, { r: 50, z: 0.68 }, { r: 34, z: 0.88 }, { r: 38, z: 1 }];
    c.texture.hWave = { ...c.texture.hWave, type: "sine", ampOut: 3.6, ampIn: 1.2, reps: 16, layerOffset: 0.02 };
    return c;
  },
  rippled_bowl: () => {
    const c = makeDefaultConfig();
    c.shape.height = 78; c.shape.maxDiam = 142;
    c.shape.nodes = [{ r: 36, z: 0 }, { r: 56, z: 0.35 }, { r: 68, z: 0.75 }, { r: 71, z: 1 }];
    c.texture.vWave = { ...c.texture.vWave, type: "sine", amp: 3.2, reps: 8, gradient: "top" };
    return c;
  },
  jitter_planter: () => {
    const c = makeDefaultConfig();
    c.shape.height = 110; c.shape.maxDiam = 112;
    c.shape.nodes = [{ r: 44, z: 0 }, { r: 52, z: 0.45 }, { r: 56, z: 1 }];
    c.texture.hWave = { ...c.texture.hWave, type: "jitter", ampOut: 3.8, ampIn: 2.0, reps: 22, layerOffset: 0.14 };
    return c;
  },
  coral_cylinder: () => {
    const c = makeDefaultConfig();
    c.shape.height = 135; c.shape.maxDiam = 96;
    c.shape.nodes = [{ r: 48, z: 0 }, { r: 48, z: 0.5 }, { r: 48, z: 1 }];
    c.texture.image = { ...c.texture.image, mode: "relief", id: "coral", depth: 3.6, tilesU: 2, tilesV: 1.5 };
    return c;
  },
  masked_ripples: () => {
    const c = makeDefaultConfig();
    c.shape.height = 135; c.shape.maxDiam = 108;
    c.texture.hWave = { ...c.texture.hWave, type: "sine", ampOut: 4.5, ampIn: 0.0, reps: 24, layerOffset: 0.5 };
    c.texture.image = { ...c.texture.image, mode: "mask", id: "ripples", tilesU: 2, tilesV: 1.5 };
    return c;
  },
  woven_bowl: () => {
    const c = makeDefaultConfig();
    c.shape.height = 92; c.shape.maxDiam = 134;
    c.shape.nodes = [{ r: 38, z: 0 }, { r: 58, z: 0.38 }, { r: 67, z: 0.78 }, { r: 64, z: 1 }];
    c.texture.image = { ...c.texture.image, mode: "relief", id: "weave", depth: 3.0, tilesU: 3, tilesV: 1.5 };
    return c;
  },
};

// ============================================================================
// APP STATE + 100-STEP UNDO / REDO HISTORY
// ============================================================================
let cfg = makeDefaultConfig();
let lastResult = null;
let selectedCageSet = new Set([0]);
let lastClickedCageIdx = 0;
let selectedProfileNode = 1;

const undoStack = [];
const redoStack = [];
let _rebuildTimer = null;

function snapshotConfig() {
  // Deep-clone serializable part (keep importedMesh/Svg references intact)
  const { importedMesh, importedSvg } = cfg.shape;
  const clone = JSON.parse(JSON.stringify({ ...cfg, shape: { ...cfg.shape, importedMesh: null, importedSvg: null } }));
  clone.shape.importedMesh = importedMesh;
  clone.shape.importedSvg = importedSvg;
  return clone;
}

function pushUndo(label = "Edit") {
  undoStack.push({ label, state: snapshotConfig() });
  if (undoStack.length > 100) undoStack.shift();
  redoStack.length = 0;
  syncUndoButtons();
}

function syncUndoButtons() {
  const u = $("btnUndo"), r = $("btnRedo");
  u.disabled = undoStack.length === 0;
  r.disabled = redoStack.length === 0;
  u.title = undoStack.length ? `Undo: ${undoStack[undoStack.length - 1].label} (Ctrl+Z)` : "Undo (Ctrl+Z)";
  r.title = redoStack.length ? `Redo: ${redoStack[redoStack.length - 1].label} (Ctrl+Y)` : "Redo (Ctrl+Y)";
}

function doUndo() {
  if (!undoStack.length) return;
  const prev = undoStack.pop();
  redoStack.push({ label: prev.label, state: snapshotConfig() });
  cfg = prev.state;
  syncAllUI();
  rebuildNow();
  syncUndoButtons();
  showToast(`Undid: ${prev.label}`);
}

function doRedo() {
  if (!redoStack.length) return;
  const next = redoStack.pop();
  undoStack.push({ label: next.label, state: snapshotConfig() });
  cfg = next.state;
  syncAllUI();
  rebuildNow();
  syncUndoButtons();
  showToast(`Redid: ${next.label}`);
}

// ============================================================================
// 3D VIEWPORT INITIALIZATION
// ============================================================================
const viewport = new ClayViewport($("viewport3d"), {
  onPlaybackChange(ratio, zMm) {
    $("scrubSlider").value = Math.round(ratio * 1000);
    $("scrubReadout").textContent = `${Math.round(ratio * 100)}% · ${zMm.toFixed(1)}mm`;
  },
  onPlaybackEnded() {
    $("btnPlay").textContent = "▶";
  },
  onBrushStroke(rx, ry, rz, altKey) {
    let mode = cfg.sculpt.brushMode;
    if (altKey) {
      if (mode === "pull") mode = "push";
      else if (mode === "push") mode = "pull";
    }
    cfg.sculpt.strokes.push({
      x: rx, y: ry, z: rz,
      radius: cfg.sculpt.brushSize,
      strength: cfg.sculpt.brushStrength,
      mode,
      symmetry: cfg.sculpt.brushSymmetry,
    });
    $("brushCountLabel").textContent = `${cfg.sculpt.strokes.length} strokes`;
    scheduleRebuild(true);
  },
  onSelectCageHandle(idx, shiftKey) {
    if (shiftKey) {
      if (selectedCageSet.has(idx)) {
        selectedCageSet.delete(idx);
      } else {
        selectedCageSet.add(idx);
      }
    } else {
      selectedCageSet = new Set([idx]);
    }
    lastClickedCageIdx = idx;
    syncCageHandleSliders();
    if (lastResult) viewport.updateCage(lastResult.cageNodes, selectedCageSet);
  },
});

// ============================================================================
// CORE REBUILD PIPELINE
// ============================================================================
function rebuildNow() {
  const printer = getPrinter(cfg.printer.id);
  viewport.setTheme(cfg.view.theme);
  viewport.buildBed(printer, cfg.view.bedStyle);
  viewport.setBrushState(cfg.sculpt.brushMode, cfg.sculpt.brushSize);

  lastResult = generateClayToolpath(cfg);
  viewport.updateModel(lastResult.renderData, lastResult.stats, cfg.view, lastResult.cageNodes, selectedCageSet);

  // Update floating Potterware-style status pills
  const s = lastResult.stats;
  $("stLayers").textContent = `${s.layers}`;
  $("stSize").textContent = `${Math.round(s.bounds.w)} × ${Math.round(s.bounds.d)} × ${Math.round(s.bounds.h)} mm`;
  $("stPath").textContent = `${s.pathM.toFixed(1)} m`;
  $("stTime").textContent = `${s.timeMin < 60 ? `${Math.round(s.timeMin)} min` : `${Math.floor(s.timeMin / 60)}h ${Math.round(s.timeMin % 60)}m`}`;
  $("stClay").textContent = `${Math.round(s.clayMl)} ml · ${Math.round(s.canisterPct)}%`;
  $("stBead").textContent = `${s.beadW.toFixed(1)} × ${s.layerH.toFixed(2)} mm`;

  const pOv = $("pillOverhang");
  pOv.className = "pill " + (s.overhangWarnCount === 0 ? "ok" : s.maxOverhang > s.overhangLim + 10 ? "err" : "warn");
  $("stOverhang").textContent = s.overhangWarnCount === 0
    ? `Overhang ${s.maxOverhang.toFixed(0)}° OK`
    : `Overhang ${s.maxOverhang.toFixed(0)}° / ${s.overhangLim}°`;

  const pBed = $("pillBed");
  pBed.className = "pill " + (s.fitsBed ? "ok" : "err");
  $("stBed").textContent = s.fitsBed ? "Fits the bed" : `Outside bed (${s.outOfBounds})`;

  updateTabDots();
}

function scheduleRebuild(immediate = false) {
  clearTimeout(_rebuildTimer);
  _rebuildTimer = setTimeout(rebuildNow, immediate ? 4 : 18);
}

function updateTabDots() {
  const hasTex = cfg.texture.hWave.type !== "none" || cfg.texture.vWave.type !== "none" || cfg.texture.image.mode !== "off";
  const hasSculpt = cfg.sculpt.strokes.length > 0 || cfg.sculpt.cage.enabled || cfg.sculpt.pattern.enabled || cfg.sculpt.protection.enabled;
  const hasShape = cfg.shape.twist !== 0 || cfg.shape.sides < 64 || cfg.shape.source !== "profile";
  document.querySelector('[data-tab="shape"]').classList.toggle("has-effect", hasShape);
  document.querySelector('[data-tab="texture"]').classList.toggle("has-effect", hasTex);
  document.querySelector('[data-tab="sculpt"]').classList.toggle("has-effect", hasSculpt);
}

// ============================================================================
// UI HELPERS (Paired Slider + Number Box, Segmented Controls)
// ============================================================================
function bindPair(rangeId, numId, getter, setter, label) {
  const r = rangeId ? $(rangeId) : null;
  const n = numId ? $(numId) : null;
  let pushed = false;
  const onInput = (val) => {
    if (!pushed) { pushUndo(label); pushed = true; }
    setter(val);
    if (r && document.activeElement !== r) r.value = val;
    if (n && document.activeElement !== n) n.value = val;
    scheduleRebuild(false);
  };
  const onDone = () => { pushed = false; };
  if (r) {
    r.addEventListener("input", () => onInput(num(r.value, getter())));
    r.addEventListener("change", onDone);
  }
  if (n) {
    n.addEventListener("input", () => onInput(num(n.value, getter())));
    n.addEventListener("change", onDone);
  }
  return () => {
    const v = getter();
    if (r) r.value = v;
    if (n) n.value = v;
  };
}

function bindSeg(containerId, getter, setter, label, onAfter = null) {
  const wrap = $(containerId);
  if (!wrap) return () => {};
  const btns = Array.from(wrap.querySelectorAll("button[data-val]"));
  btns.forEach((btn) => {
    btn.addEventListener("click", () => {
      pushUndo(label);
      setter(btn.dataset.val);
      btns.forEach((b) => b.classList.toggle("active", b === btn));
      if (onAfter) onAfter(btn.dataset.val);
      scheduleRebuild(true);
    });
  });
  return () => {
    const cur = getter();
    btns.forEach((b) => b.classList.toggle("active", b.dataset.val === cur));
  };
}

// ============================================================================
// 2D PROFILE CURVE EDITOR (Potterware 2..12 handles + exact node table)
// ============================================================================
const profCanvas = $("profileCanvas");
const profCtx = profCanvas.getContext("2d");

function drawProfileEditor() {
  const W = profCanvas.width, H = profCanvas.height;
  const padX = 24, padY = 16, cx = W * 0.5;
  const nodes = cfg.shape.nodes.slice().sort((a, b) => a.z - b.z);
  const maxR = Math.max(40, ...nodes.map((n) => n.r)) * 1.18;
  const scaleX = (cx - padX) / maxR;

  const toXY = (r, z) => ({
    xR: cx + r * scaleX,
    xL: cx - r * scaleX,
    y: H - padY - z * (H - padY * 2),
  });

  profCtx.clearRect(0, 0, W, H);
  const isDark = cfg.view.theme === "dark";

  // Subtle grid & centerline
  profCtx.strokeStyle = isDark ? "rgba(255,255,255,0.08)" : "rgba(42,33,28,0.09)";
  profCtx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = H - padY - (i / 4) * (H - padY * 2);
    profCtx.beginPath(); profCtx.moveTo(padX, y); profCtx.lineTo(W - padX, y); profCtx.stroke();
  }
  profCtx.setLineDash([4, 4]);
  profCtx.strokeStyle = isDark ? "rgba(255,255,255,0.22)" : "rgba(42,33,28,0.25)";
  profCtx.beginPath(); profCtx.moveTo(cx, 8); profCtx.lineTo(cx, H - 8); profCtx.stroke();
  profCtx.setLineDash([]);

  // Sample curve
  const sample = (v) => {
    let idx = 0;
    for (let i = 0; i < nodes.length - 1; i++) if (v >= nodes[i].z) idx = i;
    idx = Math.min(idx, nodes.length - 2);
    const t = Math.max(0, Math.min(1, (v - nodes[idx].z) / Math.max(1e-5, nodes[idx + 1].z - nodes[idx].z)));
    const r1 = nodes[idx].r, r2 = nodes[idx + 1].r;
    if (!cfg.shape.verticalSmooth || nodes.length < 3) return r1 + t * (r2 - r1);
    const r0 = nodes[Math.max(0, idx - 1)].r;
    const r3 = nodes[Math.min(nodes.length - 1, idx + 2)].r;
    const t2 = t * t, t3 = t2 * t;
    return Math.max(4, 0.5 * ((2 * r1) + (-r0 + r2) * t + (2 * r0 - 5 * r1 + 4 * r2 - r3) * t2 + (-r0 + 3 * r1 - 3 * r2 + r3) * t3));
  };

  // Filled silhouette
  const N = 48;
  profCtx.beginPath();
  for (let i = 0; i <= N; i++) {
    const p = toXY(sample(i / N), i / N);
    if (i === 0) profCtx.moveTo(p.xR, p.y); else profCtx.lineTo(p.xR, p.y);
  }
  for (let i = N; i >= 0; i--) {
    const p = toXY(sample(i / N), i / N);
    profCtx.lineTo(p.xL, p.y);
  }
  profCtx.closePath();
  profCtx.fillStyle = isDark ? "rgba(79,110,247,0.18)" : "rgba(201,123,84,0.18)";
  profCtx.fill();

  // Right interactive stroke
  profCtx.strokeStyle = isDark ? "#6481ff" : "#c97b54";
  profCtx.lineWidth = 2.2;
  profCtx.beginPath();
  for (let i = 0; i <= N; i++) {
    const p = toXY(sample(i / N), i / N);
    if (i === 0) profCtx.moveTo(p.xR, p.y); else profCtx.lineTo(p.xR, p.y);
  }
  profCtx.stroke();

  // Handles
  nodes.forEach((nd, idx) => {
    const p = toXY(nd.r, nd.z);
    const isSel = idx === selectedProfileNode;
    profCtx.beginPath();
    profCtx.arc(p.xR, p.y, isSel ? 6.5 : 5.2, 0, Math.PI * 2);
    profCtx.fillStyle = isSel ? "#ffffff" : (isDark ? "#6481ff" : "#c97b54");
    profCtx.fill();
    profCtx.strokeStyle = isDark ? "#0f1116" : "#221a15";
    profCtx.lineWidth = 1.6;
    profCtx.stroke();

    const letter = String.fromCharCode(65 + (nodes.length - 1 - idx));
    profCtx.fillStyle = isDark ? "#cbd5e1" : "#5a4d44";
    profCtx.font = "600 10px Inter, sans-serif";
    profCtx.fillText(letter, p.xR + 9, p.y + 3);
  });

  $("profileSelLabel").textContent = `${nodes.length} points`;

  // Sync exact node table
  const tbody = $("nodeTableBody");
  tbody.innerHTML = "";
  nodes.forEach((nd, idx) => {
    const tr = document.createElement("tr");
    const letter = String.fromCharCode(65 + (nodes.length - 1 - idx));
    tr.innerHTML = `<td><strong>${letter}</strong></td>
      <td><input type="number" step="1" min="8" max="400" value="${Math.round(nd.r * 2)}" /></td>
      <td><input type="number" step="1" min="0" max="100" value="${Math.round(nd.z * 100)}" ${idx === 0 || idx === nodes.length - 1 ? "disabled" : ""} /></td>`;
    const [inD, inZ] = tr.querySelectorAll("input");
    inD.addEventListener("change", () => {
      pushUndo("Profile diameter");
      cfg.shape.nodes[idx].r = Math.max(4, num(inD.value, 60) * 0.5);
      drawProfileEditor();
      scheduleRebuild(true);
    });
    inZ.addEventListener("change", () => {
      pushUndo("Profile height");
      cfg.shape.nodes[idx].z = Math.max(0.05, Math.min(0.95, num(inZ.value, 50) / 100));
      cfg.shape.nodes.sort((a, b) => a.z - b.z);
      drawProfileEditor();
      scheduleRebuild(true);
    });
    tbody.appendChild(tr);
  });
}

(function setupProfileDrag() {
  let dragIdx = -1;
  const getPos = (e) => {
    const rect = profCanvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (profCanvas.width / rect.width),
      y: (e.clientY - rect.top) * (profCanvas.height / rect.height),
    };
  };
  profCanvas.addEventListener("pointerdown", (e) => {
    const pos = getPos(e);
    const W = profCanvas.width, H = profCanvas.height, padX = 24, padY = 16, cx = W * 0.5;
    const maxR = Math.max(40, ...cfg.shape.nodes.map((n) => n.r)) * 1.18;
    const scaleX = (cx - padX) / maxR;
    let best = -1, bestD = 18;
    cfg.shape.nodes.forEach((nd, i) => {
      const px = cx + nd.r * scaleX;
      const py = H - padY - nd.z * (H - padY * 2);
      const d = Math.hypot(pos.x - px, pos.y - py);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0) {
      pushUndo("Profile curve");
      dragIdx = best;
      selectedProfileNode = best;
      profCanvas.setPointerCapture(e.pointerId);
      drawProfileEditor();
    }
  });
  profCanvas.addEventListener("pointermove", (e) => {
    if (dragIdx < 0) return;
    const pos = getPos(e);
    const W = profCanvas.width, H = profCanvas.height, padX = 24, padY = 16, cx = W * 0.5;
    const maxR = Math.max(40, ...cfg.shape.nodes.map((n) => n.r)) * 1.18;
    const scaleX = (cx - padX) / maxR;
    cfg.shape.nodes[dragIdx].r = Math.max(8, Math.min(180, (pos.x - cx) / scaleX));
    if (dragIdx > 0 && dragIdx < cfg.shape.nodes.length - 1) {
      const lo = cfg.shape.nodes[dragIdx - 1].z + 0.05;
      const hi = cfg.shape.nodes[dragIdx + 1].z - 0.05;
      const zN = (H - padY - pos.y) / (H - padY * 2);
      cfg.shape.nodes[dragIdx].z = Math.max(lo, Math.min(hi, zN));
    }
    drawProfileEditor();
    scheduleRebuild(false);
  });
  const end = (e) => {
    if (dragIdx < 0) return;
    dragIdx = -1;
    try { profCanvas.releasePointerCapture(e.pointerId); } catch (_) {}
  };
  profCanvas.addEventListener("pointerup", end);
  profCanvas.addEventListener("pointercancel", end);
})();

$("btnAddNode").onclick = () => {
  if (cfg.shape.nodes.length >= 12) return showToast("Max 12 profile points.");
  pushUndo("Add profile point");
  const idx = Math.max(0, Math.min(cfg.shape.nodes.length - 2, selectedProfileNode));
  const a = cfg.shape.nodes[idx], b = cfg.shape.nodes[idx + 1];
  cfg.shape.nodes.splice(idx + 1, 0, { r: 0.5 * (a.r + b.r), z: 0.5 * (a.z + b.z) });
  selectedProfileNode = idx + 1;
  drawProfileEditor();
  scheduleRebuild(true);
};
$("btnRemNode").onclick = () => {
  if (cfg.shape.nodes.length <= 2) return showToast("Minimum 2 profile points.");
  pushUndo("Remove profile point");
  const idx = Math.max(1, Math.min(cfg.shape.nodes.length - 2, selectedProfileNode));
  cfg.shape.nodes.splice(idx, 1);
  selectedProfileNode = Math.min(selectedProfileNode, cfg.shape.nodes.length - 1);
  drawProfileEditor();
  scheduleRebuild(true);
};
$("btnSpaceNodes").onclick = () => {
  pushUndo("Space points evenly");
  const n = cfg.shape.nodes.length;
  cfg.shape.nodes.forEach((nd, i) => { nd.z = i / (n - 1); });
  drawProfileEditor();
  scheduleRebuild(true);
};
$("btnResetNodes").onclick = () => {
  pushUndo("Reset profile");
  cfg.shape.nodes = makeDefaultConfig().shape.nodes;
  drawProfileEditor();
  scheduleRebuild(true);
};

// ============================================================================
// 12-TEXTURE LIBRARY GRID
// ============================================================================
function buildTextureGrid() {
  const grid = $("texGrid");
  grid.innerHTML = "";
  for (const t of TEXTURE_LIST) {
    const btn = document.createElement("button");
    btn.className = "tex-tile" + (cfg.texture.image.id === t.id ? " active" : "");
    btn.dataset.tex = t.id;
    btn.innerHTML = `<img src="${renderTextureThumbnail(t.id)}" alt="${t.label}" /><span>${t.label}</span>`;
    btn.onclick = () => {
      pushUndo(`Texture: ${t.label}`);
      cfg.texture.image.id = t.id;
      if (cfg.texture.image.mode === "off") cfg.texture.image.mode = "relief";
      syncAllUI();
      scheduleRebuild(true);
    };
    grid.appendChild(btn);
  }
}

$("btnUploadTex").onclick = () => $("texFileInput").click();
$("texFileInput").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    await registerCustomTexture(file);
    pushUndo("Custom image texture");
    cfg.texture.image.id = "custom";
    if (cfg.texture.image.mode === "off") cfg.texture.image.mode = "relief";
    syncAllUI();
    scheduleRebuild(true);
    showToast(`Image loaded: ${file.name}`);
  } catch (err) {
    showToast(`Image error: ${err.message}`);
  }
});

// ============================================================================
// WIRE ALL CONTROLS & SYNCERS
// ============================================================================
const syncers = [];

// Shape
syncers.push(bindSeg("shapeSourceSeg", () => cfg.shape.source, (v) => { cfg.shape.source = v; }, "Shape source", (v) => {
  $("shapeImportBox").style.display = v === "profile" ? "none" : "flex";
  $("profileBox").style.display = v === "mesh" ? "none" : "flex";
}));
syncers.push(bindSeg("meshUpSeg", () => cfg.shape.upAxis, (v) => { cfg.shape.upAxis = v; }, "Mesh up-axis"));
syncers.push(bindPair("rHeight", "nHeight", () => cfg.shape.height, (v) => { cfg.shape.height = v; }, "Height"));
syncers.push(bindPair("rMaxDiam", "nMaxDiam", () => cfg.shape.maxDiam, (v) => { cfg.shape.maxDiam = v; }, "Max diameter"));
syncers.push(bindSeg("vSmoothSeg", () => cfg.shape.verticalSmooth ? "smooth" : "angular", (v) => { cfg.shape.verticalSmooth = v === "smooth"; drawProfileEditor(); }, "Vertical profile"));
syncers.push(bindPair("rSides", "nSides", () => cfg.shape.sides, (v) => { cfg.shape.sides = v; }, "Object sides"));
syncers.push(bindSeg("hSmoothSeg", () => cfg.shape.horizontalSmooth ? "smooth" : "angular", (v) => { cfg.shape.horizontalSmooth = v === "smooth"; }, "Horizontal profile"));
syncers.push(bindPair("rTwist", "nTwist", () => cfg.shape.twist, (v) => { cfg.shape.twist = v; }, "Object twist"));
syncers.push(bindPair(null, "nScaleX", () => cfg.shape.scaleX, (v) => { cfg.shape.scaleX = v; }, "Scale X"));
syncers.push(bindPair(null, "nScaleY", () => cfg.shape.scaleY, (v) => { cfg.shape.scaleY = v; }, "Scale Y"));

// STL / OBJ / SVG Import
$("meshDropzone").onclick = () => $("meshFileInput").click();
$("meshFileInput").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    pushUndo(`Import ${file.name}`);
    if (file.name.toLowerCase().endsWith(".svg")) {
      const txt = await file.text();
      cfg.shape.importedSvg = parseSVGToContour(txt, file.name);
      cfg.shape.source = "svg";
      $("importStatus").textContent = `SVG loaded: ${file.name}`;
    } else {
      const buf = await file.arrayBuffer();
      cfg.shape.importedMesh = parseMeshToRings(buf, file.name, cfg.shape.upAxis);
      cfg.shape.source = "mesh";
      cfg.shape.height = Math.round(cfg.shape.importedMesh.height);
      cfg.shape.maxDiam = Math.round(cfg.shape.importedMesh.maxDiam);
      $("importStatus").textContent = `Mesh sliced: ${file.name} (${Math.round(cfg.shape.height)}mm H)`;
    }
    syncAllUI();
    rebuildNow();
    viewport.fitCamera();
    showToast(`Imported ${file.name}`);
  } catch (err) {
    showToast(`Import error: ${err.message}`);
  }
});

// Texture
syncers.push(bindSeg("hWaveSeg", () => cfg.texture.hWave.type, (v) => { cfg.texture.hWave.type = v; }, "Horizontal wave"));
syncers.push(bindPair("rHWAmpOut", "nHWAmpOut", () => cfg.texture.hWave.ampOut, (v) => { cfg.texture.hWave.ampOut = v; }, "Wave amplitude out"));
syncers.push(bindPair("rHWAmpIn", "nHWAmpIn", () => cfg.texture.hWave.ampIn, (v) => { cfg.texture.hWave.ampIn = v; }, "Wave amplitude in"));
syncers.push(bindPair("rHWReps", "nHWReps", () => cfg.texture.hWave.reps, (v) => { cfg.texture.hWave.reps = v; }, "Wave repetitions"));
syncers.push(bindPair("rHWOffset", "nHWOffset", () => cfg.texture.hWave.layerOffset, (v) => { cfg.texture.hWave.layerOffset = v; }, "Wave layer offset"));
syncers.push(bindPair(null, "nHWStart", () => cfg.texture.hWave.startPct, (v) => { cfg.texture.hWave.startPct = v; }, "Wave start %"));
syncers.push(bindPair(null, "nHWEnd", () => cfg.texture.hWave.endPct, (v) => { cfg.texture.hWave.endPct = v; }, "Wave end %"));
syncers.push(bindPair(null, "nHWWaved", () => cfg.texture.hWave.wavedLayers, (v) => { cfg.texture.hWave.wavedLayers = v; }, "Waved layers"));
syncers.push(bindPair(null, "nHWPlain", () => cfg.texture.hWave.plainLayers, (v) => { cfg.texture.hWave.plainLayers = v; }, "Plain layers"));

syncers.push(bindSeg("imgModeSeg", () => cfg.texture.image.mode, (v) => {
  cfg.texture.image.mode = v;
  // Auto-enable horizontal waves when user clicks "Mask" or "Both" while Waves = None, so the mask is immediately visible!
  if ((v === "mask" || v === "both") && cfg.texture.hWave.type === "none") {
    cfg.texture.hWave.type = "sine";
    if (cfg.texture.hWave.ampOut <= 0) cfg.texture.hWave.ampOut = 3.5;
    syncAllUI();
    showToast("Wave Mask aktiv — Sine-Wellen automatisch eingeschaltet, damit die Maske wirkt.");
  }
}, "Image mode"));
syncers.push(bindPair("rImgDepth", "nImgDepth", () => cfg.texture.image.depth, (v) => {
  cfg.texture.image.depth = v;
  // If user adjusts Relief depth while mode is Off or Mask-only, automatically enable Relief/Both so the slider always works!
  if (cfg.texture.image.mode === "off") {
    cfg.texture.image.mode = "relief";
    syncAllUI();
  } else if (cfg.texture.image.mode === "mask") {
    cfg.texture.image.mode = "both";
    syncAllUI();
  }
}, "Relief depth"));
syncers.push(bindPair(null, "nImgTU", () => cfg.texture.image.tilesU, (v) => { cfg.texture.image.tilesU = v; }, "Tiles around"));
syncers.push(bindPair(null, "nImgTV", () => cfg.texture.image.tilesV, (v) => { cfg.texture.image.tilesV = v; }, "Tiles up"));
$("chkImgInvert").addEventListener("change", () => { pushUndo("Invert texture"); cfg.texture.image.invert = $("chkImgInvert").checked; scheduleRebuild(true); });
$("chkImgFlipV").addEventListener("change", () => { pushUndo("Flip texture vertically"); cfg.texture.image.flipV = $("chkImgFlipV").checked; scheduleRebuild(true); });
$("chkImgHard").addEventListener("change", () => { pushUndo("Hard threshold"); cfg.texture.image.hard = $("chkImgHard").checked; scheduleRebuild(true); });

syncers.push(bindSeg("vWaveSeg", () => cfg.texture.vWave.type, (v) => { cfg.texture.vWave.type = v; }, "Vertical wave"));
syncers.push(bindPair("rVWAmp", "nVWAmp", () => cfg.texture.vWave.amp, (v) => { cfg.texture.vWave.amp = v; }, "Vertical amplitude"));
syncers.push(bindPair("rVWReps", "nVWReps", () => cfg.texture.vWave.reps, (v) => { cfg.texture.vWave.reps = v; }, "Vertical reps"));
syncers.push(bindSeg("vGradSeg", () => cfg.texture.vWave.gradient, (v) => { cfg.texture.vWave.gradient = v; }, "Vertical gradient"));

// Layers & Termite Physics
syncers.push(bindPair("rLayerH", "nLayerH", () => cfg.layers.layerH, (v) => { cfg.layers.layerH = v; }, "Layer height"));
syncers.push(bindSeg("layerChangeSeg", () => cfg.layers.layerChange, (v) => { cfg.layers.layerChange = v; }, "Layer change"));
syncers.push(bindPair(null, "nWalls", () => cfg.layers.wallCount, (v) => { cfg.layers.wallCount = v; }, "Wall count"));
$("chkSmoothInner").addEventListener("change", () => { pushUndo("Smooth inner wall"); cfg.layers.smoothInnerWall = $("chkSmoothInner").checked; scheduleRebuild(true); });
syncers.push(bindPair(null, "nPtsLayer", () => cfg.layers.pointsPerLayer, (v) => { cfg.layers.pointsPerLayer = v; }, "Points per layer"));
syncers.push(bindPair("rBaseLayers", "nBaseLayers", () => cfg.layers.baseLayers, (v) => { cfg.layers.baseLayers = v; }, "Base layers"));
$("selBasePattern").addEventListener("change", () => { pushUndo("Base pattern"); cfg.layers.basePattern = $("selBasePattern").value; scheduleRebuild(true); });
syncers.push(bindPair(null, "nSkirt", () => cfg.layers.skirtOffset, (v) => { cfg.layers.skirtOffset = v; }, "Skirt offset"));
syncers.push(bindPair(null, "nPrime", () => cfg.layers.primeMm, (v) => { cfg.layers.primeMm = v; }, "Prime clay"));
syncers.push(bindPair(null, "nWipeDist", () => cfg.layers.wipeDist, (v) => { cfg.layers.wipeDist = v; }, "Rim wipe"));
syncers.push(bindPair(null, "nWipeLift", () => cfg.layers.wipeLift, (v) => { cfg.layers.wipeLift = v; }, "Wipe lift"));
$("chkAdaptiveFlow").addEventListener("change", () => { pushUndo("Adaptive flow"); cfg.layers.physics.adaptiveFlow = $("chkAdaptiveFlow").checked; scheduleRebuild(true); });
$("chkCornerSlow").addEventListener("change", () => { pushUndo("Corner slowdown"); cfg.layers.physics.cornerSlowdown = $("chkCornerSlow").checked; scheduleRebuild(true); });
syncers.push(bindPair(null, "nInrun", () => cfg.layers.physics.inrunMm, (v) => { cfg.layers.physics.inrunMm = v; }, "Inrun ramp"));
syncers.push(bindPair(null, "nEndTaper", () => cfg.layers.physics.endTaperMm, (v) => { cfg.layers.physics.endTaperMm = v; }, "End relief"));
syncers.push(bindPair("rMaxOverhang", "nMaxOverhang", () => cfg.layers.physics.maxOverhangDeg, (v) => { cfg.layers.physics.maxOverhangDeg = v; }, "Max overhang"));

// Sculpt: Tool Sub-tabs (Brush | FFD Cage | Pattern Push)
$("sculptToolSeg").querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => {
    const v = btn.dataset.val;
    $("sculptToolSeg").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
    $("sculptBrushPane").style.display = v === "brush" ? "flex" : "none";
    $("sculptCagePane").style.display = v === "cage" ? "flex" : "none";
    $("sculptPatternPane").style.display = v === "pattern" ? "flex" : "none";
    if (v === "cage" && !cfg.sculpt.cage.enabled) {
      cfg.sculpt.cage.enabled = true;
      $("chkCageOn").checked = true;
      scheduleRebuild(true);
    }
  });
});

// 3D Brush controls
$("brushModeBtns").querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => {
    cfg.sculpt.brushMode = btn.dataset.val;
    $("brushModeBtns").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
    viewport.setBrushState(cfg.sculpt.brushMode, cfg.sculpt.brushSize);
    if (cfg.sculpt.brushMode !== "off") showToast(`Brush: ${btn.textContent} (Left-drag = paint, Right-drag = rotate)`);
  });
});
syncers.push(bindPair("rBrushSize", "nBrushSize", () => cfg.sculpt.brushSize, (v) => { cfg.sculpt.brushSize = v; viewport.setBrushState(cfg.sculpt.brushMode, v); }, "Brush size"));
syncers.push(bindPair("rBrushStr", "nBrushStr", () => cfg.sculpt.brushStrength, (v) => { cfg.sculpt.brushStrength = v; }, "Brush strength"));
syncers.push(bindSeg("brushSymSeg", () => cfg.sculpt.brushSymmetry, (v) => { cfg.sculpt.brushSymmetry = v; }, "Brush symmetry"));
$("btnClearBrush").onclick = () => {
  pushUndo("Clear brush");
  cfg.sculpt.strokes = [];
  $("brushCountLabel").textContent = "0 strokes";
  scheduleRebuild(true);
};

// 3D FFD Cage controls (with Shift+Click multi-select!)
function syncCageHandleSliders() {
  const activeIdxs = Array.from(selectedCageSet);
  const refIdx = activeIdxs.length ? activeIdxs[activeIdxs.length - 1] : lastClickedCageIdx;
  const h = cfg.sculpt.cage.handles[refIdx] || { dr: 0, dt: 0, dz: 0 };
  $("nCageOut").value = h.dr; $("rCageOut").value = h.dr;
  $("nCageTan").value = h.dt; $("rCageTan").value = h.dt;
  $("nCageUp").value = h.dz; $("rCageUp").value = h.dz;
  if (activeIdxs.length === 0) {
    $("cageSelInfo").textContent = "No handle selected · Click or Shift+Click purple spheres";
  } else if (activeIdxs.length === 1) {
    const r = Math.floor(activeIdxs[0] / cfg.sculpt.cage.around) + 1;
    const c = (activeIdxs[0] % cfg.sculpt.cage.around) + 1;
    $("cageSelInfo").textContent = `Ring ${r} · Point ${c} (Shift+Click to add/remove)`;
  } else {
    $("cageSelInfo").textContent = `${activeIdxs.length} handles selected (Shift+Click to toggle)`;
  }
}
$("chkCageOn").addEventListener("change", () => { pushUndo("Toggle FFD Cage"); cfg.sculpt.cage.enabled = $("chkCageOn").checked; scheduleRebuild(true); });
const rebuildCageGrid = () => {
  pushUndo("Resize FFD Cage");
  cfg.sculpt.cage.around = Math.max(3, Math.min(16, Math.round(num($("nCageAround").value, 8))));
  cfg.sculpt.cage.rings = Math.max(2, Math.min(8, Math.round(num($("nCageRings").value, 4))));
  cfg.sculpt.cage.handles = makeDefaultCageHandles(cfg.sculpt.cage.around, cfg.sculpt.cage.rings);
  selectedCageSet = new Set([0]);
  lastClickedCageIdx = 0;
  syncCageHandleSliders();
  scheduleRebuild(true);
};
$("nCageAround").addEventListener("change", rebuildCageGrid);
$("nCageRings").addEventListener("change", rebuildCageGrid);
const getCageRefVal = (prop) => {
  const list = Array.from(selectedCageSet);
  const idx = list.length ? list[list.length - 1] : lastClickedCageIdx;
  return cfg.sculpt.cage.handles[idx]?.[prop] || 0;
};
const setCageSelectedVal = (prop, v) => {
  for (const idx of selectedCageSet) {
    if (cfg.sculpt.cage.handles[idx]) cfg.sculpt.cage.handles[idx][prop] = v;
  }
};
syncers.push(bindPair("rCageOut", "nCageOut", () => getCageRefVal("dr"), (v) => setCageSelectedVal("dr", v), "Cage radial"));
syncers.push(bindPair("rCageTan", "nCageTan", () => getCageRefVal("dt"), (v) => setCageSelectedVal("dt", v), "Cage tangent"));
syncers.push(bindPair("rCageUp", "nCageUp", () => getCageRefVal("dz"), (v) => setCageSelectedVal("dz", v), "Cage Z lift"));

$("btnCageSelRing").onclick = () => {
  const cols = cfg.sculpt.cage.around;
  const r = Math.floor(lastClickedCageIdx / cols);
  selectedCageSet = new Set();
  for (let c = 0; c < cols; c++) selectedCageSet.add(r * cols + c);
  syncCageHandleSliders();
  if (lastResult) viewport.updateCage(lastResult.cageNodes, selectedCageSet);
};
$("btnCageSelCol").onclick = () => {
  const cols = cfg.sculpt.cage.around;
  const rows = cfg.sculpt.cage.rings;
  const c = lastClickedCageIdx % cols;
  selectedCageSet = new Set();
  for (let r = 0; r < rows; r++) selectedCageSet.add(r * cols + c);
  syncCageHandleSliders();
  if (lastResult) viewport.updateCage(lastResult.cageNodes, selectedCageSet);
};
$("btnResetSelCage").onclick = () => {
  pushUndo("Reset selected handles");
  for (const idx of selectedCageSet) {
    if (cfg.sculpt.cage.handles[idx]) cfg.sculpt.cage.handles[idx] = { dr: 0, dt: 0, dz: 0 };
  }
  syncCageHandleSliders();
  scheduleRebuild(true);
};
$("btnResetCage").onclick = () => {
  pushUndo("Reset FFD Cage");
  cfg.sculpt.cage.handles = makeDefaultCageHandles(cfg.sculpt.cage.around, cfg.sculpt.cage.rings);
  syncCageHandleSliders();
  scheduleRebuild(true);
};

// Pattern Push & Protection Field
$("chkPatOn").addEventListener("change", () => { pushUndo("Pattern Push"); cfg.sculpt.pattern.enabled = $("chkPatOn").checked; scheduleRebuild(true); });
syncers.push(bindPair(null, "nPatSel", () => cfg.sculpt.pattern.selectN, (v) => { cfg.sculpt.pattern.selectN = v; }, "Pattern select"));
syncers.push(bindPair(null, "nPatSkip", () => cfg.sculpt.pattern.skipN, (v) => { cfg.sculpt.pattern.skipN = v; }, "Pattern skip"));
syncers.push(bindPair("rPatPush", "nPatPush", () => cfg.sculpt.pattern.radialPush, (v) => { cfg.sculpt.pattern.radialPush = v; }, "Pattern radial push"));
syncers.push(bindPair("rPatFlow", "nPatFlow", () => cfg.sculpt.pattern.flowMult, (v) => { cfg.sculpt.pattern.flowMult = v; }, "Pattern flow"));
syncers.push(bindPair(null, "nPatShift", () => cfg.sculpt.pattern.layerShift, (v) => { cfg.sculpt.pattern.layerShift = v; }, "Pattern shift"));
$("chkPatFalloff").addEventListener("change", () => { pushUndo("Pattern falloff"); cfg.sculpt.pattern.falloff = $("chkPatFalloff").checked; scheduleRebuild(true); });

$("chkProtOn").addEventListener("change", () => { pushUndo("Protection field"); cfg.sculpt.protection.enabled = $("chkProtOn").checked; scheduleRebuild(true); });
syncers.push(bindPair(null, "nProtBot", () => cfg.sculpt.protection.bottomPct, (v) => { cfg.sculpt.protection.bottomPct = v; }, "Protect bottom"));
syncers.push(bindPair(null, "nProtTop", () => cfg.sculpt.protection.topPct, (v) => { cfg.sculpt.protection.topPct = v; }, "Protect top"));
$("chkProtInvert").addEventListener("change", () => { pushUndo("Invert protection"); cfg.sculpt.protection.invert = $("chkProtInvert").checked; scheduleRebuild(true); });

// View Controls
const syncDispMode = bindSeg("displayModeSeg", () => cfg.view.displayMode, (v) => { cfg.view.displayMode = v; syncQuickView(); }, "Display mode");
syncers.push(syncDispMode);
syncers.push(bindSeg("finishSeg", () => cfg.view.finish, (v) => { cfg.view.finish = v; }, "Finish"));
syncers.push(bindSeg("bedStyleSeg", () => cfg.view.bedStyle, (v) => { cfg.view.bedStyle = v; }, "Print bed"));
$("chkColorGrad").addEventListener("change", () => { cfg.view.colorGradient = $("chkColorGrad").checked; scheduleRebuild(true); });
$("colClay").addEventListener("input", () => { cfg.view.clayColor = $("colClay").value; scheduleRebuild(false); });
$("colRim").addEventListener("input", () => { cfg.view.rimColor = $("colRim").value; scheduleRebuild(false); });
$("claySwatches").querySelectorAll(".swatch").forEach((sw) => {
  sw.addEventListener("click", () => {
    $("claySwatches").querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
    sw.classList.add("active");
    cfg.view.clayColor = sw.dataset.clay;
    cfg.view.rimColor = sw.dataset.rim;
    $("colClay").value = cfg.view.clayColor;
    $("colRim").value = cfg.view.rimColor;
    scheduleRebuild(true);
  });
});

// Quick bottom-dock view toggle
function syncQuickView() {
  $("quickViewSeg").querySelectorAll("button").forEach((b) => {
    b.classList.toggle("active", b.dataset.val === cfg.view.displayMode);
  });
}
$("quickViewSeg").querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => {
    cfg.view.displayMode = btn.dataset.val;
    syncDispMode();
    syncQuickView();
    scheduleRebuild(true);
  });
});

// Printer Controls
(function populatePrinters() {
  const sel = $("selPrinter");
  sel.innerHTML = "";
  for (const p of Object.values(PRINTERS)) {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = `${p.name} (${p.bedShape === "circle" ? `Ø${p.bedW}` : `${p.bedW}×${p.bedD}`} mm)`;
    sel.appendChild(opt);
  }
  sel.addEventListener("change", () => {
    pushUndo("Change printer");
    const pr = getPrinter(sel.value);
    cfg.printer.id = pr.id;
    cfg.printer.nozzle = pr.nozzle;
    cfg.printer.canisterMl = pr.canisterMl;
    cfg.layers.layerH = pr.layerH;
    syncAllUI();
    rebuildNow();
    viewport.fitCamera();
    showToast(`Printer: ${pr.name}`);
  });
})();
syncers.push(bindPair("rNozzle", "nNozzle", () => cfg.printer.nozzle, (v) => { cfg.printer.nozzle = v; }, "Nozzle"));
syncers.push(bindPair("rSpeedPct", "nSpeedPct", () => cfg.printer.speedPct, (v) => { cfg.printer.speedPct = v; }, "Print speed"));
syncers.push(bindPair("rExtrusionPct", "nExtrusionPct", () => cfg.printer.extrusionPct, (v) => { cfg.printer.extrusionPct = v; }, "Extrusion"));
syncers.push(bindPair(null, "nCanister", () => cfg.printer.canisterMl, (v) => { cfg.printer.canisterMl = v; }, "Canister"));
syncers.push(bindPair(null, "nCopiesX", () => cfg.printer.copiesX, (v) => { cfg.printer.copiesX = v; }, "Copies X"));
syncers.push(bindPair(null, "nCopiesY", () => cfg.printer.copiesY, (v) => { cfg.printer.copiesY = v; }, "Copies Y"));
syncers.push(bindPair(null, "nCopyGap", () => cfg.printer.copyGap, (v) => { cfg.printer.copyGap = v; }, "Copy gap"));

// Left Rail Tab Switching
document.querySelectorAll(".rail-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const name = tab.dataset.tab;
    document.querySelectorAll(".rail-tab").forEach((t) => t.classList.toggle("active", t === tab));
    document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${name}`));
    // Turn off brush mode automatically when leaving Sculpt tab so user can orbit freely
    if (name !== "sculpt" && cfg.sculpt.brushMode !== "off") {
      cfg.sculpt.brushMode = "off";
      $("brushModeBtns").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.val === "off"));
      viewport.setBrushState("off", cfg.sculpt.brushSize);
    }
  });
});

// Topbar: Undo, Redo, Presets, Theme
$("btnUndo").onclick = doUndo;
$("btnRedo").onclick = doRedo;
window.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); doRedo(); }
});

$("presetSelect").addEventListener("change", (e) => {
  const fn = STUDIO_PRESETS[e.target.value];
  if (!fn) return;
  pushUndo(`Preset: ${e.target.options[e.target.selectedIndex].text}`);
  const keepPrinter = { ...cfg.printer };
  const keepTheme = cfg.view.theme;
  cfg = fn();
  cfg.printer = keepPrinter;
  cfg.view.theme = keepTheme;
  syncAllUI();
  rebuildNow();
  viewport.fitCamera();
  showToast(`Loaded preset: ${e.target.options[e.target.selectedIndex].text}`);
});

$("btnTheme").onclick = () => {
  cfg.view.theme = cfg.view.theme === "light" ? "dark" : "light";
  document.body.classList.toggle("theme-dark", cfg.view.theme === "dark");
  $("btnTheme").textContent = cfg.view.theme === "light" ? "◐ Dark" : "☀ Light";
  drawProfileEditor();
  rebuildNow();
};

// Playback & Camera Controls
$("scrubSlider").addEventListener("input", () => {
  viewport.playing = false;
  $("btnPlay").textContent = "▶";
  viewport.setPlaybackRatio(Number($("scrubSlider").value) / 1000);
});
$("btnPlay").onclick = () => {
  viewport.playing = !viewport.playing;
  if (viewport.playing && viewport.playbackRatio >= 0.999) viewport.setPlaybackRatio(0.01);
  $("btnPlay").textContent = viewport.playing ? "⏸" : "▶";
};
$("btnCamFit").onclick = () => viewport.fitCamera();
$("btnCamTop").onclick = () => viewport.topCamera();

// ============================================================================
// EXPORT MODAL (.gcode, Copy, .stl, .obj)
// ============================================================================
let _cachedExportGcode = "";

function openExportModal() {
  if (!lastResult) return;
  const printer = getPrinter(cfg.printer.id);
  _cachedExportGcode = buildGcode(lastResult.moves, printer, lastResult.stats, {
    copiesX: cfg.printer.copiesX,
    copiesY: cfg.printer.copiesY,
    copyGap: cfg.printer.copyGap,
    canisterMl: cfg.printer.canisterMl,
    primeMm: cfg.layers.primeMm,
    wipeDist: cfg.layers.wipeDist,
    wipeLift: cfg.layers.wipeLift,
  });
  const s = lastResult.stats;
  $("exportSummary").textContent = `${printer.name} · ${s.layers} layers · ${Math.round(s.clayMl)} ml clay · ~${Math.round(s.timeMin)} min · ${_cachedExportGcode.split("\n").length.toLocaleString()} lines`;
  $("gcodePreviewBox").value = _cachedExportGcode.length > 250000
    ? _cachedExportGcode.slice(0, 250000) + "\n; ... [preview truncated — full file will be downloaded]"
    : _cachedExportGcode;
  $("exportModal").classList.add("open");
}

function downloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

$("btnExportModal").onclick = openExportModal;
$("btnCloseExport").onclick = () => $("exportModal").classList.remove("open");
$("exportModal").addEventListener("click", (e) => { if (e.target === $("exportModal")) $("exportModal").classList.remove("open"); });

$("btnDlGcode").onclick = () => {
  downloadBlob(new Blob([_cachedExportGcode], { type: "text/plain;charset=utf-8" }), `clay_studio_${cfg.printer.id}.gcode`);
  showToast("Downloaded .gcode");
};
$("btnCopyGcode").onclick = async () => {
  try {
    await navigator.clipboard.writeText(_cachedExportGcode);
    showToast("G-code copied to clipboard");
  } catch (_) {
    showToast("Clipboard permission denied");
  }
};
$("btnDlObj").onclick = () => {
  if (!lastResult) return;
  const obj = buildToolpathOBJ(lastResult.moves);
  downloadBlob(new Blob([obj], { type: "text/plain;charset=utf-8" }), "clay_studio_toolpath.obj");
  showToast("Downloaded toolpath .obj");
};
$("btnDlStl").onclick = () => {
  const geo = viewport.getSolidGeometry();
  if (!geo) return showToast("Switch to Bead view to export solid .stl");
  const stlBuf = buildBinarySTLFromGeometry(geo);
  downloadBlob(new Blob([stlBuf], { type: "application/octet-stream" }), "clay_studio_model.stl");
  showToast("Downloaded 3D model .stl");
};

// ============================================================================
// DESIGNS GALLERY MODAL (localStorage + JSON Export/Import)
// ============================================================================
const STORAGE_KEY = "clay_studio_designs_v1";

function loadDesignsList() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch (_) { return []; }
}

function shrinkDataUrl(dataUrl) {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith("data:image/png")) return resolve(dataUrl);
    const img = new Image();
    img.onload = () => {
      const tw = 320, th = 220;
      const c = document.createElement("canvas");
      c.width = tw; c.height = th;
      const ctx = c.getContext("2d");
      const sa = img.width / Math.max(1, img.height), da = tw / th;
      let sx = 0, sy = 0, sw = img.width, sh = img.height;
      if (sa > da) { sw = img.height * da; sx = (img.width - sw) * 0.5; }
      else { sh = img.width / da; sy = (img.height - sh) * 0.5; }
      ctx.fillStyle = "#f6f1ea";
      ctx.fillRect(0, 0, tw, th);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, tw, th);
      resolve(c.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function saveDesignsList(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch (err) {
    // Auto-migrate any old oversized full-res PNG thumbnails to compact JPEGs (~10 KB each)
    const compacted = await Promise.all(list.map(async (item) => ({
      ...item,
      thumb: await shrinkDataUrl(item.thumb),
    })));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compacted));
      return true;
    } catch (_) {
      showToast("Browser-Speicher voll — bitte Export .json nutzen oder alte Designs löschen.");
      return false;
    }
  }
}

function renderDesignsGallery() {
  const grid = $("designsGrid");
  const list = loadDesignsList();
  grid.innerHTML = "";
  if (!list.length) {
    grid.innerHTML = `<div class="hint" style="grid-column:1/-1;padding:18px 0;text-align:center;">No saved designs yet. Click "Save current" above to store a design with thumbnail.</div>`;
    return;
  }
  list.forEach((item, idx) => {
    const card = document.createElement("div");
    card.className = "design-card";
    card.innerHTML = `<img src="${item.thumb || ""}" alt="${item.name}" />
      <div class="design-card-body">
        <div class="design-card-title">${item.name}</div>
        <div class="btn-row">
          <button class="btn sm primary" data-open="${idx}">Open</button>
          <button class="btn sm" data-del="${idx}">Delete</button>
        </div>
      </div>`;
    card.querySelector("[data-open]").onclick = () => {
      pushUndo(`Open ${item.name}`);
      cfg = item.cfg;
      syncAllUI();
      rebuildNow();
      viewport.fitCamera();
      $("designsModal").classList.remove("open");
      showToast(`Opened: ${item.name}`);
    };
    card.querySelector("[data-del]").onclick = () => {
      const next = loadDesignsList();
      next.splice(idx, 1);
      saveDesignsList(next);
      renderDesignsGallery();
    };
    grid.appendChild(card);
  });
}

$("btnDesigns").onclick = () => { renderDesignsGallery(); $("designsModal").classList.add("open"); };
$("btnCloseDesigns").onclick = () => $("designsModal").classList.remove("open");
$("designsModal").addEventListener("click", (e) => { if (e.target === $("designsModal")) $("designsModal").classList.remove("open"); });

$("btnSaveDesign").onclick = async () => {
  const name = ($("designNameInp").value || "").trim() || `Vessel ${new Date().toLocaleTimeString()}`;
  const thumb = viewport.captureThumbnail();
  const list = loadDesignsList();
  list.unshift({ name, thumb, cfg: snapshotConfig(), savedAt: Date.now() });
  const ok = await saveDesignsList(list.slice(0, 80));
  if (ok) {
    $("designNameInp").value = "";
    renderDesignsGallery();
    showToast(`Saved: ${name}`);
  }
};
$("btnExportJson").onclick = () => {
  const data = JSON.stringify(snapshotConfig(), null, 2);
  downloadBlob(new Blob([data], { type: "application/json" }), "clay_studio_design.json");
  showToast("Exported design .json");
};
$("btnImportJson").onclick = () => $("jsonFileInput").click();
$("jsonFileInput").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    pushUndo("Import JSON design");
    cfg = { ...makeDefaultConfig(), ...parsed };
    syncAllUI();
    rebuildNow();
    viewport.fitCamera();
    $("designsModal").classList.remove("open");
    showToast(`Imported ${file.name}`);
  } catch (err) {
    showToast(`Invalid JSON: ${err.message}`);
  }
});

// ============================================================================
// SYNC ALL UI & STARTUP
// ============================================================================
function syncAllUI() {
  syncers.forEach((fn) => fn());
  $("selPrinter").value = cfg.printer.id;
  $("selBasePattern").value = cfg.layers.basePattern;
  $("chkImgInvert").checked = Boolean(cfg.texture.image.invert);
  if ($("chkImgFlipV")) $("chkImgFlipV").checked = Boolean(cfg.texture.image.flipV);
  $("chkImgHard").checked = Boolean(cfg.texture.image.hard);
  $("chkAdaptiveFlow").checked = Boolean(cfg.layers.physics.adaptiveFlow);
  $("chkCornerSlow").checked = Boolean(cfg.layers.physics.cornerSlowdown);
  if ($("chkSmoothInner")) $("chkSmoothInner").checked = cfg.layers.smoothInnerWall !== false;
  $("chkCageOn").checked = Boolean(cfg.sculpt.cage.enabled);
  $("nCageAround").value = cfg.sculpt.cage.around;
  $("nCageRings").value = cfg.sculpt.cage.rings;
  $("chkPatOn").checked = Boolean(cfg.sculpt.pattern.enabled);
  $("chkPatFalloff").checked = Boolean(cfg.sculpt.pattern.falloff);
  $("chkProtOn").checked = Boolean(cfg.sculpt.protection.enabled);
  $("chkProtInvert").checked = Boolean(cfg.sculpt.protection.invert);
  $("chkColorGrad").checked = Boolean(cfg.view.colorGradient);
  $("colClay").value = cfg.view.clayColor;
  $("colRim").value = cfg.view.rimColor;
  $("brushCountLabel").textContent = `${cfg.sculpt.strokes.length} strokes`;
  $("shapeImportBox").style.display = cfg.shape.source === "profile" ? "none" : "flex";
  $("profileBox").style.display = cfg.shape.source === "mesh" ? "none" : "flex";
  document.querySelectorAll("#texGrid .tex-tile").forEach((t) => {
    t.classList.toggle("active", t.dataset.tex === cfg.texture.image.id);
  });
  syncQuickView();
  syncCageHandleSliders();
  drawProfileEditor();
}

buildTextureGrid();
syncAllUI();
rebuildNow();
viewport.fitCamera();
