import React, { useMemo } from 'react';
import { greeting, nextSession, weekDays, weekProgress, weekStreak } from '../services/today';
import { computeTargets } from '../services/nutrition';
import { dayTotals, todayKey } from '../services/food';
import { loadFoodLog } from '../services/storage';
import { healthAdjustments } from '../services/health';
import { EXERCISE_MAP } from '../services/catalogFilter';
import { HealthIcon, ProgressIcon } from './Icons';

const fmtDate = (now) => new Date(now).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

function Ring({ pct, label, sub }) {
  const r = 32;
  const c = 2 * Math.PI * r;
  return (
    <svg className="today-ring" width="76" height="76" viewBox="0 0 76 76" role="img" aria-label={`${label} ${sub}`}>
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--track)" strokeWidth="7" />
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${Math.max(0.001, pct) * c} ${c}`} transform="rotate(-90 38 38)" />
      <text x="38" y="44" textAnchor="middle" fill="var(--text)" fontSize="20" fontWeight="700">{label}</text>
    </svg>
  );
}

/** Home: one clear next step, plus the few numbers worth a glance. */
export default function TodayView({ profile, plan, logs = [], onStart, onOpen, now = Date.now() }) {
  const session = useMemo(() => nextSession(plan, logs, now), [plan, logs, now]);
  const week = useMemo(() => weekDays(logs, now), [logs, now]);
  const progress = weekProgress(plan, logs, now);
  const streak = weekStreak(logs, now);
  const targets = useMemo(() => computeTargets(profile, plan), [profile, plan]);
  const eaten = useMemo(() => dayTotals(loadFoodLog(), todayKey(new Date(now))), [now, profile]);
  const adj = useMemo(() => healthAdjustments(profile), [profile]);
  const name = (profile?.name || '').trim().split(/\s+/)[0];
  const day = session?.day;
  const exercises = (day?.exercises || []).filter((e) => EXERCISE_MAP[e.exercise_id]).length;
  const proteinPct = targets.protein ? Math.min(1, (eaten.protein || 0) / targets.protein) : 0;
  const ringText =
    progress.days >= progress.target
      ? 'Week done. Anything more is a bonus.'
      : progress.days
        ? `${progress.days} of ${progress.target} sessions this week. ${progress.target - progress.days} to go.`
        : `${progress.target} sessions planned this week. Today is a good day to start.`;
  const doctor = adj.labs?.doctor;

  return (
    <div className="today">
      <div className="today-hello">
        <small>{fmtDate(now)}</small>
        <h2>
          {greeting(now)}
          {name ? `, ${name}` : ''}
        </h2>
      </div>

      {plan ? (
        <>
          <div className="today-ring-card">
            <Ring pct={progress.pct} label={`${progress.days}/${progress.target}`} sub="sessions this week" />
            <div>
              <span className="eyebrow">This week</span>
              <p>{ringText}</p>
            </div>
          </div>

          <section className="session-card" aria-label="Today's session">
            <span className="eyebrow">
              {session.doneToday ? 'Done today' : session.blockDone ? 'Block complete' : 'Up next'} · Week {session.weekNumber}, day {session.dayIdx + 1}
            </span>
            <h3 className="session-title">{day.day_label || day.focus || `Day ${session.dayIdx + 1}`}</h3>
            {day.day_label && day.focus && <p className="muted" style={{ marginTop: '-6px' }}>{day.focus}</p>}
            <div className="session-meta">
              {exercises > 0 && <span>{exercises} exercises</span>}
              {day.estimated_minutes > 0 && <span>~{day.estimated_minutes} min</span>}
              {adj.rpeCap && <span>Effort up to RPE {adj.rpeCap}</span>}
              {day.finisher && <span>+ {day.finisher.title.toLowerCase()}</span>}
            </div>
            {session.doneToday ? (
              <>
                <div className="session-done">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                  Trained today. Recover well.
                </div>
                <button type="button" className="secondary-btn" onClick={() => onStart(session.weekIdx, session.dayIdx)}>
                  Open today&apos;s session
                </button>
              </>
            ) : session.blockDone ? (
              <button type="button" className="start-btn" onClick={() => onOpen('assess')}>
                Retest and build the next block
              </button>
            ) : (
              <button type="button" className="start-btn" onClick={() => onStart(session.weekIdx, session.dayIdx)}>
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor" /></svg>
                Start workout
              </button>
            )}
          </section>

          <div className="week-dots" aria-label="This week">
            {week.map((d, i) => (
              <span key={i} className={`week-dot ${d.trained ? 'done' : ''} ${d.isToday ? 'today' : ''}`} aria-label={`${d.label}${d.trained ? ', trained' : ''}${d.isToday ? ', today' : ''}`}>
                {d.label}
                <i />
              </span>
            ))}
          </div>
        </>
      ) : (
        <section className="session-card" aria-label="Get started">
          <span className="eyebrow">Get started</span>
          <h3 className="session-title">Let&apos;s build your plan</h3>
          <p className="muted">A few questions about you, your gym and your goals. Takes about three minutes.</p>
          <button type="button" className="start-btn" onClick={() => onOpen('assess')}>
            Build my plan
          </button>
        </section>
      )}

      <div className="today-stats">
        <button type="button" className="stat-tile" onClick={() => onOpen('fuel')}>
          <span className="eyebrow">Protein today</span>
          <span className="stat-big">
            {Math.round(eaten.protein || 0)}
            <small> / {targets.protein} g</small>
          </span>
          <span className="stat-bar" aria-hidden="true">
            <i style={{ width: `${proteinPct * 100}%` }} />
          </span>
        </button>
        <button type="button" className="stat-tile" onClick={() => onOpen('progress')}>
          <span className="eyebrow">Streak</span>
          <span className="stat-big">
            {streak}
            <small> {streak === 1 ? 'week' : 'weeks'}</small>
          </span>
          <span className="muted">{streak ? 'Weeks in a row with training.' : 'Train this week to start one.'}</span>
        </button>
      </div>

      {doctor && (
        <button type="button" className="today-nudge" onClick={() => onOpen('health')}>
          <span className="you-tile-icon"><HealthIcon size={20} /></span>
          <span>Some blood results are worth discussing with your doctor. Your plan already adjusts for them.</span>
        </button>
      )}
      {!doctor && logs.length > 0 && (
        <button type="button" className="today-nudge" onClick={() => onOpen('progress')}>
          <span className="you-tile-icon"><ProgressIcon size={20} /></span>
          <span>See how your lifts are trending.</span>
        </button>
      )}
    </div>
  );
}
