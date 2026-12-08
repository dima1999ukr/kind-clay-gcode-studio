/**
 * Clay Studio — Ceramic & LDM Printer Database + G-code / OBJ / STL Exporters
 * Covers Delta WASP, 3D Potter (Potterbot), LUTUM, and FDM reference profiles.
 */

export const PRINTERS = {
  wasp_2040: {
    id: "wasp_2040",
    name: "Delta WASP 2040 Clay",
    brand: "WASP",
    bedShape: "circle",
    bedW: 200,
    bedD: 200,
    bedH: 400,
    center: [0, 0],
    nozzle: 2.0,
    layerH: 1.2,
    speedF: 1200,
    travelF: 3600,
    ePerMmRef: 0.25,
    refW: 2.2,
    refH: 1.2,
    canisterMl: 3000,
    pauseCmd: "M0 ; Refill clay",
    heated: false,
    startGcode: [
      "; Clay Studio — Delta WASP 2040 Clay (LDM)",
      "G21 ; Millimeters",
      "G90 ; Absolute positioning",
      "M83 ; Relative extrusion",
      "G28 ; Home delta",
      "G92 E0",
    ].join("\n"),
    endGcode: [
      "; End Delta WASP 2040 Clay",
      "G91",
      "G1 E-4.0 F600 ; Relieve pressure",
      "G1 Z15 F1800 ; Safe lift",
      "G90",
      "G28 ; Home",
      "M84 ; Motors off",
    ].join("\n"),
  },
  wasp_40100: {
    id: "wasp_40100",
    name: "Delta WASP 40100 LDM",
    brand: "WASP",
    bedShape: "circle",
    bedW: 400,
    bedD: 400,
    bedH: 1000,
    center: [0, 0],
    nozzle: 4.0,
    layerH: 2.0,
    speedF: 1800,
    travelF: 4200,
    ePerMmRef: 0.42,
    refW: 4.4,
    refH: 2.0,
    canisterMl: 5000,
    pauseCmd: "M0 ; Refill clay tank",
    heated: false,
    startGcode: "; Clay Studio — Delta WASP 40100 LDM\nG21\nG90\nM83\nG28\nG92 E0",
    endGcode: "G91\nG1 E-6.0 F600\nG1 Z25 F1800\nG90\nG28\nM84",
  },
  potterbot_10_pro: {
    id: "potterbot_10_pro",
    name: "Potterbot 10 Pro",
    brand: "3D Potter",
    bedShape: "rect",
    bedW: 415,
    bedD: 405,
    bedH: 500,
    center: [207.5, 202.5],
    nozzle: 4.0,
    layerH: 1.5,
    speedF: 1800,
    travelF: 3600,
    ePerMmRef: 0.35,
    refW: 4.2,
    refH: 1.5,
    canisterMl: 2000,
    pauseCmd: "M600 ; Refill clay tube",
    heated: false,
    startGcode: "; Clay Studio — Potterbot 10 Pro\nG21\nG90\nM83\nG28\nG92 E0",
    endGcode: "G91\nG1 Z20 F1500\nG90\nG0 X10 Y10 F3000\nM84",
  },
  potterbot_10_micro: {
    id: "potterbot_10_micro",
    name: "Potterbot 10 Micro",
    brand: "3D Potter",
    bedShape: "rect",
    bedW: 280,
    bedD: 265,
    bedH: 305,
    center: [140, 132.5],
    nozzle: 3.0,
    layerH: 1.4,
    speedF: 1600,
    travelF: 3200,
    ePerMmRef: 0.30,
    refW: 3.3,
    refH: 1.4,
    canisterMl: 1000,
    pauseCmd: "M600 ; Refill clay tube",
    heated: false,
    startGcode: "; Clay Studio — Potterbot 10 Micro\nG21\nG90\nM83\nG28\nG92 E0",
    endGcode: "G91\nG1 Z15 F1500\nG90\nG0 X10 Y10 F3000\nM84",
  },
  potterbot_10_xl: {
    id: "potterbot_10_xl",
    name: "Potterbot 10 XL",
    brand: "3D Potter",
    bedShape: "rect",
    bedW: 490,
    bedD: 490,
    bedH: 600,
    center: [245, 245],
    nozzle: 6.0,
    layerH: 2.5,
    speedF: 1800,
    travelF: 3600,
    ePerMmRef: 0.55,
    refW: 6.4,
    refH: 2.5,
    canisterMl: 4000,
    pauseCmd: "M600 ; Refill clay tube",
    heated: false,
    startGcode: "; Clay Studio — Potterbot 10 XL\nG21\nG90\nM83\nG28\nG92 E0",
    endGcode: "G91\nG1 Z25 F1500\nG90\nG0 X10 Y10 F3000\nM84",
  },
  lutum_5: {
    id: "lutum_5",
    name: "LUTUM 5 Ceramic",
    brand: "LUTUM",
    bedShape: "rect",
    bedW: 430,
    bedD: 450,
    bedH: 600,
    center: [215, 225],
    nozzle: 3.0,
    layerH: 1.5,
    speedF: 2000,
    travelF: 4000,
    ePerMmRef: 0.30,
    refW: 3.3,
    refH: 1.5,
    canisterMl: 2500,
    pauseCmd: "M0 ; Refill LUTUM cartridge",
    heated: false,
    startGcode: "; Clay Studio — LUTUM 5\nG21\nG90\nM83\nG28\nG92 E0",
    endGcode: "G91\nG1 E-3.0 F600\nG1 Z20 F1800\nG90\nG28 X Y\nM84",
  },
  ender_5_s1: {
    id: "ender_5_s1",
    name: "Creality Ender-5 S1 (PLA)",
    brand: "Creality",
    bedShape: "rect",
    bedW: 220,
    bedD: 220,
    bedH: 280,
    center: [110, 110],
    nozzle: 0.4,
    layerH: 0.24,
    speedF: 1800,
    travelF: 6000,
    filamentD: 1.75,
    canisterMl: 800,
    pauseCmd: "M0 ; Pause",
    heated: true,
    startGcode: "; Clay Studio — Ender-5 S1 (PLA)\nG21\nG90\nM83\nM140 S60\nM104 S205\nG28\nM190 S60\nM109 S205\nM106 S204\nG92 E0",
    endGcode: "G91\nG1 E-1.2 F2400\nG1 Z15 F1200\nG90\nG0 X10 Y205 F6000\nM106 S0\nM104 S0\nM140 S0\nM84",
  },
};

export function getPrinter(id) {
  return PRINTERS[id] || PRINTERS.wasp_2040;
}

export function obroundArea(w, h) {
  const bw = Math.max(0.05, w);
  const bh = Math.max(0.04, h);
  return bw >= bh
    ? (bw - bh) * bh + Math.PI * (bh * 0.5) * (bh * 0.5)
    : Math.PI * (bw * 0.5) * (bh * 0.5);
}

export function computeEPerMm(printer, layerH, beadW, extrusionPct = 100) {
  const mult = Math.max(0.05, extrusionPct / 100);
  const area = obroundArea(beadW, layerH);
  if (!printer.heated) {
    const refArea = obroundArea(printer.refW || 2.2, printer.refH || 1.2);
    return (printer.ePerMmRef || 0.25) * (area / Math.max(0.05, refArea)) * mult;
  }
  const filArea = Math.PI * ((printer.filamentD || 1.75) * 0.5) ** 2;
  return (area / filArea) * mult;
}

/**
 * Serialize toolpath moves into clean print-ready G-code (supports multi-copy grid,
 * canister refill markers, prime before skirt, and rim wipe).
 */
export function buildGcode(moves, printer, stats, opts = {}) {
  const copiesX = Math.max(1, Math.min(6, Math.round(opts.copiesX || 1)));
  const copiesY = Math.max(1, Math.min(6, Math.round(opts.copiesY || 1)));
  const copyGap = Math.max(5, Number(opts.copyGap) || 20);
  const canisterMl = Math.max(50, Number(opts.canisterMl) || printer.canisterMl || 1000);
  const primeMm = Math.max(0, Number(opts.primeMm) || 0);
  const wipeDist = Math.max(0, Number(opts.wipeDist) || 0);
  const wipeLift = Math.max(0, Number(opts.wipeLift) || 0);
  const startG = (opts.startGcode || printer.startGcode || "").trim();
  const endG = (opts.endGcode || printer.endGcode || "").trim();

  const spanX = (stats.bounds.maxX - stats.bounds.minX) + copyGap;
  const spanY = (stats.bounds.maxY - stats.bounds.minY) + copyGap;

  const lines = [
    `; =========================================================`,
    `; Generated by Clay Studio`,
    `; Printer: ${printer.name}`,
    `; Layers: ${stats.layers} | Est. time: ${stats.timeMin.toFixed(1)} min | Clay: ${stats.clayMl.toFixed(1)} ml`,
    `; Bead: ${stats.beadW.toFixed(2)} x ${stats.layerH.toFixed(2)} mm | Max overhang: ${stats.maxOverhang.toFixed(1)} deg`,
    `; =========================================================`,
    startG,
  ];

  if (primeMm > 0) {
    lines.push(`; Prime clay before skirt`);
    lines.push(`G1 E${primeMm.toFixed(2)} F420`);
  }

  let accClayMl = 0;
  let nextRefillMl = canisterMl;
  const volPerMm = obroundArea(stats.beadW, stats.layerH) / 1000.0; // ml per mm of path

  for (let cy = 0; cy < copiesY; cy++) {
    for (let cx = 0; cx < copiesX; cx++) {
      const offX = (cx - (copiesX - 1) * 0.5) * spanX;
      const offY = (cy - (copiesY - 1) * 0.5) * spanY;
      if (copiesX * copiesY > 1) {
        lines.push(`; --- COPY (${cx + 1}, ${cy + 1}) ---`);
      }
      let prev = null;
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        const x = m.x + offX;
        const y = m.y + offY;
        const z = m.z;
        if (i === 0) {
          lines.push(`G0 Z${(z + 8).toFixed(3)} F${Math.round(printer.travelF)}`);
          lines.push(`G0 X${x.toFixed(3)} Y${y.toFixed(3)} F${Math.round(printer.travelF)}`);
          lines.push(`G1 Z${z.toFixed(3)} F600`);
        } else if (m.travel || m.e <= 1e-6) {
          lines.push(`G0 X${x.toFixed(3)} Y${y.toFixed(3)} Z${z.toFixed(3)} F${Math.round(m.f)}`);
        } else {
          if (prev) {
            const d = Math.hypot(x - prev.x, y - prev.y, z - prev.z);
            accClayMl += d * volPerMm;
            if (accClayMl >= nextRefillMl) {
              lines.push(`; REFILL CLAY HERE (~${Math.round(accClayMl)} ml used)`);
              lines.push(printer.pauseCmd || "M0 ; Refill clay");
              nextRefillMl += canisterMl;
            }
          }
          lines.push(`G1 X${x.toFixed(3)} Y${y.toFixed(3)} Z${z.toFixed(3)} E${m.e.toFixed(4)} F${Math.round(m.f)}`);
        }
        prev = { x, y, z };
      }

      // Potterware-style Rim Wipe at top of piece
      if (wipeDist > 0.2 && moves.length > 2) {
        const last = moves[moves.length - 1];
        const prevM = moves[moves.length - 2];
        const dx = last.x - prevM.x;
        const dy = last.y - prevM.y;
        const d = Math.hypot(dx, dy) || 1;
        const wx = last.x + offX + (dx / d) * wipeDist;
        const wy = last.y + offY + (dy / d) * wipeDist;
        const wz = last.z + wipeLift;
        lines.push(`; Wipe off rim`);
        lines.push(`G1 X${wx.toFixed(3)} Y${wy.toFixed(3)} Z${wz.toFixed(3)} E0 F${Math.round(printer.speedF * 0.8)}`);
      }
    }
  }

  lines.push(endG);
  return lines.join("\n") + "\n";
}

/**
 * Export bare toolpath polyline as Wavefront .obj (Potterware feature).
 */
export function buildToolpathOBJ(moves) {
  const lines = ["# Clay Studio — Toolpath OBJ"];
  const chains = [];
  let cur = [];
  let vIdx = 1;
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (m.travel && cur.length > 0) {
      if (cur.length >= 2) chains.push(cur);
      cur = [];
    }
    lines.push(`v ${m.x.toFixed(3)} ${m.y.toFixed(3)} ${m.z.toFixed(3)}`);
    cur.push(vIdx++);
  }
  if (cur.length >= 2) chains.push(cur);
  for (const ch of chains) {
    lines.push(`l ${ch.join(" ")}`);
  }
  return lines.join("\n") + "\n";
}

/**
 * Export Three.js solid bead BufferGeometry as binary STL (Potterware feature).
 */
export function buildBinarySTLFromGeometry(geometry) {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
  const buf = new ArrayBuffer(84 + triCount * 50);
  const dv = new DataView(buf);
  const header = "Clay Studio Solid Bead Mesh STL";
  for (let i = 0; i < header.length; i++) dv.setUint8(i, header.charCodeAt(i));
  dv.setUint32(80, triCount, true);

  let off = 84;
  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    // Convert Three.js Y-up (x, y, z) -> CAD Z-up (x, -z, y)
    const x0 = pos.getX(i0), y0 = -pos.getZ(i0), z0 = pos.getY(i0);
    const x1 = pos.getX(i1), y1 = -pos.getZ(i1), z1 = pos.getY(i1);
    const x2 = pos.getX(i2), y2 = -pos.getZ(i2), z2 = pos.getY(i2);
    const ux = x1 - x0, uy = y1 - y0, uz = z1 - z0;
    const vx = x2 - x0, vy = y2 - y0, vz = z2 - z0;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;

    dv.setFloat32(off, nx, true); dv.setFloat32(off + 4, ny, true); dv.setFloat32(off + 8, nz, true);
    dv.setFloat32(off + 12, x0, true); dv.setFloat32(off + 16, y0, true); dv.setFloat32(off + 20, z0, true);
    dv.setFloat32(off + 24, x1, true); dv.setFloat32(off + 28, y1, true); dv.setFloat32(off + 32, z1, true);
    dv.setFloat32(off + 36, x2, true); dv.setFloat32(off + 40, y2, true); dv.setFloat32(off + 44, z2, true);
    dv.setUint16(off + 48, 0, true);
    off += 50;
  }
  return buf;
}
