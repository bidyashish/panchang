import { describe, test, expect } from 'vitest';
import * as panchang from '../src/index';

// Panchanga elements are those prevailing at sunrise of the local civil day
// (in the given timezone) that contains the input instant.

const KELOWNA = { latitude: 49.888, longitude: -119.496, timezone: 'America/Vancouver' };
const DELHI = { latitude: 28.6139, longitude: 77.209, timezone: 'Asia/Kolkata' };

const at = (date: string | Date, loc: typeof DELHI) =>
    panchang.getPanchanga(typeof date === 'string' ? new Date(date) : date, loc.latitude, loc.longitude, loc.timezone);

const minutesApart = (a: Date | null | undefined, iso: string) =>
    Math.abs((a as Date).getTime() - new Date(iso).getTime()) / 60000;

describe('exports', () => {
    test('public API is present', () => {
        for (const name of [
            'getPanchanga', 'getPanchangaReport', 'getCurrentPlanets', 'getAyanamsa',
            'getSpecificAyanamsa', 'AstronomicalCalculator', 'parseDateInTimezone', 'formatCoordinates'
        ]) {
            expect(typeof (panchang as any)[name]).toBe('function');
        }
    });
});

describe('getPanchanga - reference day (Kelowna, 2025-07-20)', () => {
    const result = at('2025-07-20T12:00:00-07:00', KELOWNA);

    test('five limbs at sunrise', () => {
        expect(result.vara.name).toBe('Sunday');
        expect(result.tithi.name).toBe('Ekadashi');
        expect(result.tithi.paksha).toBe('Krishna');
        expect(result.nakshatra.name).toBe('Krittika');
        expect(result.yoga.name).toBe('Ganda');
        expect(result.karana.name).toBe('Bava');
    });

    test('sunrise and sunset', () => {
        expect(minutesApart(result.sunrise, '2025-07-20T12:12:10Z')).toBeLessThan(2);
        expect(minutesApart(result.sunset, '2025-07-21T03:55:52Z')).toBeLessThan(2);
        expect(result.sunset!.getTime()).toBeGreaterThan(result.sunrise!.getTime());
    });

    test('end times fall after sunrise', () => {
        expect(minutesApart(result.tithi.endTime, '2025-07-21T04:09:23Z')).toBeLessThan(1);
        expect(minutesApart(result.nakshatra.endTime, '2025-07-20T17:23:29Z')).toBeLessThan(1);
        expect(minutesApart(result.yoga.endTime, '2025-07-20T16:18:07Z')).toBeLessThan(1);
        expect(minutesApart(result.karana.endTime, '2025-07-20T17:26:43Z')).toBeLessThan(1);
    });

    test('percentages are real', () => {
        for (const value of [result.tithi.percentage, result.nakshatra.percentage, result.yoga.percentage]) {
            expect(value).toBeGreaterThan(0);
            expect(value).toBeLessThan(100);
        }
    });

    test('karana transitions chain from sunrise without gaps', () => {
        const list = result.karanaTransitions;
        expect(list.length).toBeGreaterThanOrEqual(2);
        expect(list[0].karana).toBe(result.karana.name);
        expect(list[0].endTime!.getTime()).toBe(result.karana.endTime!.getTime());
        for (let i = 1; i < list.length; i++) {
            expect(list[i].startTime.getTime()).toBe(list[i - 1].endTime!.getTime());
        }
    });

    test('Rahu Kaal on Sunday is the last eighth of the day', () => {
        const { sunrise, sunset, kalam } = result;
        const eighth = (sunset!.getTime() - sunrise!.getTime()) / 8;
        expect(Math.abs(kalam.rahu.start!.getTime() - (sunrise!.getTime() + 7 * eighth))).toBeLessThan(1000);
        expect(Math.abs(kalam.rahu.end!.getTime() - sunset!.getTime())).toBeLessThan(1000);
    });

    test('calendar', () => {
        expect(result.lunarMonth.amanta).toBe('Ashadha');
        expect(result.lunarMonth.purnimanta).toBe('Shravana');
        expect(result.lunarMonth.adhika).toBe(false);
        expect(result.samvata.shaka).toBe(1947);
        expect(result.samvata.vikrama).toBe(2082);
        expect(result.ayana.drik).toBe('Dakshinayana');
    });

    test('any instant in the same local day gives the same answer', () => {
        const early = at('2025-07-20T00:30:00-07:00', KELOWNA);
        const late = at('2025-07-20T23:30:00-07:00', KELOWNA);
        for (const other of [early, late]) {
            expect(other.vara.name).toBe('Sunday');
            expect(other.nakshatra.name).toBe('Krittika');
            expect(other.sunrise!.getTime()).toBe(result.sunrise!.getTime());
        }
    });

    test('the local day, not the UTC day, decides the weekday', () => {
        // 01:00 UTC on the 20th is still Saturday evening in Vancouver
        expect(at('2025-07-20T01:00:00Z', KELOWNA).vara.name).toBe('Saturday');
    });
});

describe('getPanchanga - known dates (New Delhi)', () => {
    test('2025-07-20: Dashami until 12:13 IST, Krittika until 22:53 IST', () => {
        const result = at('2025-07-20T06:30:00Z', DELHI);
        expect(result.tithi.name).toBe('Dashami');
        expect(result.nakshatra.name).toBe('Krittika');
        expect(minutesApart(result.sunrise, '2025-07-20T05:36:00+05:30')).toBeLessThan(3);
        expect(minutesApart(result.sunset, '2025-07-20T19:19:00+05:30')).toBeLessThan(3);
        expect(minutesApart(result.tithi.endTime, '2025-07-20T12:13:00+05:30')).toBeLessThan(3);
        expect(minutesApart(result.nakshatra.endTime, '2025-07-20T22:53:00+05:30')).toBeLessThan(3);
    });

    test('Rama Navami 2025-04-06: Chaitra Shukla Navami', () => {
        const result = at('2025-04-06T06:30:00Z', DELHI);
        expect(result.tithi.name).toBe('Navami');
        expect(result.tithi.paksha).toBe('Shukla');
        expect(result.lunarMonth.amanta).toBe('Chaitra');
        expect(result.vara.name).toBe('Sunday');
    });

    test('Guru Purnima 2025-07-10: Purnima', () => {
        expect(at('2025-07-10T06:30:00Z', DELHI).tithi.name).toBe('Purnima');
    });

    test('2025-07-24: Amavasya', () => {
        expect(at('2025-07-24T06:30:00Z', DELHI).tithi.name).toBe('Amavasya');
    });

    test('2026 has an adhika Jyaistha', () => {
        expect(at('2026-06-01T06:30:00Z', DELHI).lunarMonth.adhika).toBe(true);
        expect(at('2026-07-01T06:30:00Z', DELHI).lunarMonth.adhika).toBe(false);
    });
});

describe('getPanchanga - input handling', () => {
    test('southern hemisphere and far-east timezones', () => {
        const sydney = panchang.getPanchanga(new Date('2025-01-15T02:00:00Z'), -33.8688, 151.2093, 'Australia/Sydney');
        expect(sydney.vara.name).toBe('Wednesday');
        expect(sydney.sunset!.getTime()).toBeGreaterThan(sydney.sunrise!.getTime());
        expect(sydney.dinamana.hours).toBeGreaterThanOrEqual(13);
    });

    test('polar night does not throw', () => {
        const result = panchang.getPanchanga(new Date('2025-12-21T12:00:00Z'), 78.2232, 15.6267, 'Arctic/Longyearbyen');
        expect(result.sunrise).toBeNull();
        expect(result.tithi.name).toBeTruthy();
    });

    test('invalid input throws', () => {
        expect(() => panchang.getPanchanga(new Date('nope'), 28.6, 77.2, 'Asia/Kolkata')).toThrow();
        expect(() => panchang.getPanchanga(new Date(), 91, 77.2, 'Asia/Kolkata')).toThrow();
        expect(() => panchang.getPanchanga(new Date(), 28.6, 181, 'Asia/Kolkata')).toThrow();
        expect(() => panchang.getPanchanga(new Date(), 28.6, 77.2, 'Not/AZone')).toThrow();
    });
});

describe('helpers', () => {
    test('parseDateInTimezone', () => {
        // A bare date means that day in the given timezone
        const day = panchang.parseDateInTimezone('2025-07-20', 'Asia/Kolkata')!;
        expect(day.toISOString()).toBe('2025-07-20T06:30:00.000Z');
        // A datetime without offset is wall time in the given timezone
        const wall = panchang.parseDateInTimezone('2025-07-20T08:00:00', 'America/Vancouver')!;
        expect(wall.toISOString()).toBe('2025-07-20T15:00:00.000Z');
        // An explicit offset wins
        const explicit = panchang.parseDateInTimezone('2025-07-20T08:00:00Z', 'America/Vancouver')!;
        expect(explicit.toISOString()).toBe('2025-07-20T08:00:00.000Z');
        expect(panchang.parseDateInTimezone('garbage', 'UTC')).toBeNull();
    });

    test('formatCoordinates', () => {
        expect(panchang.formatCoordinates(49.888, -119.496)).toBe('49.888°N, 119.496°W');
    });
});

describe('regional details', () => {
    const AHMEDABAD = { latitude: 23.0225, longitude: 72.5714, timezone: 'Asia/Kolkata' };
    const regional = (date: string, loc: typeof DELHI, region: panchang.Region) =>
        panchang.getRegionalPanchanga(new Date(date), loc.latitude, loc.longitude, loc.timezone, region).regional;

    test('Gujarati new year 2025-10-22 is Kartak Sud Ekam, Vikram Samvat 2082', () => {
        const r = regional('2025-10-22T06:30:00Z', AHMEDABAD, 'gujarat');
        expect(r.summary).toBe('વિક્રમ સંવત ૨૦૮૨, કારતક સુદ એકમ, બુધવાર');
        expect(r.samvat.year).toBe(2082);
        expect(r.monthSystem).toBe('amanta');
        expect(r.language).toBe('gu');
    });

    test('the day before (Diwali Amavasya) is still Aso Vad Amas of 2081', () => {
        const r = regional('2025-10-21T06:30:00Z', AHMEDABAD, 'gujarat');
        expect(r.summary).toBe('વિક્રમ સંવત ૨૦૮૧, આસો વદ અમાસ, મંગળવાર');
    });

    test('the same day reads differently in Gujarat and North India', () => {
        // Krishna paksha: Amanta Ashadha is Purnimanta Shravana, and the eras differ by one
        expect(regional('2025-07-20T06:30:00Z', AHMEDABAD, 'gujarat').summary)
            .toBe('વિક્રમ સંવત ૨૦૮૧, અષાઢ વદ દશમ, રવિવાર');
        const north = regional('2025-07-20T06:30:00Z', DELHI, 'north-india');
        expect(north.summary).toBe('विक्रम संवत २०८२, श्रावण कृष्ण दशमी, रविवार');
        expect(north.nakshatra).toBe('कृत्तिका');
        expect(north.yoga).toBe('गण्ड');
    });

    test('adhika month is labelled', () => {
        expect(regional('2026-06-01T06:30:00Z', AHMEDABAD, 'gujarat').month).toBe('અધિક જેઠ');
    });

    test('every day of a year can be localized in every region', () => {
        for (const region of panchang.SUPPORTED_REGIONS) {
            for (let day = 0; day < 366; day++) {
                const date = new Date(Date.UTC(2025, 0, 1, 6, 30) + day * 86400000);
                const r = panchang.getRegionalPanchanga(date, 23.0225, 72.5714, 'Asia/Kolkata', region).regional;
                for (const value of [r.vara, r.tithi, r.paksha, r.nakshatra, r.yoga, r.karana, r.month, r.sunsign, r.moonsign, r.ritu, r.ayana]) {
                    expect(value).toMatch(/^[^A-Za-z]+$/);
                }
            }
        }
    });

    test('unknown region throws', () => {
        expect(() => panchang.getRegionalPanchanga(new Date(), 23, 72, 'Asia/Kolkata', 'atlantis' as any)).toThrow(/Unsupported region/);
    });
});

describe('getPanchangaReport', () => {
    test('formatted text report', () => {
        const report = panchang.getPanchangaReport(
            new Date('2025-07-20T12:00:00-07:00'), KELOWNA.latitude, KELOWNA.longitude, KELOWNA.timezone
        );
        for (const text of ['PANCHANGA REPORT', 'Sunday', 'Ekadashi', 'Krittika', 'Ganda', 'Bava']) {
            expect(report).toContain(text);
        }
    });
});

describe('planets and ayanamsa', () => {
    const date = new Date('2025-07-20T19:00:00Z');

    test('getCurrentPlanets returns the seven grahas with sane values', () => {
        const planets = panchang.getCurrentPlanets(date, 1);
        expect(planets.map(p => p.planet).sort()).toEqual(
            ['Jupiter', 'Mars', 'Mercury', 'Moon', 'Saturn', 'Sun', 'Venus']
        );
        for (const planet of planets) {
            expect(planet.longitude).toBeGreaterThanOrEqual(0);
            expect(planet.longitude).toBeLessThan(360);
        }
        // Sidereal Sun is in Cancer (90-120) from mid-July to mid-August
        const sun = planets.find(p => p.planet === 'Sun')!;
        expect(sun.longitude).toBeGreaterThan(90);
        expect(sun.longitude).toBeLessThan(120);
    });

    test('Lahiri ayanamsa', () => {
        const lahiri = panchang.getSpecificAyanamsa(1, date)!;
        expect(lahiri.id).toBe(1);
        expect(lahiri.name).toContain('Lahiri');
        expect(lahiri.degree).toBeCloseTo(24.214, 2);
    });

    test('getAyanamsa lists all systems', () => {
        const all = panchang.getAyanamsa(date);
        expect(all.length).toBeGreaterThan(30);
        expect(all.find(a => a.id === 1)!.name).toContain('Lahiri');
    });
});

describe('AstronomicalCalculator', () => {
    test('calculatePanchanga matches getPanchanga and survives cleanup', () => {
        const date = new Date('2025-07-20T12:00:00-07:00');
        const calculator = new panchang.AstronomicalCalculator();
        const result = calculator.calculatePanchanga({ date, location: KELOWNA });
        expect(result.vara.name).toBe('Sunday');
        expect(result.tithi.name).toBe('Ekadashi');
        calculator.cleanup();

        // A fresh calculation after cleanup() must still use the data files
        const again = at(date, KELOWNA);
        expect(again.tithi.endTime!.getTime()).toBe(result.tithi.endTime!.getTime());
    });
});
