import { isNative, onBackButton, syncSystemBars } from '../services/native';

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
