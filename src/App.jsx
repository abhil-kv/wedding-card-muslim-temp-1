import React, { useEffect, useRef, useState } from 'react';
import info from './config.js';
import FlatCard from './FlatCard.jsx';
import { formatDate } from './format.js';
import { createScene } from './scene/index.js';

/* plays public/music.mp3; if the file is missing the invitation simply stays silent */
function useMusic() {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const a = new Audio('music.mp3');
    a.loop = true; a.volume = 0.7; a.preload = 'auto';
    a.onerror = () => setMissing(true);
    a.onplay = () => setPlaying(true);
    a.onpause = () => setPlaying(false);
    audio.current = a;
    return () => a.pause();
  }, []);
  const play = () => audio.current?.play().catch(() => {});
  return { playing, missing, play, toggle: () => (playing ? audio.current.pause() : play()) };
}

function Mute({ music }) {
  if (music.missing) return null;
  return <button type="button" className="mute" onClick={music.toggle}>{music.playing ? 'Pause music' : 'Play music'}</button>;
}

export default function App() {
  const host = useRef(null);
  const [flat, setFlat] = useState(false);
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(window.innerWidth);
  const [stage, setStage] = useState('closed'); // closed -> opening -> open
  const opened = useRef(false);
  const api = useRef(null);
  const music = useMusic();

  /* keep the cover centred: no scrolling until it has opened */
  useEffect(() => {
    if (stage === 'open') return undefined;
    window.scrollTo(0, 0);
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = ''; };
  }, [stage]);

  const open = () => {
    if (!api.current && !flat) return;
    music.play(); // must be called directly from the tap, or browsers block it
    setStage('opening');
    if (flat) { opened.current = true; setStage('open'); } else api.current.open();
  };

  useEffect(() => {
    let timer;
    const onResize = () => { clearTimeout(timer); timer = setTimeout(() => setWidth(window.innerWidth), 250); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (flat) return undefined;
    let dispose, gone = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    createScene(host.current, { still, opened: opened.current, onOpened: () => { opened.current = true; setStage('open'); } })
      .then((s) => { if (gone) s.dispose(); else { dispose = s.dispose; api.current = s; setReady(true); } })
      .catch((e) => { console.warn('3D card unavailable', e); setFlat(true); });
    return () => { gone = true; api.current = null; dispose?.(); };
  }, [width, flat]);

  if (flat) {
    return stage === 'open' ? <><FlatCard /><Mute music={music} /></> : (
      <main className="flat-cover">
        <button type="button" className="flat-seal" onClick={open} aria-label="Open the invitation">A&amp;A</button>
        <p>Tap the seal to open</p>
      </main>
    );
  }
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${info.venue}, ${info.city}`)}`;
  return (
    <main className={`stage ${stage}`} ref={host}>
      {!ready && <p className="loading">Opening your invitation…</p>}
      <a className="venue-hit" href={map} target="_blank" rel="noreferrer" aria-label={`Open ${info.venue} in Maps`} />
      {stage === 'closed' && (
        <>
          <button type="button" className="seal-hit" onClick={open} disabled={!ready} aria-label="Untie the ribbon and open the invitation" />
          <p className="hint" hidden={!ready}>Tap the seal to open</p>
        </>
      )}
      {stage !== 'closed' && <Mute music={music} />}
      <div className="sr-only">
        <h1>Wedding of {info.bride} and {info.groom}</h1>
        <p>{info.brideParents} request the honour of your presence at the wedding ceremony of their daughter {info.bride} with {info.groom}, son of {info.groomParents}.</p>
        <p>{formatDate(info.date)}. Ceremony {info.ceremony}, Barat arrival {info.barat}, dinner {info.dinner}. {info.venue}, {info.city}.</p>
      </div>
    </main>
  );
}
