/** Material 3 shell: page titles, a single Exercises entry, the Start workout button, and result targets. */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { go } from './nav';
import App from '../App';
import HealthView from '../components/HealthView';
import { DEFAULT_PROFILE, saveProfile, savePlan } from '../services/storage';
import { filterSafeExercises } from '../services/catalogFilter';
import { generateAdaptivePlan } from '../services/geminiCoach';

vi.mock('@google/genai', () => ({ Type: {}, GoogleGenAI: vi.fn() }));

async function seedPlan() {
  saveProfile(DEFAULT_PROFILE);
  savePlan(await generateAdaptivePlan(DEFAULT_PROFILE, filterSafeExercises(DEFAULT_PROFILE), '', 'm'));
}

describe('top app bar and navigation', () => {
  it('names the page and keeps one Exercises entry', async () => {
    await seedPlan();
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Repwise' })).toBeInTheDocument();
    await go(user, 'health');
    expect(screen.getByRole('heading', { level: 2, name: 'Health' })).toBeInTheDocument();
    await go(user, 'you');
    expect(screen.getAllByRole('button', { name: /^Exercises/ })).toHaveLength(1);
    expect(screen.getByLabelText(/Switch person/i)).toBeInTheDocument();
  });
});

describe('Start workout button', () => {
  it('opens live mode on the first exercise; the inline log stays available on Train', async () => {
    await seedPlan();
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Start workout' })); // from Today
    const live = screen.getByRole('dialog', { name: 'Live workout' });
    expect(within(live).getByText(/Exercise 1 of/)).toBeInTheDocument();
    await user.click(within(live).getByRole('button', { name: 'End workout' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Train' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Log sets|Log holds|Log session/ }).length).toBeGreaterThan(0);
  });
});

describe('health result rows', () => {
  it('show what to aim for, in the standard unit when the report used another', () => {
    const report = { id: 'r', date: '2026-08-11', source: 'manual', markers: [{ name: 'Total cholesterol', value: 6.2, unit: 'mmol/L' }, { name: 'Vitamin D', value: 18, unit: 'ng/mL' }] };
    render(<HealthView reports={[report]} profile={{ ...DEFAULT_PROFILE, sex: 'male' }} apiKey="" onSave={vi.fn()} onDelete={vi.fn()} onExtract={vi.fn()} onAnalyze={vi.fn()} />);
    expect(screen.getByText('High · target 199 mg/dL or less')).toBeInTheDocument();
    expect(screen.getByText('Low · target 30 or more')).toBeInTheDocument();
  });
});

describe('page photo', () => {
  it('shows a decorative photo for the current tab', async () => {
    await seedPlan();
    const user = userEvent.setup();
    const { container } = render(<App />);
    const backdrop = () => container.querySelector('.page-backdrop');
    expect(backdrop()).toHaveAttribute('aria-hidden', 'true');
    expect(backdrop().style.backgroundImage).toMatch(/bg\/assess\.jpg/); // Today hides it in CSS; the element stays
    await go(user, 'train');
    expect(backdrop().style.backgroundImage).toMatch(/bg\/routine\.jpg/);
    await go(user, 'health');
    expect(backdrop().style.backgroundImage).toMatch(/bg\/health\.jpg/);
  });
});
