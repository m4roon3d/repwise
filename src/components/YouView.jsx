import React from 'react';
import { CoachIcon, ExercisesIcon, HealthIcon, ProgressIcon, SettingsIcon } from './Icons';

const TILES = [
  ['progress', 'Progress', 'Lifts, streaks, body scans', ProgressIcon],
  ['health', 'Health', 'Blood reports and what they change', HealthIcon],
  ['assess', 'My plan', 'Goals, health answers, fitness test, new plan', CoachIcon],
  ['library', 'Exercises', 'Every move with photos and how-to', ExercisesIcon],
];

/** Everything about the person in one place. */
export default function YouView({ profile, onOpen, onSettings }) {
  return (
    <div className="panel-stack">
      <div className="you-grid">
        {TILES.map(([id, title, sub, Icon]) => (
          <button key={id} type="button" className="you-tile" onClick={() => onOpen(id)}>
            <span className="you-tile-icon"><Icon size={20} /></span>
            <strong>{title}</strong>
            <small>{sub}</small>
          </button>
        ))}
        <button type="button" className="you-tile" onClick={onSettings}>
          <span className="you-tile-icon"><SettingsIcon size={20} /></span>
          <strong>Settings</strong>
          <small>Look, Gemini key, backup</small>
        </button>
      </div>
    </div>
  );
}
