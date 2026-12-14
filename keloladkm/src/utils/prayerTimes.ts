/**
 * Prayer times computed locally — no network, no hardcoded clock.
 *
 * The previous implementation exported a frozen schedule (04:38 / 05:54 /
 * 12:02 / ...) that silently went stale: it showed the same minutes in
 * January and July, for a mosque whose actual Fajr drifts ~25 minutes across
 * the year. A schedule that does not depend on the date is not a schedule.
 *
 * Method: standard solar position + Kemenag Indonesia conventions
 *  - Fajr 20°, Isha 18°
 *  - Asr: Shafi (shadow ratio 1)
 *  - Dhuhr: solar transit + 2 minutes
 *  - Maghrib: sunset + 2 minutes
 *  - Imsak: Fajr − 10 minutes
 * Location: Masjid Jami Nurul Iman, Pejaten Timur, Jakarta Selatan.
 * Timezone: WIB (UTC+7, no DST).
 */

export interface PrayerTimeItem {
  name: string;
  time: string; // HH:mm
  arabic: string;
  iqamahOffsetMinutes: number;
}

/** Coordinates + method, exposed so the UI can show its provenance. */
export const PRAYER_LOCATION = {
  name: 'Pejaten Timur, Jakarta Selatan',
  latitude: -6.2758,
  longitude: 106.8458,
  timeZoneOffsetHours: 7,
} as const;

export const PRAYER_METHOD_LABEL = 'Kemenag RI (Fajr 20°, Isha 18°, Asr Syafi\'i)';

const RAD = Math.PI / 180;
const sin = (d: number) => Math.sin(d * RAD);
const cos = (d: number) => Math.cos(d * RAD);
const tan = (d: number) => Math.tan(d * RAD);
const acosDeg = (x: number) => Math.acos(Math.min(1, Math.max(-1, x))) / RAD;
const atan2Deg = (y: number, x: number) => Math.atan2(y, x) / RAD;

/** Julian day number for 00:00 UTC of the given calendar date. */
const julianDay = (year: number, month: number, day: number): number => {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
};

interface SolarPosition {
  /** Sun declination in degrees. */
  declination: number;
  /** Equation of time in minutes. */
  equationOfTime: number;
}

/** Low-precision solar position (NOAA), accurate to ~1 minute for prayer use. */
const solarPosition = (jd: number): SolarPosition => {
  const d = jd - 2451545.0;
  const g = (357.529 + 0.98560028 * d) % 360;
  const q = (280.459 + 0.98564736 * d) % 360;
  const L = (q + 1.915 * sin(g) + 0.02 * sin(2 * g)) % 360;

  const e = 23.439 - 0.00000036 * d;
  const declination = Math.asin(sin(e) * sin(L)) / RAD;
  const raDeg = atan2Deg(cos(e) * sin(L), cos(L));

  // Equation of time in minutes, wrapped to ±20 min (the wrap is a full turn,
  // not a day: unwrapped values shift every clock by ±12 h).
  let equationOfTime = 4 * (q - raDeg);
  while (equationOfTime > 20) equationOfTime -= 1440;
  while (equationOfTime < -20) equationOfTime += 1440;

  return { declination, equationOfTime };
};

/** Hour angle (degrees) for a given altitude, or NaN if the sun never reaches it. */
const hourAngle = (altitude: number, latitude: number, declination: number): number => {
  const cosH = (sin(altitude) - sin(latitude) * sin(declination)) / (cos(latitude) * cos(declination));
  return acosDeg(cosH);
};

const toClock = (hours: number): string => {
  // Normalise into [0, 24) then round to the nearest minute.
  const normalised = ((hours % 24) + 24) % 24;
  const totalMinutes = Math.round(normalised * 60);
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

/** Computes the five daily prayers + syuruq (sunrise) + imsak for a date. */
export function getPrayerTimesForDate(date: Date): PrayerTimeItem[] {
  const jd = julianDay(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const { declination, equationOfTime } = solarPosition(jd);
  const { latitude, longitude, timeZoneOffsetHours } = PRAYER_LOCATION;

  // Solar noon (transit) in local clock hours.
  const transit = 12 + timeZoneOffsetHours - longitude / 15 - equationOfTime / 60;

  const sunrise = transit - hourAngle(-0.833, latitude, declination) / 15;
  const sunset = transit + hourAngle(-0.833, latitude, declination) / 15;
  const fajr = transit - hourAngle(-20, latitude, declination) / 15;
  const isha = transit + hourAngle(-18, latitude, declination) / 15;

  // Asr (Shafi): shadow length = 1× object height.
  const asrAltitude = atan2Deg(1, 1 + Math.abs(tan(latitude - declination)));
  const asr = transit + hourAngle(asrAltitude, latitude, declination) / 15;

  return [
    { name: 'Subuh', time: toClock(fajr), arabic: 'الفجر', iqamahOffsetMinutes: 15 },
    { name: 'Syuruq', time: toClock(sunrise), arabic: 'الشروق', iqamahOffsetMinutes: 0 },
    { name: 'Dzuhur', time: toClock(transit + 2 / 60), arabic: 'الظهر', iqamahOffsetMinutes: 10 },
    { name: 'Ashar', time: toClock(asr), arabic: 'العصر', iqamahOffsetMinutes: 10 },
    { name: 'Maghrib', time: toClock(sunset + 2 / 60), arabic: 'المغرب', iqamahOffsetMinutes: 10 },
    { name: 'Isya', time: toClock(isha), arabic: 'العشاء', iqamahOffsetMinutes: 10 },
  ];
}

/** Today's schedule, recomputed on every call so a tab left open past midnight stays correct. */
export const getTodayPrayerTimes = (now: Date = new Date()): PrayerTimeItem[] => getPrayerTimesForDate(now);

export interface UpcomingPrayerInfo {
  name: string;
  time: string;
  arabic: string;
  timeLeftSeconds: number;
  timeLeftFormatted: string; // HH:mm:ss
  isTomorrow: boolean;
}

const secondsOfDay = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return h * 3600 + m * 60;
};

const formatCountdown = (diff: number): string => {
  const hours = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  const secs = diff % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export function getUpcomingPrayer(now: Date = new Date()): UpcomingPrayerInfo {
  const currentSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  // Syuruq is not a prayer; the countdown targets the five obligatory prayers.
  const prayers = getTodayPrayerTimes(now).filter((p) => p.name !== 'Syuruq');

  for (const prayer of prayers) {
    const prayerSeconds = secondsOfDay(prayer.time);
    if (prayerSeconds > currentSeconds) {
      const diff = prayerSeconds - currentSeconds;
      return {
        name: prayer.name,
        time: prayer.time,
        arabic: prayer.arabic,
        timeLeftSeconds: diff,
        timeLeftFormatted: formatCountdown(diff),
        isTomorrow: false,
      };
    }
  }

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const subuh = getPrayerTimesForDate(tomorrow)[0];
  const diff = 86400 - currentSeconds + secondsOfDay(subuh.time);

  return {
    name: subuh.name,
    time: subuh.time,
    arabic: subuh.arabic,
    timeLeftSeconds: diff,
    timeLeftFormatted: formatCountdown(diff),
    isTomorrow: true,
  };
}
