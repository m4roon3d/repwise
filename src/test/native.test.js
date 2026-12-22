import { buzz, cancelRestAlert, isNative, keepScreenOn, onBackButton, scheduleRestAlert, syncSystemBars } from '../services/native';

describe('native bridge on the web build', () => {
  it('reports a browser, not the Android app', () => {
    expect(isNative()).toBe(false);
  });
  it('makes back-button and system-bar calls harmless no-ops', () => {
    const off = onBackButton(() => true);
    expect(typeof off).toBe('function');
    expect(() => off()).not.toThrow();
    expect(() => syncSystemBars('studio')).not.toThrow();
  });
});

describe('live workout helpers on the web build', () => {
  afterEach(() => {
    delete navigator.wakeLock;
    delete navigator.vibrate;
  });

  it('buzz falls back to the vibration API', () => {
    navigator.vibrate = vi.fn();
    buzz('done');
    buzz('tap');
    expect(navigator.vibrate).toHaveBeenNthCalledWith(1, [120, 80, 120]);
    expect(navigator.vibrate).toHaveBeenNthCalledWith(2, 30);
  });

  it('keeps the screen on with a wake lock and releases it', async () => {
    const release = vi.fn(() => Promise.resolve());
    navigator.wakeLock = { request: vi.fn(() => Promise.resolve({ release })) };
    const off = keepScreenOn();
    await Promise.resolve();
    await Promise.resolve();
    expect(navigator.wakeLock.request).toHaveBeenCalledWith('screen');
    off();
    expect(release).toHaveBeenCalled();
  });

  it('works without wake lock support', () => {
    expect(() => keepScreenOn()()).not.toThrow();
  });

  it('rest alerts are no-ops in the browser', async () => {
    await expect(scheduleRestAlert(Date.now() + 60000, 'Squat')).resolves.toBeUndefined();
    await expect(cancelRestAlert()).resolves.toBeUndefined();
  });
});
