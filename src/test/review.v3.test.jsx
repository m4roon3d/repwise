/** v3 redesign: Today screen logic, theme switching, navigation. */
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { go } from './nav';
import App from '../App';
import { nextSession, weekDays, weekStreak, weekProgress, weekStart } from '../services/today';
import { DEFAULT_PROFILE, loadWorkoutLogs, saveProfile, savePlan, saveWorkoutLogs } from '../services/storage';
import { generateAdaptivePlan } from '../services/geminiCoach';
import { EXERCISE_MAP, filterSafeExercises } from '../services/catalogFilter';

const DAY = 86400000;
const plan = { generatedAt: 0, weeks: [{ week_number: 1, days: [{ day_label: 'A' }, { day_label: 'B' }] }, { week_number: 2, days: [{ day_label: 'C' }] }] };
const wed = new Date('2026-12-02T18:00:00').getTime();

describe('Today logic', () => {
  it('walks through the plan one training date at a time', () => {
    expect(nextSession(plan, [], wed)).toMatchObject({ weekIdx: 0, dayIdx: 0, doneToday: false });
    const one = [{ ts: wed - 2 * DAY }];
    expect(nextSession(plan, one, wed)).toMatchObject({ weekIdx: 0, dayIdx: 1 });
    expect(nextSession(plan, [...one, { ts: wed - 3600000 }], wed)).toMatchObject({ dayIdx: 1, doneToday: true });
    const three = [{ ts: wed - 3 * DAY }, { ts: wed - 2 * DAY }, { ts: wed - DAY }];
    expect(nextSession(plan, three, wed)).toMatchObject({ weekIdx: 1, dayIdx: 0, blockDone: true });
    expect(nextSession(null, [], wed)).toBeNull();
  });
  it('builds the week strip, streak and weekly progress', () => {
    const logs = [{ ts: weekStart(wed) + 10 * 3600000 }, { ts: wed - 7 * DAY }, { ts: wed - 14 * DAY }];
    const days = weekDays(logs, wed);
    expect(days.map((d) => d.trained)).toEqual([true, false, false, false, false, false, false]);
    expect(days[2].isToday).toBe(true);
    expect(weekStreak(logs, wed)).toBe(3);
    expect(weekStreak([{ ts: wed - 7 * DAY }], wed)).toBe(1); // a fresh week doesn't break it
    expect(weekStreak([{ ts: wed - 21 * DAY }], wed)).toBe(0);
    expect(weekProgress(plan, logs, wed)).toMatchObject({ days: 1, target: 2 });
  });
});

describe('Today screen and navigation', () => {
  it('opens on Today; Start runs a live workout that logs each exercise like the inline log', async () => {
    saveProfile({ ...DEFAULT_PROFILE, name: 'Ramanaa Test' });
    const p = await generateAdaptivePlan(DEFAULT_PROFILE, filterSafeExercises(DEFAULT_PROFILE), '', 'm');
    savePlan(p);
    saveWorkoutLogs([]);
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole('heading', { name: /Ramanaa$/ })).toBeInTheDocument();
    expect(screen.getByText(/sessions planned this week/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start workout' }));
    const live = screen.getByRole('dialog', { name: 'Live workout' });
    const first = p.weeks[0].days[0].exercises[0];
    expect(within(live).getByRole('heading', { name: EXERCISE_MAP[first.exercise_id].name })).toBeInTheDocument();
    expect(within(live).getByRole('img', { name: /start position$/ })).toBeInTheDocument(); // photos stay
    // Work through every set of the first exercise.
    for (let i = 1; i < first.sets; i++) {
      await user.click(within(live).getByRole('button', { name: `Complete set ${i}` }));
      expect(within(live).getByRole('timer')).toBeInTheDocument();
    }
    if (first.dose !== 'time' && first.dose !== 'duration') {
      await user.click(within(live).getByRole('button', { name: 'More reps' }));
    }
    await user.click(within(live).getByRole('button', { name: '8' }));
    await user.click(within(live).getByRole('button', { name: /Done, next exercise|Finish workout/ }));
    const logs = loadWorkoutLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ exercise_id: first.exercise_id, rpe: 8 });
    expect(logs[0].sets).toHaveLength(first.dose === 'duration' ? 1 : first.sets);
    expect(within(live).getByText(/Exercise 2 of/)).toBeInTheDocument();
    // Skip the rest: lands on the summary, then back to Train.
    const total = p.weeks[0].days[0].exercises.length;
    for (let i = 1; i < total; i++) await user.click(within(live).getByRole('button', { name: 'Skip this exercise' }));
    expect(within(live).getByRole('heading', { name: 'Nice work.' })).toBeInTheDocument();
    await user.click(within(live).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog', { name: 'Live workout' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Train' })).toBeInTheDocument();
    expect(screen.getByText(/Last time \(today\)/)).toBeInTheDocument();
  });

  it('keeps Progress, Health, My plan and Exercises under You, with a way back', async () => {
    const user = userEvent.setup();
    render(<App />);
    await go(user, 'progress');
    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    expect(within(nav).getByRole('button', { name: /^You$/ })).toHaveAttribute('aria-current', 'page');
    await user.click(document.querySelector('.back-link'));
    expect(screen.getByRole('button', { name: /^Health/ })).toBeInTheDocument();
  });
});

describe('looks', () => {
  it('starts in Studio, switches to Sage from Settings and remembers it', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    expect(document.documentElement.dataset.theme).toBe('studio');
    await go(user, 'you');
    await user.click(screen.getByRole('button', { name: /^Settings/ }));
    await user.click(screen.getByRole('button', { name: /^Sage/ }));
    expect(document.documentElement.dataset.theme).toBe('sage');
    expect(screen.getByRole('button', { name: /^Sage/ })).toHaveAttribute('aria-pressed', 'true');
    unmount();
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('sage');
  });
});
