import React from 'react';
import info from './config.js';
import { CherryBranch, CarnationClump, RoseVine, LilySpray, Pavilion } from './art.jsx';
import Butterflies from './Butterflies.jsx';
import { formatDate } from './format.js';

/* Three reveal styles. `at` is the start time in seconds. */
const Up = ({ at, className = '', children }) => (
  <p className={`up ${className}`} style={{ animationDelay: `${at}s` }}>{children}</p>
);
const Zoom = ({ at, children }) => (
  <h2 className="zoom" style={{ animationDelay: `${at}s` }}>{children}</h2>
);
function Type({ at, text, className = '', step = 0.035 }) {
  let n = 0;
  return (
    <p className={className} aria-label={text}>
      {text.split(' ').map((word, w) => (
        <React.Fragment key={w}>
          <span className="word" aria-hidden="true">
            {[...word].map((ch, c) => (
              <span key={c} className="char" style={{ animationDelay: `${at + n++ * step}s` }}>{ch}</span>
            ))}
          </span>{' '}
        </React.Fragment>
      ))}
    </p>
  );
}

export default function FlatCard() {
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${info.venue}, ${info.city}`)}`;
  return (
    <main className="page">
      <div className="card">
        <div className="paper">
          <p className="bismillah" lang="ar" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>
          <Up at={1.8} className="verse">“And We created you in pairs”<small>Surah An-Naba 78:8</small></Up>
          <Type at={2.4} className="lead" text="With immense joy and gratitude," />
          <Up at={3.6} className="parents">{info.brideParents}</Up>
          <Type at={4.2} className="lead rose" step={0.022} text="request the honour of your presence at the wedding ceremony of their beloved daughter" />
          <Zoom at={6.3}>{info.bride}</Zoom>
          <Up at={7}>with</Up>
          <Zoom at={7.4}>{info.groom}</Zoom>
          <Type at={8.3} className="parents" text={`Son of ${info.groomParents}`} />
          <Up at={9.8} className="inshallah">In sha Allah</Up>
          <Up at={10.3} className="date">{formatDate(info.date)}</Up>
          <Up at={10.8}>Ceremony: {info.ceremony}</Up>
          <Up at={11.2}>Barat arrival: {info.barat}</Up>
          <Up at={11.6}>Dinner: {info.dinner}</Up>
          <a className="venue up" style={{ animationDelay: '12.2s' }} href={map} target="_blank" rel="noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" /></svg>
            <span>{info.venue}</span>
            <span>{info.city}</span>
          </a>
        </div>
        <div className="art roses" aria-hidden="true"><RoseVine /></div>
        <div className="art lilies" aria-hidden="true"><LilySpray /></div>
        <div className="art cherry" aria-hidden="true"><CherryBranch /></div>
        <div className="art carnations" aria-hidden="true"><CarnationClump /></div>
        <div className="art pavilion" aria-hidden="true"><Pavilion /></div>
        <Butterflies />
      </div>
    </main>
  );
}
