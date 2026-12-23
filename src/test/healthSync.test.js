import { scansPayload, sessionsPayload, syncHealthConnect } from '../services/healthSync';

describe('Health Connect payloads', () => {
  it('maps scans to weight, body fat and lean mass at 9:00 local', () => {
    const out = scansPayload([
      { id: 's1', date: '2026-12-01', metrics: { weightKg: 80.2, pbf: 18.5, ffmKg: 65.4, smmKg: 37 } },
      { id: 's2', date: '2026-12-02', metrics: { smmKg: 37 } },
    ]);
    expect(out).toEqual([{ id: 's1', at: new Date(2026, 11, 1, 9).getTime(), weightKg: 80.2, pbf: 18.5, ffmKg: 65.4 }]);
  });

  it('groups logs into one session per day with a stable id', () => {
    const t = new Date(2026, 11, 22, 18, 0).getTime();
    const logs = [
      { ts: t, exercise_id: 'x1', dayTitle: 'Push', sets: [{}, {}] },
      { ts: t + 40 * 60000, exercise_id: 'x2', sets: [{}] },
      { ts: new Date(2026, 11, 23, 7, 0).getTime(), exercise_id: 'x1', sets: [{}] },
    ];
    const s = sessionsPayload(logs, 'default');
    expect(s).toHaveLength(2);
    expect(s[0]).toMatchObject({ id: 'default-2026-12-22', title: 'Push', start: t - 600000, end: t + 2400000 });
    expect(s[0].notes).toMatch(/3 sets/);
    expect(s[1].end - s[1].start).toBe(15 * 60000);
  });

  it('does nothing in the browser build', async () => {
    await expect(syncHealthConnect({ force: true })).resolves.toBeNull();
  });
});
