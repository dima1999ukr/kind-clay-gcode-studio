/**
 * Clay Studio — Pure Geometry, Modifier Stack & Termite LDM Physics Engine
 * Built from scratch combining Potterware 5.0, Clay Studio Pro, and Termite (TU Graz).
 */

import { getPrinter, obroundArea, computeEPerMm } from "./printers.js";
import { getTexture, sampleTexture } from "./textures.js";

export function num(v, fallback) {
  if (v === null || v === undefined || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  if (e1 <= e0) return x >= e1 ? 1.0 : 0.0;
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash1(n) {
  let h = (n * 374761393) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function evalProfileR(v, nodes, smooth = true) {
  if (!nodes || nodes.length === 0) return 40;
  if (nodes.length === 1) return Math.max(4, nodes[0].r);
  const vc = clamp(v, 0, 1);
  let idx = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    if (vc >= nodes[i].z) idx = i;
  }
  idx = Math.min(idx, nodes.length - 2);
  const z0 = nodes[idx].z, z1 = nodes[idx + 1].z;
  const t = clamp((vc - z0) / Math.max(1e-5, z1 - z0), 0, 1);
  const r1 = nodes[idx].r, r2 = nodes[idx + 1].r;
  if (!smooth || nodes.length < 3) return Math.max(4, r1 + t * (r2 - r1));
  const r0 = nodes[Math.max(0, idx - 1)].r;
  const r3 = nodes[Math.min(nodes.length - 1, idx + 2)].r;
  const t2 = t * t, t3 = t2 * t;
  const val = 0.5 * ((2 * r1) + (-r0 + r2) * t + (2 * r0 - 5 * r1 + 4 * r2 - r3) * t2 + (-r0 + 3 * r1 - 3 * r2 + r3) * t3);
  return Math.max(4, val);
}

function evalPolygonRadiusFactor(angle, sides, horizontalSmooth) {
  const s = clamp(Math.round(sides), 3, 360);
  if (s >= 64) return 1.0;
  const sector = (2 * Math.PI) / s;
  const a = (((angle % sector) + sector) % sector) - sector * 0.5;
  const polyR = Math.cos(sector * 0.5) / Math.max(0.15, Math.cos(a));
  if (!horizontalSmooth) return polyR;
  // Blend gently toward inscribed circle for soft rounded polygon edges
  return 0.72 * polyR + 0.28 * 1.0;
}

function evalWave(type, phase01, seed = 1, period = 16) {
  const u = (((phase01 % 1) + 1) % 1);
  if (type === "sine") return Math.sin(u * Math.PI * 2);
  if (type === "sawtooth") return u < 0.85 ? (-1 + 2 * (u / 0.85)) : (1 - 2 * ((u - 0.85) / 0.15));
  if (type === "square") return u < 0.5 ? 1.0 : -1.0;
  if (type === "jitter") {
    // Seamless periodic 1D value noise modulo `period` so u=0 and u=1 match 100% (ZERO seam!)
    const p = Math.max(1, Math.round(period));
    const kRaw = Math.floor(phase01);
    const f = phase01 - kRaw;
    const sf = f * f * (3 - 2 * f);
    const k0 = ((kRaw % p) + p) % p;
    const k1 = (k0 + 1) % p;
    const a = hash1(k0 * 73 + seed * 997) * 2 - 1;
    const b = hash1(k1 * 73 + seed * 997) * 2 - 1;
    return a + (b - a) * sf;
  }
  return 0;
}

/**
 * Grasshopper-style exact parametric period sampling:
 * Instead of sampling a fixed grid (which aliases & breaks at high repetitions),
 * each wave period gets its exact geometric corner/crest vertices!
 *  - Square: exact 4 corner vertices per tooth [innerStart, outerStart, outerEnd, innerEnd]
 *  - Sawtooth: exact 3 vertices per tooth [innerStart, outerPeak, innerDrop]
 *  - Sine: exact 6 vertices per period (every 60°)
 */
function buildLayerSamplePhases(hwType, reps, ptsPerLayerReq) {
  if (!hwType || hwType === "none" || hwType === "jitter") {
    const n = clamp(Math.round(ptsPerLayerReq), 24, 600);
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = { u: i / n, wOverride: null };
    return out;
  }
  const N = clamp(Math.round(reps), 1, 120);
  const out = [];
  if (hwType === "square") {
    // 4 exact Grasshopper corner vertices per square tooth (zero aliasing even at 100 reps!)
    const toothFrac = 0.44;
    const flankFrac = 0.04;
    for (let k = 0; k < N; k++) {
      out.push({ u: (k + 0.0) / N, wOverride: -1.0 });
      out.push({ u: (k + flankFrac) / N, wOverride: 1.0 });
      out.push({ u: (k + flankFrac + toothFrac) / N, wOverride: 1.0 });
      out.push({ u: (k + flankFrac * 2 + toothFrac) / N, wOverride: -1.0 });
    }
    return out;
  }
  if (hwType === "sawtooth") {
    for (let k = 0; k < N; k++) {
      out.push({ u: (k + 0.0) / N, wOverride: -1.0 });
      out.push({ u: (k + 0.84) / N, wOverride: 1.0 });
      out.push({ u: (k + 0.94) / N, wOverride: -1.0 });
    }
    return out;
  }
  // Sine: exact integer samples per period (min 6)
  const perWave = Math.max(6, Math.min(12, Math.round(ptsPerLayerReq / N)));
  const total = clamp(N * perWave, 24, 720);
  for (let i = 0; i < total; i++) out.push({ u: i / total, wOverride: null });
  return out;
}

/**
 * Evaluate Potterware / Clay Studio Pro 3D FFD Cage lattice offset at (u in [0,1), v in [0,1]).
 */
function evalCageOffset(cage, u01, v01) {
  if (!cage || !cage.enabled || !cage.handles || !cage.handles.length) return [0, 0, 0];
  const cols = cage.around || 8;
  const rows = cage.rings || 4;
  if (cage.handles.length !== cols * rows) return [0, 0, 0];

  const uf = (((u01 % 1) + 1) % 1) * cols;
  const vf = clamp(v01, 0, 1) * (rows - 1);
  const c0 = Math.floor(uf) % cols;
  const c1 = (c0 + 1) % cols;
  const r0 = Math.min(rows - 1, Math.floor(vf));
  const r1 = Math.min(rows - 1, r0 + 1);
  const tu = uf - Math.floor(uf);
  const tv = vf - r0;
  // Smooth Hermite interpolation across cage cells
  const su = tu * tu * (3 - 2 * tu);
  const sv = tv * tv * (3 - 2 * tv);

  const h00 = cage.handles[r0 * cols + c0];
  const h10 = cage.handles[r0 * cols + c1];
  const h01 = cage.handles[r1 * cols + c0];
  const h11 = cage.handles[r1 * cols + c1];

  const bilerp = (k) => {
    const a = h00[k] + (h10[k] - h00[k]) * su;
    const b = h01[k] + (h11[k] - h01[k]) * su;
    return a + (b - a) * sv;
  };
  return [bilerp("dr"), bilerp("dt"), bilerp("dz")];
}

/**
 * Point Protection Field (Clay Studio Pro): returns modifier exposure [0..1].
 * 0 = fully protected, 1 = fully exposed to Sculpt / FFD / Pattern modifiers.
 */
function evalProtectionWeight(v01, prot) {
  if (!prot || !prot.enabled) return 1.0;
  const bot = clamp(num(prot.bottomPct, 10) / 100, 0, 0.9);
  const top = clamp(num(prot.topPct, 10) / 100, 0, 0.9);
  const fall = Math.max(0.01, clamp(num(prot.falloffPct, 10) / 100, 0.01, 0.5));
  let w = 1.0;
  if (bot > 0) w = Math.min(w, smoothstep(bot, bot + fall, v01));
  if (top > 0) w = Math.min(w, 1.0 - smoothstep(1.0 - top - fall, 1.0 - top, v01));
  return prot.invert ? (1.0 - w) : w;
}

/**
 * Parse binary/ASCII STL or OBJ into radial ring slices for Clay Studio.
 */
export function parseMeshToRings(arrayBuffer, filename, upAxis = "Z") {
  const lower = (filename || "").toLowerCase();
  const tris = [];
  if (lower.endsWith(".obj")) {
    const txt = new TextDecoder().decode(arrayBuffer);
    const verts = [];
    for (const line of txt.split(/\r?\n/)) {
      const t = line.trim();
      if (t.startsWith("v ")) {
        const p = t.split(/\s+/);
        verts.push([parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3])]);
      } else if (t.startsWith("f ")) {
        const p = t.split(/\s+/).slice(1).map((tok) => parseInt(tok.split("/")[0], 10) - 1);
        for (let k = 1; k + 1 < p.length; k++) {
          const a = verts[p[0]], b = verts[p[k]], c = verts[p[k + 1]];
          if (a && b && c) tris.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        }
      }
    }
  } else {
    const dv = new DataView(arrayBuffer);
    const isBin = arrayBuffer.byteLength >= 84 && (84 + dv.getUint32(80, true) * 50 === arrayBuffer.byteLength);
    if (isBin) {
      const nT = dv.getUint32(80, true);
      for (let i = 0; i < nT; i++) {
        const o = 84 + i * 50 + 12;
        tris.push(
          dv.getFloat32(o, true), dv.getFloat32(o + 4, true), dv.getFloat32(o + 8, true),
          dv.getFloat32(o + 12, true), dv.getFloat32(o + 16, true), dv.getFloat32(o + 20, true),
          dv.getFloat32(o + 24, true), dv.getFloat32(o + 28, true), dv.getFloat32(o + 32, true)
        );
      }
    } else {
      const txt = new TextDecoder().decode(arrayBuffer);
      const re = /vertex\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)/g;
      let m; const tmp = [];
      while ((m = re.exec(txt)) !== null) tmp.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
      for (let i = 0; i + 8 < tmp.length; i += 9) tris.push(...tmp.slice(i, i + 9));
    }
  }
  if (tris.length < 9) throw new Error("No valid triangles found in mesh.");

  // Normalize Y-up to Z-up if requested
  if (upAxis === "Y") {
    for (let i = 0; i < tris.length; i += 3) {
      const y = tris[i + 1], z = tris[i + 2];
      tris[i + 1] = -z;
      tris[i + 2] = y;
    }
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < tris.length; i += 3) {
    const vx = tris[i], vy = tris[i + 1], vz = tris[i + 2];
    if (vx < minX) minX = vx; if (vx > maxX) maxX = vx;
    if (vy < minY) minY = vy; if (vy > maxY) maxY = vy;
    if (vz < minZ) minZ = vz; if (vz > maxZ) maxZ = vz;
  }
  const cx = 0.5 * (minX + maxX), cy = 0.5 * (minY + maxY);
  const height = Math.max(5, maxZ - minZ);
  const SLICES = 64, BINS = 128;
  const rings = [];
  const nT = tris.length / 9;

  for (let s = 0; s <= SLICES; s++) {
    const zSlice = minZ + (s / SLICES) * (height - 0.04) + 0.02;
    const maxR = new Float32Array(BINS);
    for (let t = 0; t < nT; t++) {
      const o = t * 9;
      const z0 = tris[o + 2], z1 = tris[o + 5], z2 = tris[o + 8];
      if ((z0 < zSlice && z1 < zSlice && z2 < zSlice) || (z0 > zSlice && z1 > zSlice && z2 > zSlice)) continue;
      for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
        const za = tris[o + a + 2], zb = tris[o + b + 2];
        if ((za <= zSlice && zb > zSlice) || (zb <= zSlice && za > zSlice)) {
          const f = (zSlice - za) / (zb - za);
          const ix = tris[o + a] + f * (tris[o + b] - tris[o + a]) - cx;
          const iy = tris[o + a + 1] + f * (tris[o + b + 1] - tris[o + a + 1]) - cy;
          const r = Math.hypot(ix, iy);
          const ang = Math.atan2(iy, ix);
          const bin = Math.min(BINS - 1, Math.floor(((ang >= 0 ? ang : ang + Math.PI * 2) / (Math.PI * 2)) * BINS));
          if (r > maxR[bin]) maxR[bin] = r;
        }
      }
    }
    let filled = 0;
    for (let b = 0; b < BINS; b++) if (maxR[b] > 0) filled++;
    if (filled < BINS * 0.25) continue;
    for (let b = 0; b < BINS; b++) {
      if (maxR[b] <= 0) {
        for (let off = 1; off < BINS; off++) {
          if (maxR[(b + off) % BINS] > 0) { maxR[b] = maxR[(b + off) % BINS]; break; }
          if (maxR[(b - off + BINS) % BINS] > 0) { maxR[b] = maxR[(b - off + BINS) % BINS]; break; }
        }
      }
    }
    rings.push({ v: s / SLICES, r: maxR });
  }
  if (rings.length < 2) throw new Error("Could not extract closed vessel slices from mesh.");
  return { name: filename, height, maxDiam: Math.max(maxX - minX, maxY - minY), rings, bins: BINS };
}

/**
 * Parse an SVG string into a single normalized closed contour ring (Clay Studio Pro SVG Object).
 */
export function parseSVGToContour(svgText, filename = "custom.svg") {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, "image/svg+xml");
  const svgEl = doc.querySelector("svg");
  if (!svgEl) throw new Error("Invalid SVG file.");
  const tempWrap = document.createElement("div");
  tempWrap.style.cssText = "position:fixed;left:-9999px;top:-9999px;visibility:hidden;";
  tempWrap.appendChild(svgEl);
  document.body.appendChild(tempWrap);

  const pts = [];
  try {
    const geom = svgEl.querySelector("path, polygon, polyline, rect, circle, ellipse");
    if (!geom || typeof geom.getTotalLength !== "function") {
      throw new Error("No vector path found in SVG.");
    }
    const total = geom.getTotalLength();
    const N = 160;
    for (let i = 0; i < N; i++) {
      const p = geom.getPointAtLength((i / N) * total);
      pts.push([p.x, -p.y]);
    }
  } finally {
    document.body.removeChild(tempWrap);
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const cx = 0.5 * (minX + maxX), cy = 0.5 * (minY + maxY);
  const scale = 1.0 / Math.max(1e-3, 0.5 * Math.max(maxX - minX, maxY - minY));
  const unitPts = pts.map(([x, y]) => [(x - cx) * scale, (y - cy) * scale]);
  return { name: filename, unitPts };
}

/**
 * Generate Base Layers (5 Potterware patterns: concentric, spiral, parallel, crosshatch, sunburst).
 */
function buildBaseMoves(footRing, baseLayers, pattern, spacing, baseScale, outlineRing, layerH, originX, originY, speedF) {
  const moves = [];
  if (baseLayers <= 0 || footRing.length < 8) return moves;

  const scaledFoot = footRing.map(([x, y]) => [x * baseScale, y * baseScale]);
  let maxR = 1;
  for (const [x, y] of scaledFoot) {
    const r = Math.hypot(x, y);
    if (r > maxR) maxR = r;
  }
  const step = Math.max(0.4, spacing);

  for (let bl = 0; bl < baseLayers; bl++) {
    const z = (bl + 1) * layerH;
    const outward = bl % 2 === 0;

    if (pattern === "spiral") {
      const turns = Math.max(3, Math.round(maxR / step));
      const ptsPerTurn = 96;
      const tot = turns * ptsPerTurn;
      // Start directly at exact center (r = 0) so the dome cap 100% seals the center with ZERO pinhole!
      for (let i = 0; i <= tot; i++) {
        const frac = outward ? (i / tot) : (1 - i / tot);
        const fIdx = (i % ptsPerTurn) / ptsPerTurn * scaledFoot.length;
        const i0 = Math.floor(fIdx) % scaledFoot.length;
        const i1 = (i0 + 1) % scaledFoot.length;
        const tf = fIdx - Math.floor(fIdx);
        const fx = scaledFoot[i0][0] + tf * (scaledFoot[i1][0] - scaledFoot[i0][0]);
        const fy = scaledFoot[i0][1] + tf * (scaledFoot[i1][1] - scaledFoot[i0][1]);
        moves.push({ x: originX + fx * frac, y: originY + fy * frac, z, travel: bl === 0 && i === 0, isBase: true, f: speedF, flowMult: 1.08 });
      }
      // One clean perimeter closing turn at constant r = 1.0 so the Archimedean spiral meets
      // the vessel wall 360° flush with ZERO crescent gap!
      if (outward) {
        for (let i = 1; i <= scaledFoot.length; i++) {
          const p = scaledFoot[i % scaledFoot.length];
          moves.push({ x: originX + p[0], y: originY + p[1], z, travel: false, isBase: true, f: speedF, flowMult: 1.04 });
        }
      }
    } else if (pattern === "concentric") {
      const rings = Math.max(3, Math.round((maxR - 1.5) / step));
      for (let s = 0; s < rings; s++) {
        const rk = outward ? (s + 1) : (rings - s);
        const frac = rk / rings;
        for (let i = 0; i <= scaledFoot.length; i++) {
          const p = scaledFoot[i % scaledFoot.length];
          moves.push({ x: originX + p[0] * frac, y: originY + p[1] * frac, z, travel: bl === 0 && s === 0 && i === 0, isBase: true, f: speedF, flowMult: 1.04 });
        }
      }
    } else if (pattern === "sunburst") {
      const rays = Math.max(12, Math.round((2 * Math.PI * maxR) / Math.max(2.0, step * 1.4)));
      for (let r = 0; r < rays; r++) {
        const idx = Math.floor((r / rays) * scaledFoot.length) % scaledFoot.length;
        const p = scaledFoot[idx];
        if (r % 2 === 0) {
          moves.push({ x: originX, y: originY, z, travel: bl === 0 && r === 0, isBase: true, f: speedF, flowMult: 1.0 });
          moves.push({ x: originX + p[0], y: originY + p[1], z, travel: false, isBase: true, f: speedF, flowMult: 1.0 });
        } else {
          moves.push({ x: originX + p[0], y: originY + p[1], z, travel: false, isBase: true, f: speedF, flowMult: 1.0 });
          moves.push({ x: originX, y: originY, z, travel: false, isBase: true, f: speedF, flowMult: 1.0 });
        }
      }
    } else {
      // Parallel lines or Crosshatch (alternates 90° each layer)
      const angleDeg = pattern === "crosshatch" ? ((bl % 2) * 90 + 45) : (bl * 45);
      const rad = (angleDeg * Math.PI) / 180;
      const ca = Math.cos(rad), sa = Math.sin(rad);
      const rotPoly = scaledFoot.map(([x, y]) => [x * ca + y * sa, -x * sa + y * ca]);
      let minY = Infinity, maxY = -Infinity;
      for (const [, ry] of rotPoly) { if (ry < minY) minY = ry; if (ry > maxY) maxY = ry; }
      let flip = false;
      for (let scan = minY + step * 0.5; scan < maxY; scan += step) {
        const hits = [];
        for (let i = 0; i < rotPoly.length; i++) {
          const a = rotPoly[i], b = rotPoly[(i + 1) % rotPoly.length];
          if ((a[1] <= scan && b[1] > scan) || (b[1] <= scan && a[1] > scan)) {
            const t = (scan - a[1]) / (b[1] - a[1]);
            hits.push(a[0] + t * (b[0] - a[0]));
          }
        }
        if (hits.length >= 2) {
          hits.sort((u, v) => u - v);
          const x0 = flip ? hits[hits.length - 1] : hits[0];
          const x1 = flip ? hits[0] : hits[hits.length - 1];
          const wx0 = x0 * ca - scan * sa, wy0 = x0 * sa + scan * ca;
          const wx1 = x1 * ca - scan * sa, wy1 = x1 * sa + scan * ca;
          moves.push({ x: originX + wx0, y: originY + wy0, z, travel: moves.length === 0, isBase: true, f: speedF, flowMult: 1.04 });
          moves.push({ x: originX + wx1, y: originY + wy1, z, travel: false, isBase: true, f: speedF, flowMult: 1.04 });
          flip = !flip;
        }
      }
    }

    // Only add an enclosing outline ring on open hatch/ray patterns (never double-draw on spiral/concentric!)
    if (outlineRing && pattern !== "spiral" && pattern !== "concentric") {
      for (let i = 0; i <= scaledFoot.length; i++) {
        const p = scaledFoot[i % scaledFoot.length];
        moves.push({ x: originX + p[0], y: originY + p[1], z, travel: false, isBase: true, f: speedF, flowMult: 1.02 });
      }
    }
  }
  return moves;
}

/**
 * Main Clay Studio Toolpath & Termite LDM Physics Engine.
 * Takes clean structured state -> returns { moves, renderData, stats, cageNodes }.
 */
export function generateClayToolpath(cfg) {
  const printer = getPrinter(cfg.printer.id);
  const nozzle = Math.max(0.2, num(cfg.printer.nozzle, printer.nozzle));
  const layerH = clamp(num(cfg.layers.layerH, printer.layerH), 0.15, 10.0);
  const beadW = Math.max(0.3, nozzle * 1.15);
  const speedPct = clamp(num(cfg.printer.speedPct, 100), 10, 500);
  const extrusionPct = clamp(num(cfg.printer.extrusionPct, 100), 10, 500);
  const baseSpeedF = Math.max(120, printer.speedF * (speedPct / 100));
  const ePerMmBase = computeEPerMm(printer, layerH, beadW, extrusionPct);

  const [originX, originY] = printer.center || [0, 0];
  const heightMm = clamp(num(cfg.shape.height, 120), 6, 1500);
  const maxDiamMm = clamp(num(cfg.shape.maxDiam, 100), 10, 1000);
  const scaleX = clamp(num(cfg.shape.scaleX, 1), 0.1, 3.0);
  const scaleY = clamp(num(cfg.shape.scaleY, 1), 0.1, 3.0);
  const scaleZ = clamp(num(cfg.shape.scaleZ, 1), 0.1, 3.0);
  const effHeight = heightMm * scaleZ;
  const sides = clamp(Math.round(num(cfg.shape.sides, 100)), 3, 360);
  const vSmooth = cfg.shape.verticalSmooth !== false;
  const hSmooth = cfg.shape.horizontalSmooth !== false;
  const twistRad = (num(cfg.shape.twist, 0) * Math.PI) / 180;

  // Normalize profile nodes so max radius matches maxDiamMm * 0.5
  const rawNodes = (cfg.shape.nodes || []).slice().sort((a, b) => a.z - b.z);
  let maxNodeR = 1;
  for (const nd of rawNodes) if (nd.r > maxNodeR) maxNodeR = nd.r;
  const rNormScale = (maxDiamMm * 0.5) / maxNodeR;
  const scaledNodes = rawNodes.map((nd) => ({ r: nd.r * rNormScale, z: nd.z }));

  // Base point evaluator for Profile / Imported Mesh / SVG Object
  const importedMesh = cfg.shape.source === "mesh" ? cfg.shape.importedMesh : null;
  const importedSvg = cfg.shape.source === "svg" ? cfg.shape.importedSvg : null;

  function evalBaseXY(u01, v01) {
    const ang = u01 * Math.PI * 2 + v01 * twistRad;
    if (importedMesh && importedMesh.rings && importedMesh.rings.length >= 2) {
      const rings = importedMesh.rings;
      const fi = clamp(v01, 0, 1) * (rings.length - 1);
      const i0 = Math.floor(fi), i1 = Math.min(rings.length - 1, i0 + 1);
      const tf = fi - i0;
      const uRot = (((ang / (Math.PI * 2)) % 1) + 1) % 1;
      const bi = Math.min(importedMesh.bins - 1, Math.floor(uRot * importedMesh.bins));
      const rRaw = rings[i0].r[bi] * (1 - tf) + rings[i1].r[bi] * tf;
      const rScaled = rRaw * (maxDiamMm / Math.max(1, importedMesh.maxDiam));
      return [Math.cos(ang) * rScaled * scaleX, Math.sin(ang) * rScaled * scaleY];
    }
    if (importedSvg && importedSvg.unitPts && importedSvg.unitPts.length >= 4) {
      const pts = importedSvg.unitPts;
      const f = (((u01 % 1) + 1) % 1) * pts.length;
      const i0 = Math.floor(f) % pts.length, i1 = (i0 + 1) % pts.length;
      const tf = f - Math.floor(f);
      let px = pts[i0][0] + tf * (pts[i1][0] - pts[i0][0]);
      let py = pts[i0][1] + tf * (pts[i1][1] - pts[i0][1]);
      const rProf = evalProfileR(v01, scaledNodes, vSmooth);
      const tw = v01 * twistRad, ct = Math.cos(tw), st = Math.sin(tw);
      const rx = (px * ct - py * st) * rProf * scaleX;
      const ry = (px * st + py * ct) * rProf * scaleY;
      return [rx, ry];
    }
    const rBase = evalProfileR(v01, scaledNodes, vSmooth);
    const polyFactor = evalPolygonRadiusFactor(u01 * Math.PI * 2, sides, hSmooth);
    const r = rBase * polyFactor;
    return [Math.cos(ang) * r * scaleX, Math.sin(ang) * r * scaleY];
  }

  // Texture & Wave settings
  const hw = cfg.texture.hWave || {};
  const vw = cfg.texture.vWave || {};
  const imgCfg = cfg.texture.image || {};
  const texEntry = (imgCfg.mode && imgCfg.mode !== "off" && imgCfg.id && imgCfg.id !== "none")
    ? getTexture(imgCfg.id)
    : null;

  // Sculpt, FFD Cage, Protection Field, Pattern Select
  const cage = cfg.sculpt.cage || {};
  const strokes = Array.isArray(cfg.sculpt.strokes) ? cfg.sculpt.strokes : [];
  const prot = cfg.sculpt.protection || {};
  const pat = cfg.sculpt.pattern || {};

  // Layers, Base, Skirt
  const baseLayers = clamp(Math.round(num(cfg.layers.baseLayers, 1)), 0, 5);
  const basePattern = cfg.layers.basePattern || "spiral";
  const baseSpacing = clamp(num(cfg.layers.baseSpacing, beadW * 0.92), 0.4, 20);
  const baseScale = clamp(num(cfg.layers.baseScale, 0.98), 0.6, 1.15);
  const baseOutline = cfg.layers.baseOutline !== false;
  const skirtOffset = clamp(num(cfg.layers.skirtOffset, 0), 0, 50);
  const wallCount = clamp(Math.round(num(cfg.layers.wallCount, 1)), 1, 4);
  const layerChange = cfg.layers.layerChange || "spiral";
  const seamRampLen = clamp(Math.round(num(cfg.layers.seamRampLen, 10)), 0, 40);
  const ptsPerLayerReq = clamp(Math.round(num(cfg.layers.pointsPerLayer, 180)), 24, 600);
  const hwRepsInt = Math.max(1, Math.round(num(hw.reps, 18)));
  const layerSamples = buildLayerSamplePhases(hw.type, hwRepsInt, ptsPerLayerReq);
  const ptsPerLayer = layerSamples.length;
  const smoothInnerWall = Boolean(cfg.layers.smoothInnerWall);

  // Termite LDM Physics
  const phys = cfg.layers.physics || {};
  const adaptiveFlowOn = phys.adaptiveFlow !== false;
  const cornerSlowOn = phys.cornerSlowdown !== false;
  const inrunMm = Math.max(0, num(phys.inrunMm, printer.heated ? 0 : 12));
  const endTaperMm = Math.max(0, num(phys.endTaperMm, printer.heated ? 0 : 8));
  const maxOverhangLim = clamp(num(phys.maxOverhangDeg, 38), 15, 65);

  const rawMoves = [];

  // Foot ring for skirt & base
  const footRing = [];
  for (let i = 0; i < 96; i++) footRing.push(evalBaseXY(i / 96, 0));

  // 1. Prime Skirt (Potterware / LDM)
  if (skirtOffset > 0.5) {
    const skirtSpeed = Math.max(240, baseSpeedF * 0.65);
    for (let i = 0; i <= footRing.length; i++) {
      const [fx, fy] = footRing[i % footRing.length];
      const r = Math.hypot(fx, fy) || 1;
      const sx = fx + (fx / r) * skirtOffset;
      const sy = fy + (fy / r) * skirtOffset;
      rawMoves.push({ x: originX + sx, y: originY + sy, z: layerH, travel: i === 0, isBase: true, f: skirtSpeed, flowMult: 1.05 });
    }
  }

  // 2. Base Layers
  if (baseLayers > 0) {
    const bm = buildBaseMoves(footRing, baseLayers, basePattern, baseSpacing, baseScale, baseOutline, layerH, originX, originY, baseSpeedF * 0.85);
    for (let i = 0; i < bm.length; i++) {
      if (i === 0 && rawMoves.length > 0) bm[i].travel = true;
      rawMoves.push(bm[i]);
    }
  }

  // 3. Wall Layers (Spiral or Seam Ramp, 1..4 walls)
  // Wall sits cleanly ON TOP OF the base layers (no z-fighting or double-extrusion on layer 1!)
  const zStart = baseLayers > 0 ? (baseLayers + 1) * layerH : layerH;
  const wallH = Math.max(layerH * 2, effHeight - zStart);
  const numLayers = clamp(Math.round(wallH / layerH), 3, 1800);
  const totalPts = numLayers * ptsPerLayer;

  // Evaluate modulated wall point at (u01, v01, layerIdx, ptIdxInLayer)
  function evalWallPoint(u01, v01, layerIdx, ptIdx, plainOnly = false, wOverride = null) {
    const [bx, by] = evalBaseXY(u01, v01);
    const r0 = Math.hypot(bx, by) || 1;
    let nx = bx / r0, ny = by / r0;
    let rx = bx, ry = by;
    let z = zStart + v01 * wallH;
    let flowMult = 1.0;

    if (plainOnly) return { rx, ry, z, nx, ny, flowMult };

    // Sample image texture if active
    let texVal = 0.5;
    let waveMask = 1.0;
    if (texEntry) {
      const tU = u01 * num(imgCfg.tilesU, 2) + num(imgCfg.posU, 0);
      const rawV = imgCfg.flipV ? (1.0 - v01) : v01;
      const tV = rawV * num(imgCfg.tilesV, 1) + num(imgCfg.posV, 0);
      texVal = sampleTexture(texEntry, tU, tV, imgCfg.channel || "L");
      if (imgCfg.invert) texVal = 1.0 - texVal;
      if (imgCfg.hard) texVal = texVal >= num(imgCfg.threshold, 0.5) ? 1.0 : 0.0;
      if (imgCfg.mode === "mask" || imgCfg.mode === "both") {
        waveMask = texVal;
      }
      if (imgCfg.mode === "relief" || imgCfg.mode === "both") {
        const depth = num(imgCfg.depth, 2.5);
        const fade = Math.min(smoothstep(0, 0.04, v01), 1.0 - smoothstep(0.96, 1.0, v01));
        const disp = (texVal - 0.5) * 2.0 * depth * fade;
        rx += nx * disp;
        ry += ny * disp;
      }
    }

    // Horizontal Waves (Potterware)
    if (hw.type && hw.type !== "none") {
      const sPct = clamp(num(hw.startPct, 4) / 100, 0, 0.99);
      const ePct = clamp(num(hw.endPct, 100) / 100, sPct + 0.01, 1.0);
      if (v01 >= sPct && v01 <= ePct) {
        const fi = clamp(num(hw.fadeInPct, 5) / 100, 0, 0.5);
        const fo = clamp(num(hw.fadeOutPct, 5) / 100, 0, 0.5);
        let env = 1.0;
        if (fi > 0) env = Math.min(env, smoothstep(sPct, sPct + fi, v01));
        // Only fade out vertical waves if they stop BEFORE the top rim (ePct < 100%);
        // fading out at the rim crushes peaks into previous layers and opens gaps in valleys!
        if (fo > 0 && ePct < 0.999) env = Math.min(env, 1.0 - smoothstep(ePct - fo, ePct, v01));

        const wavedBands = Math.max(1, Math.round(num(hw.wavedLayers, 1)));
        const plainBands = Math.max(0, Math.round(num(hw.plainLayers, 0)));
        const bandCycle = wavedBands + plainBands;
        const inBand = plainBands === 0 || (layerIdx % bandCycle) < wavedBands;

        if (inBand && env > 1e-4) {
          const ampOut = Math.max(0, num(hw.ampOut !== undefined ? hw.ampOut : hw.amp, 2.5));
          const ampIn = Math.max(0, num(hw.ampIn !== undefined ? hw.ampIn : hw.amp, 0.0));
          const offPerLayer = num(hw.layerOffset, 0.0);
          let wVal;
          if (wOverride !== null) {
            // Exact Grasshopper corner vertex (already positioned at rotated u01!)
            wVal = wOverride;
          } else {
            const rowPhase = (layerChange === "spiral" && plainBands === 0)
              ? (v01 * numLayers * offPerLayer)
              : (layerIdx * offPerLayer);
            wVal = evalWave(hw.type, u01 * hwRepsInt + rowPhase, num(hw.seed, 1), hwRepsInt);
          }
          // Separate Outward vs. Inward amplitude so ampIn = 0 keeps the inner cup wall 100% smooth & flat!
          const disp = (wVal >= 0 ? (wVal * ampOut) : (wVal * ampIn)) * env * waveMask;
          rx += nx * disp;
          ry += ny * disp;
        }
      }
    }

    // Vertical Waves (Potterware non-planar Z waves)
    if (vw.type && vw.type !== "none") {
      const sPct = clamp(num(vw.startPct, 10) / 100, 0, 0.99);
      const ePct = clamp(num(vw.endPct, 100) / 100, sPct + 0.01, 1.0);
      if (v01 >= sPct && v01 <= ePct) {
        const fi = clamp(num(vw.fadeInPct, 8) / 100, 0, 0.5);
        const fo = clamp(num(vw.fadeOutPct, 5) / 100, 0, 0.5);
        let env = 1.0;
        if (fi > 0) env = Math.min(env, smoothstep(sPct, sPct + fi, v01));
        // Only fade out vertical waves if they stop BEFORE the top rim (ePct < 100%);
        // fading out at the rim crushes peaks into previous layers and opens gaps in valleys!
        if (fo > 0 && ePct < 0.999) env = Math.min(env, 1.0 - smoothstep(ePct - fo, ePct, v01));
        if (vw.gradient === "top") env *= (v01 - sPct) / Math.max(0.01, ePct - sPct);
        else if (vw.gradient === "middle") env *= Math.sin(((v01 - sPct) / Math.max(0.01, ePct - sPct)) * Math.PI);
        const reps = Math.max(1, num(vw.reps, 8));
        const amp = num(vw.amp, 2.0);
        const wVal = evalWave(vw.type, u01 * reps, 7, reps);
        const mMask = imgCfg.maskVertical ? waveMask : 1.0;
        z = Math.max(layerH * 0.5, z + wVal * amp * env * mMask);
      }
    }

    // Protection Field weight for Sculpt / FFD / Pattern modifiers
    const protW = evalProtectionWeight(v01, prot);

    // 3D FFD Cage (Potterware 5.0 + Clay Studio Pro Point FFD)
    if (cage.enabled && protW > 1e-4) {
      const [dr, dt, dz] = evalCageOffset(cage, u01, v01);
      if (Math.abs(dr) > 1e-4) { rx += nx * dr * protW; ry += ny * dr * protW; }
      if (Math.abs(dt) > 1e-4) { rx += -ny * dt * protW; ry += nx * dt * protW; }
      if (Math.abs(dz) > 1e-4 && cage.nonPlanar !== false) z = Math.max(layerH * 0.5, z + dz * protW);
    }

    // Pattern Select & Radial Push (Clay Studio Pro / Gcode Visual Editor)
    if (pat.enabled && protW > 1e-4) {
      const selN = Math.max(1, Math.round(num(pat.selectN, 4)));
      const skipN = Math.max(0, Math.round(num(pat.skipN, 4)));
      const cyc = selN + skipN;
      const off = Math.round(num(pat.offset, 0)) + layerIdx * Math.round(num(pat.layerShift, 0));
      const pos = (((ptIdx + off) % cyc) + cyc) % cyc;
      if (pos < selN) {
        const edgeFade = pat.falloff && selN >= 3
          ? Math.sin(((pos + 0.5) / selN) * Math.PI)
          : 1.0;
        const push = num(pat.radialPush, 0) * edgeFade * protW;
        rx += nx * push;
        ry += ny * push;
        flowMult *= 1.0 + (num(pat.flowMult, 1.0) - 1.0) * edgeFade * protW;
      }
    }

    // 3D Sculpt Brush Strokes (Potterware 5.0 + Gcode Visual Editor)
    if (strokes.length > 0 && protW > 1e-4) {
      for (let s = 0; s < strokes.length; s++) {
        const st = strokes[s];
        const symList = [[st.x, st.y]];
        if (st.symmetry === "mirror") {
          symList.push([-st.x, st.y]);
        } else if (st.symmetry === "radial") {
          const copies = 6;
          for (let c = 1; c < copies; c++) {
            const a = (c / copies) * Math.PI * 2;
            symList.push([st.x * Math.cos(a) - st.y * Math.sin(a), st.x * Math.sin(a) + st.y * Math.cos(a)]);
          }
        }
        const r2 = st.radius * st.radius;
        for (const [sx, sy] of symList) {
          const d2 = (rx - sx) ** 2 + (ry - sy) ** 2 + (z - st.z) ** 2;
          if (d2 >= r2) continue;
          const t = 1.0 - Math.sqrt(d2) / st.radius;
          const f = t * t * (3 - 2 * t) * protW;
          if (st.mode === "pull") { rx += nx * st.strength * f; ry += ny * st.strength * f; }
          else if (st.mode === "push") { rx -= nx * st.strength * f; ry -= ny * st.strength * f; }
          else if (st.mode === "lift") { z = Math.max(layerH * 0.5, z + st.strength * f); }
          else if (st.mode === "flow_up") { flowMult *= 1.0 + st.strength * 0.22 * f; }
          else if (st.mode === "flow_down") { flowMult *= Math.max(0.2, 1.0 - st.strength * 0.18 * f); }
          else if (st.mode === "smooth" || st.mode === "erase") {
            const k = st.mode === "erase" ? clamp(f * 0.9, 0, 1) : clamp(f * 0.55, 0, 1);
            rx = rx + (bx - rx) * k;
            ry = ry + (by - ry) * k;
            z = z + ((zStart + v01 * wallH) - z) * k;
          }
        }
      }
    }

    return { rx, ry, z, nx, ny, flowMult };
  }

  // Emit Wall Geometry
  const hwOffPerLayer = num(hw.layerOffset, 0.0);
  if (wallCount === 1 && layerChange === "spiral") {
    for (let i = 0; i <= totalPts; i++) {
      const v01 = i / totalPts;
      const layerIdx = Math.floor(i / ptsPerLayer);
      const ptIdx = i % ptsPerLayer;
      const smp = layerSamples[ptIdx];
      // For Grasshopper exact corner waves (Square / Sawtooth), rotate the tooth positions cleanly per layer!
      const uShift = smp.wOverride !== null ? ((layerIdx * hwOffPerLayer) / hwRepsInt) : 0;
      const u01 = (((smp.u + uShift) % 1) + 1) % 1;
      const pt = evalWallPoint(u01, v01, layerIdx, ptIdx, false, smp.wOverride);
      rawMoves.push({
        x: originX + pt.rx,
        y: originY + pt.ry,
        z: pt.z,
        travel: i === 0 && rawMoves.length === 0,
        isBase: false,
        f: baseSpeedF,
        flowMult: pt.flowMult,
        layerIdx,
        ptIdx,
        u01,
      });
    }
  } else {
    // Layer-by-layer with Seam Ramp & Multi-Wall support
    const shellStep = Math.max(0.3, beadW * 0.92);
    for (let l = 0; l < numLayers; l++) {
      const vLayer = l / Math.max(1, numLayers - 1);
      const seamShift = (cfg.layers.seamMode === "twist") ? ((l * 0.03) % 1) : (num(cfg.layers.seamPos, 0) / 10);
      const ringPts = [];
      for (let p = 0; p < ptsPerLayer; p++) {
        const smp = layerSamples[p];
        const uShift = smp.wOverride !== null ? ((l * hwOffPerLayer) / hwRepsInt) : 0;
        const u01 = (((smp.u + uShift + seamShift) % 1) + 1) % 1;
        let vEff = vLayer;
        if (seamRampLen > 0 && p >= ptsPerLayer - seamRampLen) {
          const rampFrac = (p - (ptsPerLayer - seamRampLen)) / Math.max(1, seamRampLen);
          vEff = Math.min(1, vLayer + rampFrac / Math.max(1, numLayers - 1));
        }
        ringPts.push(evalWallPoint(u01, vEff, l, p, false, smp.wOverride));
      }

      // Inner walls first (smooth & watertight if smoothInnerWall is enabled), then outer textured wall
      for (let w = wallCount - 1; w >= 0; w--) {
        const inset = w * shellStep;
        for (let p = 0; p <= ptsPerLayer; p++) {
          const idx = p % ptsPerLayer;
          let pt = ringPts[idx];
          if (w > 0 && smoothInnerWall) {
            const smp = layerSamples[idx];
            const u01 = (((smp.u + seamShift) % 1) + 1) % 1;
            let vEff = vLayer;
            if (seamRampLen > 0 && idx >= ptsPerLayer - seamRampLen) {
              const rampFrac = (idx - (ptsPerLayer - seamRampLen)) / Math.max(1, seamRampLen);
              vEff = Math.min(1, vLayer + rampFrac / Math.max(1, numLayers - 1));
            }
            pt = evalWallPoint(u01, vEff, l, idx, true, null);
          }
          const rCur = Math.hypot(pt.rx, pt.ry);
          const effIn = Math.min(inset, Math.max(0, rCur - 3));
          rawMoves.push({
            x: originX + pt.rx - pt.nx * effIn,
            y: originY + pt.ry - pt.ny * effIn,
            z: pt.z,
            travel: p === 0 && w === wallCount - 1 && l === 0 && rawMoves.length === 0,
            isBase: false,
            f: baseSpeedF,
            flowMult: w === 0 ? pt.flowMult : 1.0,
            layerIdx: l,
            ptIdx: idx,
          });
        }
      }
    }
  }

  // ==========================================================================
  // 4. TERMITE LDM CLAY PHYSICS PASS
  // ==========================================================================
  const M = rawMoves.length;
  const distFromStart = new Float32Array(M);
  const distToEnd = new Float32Array(M);
  let iS = 0;
  while (iS < M) {
    if (rawMoves[iS].travel) { iS++; continue; }
    let iE = iS;
    while (iE + 1 < M && !rawMoves[iE + 1].travel) iE++;
    let acc = 0;
    for (let j = iS; j <= iE; j++) {
      if (j > 0) acc += Math.hypot(rawMoves[j].x - rawMoves[j - 1].x, rawMoves[j].y - rawMoves[j - 1].y, rawMoves[j].z - rawMoves[j - 1].z);
      distFromStart[j] = acc;
    }
    for (let j = iS; j <= iE; j++) distToEnd[j] = Math.max(0, acc - distFromStart[j]);
    iS = iE + 1;
  }

  // Angular supporting-layer tracker (interpolated) for true Overhang & smooth Adaptive localH
  const SUP_BINS = 128;
  const supR = new Float32Array(SUP_BINS).fill(-1);
  const supZ = new Float32Array(SUP_BINS).fill(-1);
  const pending = [];
  const LAG = Math.max(24, Math.floor(ptsPerLayer * 0.45));
  const nomArea = obroundArea(beadW, layerH);

  // Termite Intersection / Crossing Control: exact 3D-Z guarded spatial hash
  // Only triggers when two non-adjacent segments are genuinely on the SAME height (|dz| < 0.45 * layerH),
  // never falsely colliding consecutive turns of a smooth ascending spiral!
  const cellSize = Math.max(0.6, beadW * 0.65);
  const cellVisits = new Map();

  const moves = new Array(M);
  let totalPathMm = 0, totalE = 0, estTimeS = 0;
  let maxOverhang = 0, overhangWarnCount = 0, maxSlope = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let outOfBounds = 0;

  const isCircle = printer.bedShape === "circle";
  const radLim = printer.bedW * 0.5 + 0.5;

  for (let i = 0; i < M; i++) {
    const cur = rawMoves[i];
    if (i === 0 || cur.travel) {
      moves[i] = { x: cur.x, y: cur.y, z: cur.z, e: 0, f: printer.travelF, travel: true, overhang: 0, slope: 0, localH: layerH, epm: 0 };
      continue;
    }
    const prv = rawMoves[i - 1];
    const dx = cur.x - prv.x, dy = cur.y - prv.y, dz = cur.z - prv.z;
    const len3d = Math.hypot(dx, dy, dz);
    const xy = Math.hypot(dx, dy);
    const slope = xy > 1e-5 ? (Math.atan2(Math.abs(dz), xy) * 180) / Math.PI : 0;

    // Exact supporting point directly below on the previous revolution (zero angular-bin aliasing on pentagons/polygons!)
    let overhang = 0;
    let localH = layerH;
    const prevLayerStep = wallCount === 1 && layerChange === "spiral" ? ptsPerLayer : (wallCount * (ptsPerLayer + 1));
    if (!cur.isBase && i >= prevLayerStep) {
      const below = rawMoves[i - prevLayerStep];
      if (below && !below.isBase && !below.travel && cur.z > below.z + 0.05) {
        const dzB = cur.z - below.z;
        if (dzB > 0.25 * layerH && dzB < 1.85 * layerH) {
          localH = dzB;
          const drXY = Math.hypot(cur.x - below.x, cur.y - below.y);
          overhang = (Math.atan2(drXY, dzB) * 180) / Math.PI;
        }
      }
    }

    let localFlow = cur.flowMult || 1.0;
    let localSpeed = cur.f || baseSpeedF;

    if (adaptiveFlowOn && !cur.isBase) {
      const aLoc = obroundArea(beadW, clamp(localH, layerH * 0.35, layerH * 2.2));
      localFlow *= clamp(aLoc / nomArea, 0.38, 2.1);
    }
    if (slope > 12) localSpeed *= Math.max(0.35, 1.0 - (slope - 12) / 45);

    if (cornerSlowOn && i + 1 < M && !rawMoves[i + 1].travel && xy > 1e-4) {
      const nxt = rawMoves[i + 1];
      const ndx = nxt.x - cur.x, ndy = nxt.y - cur.y;
      const nxy = Math.hypot(ndx, ndy);
      if (nxy > 1e-4) {
        const cosA = clamp((dx * ndx + dy * ndy) / (xy * nxy), -1, 1);
        const turnDeg = (Math.acos(cosA) * 180) / Math.PI;
        if (turnDeg > 18) localSpeed *= clamp(1.0 - (turnDeg - 18) / 120, 0.42, 1.0);
      }
    }
    // Track physical deposited flow separately from pneumatic pressure-lag compensation (inrun/endTaper)
    // so the 3D bead preview shows real deposited clay thickness rather than motor E pressure relief!
    const depositedFlow = localFlow;
    if (inrunMm > 0.5 && distFromStart[i] < inrunMm) {
      const tIn = smoothstep(0, inrunMm, distFromStart[i]);
      localSpeed *= 0.55 + 0.45 * tIn;
      localFlow *= 0.78 + 0.22 * tIn;
    }
    if (endTaperMm > 0.5 && distToEnd[i] < endTaperMm) {
      const tOut = smoothstep(0, endTaperMm, distToEnd[i]);
      localFlow *= 0.28 + 0.72 * tOut;
    }

    // Termite Intersection / Crossing Flow Control: only throttle when truly crossing on the SAME Z height & region
    const gx = Math.round(cur.x / cellSize);
    const gy = Math.round(cur.y / cellSize);
    const vKey = `${gx}_${gy}`;
    const prev = cellVisits.get(vKey);
    if (prev && prev.isBase === cur.isBase && (i - prev.idx) > 16 && Math.abs(cur.z - prev.z) < layerH * 0.35) {
      localFlow *= 0.55;
    }
    cellVisits.set(vKey, { idx: i, z: cur.z, isBase: cur.isBase });

    localSpeed = Math.max(120, localSpeed);
    const eVal = Math.max(0, len3d * ePerMmBase * localFlow);
    const visualEpm = ePerMmBase * depositedFlow;

    moves[i] = { x: cur.x, y: cur.y, z: cur.z, e: eVal, f: localSpeed, travel: false, overhang, slope, localH, epm: visualEpm };

    totalPathMm += len3d;
    totalE += eVal;
    estTimeS += len3d / Math.max(localSpeed / 60, 0.5);
    if (overhang > maxOverhang) maxOverhang = overhang;
    if (overhang > maxOverhangLim) overhangWarnCount++;
    if (slope > maxSlope) maxSlope = slope;

    if (cur.x < minX) minX = cur.x; if (cur.x > maxX) maxX = cur.x;
    if (cur.y < minY) minY = cur.y; if (cur.y > maxY) maxY = cur.y;
    if (cur.z < minZ) minZ = cur.z; if (cur.z > maxZ) maxZ = cur.z;

    if (isCircle) {
      if (Math.hypot(cur.x - originX, cur.y - originY) > radLim || cur.z > printer.bedH) outOfBounds++;
    } else {
      if (cur.x < -0.5 || cur.x > printer.bedW + 0.5 || cur.y < -0.5 || cur.y > printer.bedD + 0.5 || cur.z > printer.bedH) outOfBounds++;
    }
  }

  // Pack compact render buffers for 60fps Three.js volumetric bead rendering
  const totalSegs = Math.max(0, moves.length - 1);
  const stride = Math.max(1, Math.ceil(totalSegs / 80000));
  const packed = Math.ceil(totalSegs / stride);
  const coords = new Float32Array(packed * 6);
  const overhangs = new Float32Array(packed);
  const slopes = new Float32Array(packed);
  const localHs = new Float32Array(packed);
  const speeds = new Float32Array(packed);
  const flows = new Float32Array(packed);
  const extruding = new Uint8Array(packed);

  let k = 0;
  for (let i = stride; i < moves.length && k < packed; i += stride) {
    const a = moves[i - stride], b = moves[i];
    const o6 = k * 6;
    coords[o6] = a.x; coords[o6 + 1] = a.y; coords[o6 + 2] = a.z;
    coords[o6 + 3] = b.x; coords[o6 + 4] = b.y; coords[o6 + 5] = b.z;
    overhangs[k] = b.overhang;
    slopes[k] = b.slope;
    localHs[k] = b.localH;
    speeds[k] = b.f;
    flows[k] = b.epm;
    extruding[k] = b.travel ? 0 : 1;
    k++;
  }

  // Compute 3D FFD Cage handle world positions for interactive 3D gizmos
  const cageNodes = [];
  if (cage.enabled && cage.handles && cage.handles.length) {
    const cols = cage.around || 8;
    const rows = cage.rings || 4;
    for (let r = 0; r < rows; r++) {
      const v01 = r / Math.max(1, rows - 1);
      for (let c = 0; c < cols; c++) {
        const u01 = c / cols;
        const [bx, by] = evalBaseXY(u01, v01);
        const r0 = Math.hypot(bx, by) || 1;
        const nx = bx / r0, ny = by / r0;
        const h = cage.handles[r * cols + c] || { dr: 0, dt: 0, dz: 0 };
        cageNodes.push({
          idx: r * cols + c,
          r, c,
          x: originX + bx + nx * (h.dr + 4) - ny * h.dt,
          y: originY + by + ny * (h.dr + 4) + nx * h.dt,
          z: zStart + v01 * wallH + h.dz,
          nx, ny,
        });
      }
    }
  }

  if (!Number.isFinite(minX)) minX = maxX = minY = maxY = minZ = maxZ = 0;
  const clayMl = (totalPathMm * nomArea) / 1000.0;
  const canisterMl = Math.max(50, num(cfg.printer.canisterMl, printer.canisterMl || 1000));

  return {
    moves,
    cageNodes,
    renderData: { count: k, coords, overhangs, slopes, localHs, speeds, flows, extruding },
    stats: {
      layers: numLayers + baseLayers,
      pathM: totalPathMm / 1000.0,
      timeMin: estTimeS / 60.0,
      clayMl,
      canisterPct: (clayMl / canisterMl) * 100,
      beadW,
      layerH,
      maxOverhang,
      overhangLim: maxOverhangLim,
      overhangWarnCount,
      maxSlope,
      fitsBed: outOfBounds === 0,
      outOfBounds,
      bounds: { minX, maxX, minY, maxY, minZ, maxZ, w: maxX - minX, d: maxY - minY, h: maxZ - Math.min(0, minZ) },
    },
  };
}
