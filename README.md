# Starlight Kingdom

A browser-based fairy-tale carriage adventure built with Vite, React, TypeScript, React Three Fiber, Drei, and Three.js.

The procedural world includes a pumpkin carriage, pastel castle, animated windmill, giant flowers, unicorns, floating islands, crystals, mushrooms, and a trail of collectible stars.

## Run locally

```bash
npm install
npm run dev
```

## Controls

- Start, pause, and restart the carriage from the control panel.
- Switch between the full map and third-person chase camera.
- Use the pace slider to change the carriage speed.
- Collect all 24 stars along the enchanted road.

All terrain, scenery, characters, road, and carriage assets are generated from procedural Three.js geometry.

## Adaptive performance

- Selects high, medium, or low quality from device memory, CPU cores, viewport, and pointer type.
- Automatically lowers quality after sustained low frame rate.
- Disables shadows and environment lighting on low-quality devices.
- Pauses the render loop while the browser tab is hidden.
- Renders the forest with `InstancedMesh` to reduce hundreds of draw calls to three.
- Splits the application, Three.js core, and React Three Fiber stack into cacheable production chunks.
