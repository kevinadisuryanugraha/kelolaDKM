import { describe, it, expect } from 'vitest';
import {
  getPrayerTimesForDate,
  getTodayPrayerTimes,
  getUpcomingPrayer,
  PRAYER_LOCATION,
} from '../utils/prayerTimes';

const minutesOf = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

const at = (date: string, name: string): number => {
  const entry = getPrayerTimesForDate(new Date(`${date}T12:00:00`)).find((p) => p.name === name);
  if (!entry) throw new Error(`missing ${name}`);
  return minutesOf(entry.time);
};

describe('prayerTimes — schedule must be computed for the current date', () => {
  it('returns six daily entries in liturgical order', () => {
    const times = getPrayerTimesForDate(new Date('2026-01-15T12:00:00'));
    expect(times.map((t) => t.name)).toEqual(['Subuh', 'Syuruq', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya']);
  });

  it('matches Kemenag Jakarta reference within 5 minutes (Januari)', () => {
    // Reference: Kemenag RI, Jakarta, 15 Januari 2026.
    expect(Math.abs(at('2026-01-15', 'Subuh') - minutesOf('04:29'))).toBeLessThanOrEqual(5);
    expect(Math.abs(at('2026-01-15', 'Syuruq') - minutesOf('05:50'))).toBeLessThanOrEqual(5);
    expect(Math.abs(at('2026-01-15', 'Dzuhur') - minutesOf('12:04'))).toBeLessThanOrEqual(5);
    expect(Math.abs(at('2026-01-15', 'Ashar') - minutesOf('15:22'))).toBeLessThanOrEqual(5);
    expect(Math.abs(at('2026-01-15', 'Maghrib') - minutesOf('18:14'))).toBeLessThanOrEqual(5);
    expect(Math.abs(at('2026-01-15', 'Isya') - minutesOf('19:25'))).toBeLessThanOrEqual(5);
  });

  it('matches Kemenag Jakarta reference within 5 minutes (Juli)', () => {
    // Reference: Kemenag RI, Jakarta, 15 Juli 2026.
    expect(Math.abs(at('2026-07-15', 'Subuh') - minutesOf('04:38'))).toBeLessThanOrEqual(5);
    expect(Math.abs(at('2026-07-15', 'Dzuhur') - minutesOf('12:01'))).toBeLessThanOrEqual(5);
    expect(Math.abs(at('2026-07-15', 'Maghrib') - minutesOf('17:56'))).toBeLessThanOrEqual(5);
    expect(Math.abs(at('2026-07-15', 'Isya') - minutesOf('19:07'))).toBeLessThanOrEqual(5);
  });

  it('drifts between seasons — the old hardcoded clock would fail this', () => {
    expect(at('2026-01-15', 'Subuh')).not.toBe(at('2026-07-15', 'Subuh'));
    expect(Math.abs(at('2026-01-15', 'Maghrib') - at('2026-07-15', 'Maghrib'))).toBeGreaterThan(10);
  });

  it('keeps the day internally consistent (syuruq < dzuhur < ashar < maghrib < isya)', () => {
    const times = getPrayerTimesForDate(new Date('2026-03-01T12:00:00'));
    const order = ['Syuruq', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'].map((n) =>
      minutesOf(times.find((t) => t.name === n)!.time),
    );
    const sorted = [...order].sort((a, b) => a - b);
    expect(order).toEqual(sorted);
  });

  it('exposes provenance for the UI', () => {
    expect(PRAYER_LOCATION.latitude).toBeLessThan(0);
    expect(PRAYER_LOCATION.timeZoneOffsetHours).toBe(7);
    expect(getTodayPrayerTimes()).toHaveLength(6);
  });

  it('counts down to a future prayer and skips Syuruq', () => {
    const next = getUpcomingPrayer(new Date('2026-01-15T10:00:00'));
    expect(next.name).toBe('Dzuhur');
    expect(next.timeLeftSeconds).toBeGreaterThan(0);
    expect(next.isTomorrow).toBe(false);
  });

  it('rolls over to tomorrow before Fajr', () => {
    const next = getUpcomingPrayer(new Date('2026-01-15T02:00:00'));
    expect(next.name).toBe('Subuh');
    expect(next.isTomorrow).toBe(false);
  });
});
