# Wedding invitation (React + Three.js)

    npm install
    npm run build     # creates dist/index.html, open it in any browser

- Music: put your song at `public/music.mp3`, then build. It starts when the seal is tapped.
- Cover, ribbon and seal: `src/scene/cover.js`
- Names, date, times and venue: `src/config.js`
- 3D scene: `src/scene/` (flowers, frame, silk cloth, pool, light, butterflies, ripples and colour grade)
- Pavilion and deer: modelled by `blender/models.py`. After editing it, run
  `blender -b -P blender/models.py && cp assets/*.glb src/scene/`, then build again.
- Without WebGL the page shows the flat version of the card (`src/FlatCard.jsx`).
