/**
 * Clay Studio — Potterware 12-Texture Relief & Mask Library + Custom Image Loader
 * Generates seamless tileable greyscale heightmaps + thumbnail data URLs.
 */

export const TEXTURE_LIST = [
  { id: "coral",   label: "Coral" },
  { id: "cells",   label: "Cells" },
  { id: "stone",   label: "Stone" },
  { id: "flutes",  label: "Flutes" },
  { id: "twist",   label: "Twist" },
  { id: "ripples", label: "Ripples" },
  { id: "chevron", label: "Chevron" },
  { id: "checker", label: "Checker" },
  { id: "dots",    label: "Dots" },
  { id: "brick",   label: "Brick" },
  { id: "scales",  label: "Scales" },
  { id: "weave",   label: "Weave" },
];

const CACHE = new Map();

function hash2(ix, iy) {
  let h = (ix * 374761393 + iy * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function tileNoise(u, v, fu, fv) {
  const x = (((u % 1) + 1) % 1) * fu;
  const y = (((v % 1) + 1) % 1) * fv;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % fu) + fu) % fu, x1 = (x0 + 1) % fu;
  const y0 = ((iy % fv) + fv) % fv, y1 = (y0 + 1) % fv;
  const n00 = hash2(x0, y0), n10 = hash2(x1, y0);
  const n01 = hash2(x0, y1), n11 = hash2(x1, y1);
  return (n00 + (n10 - n00) * sx) * (1 - sy) + (n01 + (n11 - n01) * sx) * sy;
}

function makeVoronoi(w, h, count, ridgeMode) {
  let seed = ridgeMode ? 1337 : 42;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pts = Array.from({ length: count }, () => [rand(), rand()]);
  const grid = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      let d1 = 1e9, d2 = 1e9;
      for (let k = 0; k < pts.length; k++) {
        let du = Math.abs(u - pts[k][0]); if (du > 0.5) du = 1 - du;
        let dv = Math.abs(v - pts[k][1]); if (dv > 0.5) dv = 1 - dv;
        const d = Math.hypot(du, dv);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
      }
      grid[y * w + x] = ridgeMode
        ? Math.max(0, Math.min(1, 1.0 - (d2 - d1) * 9.5))
        : Math.max(0, Math.min(1, 1.0 - d1 * 4.5));
    }
  }
  return grid;
}

export function getTexture(id) {
  if (!id || id === "none") return null;
  if (CACHE.has(id)) return CACHE.get(id);

  const w = 128, h = 128;
  let grid = new Float32Array(w * h);

  if (id === "cells") {
    grid = makeVoronoi(w, h, 24, true);
  } else if (id === "stone") {
    grid = makeVoronoi(w, h, 20, false);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = tileNoise(x / w, y / h, 10, 10) * 0.35;
        grid[y * w + x] = Math.max(0, Math.min(1, grid[y * w + x] * 0.78 + n));
      }
    }
  } else if (id === "coral") {
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const w1 = tileNoise(u, v, 8, 8);
        const w2 = tileNoise(u + w1 * 0.22, v + w1 * 0.18, 14, 14);
        const ridge = Math.abs(Math.sin((u * 6 + w2 * 2.2) * Math.PI * 2));
        grid[y * w + x] = Math.pow(ridge, 0.75);
      }
    }
  } else if (id === "flutes") {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / w;
        grid[y * w + x] = 0.5 + 0.5 * Math.cos(u * 12 * Math.PI * 2);
      }
    }
  } else if (id === "twist") {
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        grid[y * w + x] = 0.5 + 0.5 * Math.sin((u * 8 + v * 3) * Math.PI * 2);
      }
    }
  } else if (id === "ripples") {
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const wave = Math.sin((v * 7 + 0.25 * Math.sin(u * 4 * Math.PI * 2)) * Math.PI * 2);
        grid[y * w + x] = 0.5 + 0.5 * wave;
      }
    }
  } else if (id === "chevron") {
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const tri = Math.abs(((u * 6) % 1) * 2 - 1);
        grid[y * w + x] = 0.5 + 0.5 * Math.sin((v * 8 + tri * 1.4) * Math.PI * 2);
      }
    }
  } else if (id === "checker") {
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const sx = Math.sin(u * 6 * Math.PI * 2);
        const sy = Math.sin(v * 6 * Math.PI * 2);
        grid[y * w + x] = 0.5 + 0.5 * Math.tanh(4.0 * sx * sy);
      }
    }
  } else if (id === "dots") {
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const row = Math.floor(v * 6);
        const du = ((u * 6 + (row % 2) * 0.5) % 1) - 0.5;
        const dv = ((v * 6) % 1) - 0.5;
        const d = Math.hypot(du, dv);
        const t = Math.max(0, Math.min(1, 1 - d * 2.5));
        grid[y * w + x] = t * t * (3 - 2 * t);
      }
    }
  } else if (id === "brick") {
    for (let y = 0; y < h; y++) {
      const v = y / h;
      const row = Math.floor(v * 8);
      const fv = (v * 8) % 1;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const fu = (u * 4 + (row % 2) * 0.5) % 1;
        const mortar = (fv < 0.14 || fv > 0.86 || fu < 0.08 || fu > 0.92);
        grid[y * w + x] = mortar ? 0.05 : 0.95;
      }
    }
  } else if (id === "scales") {
    // Print-ready upright scales: ramp gradually OUTWARD as Z rises (self-supporting!)
    // and step cleanly INWARD at the top of each scale (zero floating overhangs!).
    for (let y = 0; y < h; y++) {
      const v = y / h;
      const row = Math.floor(v * 6);
      const fv = 1.0 - ((v * 6) % 1);
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const fu = ((u * 6 + (row % 2) * 0.5) % 1) - 0.5;
        const arc = Math.hypot(fu, fv * 0.9);
        grid[y * w + x] = Math.max(0, Math.min(1, 1.0 - arc * 1.45));
      }
    }
  } else if (id === "weave") {
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const ix = Math.floor(u * 8), iy = Math.floor(v * 8);
        const fx = (u * 8) % 1, fy = (v * 8) % 1;
        const over = (ix + iy) % 2 === 0;
        const strandA = Math.sin(fx * Math.PI);
        const strandB = Math.sin(fy * Math.PI);
        grid[y * w + x] = over ? (0.35 + 0.65 * strandA) : (0.35 + 0.65 * strandB);
      }
    }
  }

  const entry = { id, width: w, height: h, grid, r: grid, g: grid, b: grid };
  CACHE.set(id, entry);
  return entry;
}

export async function registerCustomTexture(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
  const w = Math.max(16, Math.round(bmp.width * scale));
  const h = Math.max(16, Math.round(bmp.height * scale));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  ctx.drawImage(bmp, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  const rArr = new Float32Array(w * h);
  const gArr = new Float32Array(w * h);
  const bArr = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const dstY = h - 1 - y;
    for (let x = 0; x < w; x++) {
      const i4 = (y * w + x) * 4;
      const rr = data[i4] / 255, gg = data[i4 + 1] / 255, bb = data[i4 + 2] / 255;
      rArr[dstY * w + x] = rr;
      gArr[dstY * w + x] = gg;
      bArr[dstY * w + x] = bb;
      lum[dstY * w + x] = 0.299 * rr + 0.587 * gg + 0.114 * bb;
    }
  }
  const entry = { id: "custom", name: file.name, width: w, height: h, grid: lum, r: rArr, g: gArr, b: bArr };
  CACHE.set("custom", entry);
  return entry;
}

export function sampleTexture(tex, u, v, channel = "L") {
  if (!tex) return 0.5;
  const arr = channel === "R" ? tex.r : channel === "G" ? tex.g : channel === "B" ? tex.b : tex.grid;
  const { width: w, height: h } = tex;
  const uf = (((u % 1) + 1) % 1) * (w - 1);
  const vf = Math.max(0, Math.min(1, v)) * (h - 1);
  const x0 = Math.floor(uf), y0 = Math.floor(vf);
  const x1 = (x0 + 1) % w, y1 = Math.min(h - 1, y0 + 1);
  const tx = uf - x0, ty = vf - y0;
  const v00 = arr[y0 * w + x0], v10 = arr[y0 * w + x1];
  const v01 = arr[y1 * w + x0], v11 = arr[y1 * w + x1];
  return (v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty;
}

export function renderTextureThumbnail(id) {
  const tex = getTexture(id);
  if (!tex) return "";
  const c = document.createElement("canvas");
  c.width = 48; c.height = 48;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(48, 48);
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      const val = sampleTexture(tex, x / 48, 1 - y / 48, "L");
      const i4 = (y * 48 + x) * 4;
      // Warm clay-toned thumbnail preview
      img.data[i4]     = Math.round(115 + val * 125);
      img.data[i4 + 1] = Math.round(82 + val * 115);
      img.data[i4 + 2] = Math.round(68 + val * 105);
      img.data[i4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}
