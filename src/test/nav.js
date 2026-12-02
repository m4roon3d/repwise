// Navigation helper for the v3 layout: Today · Train · Coach · Fuel · You (Progress, Health, My plan, Exercises live under You).
import { screen, within } from '@testing-library/react';

const MAIN = { today: /^Today$/, train: /^Train$/, coach: /^Coach$/, fuel: /^Fuel$/, you: /^You$/ };
const UNDER_YOU = { progress: /^Progress/, health: /^Health/, plan: /^My plan/, exercises: /^Exercises/ };

export async function go(user, page) {
  const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
  if (MAIN[page]) return user.click(within(nav).getByRole('button', { name: MAIN[page] }));
  await user.click(within(nav).getByRole('button', { name: /^You$/ }));
  return user.click(screen.getByRole('button', { name: UNDER_YOU[page] }));
}
