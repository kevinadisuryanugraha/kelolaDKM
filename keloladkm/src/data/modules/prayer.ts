import { PrayerTime } from '../../types';
import { getTodayPrayerTimes } from '../../utils/prayerTimes';

/**
 * Today's schedule, COMPUTED — not a frozen constant.
 *
 * The previous version hardcoded 04:38 / 05:54 / 12:02 / ... for every day of
 * the year. Real Fajr drifts ~25 minutes between January and December in
 * Jakarta, so a constant clock is wrong most of the year.
 *
 * Kept as a getter (not a top-level constant) so a page left open across
 * midnight, or a tab restored from bfcache, still shows the correct day.
 */
export const getPrayerTimesToday = (): PrayerTime[] => getTodayPrayerTimes();

/** @deprecated Use `getPrayerTimesToday()` — this snapshot freezes at import time. */
export const PRAYER_TIMES_TODAY: PrayerTime[] = getPrayerTimesToday();
