import React, { useEffect, useMemo, useRef, useState } from 'react';
import ExercisePhotos from './ExercisePhotos';
import { EXERCISE_MAP } from '../services/catalogFilter';
import { buzz, cancelRestAlert, keepScreenOn, onRestChanged, prepareRestAlerts, restTimerEndsAt, scheduleRestAlert } from '../services/native';
import { formatWeight, fromDisplayWeight, lastSession, suggestNext, toDisplayWeight, weightUnit } from '../services/progress';

const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, Math.round(s)) % 60).padStart(2, '0')}`;
const sameDay = (ts) => new Date(ts).toDateString() === new Date().toDateString();

function doseOf(item) {
  if (item.dose === 'duration') return { kind: 'min', label: 'Minutes', step: 1, sets: 1 };
  if (item.dose === 'time') return { kind: 's', label: 'Seconds', step: 5, sets: item.sets || 1 };
  return { kind: 'reps', label: 'Reps', step: 1, sets: item.sets || 1 };
}

/** Starting numbers for an exercise: last time's reps, the suggested load. */
function startValues(item, logs, unitSystem) {
  const last = lastSession(logs, item.exercise_id);
  const tip = suggestNext(last, item, unitSystem);
  const d = doseOf(item);
  const kg = tip.weightKg ?? (last ? Math.max(0, ...last.sets.map((s) => s.weightKg)) : 0);
  const amount =
    d.kind === 'min' ? item.minutes || last?.sets[0]?.reps || 10 : d.kind === 's' ? item.time_sec_max || last?.sets[0]?.reps || 30 : last?.sets[0]?.reps || item.rep_max || 10;
  return { weight: kg > 0 ? toDisplayWeight(kg, unitSystem) : 0, amount, last, tip };
}

/**
 * Full-screen, one-handed workout: one exercise at a time, big numbers, a rest timer between sets.
 * Each exercise is saved in the same shape as the inline log, so history and suggestions keep working.
 */
export default function LiveWorkout({ day, weekNumber, logs = [], unitSystem = 'metric', onLog, onClose, finisher }) {
  const items = useMemo(() => (day?.exercises || []).filter((it) => EXERCISE_MAP[it.exercise_id]), [day]);
  const firstOpen = Math.max(0, items.findIndex((it) => !logs.some((l) => l.exercise_id === it.exercise_id && sameDay(l.ts))));
  const [idx, setIdx] = useState(firstOpen);
  const [done, setDone] = useState([]); // sets finished on this exercise
  const [weight, setWeight] = useState(0);
  const [amount, setAmount] = useState(10);
  const [rpe, setRpe] = useState(null);
  const [restEnd, setRestEnd] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [summary, setSummary] = useState({ exercises: 0, sets: 0, volumeKg: 0 });
  const [finished, setFinished] = useState(false);
  const startedAt = useRef(Date.now());
  const dialogRef = useRef(null);

  const item = items[idx];
  const d = item ? doseOf(item) : null;
  const unit = weightUnit(unitSystem);
  const wStep = unitSystem === 'imperial' ? 5 : 2.5;
  const ex = item ? EXERCISE_MAP[item.exercise_id] : null;
  const prepared = useRef(-1);
  const start = item ? startValues(item, logs, unitSystem) : null;

  // New exercise: reset the numbers from history.
  useEffect(() => {
    if (!item || prepared.current === idx) return;
    prepared.current = idx;
    setWeight(start.weight);
    setAmount(start.amount);
    setDone([]);
    setRpe(null);
  }, [idx, item]);

  // One clock for elapsed time and the rest countdown.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const restLeft = restEnd ? Math.ceil((restEnd - now) / 1000) : 0;
  useEffect(() => {
    if (restEnd && restLeft <= 0) {
      setRestEnd(0);
      if (document.visibilityState === 'visible') buzz('done');
    }
  }, [restLeft, restEnd]);

  // Screen stays on for the whole workout; the rest alert is set up on the first tap that opens it.
  useEffect(() => {
    prepareRestAlerts();
    const release = keepScreenOn();
    return () => {
      release();
      cancelRestAlert();
    };
  }, []);

  // In the Android app the rest also runs natively: a lock-screen countdown with +15s / Skip and a
  // "Rest over" alert when the app is out of sight. Keep both sides in step.
  const nextUpRef = useRef('');
  nextUpRef.current = ex?.name || '';
  // Only start/move here. Rest running out needs nothing (the native alarm clears itself); an
  // explicit Skip or moving on cancels it, because a JS tick while the phone is locked must
  // not cancel the alarm before it rings.
  useEffect(() => {
    if (restEnd > Date.now()) scheduleRestAlert(restEnd, nextUpRef.current);
  }, [restEnd]);
  useEffect(() => {
    const offChange = onRestChanged((endsAt) => setRestEnd(endsAt));
    // Buttons pressed while the app slept: read the native timer when we come back.
    const onVis = () => {
      if (document.visibilityState === 'visible') restTimerEndsAt().then((endsAt) => setRestEnd((cur) => (cur ? endsAt : cur)));
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      offChange();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    dialogRef.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const saveExercise = (sets) => {
    if (!sets.length) return;
    const loaded = d.kind === 'reps';
    onLog({
      exercise_id: item.exercise_id,
      ts: Date.now(),
      weekNumber,
      dayTitle: day.day_label,
      rpe,
      sets: sets.map((s) => ({ reps: s.amount, weightKg: loaded ? fromDisplayWeight(s.weight, unitSystem) : 0 })),
      ...(d.kind !== 'reps' ? { unit: d.kind } : {}),
    });
    setSummary((x) => ({
      exercises: x.exercises + 1,
      sets: x.sets + sets.length,
      volumeKg: x.volumeKg + (loaded ? sets.reduce((a, s) => a + fromDisplayWeight(s.weight, unitSystem) * s.amount, 0) : 0),
    }));
  };

  const next = () => {
    setRestEnd(0);
    cancelRestAlert();
    if (idx + 1 < items.length) setIdx(idx + 1);
    else setFinished(true);
  };

  const completeSet = () => {
    const sets = [...done, { weight: Number(weight) || 0, amount: Math.max(0, Math.round(Number(amount) || 0)) }];
    if (sets.length >= d.sets) {
      saveExercise(sets);
      next();
      return;
    }
    setDone(sets);
    buzz('tap');
    if (item.rest_seconds > 0) setRestEnd(Date.now() + item.rest_seconds * 1000);
  };

  const skipExercise = () => {
    if (done.length) saveExercise(done);
    next();
  };

  if (!items.length) return null;
  const elapsed = (now - startedAt.current) / 1000;
  const setNo = done.length + 1;
  const isLastSet = setNo >= d?.sets;
  const isLastEx = idx + 1 >= items.length;

  return (
    <div className="live" role="dialog" aria-modal="true" aria-label="Live workout" ref={dialogRef} tabIndex={-1}>
      <div className="live-top">
        <button type="button" className="live-round" aria-label="End workout" onClick={() => (finished ? onClose() : (done.length && saveExercise(done), onClose()))}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <div className="live-where">
          <span className="eyebrow">{finished ? 'Workout complete' : `Exercise ${idx + 1} of ${items.length}`}</span>
          <span className="live-clock" aria-label="Elapsed time">{mmss(elapsed)}</span>
        </div>
        {!finished ? (
          <button type="button" className="live-round" aria-label="Skip this exercise" onClick={skipExercise}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 5l8 7-8 7M17 5v14" /></svg>
          </button>
        ) : (
          <span style={{ width: 44 }} />
        )}
      </div>
      <div className="live-bar" aria-hidden="true">
        <i style={{ width: `${((finished ? items.length : idx) / items.length) * 100}%` }} />
      </div>

      {finished ? (
        <div className="live-body live-done">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M7.5 12.5l3 3 6-6.5" /></svg>
          <h2 className="live-title">Nice work.</h2>
          <div className="live-stats">
            <div><strong>{summary.exercises}</strong><span>{summary.exercises === 1 ? 'exercise' : 'exercises'}</span></div>
            <div><strong>{summary.sets}</strong><span>{summary.sets === 1 ? 'set' : 'sets'}</span></div>
            <div><strong>{mmss(elapsed)}</strong><span>time</span></div>
          </div>
          {summary.volumeKg > 0 && <p className="muted">{formatWeight(Math.round(summary.volumeKg), unitSystem)} lifted in total.</p>}
          {finisher && (
            <p className="live-finisher">
              <strong>{finisher.title}:</strong> {finisher.text}
            </p>
          )}
          <div style={{ flex: 1 }} />
          <button type="button" className="live-cta" onClick={onClose}>Done</button>
        </div>
      ) : (
        <div className="live-body">
          <h2 className="live-title">{ex.name}</h2>
          <p className="muted live-hint">
            {start.last ? start.tip.message : `Target ${d.kind === 'reps' ? `${item.rep_min}–${item.rep_max} reps` : d.kind === 's' ? `${item.time_sec_min || ''}${item.time_sec_min ? '–' : ''}${item.time_sec_max || 30} s` : `${item.minutes} min`}${item.target_rpe ? ` at RPE ${item.target_rpe}` : ''}.`}
          </p>

          <div className="live-photo"><ExercisePhotos exerciseId={item.exercise_id} compact /></div>

          <ol className="live-sets" aria-label="Sets">
            {Array.from({ length: d.sets }, (_, i) => (
              <li key={i} className={i < done.length ? 'is-done' : i === done.length ? 'is-now' : ''}>
                <small>Set {i + 1}</small>
                <span>{i < done.length ? (d.kind === 'reps' && done[i].weight ? `${done[i].weight}×${done[i].amount}` : `${done[i].amount}${d.kind === 'reps' ? '' : d.kind}`) : i === done.length ? 'Now' : '–'}</span>
              </li>
            ))}
          </ol>

          <div className={`live-steppers ${d.kind === 'reps' ? '' : 'single'}`}>
            {d.kind === 'reps' && (
              <div className="live-stepper">
                <span className="eyebrow">Weight</span>
                <output className="live-num" aria-live="polite">{Number(weight) || 0}</output>
                <small>{weight ? unit : 'bodyweight'}</small>
                <div>
                  <button type="button" aria-label="Less weight" onClick={() => setWeight((w) => Math.max(0, Number((Number(w) - wStep).toFixed(2))))}>−</button>
                  <button type="button" aria-label="More weight" onClick={() => setWeight((w) => Number((Number(w) + wStep).toFixed(2)))}>+</button>
                </div>
              </div>
            )}
            <div className="live-stepper">
              <span className="eyebrow">{d.label}</span>
              <output className="live-num" aria-live="polite">{amount}</output>
              <small>{d.kind === 'reps' ? `target ${item.rep_min}–${item.rep_max}` : d.kind === 's' ? 'seconds' : 'minutes'}</small>
              <div>
                <button type="button" aria-label={`Less ${d.label.toLowerCase()}`} onClick={() => setAmount((a) => Math.max(0, a - d.step))}>−</button>
                <button type="button" aria-label={`More ${d.label.toLowerCase()}`} onClick={() => setAmount((a) => a + d.step)}>+</button>
              </div>
            </div>
          </div>

          {isLastSet && (
            <div className="live-rpe" role="group" aria-label="How hard was it?">
              <span className="muted">How hard was it?</span>
              {[6, 7, 8, 9, 10].map((v) => (
                <button key={v} type="button" aria-pressed={rpe === v} onClick={() => setRpe(rpe === v ? null : v)}>{v}</button>
              ))}
            </div>
          )}

          <div style={{ flex: 1 }} />

          {restLeft > 0 && (
            <div className="live-rest" role="timer" aria-label={`Rest ${mmss(restLeft)}`}>
              <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
                <circle cx="24" cy="24" r="20" fill="none" stroke="var(--hero-line)" strokeWidth="5" />
                <circle cx="24" cy="24" r="20" fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(restLeft / (item.rest_seconds || 1)) * 125.6} 125.6`} transform="rotate(-90 24 24)" />
              </svg>
              <div>
                <small>Rest</small>
                <strong>{mmss(restLeft)}</strong>
              </div>
              <button type="button" onClick={() => setRestEnd((e) => e + 15000)}>+15s</button>
              <button
                type="button"
                onClick={() => {
                  setRestEnd(0);
                  cancelRestAlert();
                }}
              >
                Skip
              </button>
            </div>
          )}

          <button type="button" className="live-cta" onClick={completeSet}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            {isLastSet ? (isLastEx ? 'Finish workout' : 'Done, next exercise') : `Complete set ${setNo}`}
          </button>
        </div>
      )}
    </div>
  );
}
