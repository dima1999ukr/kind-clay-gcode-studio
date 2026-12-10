/**
 * Clay Studio — Studio-Grade Three.js 3D Viewport
 * Solid capped outward-normal obround clay bead renderer, Potterware gradient shading,
 * soft shadows, interactive 3D Sculpt Brush, interactive 3D FFD Cage, and playback scrubber.
 */

import * as THREE from "../vendor/three.module.min.js";
import { OrbitControls } from "../vendor/OrbitControls.js";

const FINISH_PRESETS = {
  raw:       { roughness: 0.78, metalness: 0.02 },
  porcelain: { roughness: 0.34, metalness: 0.03 },
  stoneware: { roughness: 0.66, metalness: 0.05 },
  celadon:   { roughness: 0.24, metalness: 0.06 },
};

function clearGroup(grp) {
  while (grp.children.length) {
    const ch = grp.children.pop();
    if (ch.geometry) ch.geometry.dispose();
    if (ch.material) {
      if (Array.isArray(ch.material)) ch.material.forEach((m) => m.dispose());
      else ch.material.dispose();
    }
  }
}

function heatRamp(t) {
  const c = Math.max(0, Math.min(1, t));
  if (c < 0.5) {
    const k = c * 2;
    return [0.14 + (0.92 - 0.14) * k, 0.66 + (0.62 - 0.66) * k, 0.36 + (0.12 - 0.36) * k];
  }
  const k = (c - 0.5) * 2;
  return [0.92 + (0.86 - 0.92) * k, 0.62 + (0.18 - 0.62) * k, 0.12 + (0.18 - 0.12) * k];
}

function makeOakWoodTexture() {
  if (makeOakWoodTexture._tex) return makeOakWoodTexture._tex;
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  // Warm Scandinavian light oak base
  ctx.fillStyle = "#cbb294";
  ctx.fillRect(0, 0, 512, 512);
  let seed = 101;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // Subtle wood grain fibers
  for (let i = 0; i < 260; i++) {
    const y = rand() * 512;
    const h = 1 + rand() * 4;
    const dark = rand() > 0.45;
    ctx.fillStyle = dark ? `rgba(118, 86, 56, ${0.04 + rand() * 0.08})` : `rgba(235, 218, 194, ${0.05 + rand() * 0.08})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 64) {
      ctx.lineTo(x, y + Math.sin(x * 0.012 + i) * 3.5);
    }
    ctx.lineTo(512, y + h);
    ctx.lineTo(0, y + h);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.3);
  makeOakWoodTexture._tex = tex;
  return tex;
}

function buildPhotoshootCoffeeTable(group, isDark) {
  // All dimensions are 100% TRUE-TO-SCALE in millimeters (1 Three.js unit = 1 mm)!
  const oakTex = makeOakWoodTexture();
  const oakMat = new THREE.MeshStandardMaterial({
    map: oakTex,
    color: isDark ? 0x9b8168 : 0xe4d2bc,
    roughness: 0.76,
    metalness: 0.02,
  });

  // 1. Rounded-edge oak tabletop (900 x 560 x 26 mm), top flush at y = 0
  const tw = 900, td = 560, th = 26, r = 28;
  const shape = new THREE.Shape();
  shape.moveTo(-tw / 2 + r, -td / 2);
  shape.lineTo(tw / 2 - r, -td / 2);
  shape.quadraticCurveTo(tw / 2, -td / 2, tw / 2, -td / 2 + r);
  shape.lineTo(tw / 2, td / 2 - r);
  shape.quadraticCurveTo(tw / 2, td / 2, tw / 2 - r, td / 2);
  shape.lineTo(-tw / 2 + r, td / 2);
  shape.quadraticCurveTo(-tw / 2, td / 2, -tw / 2, td / 2 - r);
  shape.lineTo(-tw / 2, -td / 2 + r);
  shape.quadraticCurveTo(-tw / 2, -td / 2, -tw / 2 + r, -td / 2);

  const topGeo = new THREE.ExtrudeGeometry(shape, { depth: th, bevelEnabled: true, bevelThickness: 3, bevelSize: 3, bevelSegments: 3 });
  topGeo.rotateX(Math.PI / 2);
  const topMesh = new THREE.Mesh(topGeo, oakMat);
  topMesh.position.y = -3; // top bevel sits cleanly at y = 0
  topMesh.receiveShadow = true;
  topMesh.castShadow = true;
  group.add(topMesh);

  // 2. Four tapered Scandinavian oak legs (350 mm tall)
  const legH = 350;
  const legGeo = new THREE.CylinderGeometry(14, 21, legH, 16);
  const legOffsets = [
    [-tw / 2 + 78, -td / 2 + 72],
    [tw / 2 - 78, -td / 2 + 72],
    [-tw / 2 + 78, td / 2 - 72],
    [tw / 2 - 78, td / 2 - 72],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, oakMat);
    leg.position.set(lx, -th - legH * 0.5, lz);
    leg.rotation.z = lx > 0 ? 0.05 : -0.05;
    leg.rotation.x = lz > 0 ? -0.05 : 0.05;
    leg.castShadow = true;
    leg.receiveShadow = true;
    group.add(leg);
  }

  // 3. Soft woven studio rug below the coffee table (1800 x 1300 mm)
  const rugGeo = new THREE.BoxGeometry(1800, 8, 1300);
  const rugMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x262422 : 0xe8e0d5,
    roughness: 0.96,
    metalness: 0.0,
  });
  const rug = new THREE.Mesh(rugGeo, rugMat);
  rug.position.y = -th - legH - 4;
  rug.receiveShadow = true;
  group.add(rug);

  // 4. Scale Reference Prop A: Stacked hardcover architecture books (240x175x22 mm & 205x150x18 mm)
  const book1 = new THREE.Mesh(
    new THREE.BoxGeometry(240, 22, 175),
    new THREE.MeshStandardMaterial({ color: isDark ? 0x3b3835 : 0xebe5dc, roughness: 0.88 })
  );
  book1.position.set(-255, 11, -110);
  book1.rotation.y = 0.22;
  book1.castShadow = true;
  book1.receiveShadow = true;
  group.add(book1);

  const book2 = new THREE.Mesh(
    new THREE.BoxGeometry(205, 18, 150),
    new THREE.MeshStandardMaterial({ color: isDark ? 0x4f4a45 : 0x47423e, roughness: 0.85 })
  );
  book2.position.set(-250, 22 + 9, -108);
  book2.rotation.y = 0.34;
  book2.castShadow = true;
  book2.receiveShadow = true;
  group.add(book2);

  // 5. Scale Reference Prop B: Minimalist travertine coaster (Ø 98 mm x 9 mm) + small stone pebble
  const coaster = new THREE.Mesh(
    new THREE.CylinderGeometry(49, 49, 9, 36),
    new THREE.MeshStandardMaterial({ color: isDark ? 0x5c554c : 0xddd2c3, roughness: 0.90 })
  );
  coaster.position.set(225, 4.5, 110);
  coaster.castShadow = true;
  coaster.receiveShadow = true;
  group.add(coaster);

  const pebble = new THREE.Mesh(
    new THREE.SphereGeometry(22, 20, 14),
    new THREE.MeshStandardMaterial({ color: isDark ? 0x6b6660 : 0x8e867c, roughness: 0.82 })
  );
  pebble.scale.set(1.2, 0.58, 0.92);
  pebble.position.set(220, 9 + 12, 105);
  pebble.castShadow = true;
  pebble.receiveShadow = true;
  group.add(pebble);
}

export class ClayViewport {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.bedCenter = [0, 0];
    this.playbackRatio = 1.0;
    this.playing = false;
    this.totalIndices = 0;
    this.activeMesh = null;
    this.lastRenderData = null;
    this.lastStats = null;
    this.theme = "light"; // light (Potterware) | dark (Clay Studio Pro)

    // Brush & Cage interaction state
    this.brushMode = "off";
    this.brushRadius = 16;
    this.selectedCageSet = new Set();
    this.cageHandleMeshes = [];

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.5, 5000);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;

    // Warm Ceramic Studio 3-point lighting
    this.hemi = new THREE.HemisphereLight(0xfffcf8, 0x9b8b7e, 0.92);
    this.scene.add(this.hemi);

    this.keyLight = new THREE.DirectionalLight(0xfff6ec, 1.32);
    this.keyLight.position.set(160, 280, 190);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 20;
    this.keyLight.shadow.camera.far = 800;
    this.keyLight.shadow.camera.left = -160;
    this.keyLight.shadow.camera.right = 160;
    this.keyLight.shadow.camera.top = 240;
    this.keyLight.shadow.camera.bottom = -140;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.04;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xd4e2ff, 0.48);
    this.rimLight.position.set(-180, 160, -160);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xffe6cc, 0.35);
    this.fillLight.position.set(40, 80, -180);
    this.scene.add(this.fillLight);

    this.bedGroup = new THREE.Group();
    this.clayGroup = new THREE.Group();
    this.cageGroup = new THREE.Group();
    this.scene.add(this.bedGroup, this.clayGroup, this.cageGroup);

    // Nozzle indicator & live solid playback tip cap
    const nozGeo = new THREE.ConeGeometry(2.4, 8, 16);
    nozGeo.rotateX(Math.PI);
    this.nozzleMesh = new THREE.Mesh(nozGeo, new THREE.MeshStandardMaterial({ color: 0xc97b54, metalness: 0.35, roughness: 0.35 }));
    this.nozzleMesh.visible = false;
    this.scene.add(this.nozzleMesh);

    this.tipCapMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xa9776a, roughness: 0.72, metalness: 0.02 })
    );
    this.tipCapMesh.visible = false;
    this.scene.add(this.tipCapMesh);

    // 3D Brush cursor sphere
    this.brushCursor = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xc97b54, wireframe: true, transparent: true, opacity: 0.55, depthTest: false })
    );
    this.brushCursor.visible = false;
    this.scene.add(this.brushCursor);

    this._setupPointerInteraction();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    this._animate();
  }

  toThree(px, py, pz) {
    return new THREE.Vector3(px - this.bedCenter[0], pz, -(py - this.bedCenter[1]));
  }

  setTheme(theme) {
    this.theme = theme === "dark" ? "dark" : "light";
    if (this.theme === "dark") {
      this.hemi.color.setHex(0xe8eefc);
      this.hemi.groundColor.setHex(0x282320);
      this.hemi.intensity = 0.85;
      this.keyLight.intensity = 1.42;
    } else {
      this.hemi.color.setHex(0xfffcf8);
      this.hemi.groundColor.setHex(0xb8a89a);
      this.hemi.intensity = 0.95;
      this.keyLight.intensity = 1.28;
    }
  }

  setBrushState(mode, radius) {
    this.brushMode = mode || "off";
    this.brushRadius = radius || 16;
    const isBrush = this.brushMode !== "off";
    this.controls.mouseButtons.LEFT = isBrush ? null : THREE.MOUSE.ROTATE;
    this.controls.mouseButtons.RIGHT = isBrush ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
    if (!isBrush) this.brushCursor.visible = false;
  }

  buildBed(printer, bedStyle = "outline") {
    clearGroup(this.bedGroup);
    this.bedCenter = printer.center || [0, 0];
    if (bedStyle === "hide") return;

    const isDark = this.theme === "dark";
    if (bedStyle === "table") {
      this.keyLight.shadow.camera.left = -480;
      this.keyLight.shadow.camera.right = 480;
      this.keyLight.shadow.camera.top = 380;
      this.keyLight.shadow.camera.bottom = -380;
      this.keyLight.shadow.camera.far = 1400;
      this.keyLight.shadow.camera.updateProjectionMatrix();
      buildPhotoshootCoffeeTable(this.bedGroup, isDark);
      return;
    }
    this.keyLight.shadow.camera.left = -160;
    this.keyLight.shadow.camera.right = 160;
    this.keyLight.shadow.camera.top = 240;
    this.keyLight.shadow.camera.bottom = -140;
    this.keyLight.shadow.camera.far = 800;
    this.keyLight.shadow.camera.updateProjectionMatrix();
    const lineCol = isDark ? 0x3a4152 : 0xc8beb3;
    const accentCol = isDark ? 0x4f6ef7 : 0xc97b54;

    // Soft studio shadow receiver disc/plane (invisible except for shadow!)
    const shadowMat = new THREE.ShadowMaterial({ opacity: isDark ? 0.42 : 0.16 });
    if (printer.bedShape === "circle") {
      const r = printer.bedW * 0.5;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 72).rotateX(-Math.PI / 2), shadowMat);
      disc.receiveShadow = true;
      this.bedGroup.add(disc);

      if (bedStyle === "surface") {
        const surf = new THREE.Mesh(
          new THREE.CircleGeometry(r, 72).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: isDark ? 0x171a22 : 0xede6dc, transparent: true, opacity: 0.72 })
        );
        surf.position.y = -0.05;
        this.bedGroup.add(surf);
      }

      const ringPts = [];
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        ringPts.push(new THREE.Vector3(Math.cos(a) * r, 0.08, Math.sin(a) * r));
      }
      this.bedGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(ringPts),
        new THREE.LineBasicMaterial({ color: accentCol, transparent: true, opacity: 0.72 })
      ));

      // Subtle inner crosshair & half ring
      const midPts = [];
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        midPts.push(new THREE.Vector3(Math.cos(a) * r * 0.5, 0.06, Math.sin(a) * r * 0.5));
      }
      this.bedGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(midPts),
        new THREE.LineBasicMaterial({ color: lineCol, transparent: true, opacity: 0.55 })
      ));
      const cross = [
        new THREE.Vector3(-r, 0.06, 0), new THREE.Vector3(r, 0.06, 0),
        new THREE.Vector3(0, 0.06, -r), new THREE.Vector3(0, 0.06, r),
      ];
      this.bedGroup.add(new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(cross),
        new THREE.LineBasicMaterial({ color: lineCol, transparent: true, opacity: 0.35 })
      ));
    } else {
      const w = printer.bedW, d = printer.bedD;
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), shadowMat);
      plane.receiveShadow = true;
      this.bedGroup.add(plane);

      if (bedStyle === "surface") {
        const surf = new THREE.Mesh(
          new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: isDark ? 0x171a22 : 0xede6dc, transparent: true, opacity: 0.72 })
        );
        surf.position.y = -0.05;
        this.bedGroup.add(surf);
      }

      const hw = w * 0.5, hd = d * 0.5;
      const rectPts = [
        new THREE.Vector3(-hw, 0.08, -hd), new THREE.Vector3(hw, 0.08, -hd),
        new THREE.Vector3(hw, 0.08, hd), new THREE.Vector3(-hw, 0.08, hd),
        new THREE.Vector3(-hw, 0.08, -hd),
      ];
      this.bedGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(rectPts),
        new THREE.LineBasicMaterial({ color: accentCol, transparent: true, opacity: 0.72 })
      ));

      const grid = new THREE.GridHelper(Math.max(w, d), 20, lineCol, lineCol);
      grid.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      grid.position.y = 0.05;
      grid.material.transparent = true;
      grid.material.opacity = isDark ? 0.25 : 0.35;
      this.bedGroup.add(grid);
    }
  }

  /**
   * Build solid, capped, outward-normal obround clay bead mesh OR wire toolpath.
   */
  updateModel(renderData, stats, viewCfg, cageNodes = [], selectedCageSet = null) {
    clearGroup(this.clayGroup);
    this.activeMesh = null;
    this.totalIndices = 0;
    this.lastRenderData = renderData;
    this.lastStats = stats;
    this.selectedCageSet = selectedCageSet instanceof Set ? selectedCageSet : new Set(selectedCageSet >= 0 ? [selectedCageSet] : []);

    if (!renderData || renderData.count === 0) return;

    const mode = viewCfg.displayMode || "bead"; // bead | wire | overhang | flow | speed
    const cx = this.bedCenter[0], cy = this.bedCenter[1];
    const { count, coords, overhangs, localHs, speeds, flows, extruding } = renderData;

    if (mode === "wire") {
      const extVerts = [];
      const trvVerts = [];
      for (let i = 0; i < count; i++) {
        const o6 = i * 6;
        const arr = extruding[i] ? extVerts : trvVerts;
        arr.push(
          coords[o6] - cx, coords[o6 + 2], -(coords[o6 + 1] - cy),
          coords[o6 + 3] - cx, coords[o6 + 5], -(coords[o6 + 4] - cy)
        );
      }
      if (extVerts.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(extVerts, 3));
        const wireCol = this.theme === "dark" ? 0x6ea0ff : 0x7c5344;
        const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: wireCol }));
        this.activeMesh = lines;
        this.totalIndices = extVerts.length / 3;
        this.clayGroup.add(lines);
      }
      if (trvVerts.length) {
        const tg = new THREE.BufferGeometry();
        tg.setAttribute("position", new THREE.Float32BufferAttribute(trvVerts, 3));
        this.clayGroup.add(new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: 0x999999, transparent: true, opacity: 0.35 })));
      }
      this.updateCage(cageNodes, this.selectedCageSet);
      this.setPlaybackRatio(this.playbackRatio);
      return;
    }

    // Extract continuous extruding chains
    const chains = [];
    let cur = null;
    let minSp = Infinity, maxSp = 301, maxFl = 0.01;
    const flowSamples = [];

    for (let i = 0; i < count; i++) {
      if (!extruding[i]) { cur = null; continue; }
      const o6 = i * 6;
      const x0 = coords[o6] - cx, y0 = coords[o6 + 2], z0 = -(coords[o6 + 1] - cy);
      const x1 = coords[o6 + 3] - cx, y1 = coords[o6 + 5], z1 = -(coords[o6 + 4] - cy);
      const sp = speeds[i], fl = flows[i], ov = overhangs[i], lh = localHs[i];
      if (sp < minSp) minSp = sp; if (sp > maxSp) maxSp = sp;
      if (fl > maxFl) maxFl = fl;
      if (fl > 1e-6) flowSamples.push(fl);

      if (!cur) {
        cur = [
          { x: x0, y: y0, z: z0, fl, ov, lh, sp },
          { x: x1, y: y1, z: z1, fl, ov, lh, sp },
        ];
        chains.push(cur);
      } else {
        const last = cur[cur.length - 1];
        if (Math.hypot(x0 - last.x, y0 - last.y, z0 - last.z) > 0.6) {
          cur = [
            { x: x0, y: y0, z: z0, fl, ov, lh, sp },
            { x: x1, y: y1, z: z1, fl, ov, lh, sp },
          ];
          chains.push(cur);
        } else if (Math.hypot(x1 - last.x, y1 - last.y, z1 - last.z) > 1e-3) {
          cur.push({ x: x1, y: y1, z: z1, fl, ov, lh, sp });
        }
      }
    }

    let baseFlow = 0.25;
    if (flowSamples.length) {
      flowSamples.sort((a, b) => a - b);
      baseFlow = Math.max(1e-5, flowSamples[Math.floor(flowSamples.length * 0.5)]);
    }

    const RADIAL = mode === "bead" ? 14 : 10;
    const ringX = new Float32Array(RADIAL);
    const ringY = new Float32Array(RADIAL);
    const ringAO = new Float32Array(RADIAL);
    for (let s = 0; s < RADIAL; s++) {
      const a = (s / RADIAL) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      ringX[s] = Math.sign(ca) * Math.pow(Math.abs(ca), 0.86);
      ringY[s] = Math.sign(sa) * Math.pow(Math.abs(sa), 0.76);
      ringAO[s] = mode === "bead" ? (0.76 + 0.28 * Math.abs(ca)) : (0.88 + 0.14 * Math.abs(ca));
    }

    let totalVerts = 0, totalTris = 0;
    for (const ch of chains) {
      if (ch.length < 2) continue;
      totalVerts += ch.length * RADIAL + 2;
      totalTris += (ch.length - 1) * RADIAL * 2 + RADIAL * 2;
    }
    if (totalVerts === 0) return;

    const positions = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);
    const indices = new Uint32Array(totalTris * 3);

    const colBottom = new THREE.Color(viewCfg.clayColor || "#a9776a");
    const colTop = new THREE.Color(viewCfg.rimColor || "#f2c9bf");
    const useGrad = viewCfg.colorGradient !== false;
    const maxZ = Math.max(1, stats.bounds.maxZ || 100);
    const ovLim = stats.overhangLim || 38;
    const baseW = stats.beadW * 1.04;
    const baseH = Math.max(stats.layerH * 1.12, stats.beadW * 0.48);

    const tPrev = new THREE.Vector3(), tNext = new THREE.Vector3(), tang = new THREE.Vector3();
    const side = new THREE.Vector3(), upLoc = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0), altUp = new THREE.Vector3(1, 0, 0);
    const tmpCol = new THREE.Color();

    let vOff = 0, iOff = 0;

    for (const ch of chains) {
      const n = ch.length;
      if (n < 2) continue;
      const startV = vOff;
      let ftx = 1, fty = 0, ftz = 0, frx = baseW * 0.5, fCol = [colBottom.r, colBottom.g, colBottom.b];
      let ltx = 1, lty = 0, ltz = 0, lrx = baseW * 0.5, lCol = [colTop.r, colTop.g, colTop.b];

      for (let i = 0; i < n; i++) {
        const p = ch[i];
        if (i === 0) tang.set(ch[1].x - p.x, ch[1].y - p.y, ch[1].z - p.z);
        else if (i === n - 1) tang.set(p.x - ch[n - 2].x, p.y - ch[n - 2].y, p.z - ch[n - 2].z);
        else {
          tPrev.set(p.x - ch[i - 1].x, p.y - ch[i - 1].y, p.z - ch[i - 1].z).normalize();
          tNext.set(ch[i + 1].x - p.x, ch[i + 1].y - p.y, ch[i + 1].z - p.z).normalize();
          tang.addVectors(tPrev, tNext);
        }
        if (tang.lengthSq() < 1e-8) tang.set(1, 0, 0); else tang.normalize();

        // Mathematically verified RIGHT-HANDED Parallel-Transport Frame: side x upLoc = +tang
        // Proof: tang=(0,0,1), upRef=(0,1,0) => side = upRef x tang = (+1,0,0), upLoc = tang x side = (0,+1,0)
        // => side x upLoc = (+1,0,0) x (0,+1,0) = (0,0,+1) = +tang!
        if (i === 0) {
          const uRef = Math.abs(tang.y) > 0.95 ? altUp : worldUp;
          side.crossVectors(uRef, tang).normalize();
          upLoc.crossVectors(tang, side).normalize();
        } else {
          upLoc.addScaledVector(tang, -upLoc.dot(tang));
          if (upLoc.lengthSq() < 1e-5) {
            const uRef = Math.abs(tang.y) > 0.95 ? altUp : worldUp;
            side.crossVectors(uRef, tang).normalize();
            upLoc.crossVectors(tang, side).normalize();
          } else {
            upLoc.normalize();
            if (Math.abs(tang.y) < 0.85) {
              upLoc.lerp(worldUp, 0.35);
              upLoc.addScaledVector(tang, -upLoc.dot(tang)).normalize();
            }
            side.crossVectors(upLoc, tang).normalize();
          }
        }

        const flRatio = Math.max(0.25, Math.min(3.0, p.fl / baseFlow));
        const hRatio = Math.max(0.55, Math.min(1.85, (p.lh || stats.layerH) / Math.max(0.1, stats.layerH)));
        const rx = 0.5 * baseW * Math.pow(flRatio, 0.52);
        const ry = 0.5 * baseH * Math.pow(flRatio, 0.35) * Math.pow(hRatio, 0.42);

        let cr, cg, cb;
        if (mode === "bead") {
          const zFrac = Math.max(0, Math.min(1, p.y / maxZ));
          if (useGrad) tmpCol.copy(colBottom).lerp(colTop, zFrac);
          else tmpCol.copy(colBottom);
          cr = tmpCol.r; cg = tmpCol.g; cb = tmpCol.b;
        } else if (mode === "overhang") {
          [cr, cg, cb] = heatRamp(p.ov / Math.max(1, ovLim));
        } else if (mode === "flow") {
          [cr, cg, cb] = heatRamp(p.fl / Math.max(1e-5, maxFl));
        } else {
          [cr, cg, cb] = heatRamp((p.sp - minSp) / Math.max(1, maxSp - minSp));
        }

        if (i === 0) { ftx = tang.x; fty = tang.y; ftz = tang.z; frx = rx; fCol = [cr, cg, cb]; }
        if (i === n - 1) { ltx = tang.x; lty = tang.y; ltz = tang.z; lrx = rx; lCol = [cr, cg, cb]; }

        for (let s = 0; s < RADIAL; s++) {
          const ox = ringX[s] * rx, oy = ringY[s] * ry;
          const vo = (vOff + s) * 3;
          positions[vo]     = p.x + side.x * ox + upLoc.x * oy;
          positions[vo + 1] = p.y + side.y * ox + upLoc.y * oy;
          positions[vo + 2] = p.z + side.z * ox + upLoc.z * oy;
          const ao = ringAO[s];
          colors[vo] = Math.min(1, cr * ao);
          colors[vo + 1] = Math.min(1, cg * ao);
          colors[vo + 2] = Math.min(1, cb * ao);
        }

        if (i > 0) {
          const pR = startV + (i - 1) * RADIAL;
          const cR = startV + i * RADIAL;
          for (let s = 0; s < RADIAL; s++) {
            const sn = (s + 1) % RADIAL;
            // Mathematically verified OUTWARD winding!
            indices[iOff++] = pR + s;
            indices[iOff++] = pR + sn;
            indices[iOff++] = cR + s;
            indices[iOff++] = pR + sn;
            indices[iOff++] = cR + sn;
            indices[iOff++] = cR + s;
          }
        }
        vOff += RADIAL;
      }

      // Solid dome start-cap
      const p0 = ch[0], sApex = vOff++;
      positions[sApex * 3] = p0.x - ftx * frx * 0.65;
      positions[sApex * 3 + 1] = p0.y - fty * frx * 0.65;
      positions[sApex * 3 + 2] = p0.z - ftz * frx * 0.65;
      colors[sApex * 3] = fCol[0]; colors[sApex * 3 + 1] = fCol[1]; colors[sApex * 3 + 2] = fCol[2];
      for (let s = 0; s < RADIAL; s++) {
        indices[iOff++] = sApex;
        indices[iOff++] = startV + ((s + 1) % RADIAL);
        indices[iOff++] = startV + s;
      }

      // Solid dome end-cap
      const pE = ch[n - 1], eRing = startV + (n - 1) * RADIAL, eApex = vOff++;
      positions[eApex * 3] = pE.x + ltx * lrx * 0.65;
      positions[eApex * 3 + 1] = pE.y + lty * lrx * 0.65;
      positions[eApex * 3 + 2] = pE.z + ltz * lrx * 0.65;
      colors[eApex * 3] = lCol[0]; colors[eApex * 3 + 1] = lCol[1]; colors[eApex * 3 + 2] = lCol[2];
      for (let s = 0; s < RADIAL; s++) {
        indices[iOff++] = eApex;
        indices[iOff++] = eRing + s;
        indices[iOff++] = eRing + ((s + 1) % RADIAL);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.computeVertexNormals();

    const finish = FINISH_PRESETS[viewCfg.finish || "raw"] || FINISH_PRESETS.raw;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: mode === "bead" ? finish.roughness : 0.45,
      metalness: mode === "bead" ? finish.metalness : 0.05,
      side: THREE.FrontSide,
    });

    this.activeMesh = new THREE.Mesh(geo, mat);
    this.activeMesh.castShadow = true;
    this.activeMesh.receiveShadow = true;
    this.totalIndices = iOff;
    this.clayGroup.add(this.activeMesh);

    this.tipCapMesh.material.color.copy(mode === "bead" ? colTop : new THREE.Color(0xc97b54));
    this.tipCapMesh.scale.set(baseW * 0.5, baseH * 0.5, baseW * 0.5);

    this.updateCage(cageNodes, this.selectedCageSet);
    this.setPlaybackRatio(this.playbackRatio);
  }

  /**
   * Render interactive 3D FFD Cage handles & wireframe lattice (Potterware + Clay Studio Pro).
   */
  updateCage(cageNodes, selectedSet = null) {
    clearGroup(this.cageGroup);
    this.cageHandleMeshes = [];
    if (!cageNodes || !cageNodes.length) return;
    const sel = selectedSet instanceof Set ? selectedSet : new Set(selectedSet >= 0 ? [selectedSet] : []);

    const handleGeo = new THREE.SphereGeometry(2.8, 12, 10);
    const cols = Math.max(...cageNodes.map((n) => n.c)) + 1;
    const rows = Math.max(...cageNodes.map((n) => n.r)) + 1;

    for (const nd of cageNodes) {
      const isSel = sel.has(nd.idx);
      const mat = new THREE.MeshStandardMaterial({
        color: isSel ? 0xf59e0b : 0x7c5cff,
        emissive: isSel ? 0x663300 : 0x1a1040,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(handleGeo, mat);
      const p = this.toThree(nd.x, nd.y, nd.z);
      mesh.position.copy(p);
      mesh.scale.setScalar(isSel ? 1.35 : 1.0);
      mesh.userData = { cageIdx: nd.idx };
      this.cageGroup.add(mesh);
      this.cageHandleMeshes.push(mesh);
    }

    // Wireframe lattice lines
    const linePts = [];
    const posOf = (r, c) => {
      const nd = cageNodes[r * cols + (c % cols)];
      return this.toThree(nd.x, nd.y, nd.z);
    };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        linePts.push(posOf(r, c), posOf(r, c + 1));
        if (r + 1 < rows) linePts.push(posOf(r, c), posOf(r + 1, c));
      }
    }
    this.cageGroup.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(linePts),
      new THREE.LineBasicMaterial({ color: 0x7c5cff, transparent: true, opacity: 0.45 })
    ));
  }

  setPlaybackRatio(ratio) {
    this.playbackRatio = Math.max(0.001, Math.min(1.0, ratio));
    if (!this.activeMesh || !this.lastRenderData) return;

    if (this.activeMesh.isMesh) {
      const raw = Math.round(this.totalIndices * this.playbackRatio);
      const cnt = Math.max(3, Math.min(this.totalIndices, raw - (raw % 3)));
      this.activeMesh.geometry.setDrawRange(0, cnt);
    } else {
      const raw = Math.round(this.totalIndices * this.playbackRatio);
      this.activeMesh.geometry.setDrawRange(0, Math.max(2, raw - (raw % 2)));
    }

    const totalSegs = this.lastRenderData.count;
    const idx = Math.max(0, Math.min(totalSegs - 1, Math.round(totalSegs * this.playbackRatio) - 1));
    const o6 = idx * 6;
    const c = this.lastRenderData.coords;
    const pt = this.toThree(c[o6 + 3], c[o6 + 4], c[o6 + 5]);
    const midPrint = this.playbackRatio < 0.999 || this.playing;
    this.nozzleMesh.position.set(pt.x, pt.y + 4.4, pt.z);
    this.nozzleMesh.visible = midPrint;
    this.tipCapMesh.position.copy(pt);
    this.tipCapMesh.visible = midPrint && this.activeMesh.isMesh;

    if (this.callbacks.onPlaybackChange) {
      this.callbacks.onPlaybackChange(this.playbackRatio, c[o6 + 5] || 0);
    }
  }

  fitCamera() {
    const b = this.lastStats && this.lastStats.bounds;
    const h = b ? Math.max(40, b.h) : 120;
    const r = b ? Math.max(30, 0.5 * Math.max(b.w, b.d)) : 55;
    const dist = Math.max(h * 1.55, r * 3.2, 130);
    this.camera.position.set(dist * 0.82, h * 0.88 + 30, dist * 0.92);
    this.controls.target.set(0, h * 0.48, 0);
    this.controls.update();
  }

  topCamera() {
    const b = this.lastStats && this.lastStats.bounds;
    const h = b ? Math.max(40, b.h) : 120;
    const r = b ? Math.max(35, 0.5 * Math.max(b.w, b.d)) : 60;
    this.camera.position.set(0, h + r * 3.4, 0.01);
    this.controls.target.set(0, h * 0.5, 0);
    this.controls.update();
  }

  captureThumbnail() {
    this.renderer.render(this.scene, this.camera);
    const src = this.renderer.domElement;
    // Downscale to crisp 320x220 JPEG (~10 KB instead of ~900 KB full-res PNG!)
    // so localStorage can easily store 100+ designs without hitting the 5 MB quota.
    const tw = 320, th = 220;
    const c = document.createElement("canvas");
    c.width = tw;
    c.height = th;
    const ctx = c.getContext("2d");
    const srcAspect = src.width / Math.max(1, src.height);
    const dstAspect = tw / th;
    let sx = 0, sy = 0, sw = src.width, sh = src.height;
    if (srcAspect > dstAspect) {
      sw = src.height * dstAspect;
      sx = (src.width - sw) * 0.5;
    } else {
      sh = src.width / dstAspect;
      sy = (src.height - sh) * 0.5;
    }
    ctx.fillStyle = this.theme === "dark" ? "#0c0e13" : "#f6f1ea";
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, tw, th);
    return c.toDataURL("image/jpeg", 0.78);
  }

  getSolidGeometry() {
    return (this.activeMesh && this.activeMesh.isMesh) ? this.activeMesh.geometry : null;
  }

  resize() {
    const w = this.container.clientWidth || 640;
    const h = this.container.clientHeight || 480;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _setupPointerInteraction() {
    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let painting = false;
    let lastPt = null;
    const dom = this.renderer.domElement;

    const getHit = (e, target) => {
      if (!target) return null;
      const rect = dom.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(ptr, this.camera);
      const list = Array.isArray(target) ? target : [target];
      const hits = ray.intersectObjects(list, false);
      return hits.length ? hits[0] : null;
    };

    dom.addEventListener("pointermove", (e) => {
      if (this.brushMode === "off" || !this.activeMesh || !this.activeMesh.isMesh) return;
      const hit = getHit(e, this.activeMesh);
      if (hit) {
        this.brushCursor.position.copy(hit.point);
        this.brushCursor.scale.setScalar(this.brushRadius);
        this.brushCursor.visible = true;
        if (painting && (!lastPt || hit.point.distanceTo(lastPt) > Math.max(3.5, this.brushRadius * 0.42))) {
          lastPt = hit.point.clone();
          if (this.callbacks.onBrushStroke) {
            this.callbacks.onBrushStroke(hit.point.x, -hit.point.z, hit.point.y, e.altKey);
          }
        }
      } else {
        this.brushCursor.visible = false;
      }
    });

    dom.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      // Check FFD Cage handle click first (Shift+Click toggles multi-selection!)
      if (this.cageHandleMeshes.length) {
        const cHit = getHit(e, this.cageHandleMeshes);
        if (cHit && this.callbacks.onSelectCageHandle) {
          this.callbacks.onSelectCageHandle(cHit.object.userData.cageIdx, e.shiftKey);
          return;
        }
      }
      if (this.brushMode !== "off" && this.activeMesh && this.activeMesh.isMesh) {
        const hit = getHit(e, this.activeMesh);
        if (hit) {
          painting = true;
          lastPt = hit.point.clone();
          if (this.callbacks.onBrushStroke) {
            this.callbacks.onBrushStroke(hit.point.x, -hit.point.z, hit.point.y, e.altKey);
          }
        }
      }
    });

    window.addEventListener("pointerup", () => {
      painting = false;
      lastPt = null;
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    if (this.playing && this.lastRenderData) {
      this.playbackRatio += 0.004;
      if (this.playbackRatio >= 1.0) {
        this.playbackRatio = 1.0;
        this.playing = false;
        if (this.callbacks.onPlaybackEnded) this.callbacks.onPlaybackEnded();
      }
      this.setPlaybackRatio(this.playbackRatio);
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
