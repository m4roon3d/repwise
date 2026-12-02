import React, { useMemo, useState } from 'react';
import { personalBests, trainingCalendar } from '../services/progress';
import { weekStreak } from '../services/today';
import { drawShareCard, prHeadline, shareImage } from '../services/shareCard';

const DAY = 86400000;
const ago = (ts) => {
  const d = Math.floor((Date.now() - ts) / DAY);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

/** The top of Progress: a training calendar, the latest personal best (shareable) and recent ones. */
export default function ProgressHighlights({ logs = [], unitSystem = 'metric' }) {
  const cal = useMemo(() => trainingCalendar(logs, 5), [logs]);
  const prs = useMemo(() => personalBests(logs), [logs]);
  const streak = weekStreak(logs);
  const sessions = new Set(logs.map((l) => new Date(l.ts).toDateString())).size;
  const recent = cal.flat().filter((c) => c.trained).length;
  const latest = prs[0] && Date.now() - prs[0].ts < 30 * DAY ? prs[0] : null;
  const [status, setStatus] = useState('');

  if (!logs.length) return null;

  const share = async () => {
    setStatus('');
    try {
      const blob = await drawShareCard(latest, { unitSystem, streakWeeks: streak, sessions });
      const how = await shareImage(blob);
      setStatus(how === 'downloaded' ? 'Saved the image. Post it from your gallery.' : '');
    } catch (err) {
      if (err?.name !== 'AbortError') setStatus(err?.message || 'Could not share the image.');
    }
  };

  return (
    <>
      <section className="card hl-calendar" aria-label="Training calendar">
        <div className="card-head">
          <h2>{streak ? `${streak}-week streak` : 'Training days'}</h2>
          <span className="muted">{recent} in 5 weeks</span>
        </div>
        <div className="cal-grid" role="img" aria-label={`${recent} training days in the last 5 weeks`}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span key={`h${i}`} className="cal-head">{d}</span>
          ))}
          {cal.flat().map((c) => (
            <span key={c.ts} className={`cal-cell ${c.trained ? 'is-on' : ''} ${c.future ? 'is-future' : ''}`} />
          ))}
        </div>
      </section>

      {latest && (
        <section className="pr-card" aria-label="Latest personal best">
          <span className="pr-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6" /></svg>
          </span>
          <div className="pr-text">
            <span className="eyebrow">New personal best · {ago(latest.ts)}</span>
            <strong>{latest.name}</strong>
            <span>
              {(() => {
                const h = prHeadline(latest, unitSystem);
                return `${h.big} ${h.unit} ${h.sub}`;
              })()}
            </span>
          </div>
          <button type="button" className="pr-share" onClick={share}>Share</button>
        </section>
      )}
      {status && <p className="muted" role="status">{status}</p>}

      {prs.length > 1 && (
        <section className="card">
          <h2>Personal bests</h2>
          <ul className="pr-list">
            {prs.slice(0, 6).map((p) => {
              const h = prHeadline(p, unitSystem);
              return (
                <li key={`${p.id}-${p.ts}`}>
                  <span>{p.name}</span>
                  <strong>{h.big} {h.unit} <small>{h.sub}</small></strong>
                  <small className="muted">{ago(p.ts)}</small>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
