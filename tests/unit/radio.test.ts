import { beforeEach, describe, expect, it } from 'vitest';
import { RadioChatter } from '../../src/radio/RadioChatter';

describe('RadioChatter', () => {
  let heard: string[];
  let chatter: RadioChatter;
  /** Lets time pass, a tenth of a second at a time. */
  const wait = (seconds: number) => {
    for (let i = 0; i < seconds * 10; i++) {
      chatter.tick(0.1);
    }
  };

  beforeEach(() => {
    heard = [];
    chatter = new RadioChatter((who, text) => {
      if (text) {
        heard.push(`${who}: ${text}`);
      }
    });
  });

  it('is quiet at first, and then somebody talks', () => {
    wait(10);
    expect(heard).toHaveLength(0);
    wait(10);
    expect(heard.length).toBeGreaterThan(0);
  });
  it('says something urgent at once', () => {
    chatter.now('Missile away');
    chatter.tick(0.1);
    expect(heard).toEqual(['Command: Missile away']);
  });
  it('does not repeat itself about the same situation', () => {
    chatter.on('goose', 1000);
    wait(12);
    const after = heard.length;
    expect(after).toBeGreaterThan(0);
    chatter.on('goose', 1000);
    chatter.tick(0.1);
    expect(heard).toHaveLength(after);
  });
});
