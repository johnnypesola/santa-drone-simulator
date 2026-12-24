import { describe, expect, it } from 'vitest';
import { writeHomecoming, writeIncidentReport } from '../../src/endings/reports';

describe('the incident report', () => {
  const crash = { place: 'Oulu', time: '3:07', got: 2, all: 6, why: 'Hit a spruce', missiles: 4 };

  it('sums up the flight', () => {
    const rows = Object.fromEntries(writeIncidentReport(crash).rows);
    expect(rows).toMatchObject({
      'Came down': 'Oulu',
      'Time in the air': '3:07',
      Cause: 'Spruce',
      'Missiles fired': 4,
      'Presents delivered': '2 of 6',
    });
  });
  it('counts the parcels in the wreck', () => {
    expect(writeIncidentReport(crash).items[0]).toContain('4 wrapped parcels');
    expect(writeIncidentReport({ ...crash, got: 5 }).items[0]).toContain('1 wrapped parcel ');
    expect(writeIncidentReport({ ...crash, got: 6 }).items[0]).toContain('Cargo hold empty');
  });
  it('has a cause even when nobody knows why', () => {
    const rows = Object.fromEntries(writeIncidentReport({ ...crash, why: '' }).rows);
    expect(rows.Cause).toBe('Accumulated damage');
  });
});

describe('the homecoming', () => {
  const rank = (secs: number, hurt: number, missed: number) =>
    writeHomecoming({ time: '9:00', secs, all: 6, hurt, missed }).rank;

  it('ranks a fast and clean trip highest', () => {
    expect(rank(500, 0.5, 0)).toBe('S');
  });
  it('ranks a slow and painful trip lowest', () => {
    expect(rank(2000, 9, 7)).toBe('D');
  });
});
