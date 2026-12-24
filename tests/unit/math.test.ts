import { describe, expect, it } from 'vitest';
import { clamp, easeInOut, smoothstep } from '../../src/core/math';

describe('clamp', () => {
  it('keeps a value between two limits', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.4, 0, 1)).toBe(0.4);
  });
});

describe('smoothstep', () => {
  it('goes from 0 to 1 between its edges, and stays there', () => {
    expect(smoothstep(10, 20, 5)).toBe(0);
    expect(smoothstep(10, 20, 15)).toBe(0.5);
    expect(smoothstep(10, 20, 25)).toBe(1);
  });
});

describe('easeInOut', () => {
  it('starts at 0 and ends at 1', () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
  });
});
