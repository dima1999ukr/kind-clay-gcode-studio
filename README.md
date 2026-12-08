# Clay Studio

**Browser-based Ceramic 3D Printing, Parametric Vessel Sculpting & Visual G-Code Studio (LDM / Clay)**

Built from scratch combining the core workflows of **Potterware 5.0**, **Clay Studio Pro**, and **Termite (TU Graz)** LDM clay physics — running 100 % client-side in any modern browser with zero installation.

## Live App
👉 **[https://dima1999ukr.github.io/clay-studio/](https://dima1999ukr.github.io/clay-studio/)**

## Key Features
- **Shape**: Interactive 2D Profile Curve (`2–12` handles, smooth/angular, exact value table), polygon sides (`3–360`), twist, per-axis scale, plus `.stl`, `.obj`, and `.svg` import.
- **Texture**: Exact Grasshopper-style parametric Horizontal Waves (`Sine`, `Saw`, `Square`, `Jitter`) with separate **Amplitude Out / In** (for smooth drinkable inner cup walls), **12-texture Relief & Wave Mask library** + custom image upload (`Relief`, `Mask`, `Both`, `Invert`, `Flip V`, `Hard`), and Vertical Non-Planar Waves.
- **Layers & Termite LDM Physics**: Continuous Spiral vs. Seam Ramp, `1–4` walls with `Smooth inner wall`, 5 base patterns (`Spiral`, `Concentric`, `Parallel`, `Crosshatch`, `Sunburst`), Prime Skirt, Rim Wipe, Obround volumetric flow, Adaptive Non-Planar Flow, Inrun ramp, End pressure relief, Corner slowdown, and real layer-to-layer Overhang checks.
- **Sculpt & Point Edit**: Direct 3D Sculpt Brush (`Pull`, `Push`, `Lift Z`, `Flow±`, `Smooth`, `Erase` with Mirror/Radial symmetry), interactive **3D FFD Cage** with `Shift+Click` multi-select + Ring/Column select, Pattern Push, and Point Protection Fields.
- **View & Photoshoot Scene**: Solid capped obround clay bead renderer, `Bead / Wire / Physics` modes, Studio Light & Pro Dark themes, and a true-to-scale **Oak Coffee Table (`Couchtisch`)** photoshoot environment with real-scale props.
- **Printers & Export**: Built-in profiles for Delta WASP 2040 / 40100, Potterbot 10 Micro / Pro / XL, LUTUM 5, and Ender-5 S1, multi-print grid copies, canister refill markers, and `.gcode`, `.stl`, `.obj`, and `.json` export.

## Local Run
```bash
python server.py
```
Opens automatically at `http://127.0.0.1:8780/`.
