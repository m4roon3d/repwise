import { widgetData } from '../services/widget';

const plan = {
  generatedAt: '2026-12-01T00:00:00Z',
  weeks: [{ week_number: 1, days: [{ day_label: 'Push', exercises: [{}, {}], estimated_minutes: 45 }, { day_label: 'Pull', exercises: [{}] }] }],
};
const now = new Date('2026-12-23T09:00:00').getTime();

describe('home screen widget data', () => {
  it('shows the next session with a Start button', () => {
    const d = widgetData(plan, [], now);
    expect(d.day).toBe('2026-12-23');
    expect(d.today).toMatchObject({ title: 'Push', meta: '2 exercises · ~45 min', start: true });
    expect(d.today.label).toBe('Up next · Week 1, day 1');
    expect(d.week).toBe('0/2 this week');
    expect(d.streak).toBe('');
  });

  it('after training today: done now, next day tomorrow', () => {
    const logs = [{ ts: now - 3600000, exercise_id: 'x' }];
    const d = widgetData(plan, logs, now);
    expect(d.today).toMatchObject({ title: 'Push', start: false });
    expect(d.today.label).toMatch(/^Done today/);
    expect(d.tomorrow).toMatchObject({ title: 'Pull', start: true });
    expect(d.streak).toBe('1-week streak');
  });

  it('without a plan, points to building one', () => {
    expect(widgetData(null, [], now).today).toMatchObject({ title: 'Build your plan', start: false });
  });
});
