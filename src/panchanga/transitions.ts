/**
 * Transition Time Calculations for Panchanga Elements
 * Calculates when Tithi, Nakshatra, Yoga and Karana begin and end
 */

import { Ephemeris } from '../calculations/ephemeris';
import { Planetary } from '../calculations/planetary';
import { Location } from '../types/astronomical';
import { normalizeAngle, angleDifference } from '../utils/index';

const MS_PER_DAY = 86400000;

type AngleKind = 'elongation' | 'moon' | 'yoga';

const SEGMENT_WIDTH = {
    tithi: 12,
    karana: 6,
    nakshatra: 360 / 27,
    yoga: 360 / 27
};

export class TransitionCalculator {
    private ephemeris: Ephemeris;
    private planetary: Planetary;

    constructor() {
        this.ephemeris = new Ephemeris();
        this.planetary = new Planetary();
    }

    /**
     * Calculate when the Tithi current at `date` ends
     */
    calculateTithiEndTime(date: Date, location?: Location): Date | null {
        return this.safely('Tithi end time', () => this.segmentBoundary('elongation', SEGMENT_WIDTH.tithi, date, 'end'));
    }

    /**
     * Calculate when the Tithi current at `date` began
     */
    calculateTithiStartTime(date: Date, location?: Location): Date | null {
        return this.safely('Tithi start time', () => this.segmentBoundary('elongation', SEGMENT_WIDTH.tithi, date, 'start'));
    }

    /**
     * Calculate when the Nakshatra current at `date` ends
     */
    calculateNakshatraEndTime(date: Date, location?: Location): Date | null {
        return this.safely('Nakshatra end time', () => this.segmentBoundary('moon', SEGMENT_WIDTH.nakshatra, date, 'end'));
    }

    /**
     * Calculate when the Nakshatra current at `date` began
     */
    calculateNakshatraStartTime(date: Date, location?: Location): Date | null {
        return this.safely('Nakshatra start time', () => this.segmentBoundary('moon', SEGMENT_WIDTH.nakshatra, date, 'start'));
    }

    /**
     * Calculate when the Yoga current at `date` ends
     */
    calculateYogaEndTime(date: Date, location?: Location): Date | null {
        return this.safely('Yoga end time', () => this.segmentBoundary('yoga', SEGMENT_WIDTH.yoga, date, 'end'));
    }

    /**
     * Calculate when the Karana current at `date` ends
     */
    calculateKaranaEndTime(date: Date, location?: Location): Date | null {
        return this.safely('Karana end time', () => this.segmentBoundary('elongation', SEGMENT_WIDTH.karana, date, 'end'));
    }

    /**
     * List every Karana that is in effect between `start` and `end`
     * (default: the 24 hours following `start`), with exact start and end times.
     */
    calculateKaranaTransitions(
        start: Date,
        location?: Location,
        end?: Date
    ): Array<{ karana: string; startTime: Date; endTime: Date | null }> {
        const transitions: Array<{ karana: string; startTime: Date; endTime: Date | null }> = [];
        const windowEnd = end ? end.getTime() : start.getTime() + MS_PER_DAY;

        try {
            let startTime = this.segmentBoundary('elongation', SEGMENT_WIDTH.karana, start, 'start');
            // Sample each karana safely inside its span, never on a boundary
            let probe = start;

            for (let i = 0; i < 8; i++) {
                const endTime = this.segmentBoundary('elongation', SEGMENT_WIDTH.karana, probe, 'end');
                const middle = new Date((Math.max(startTime.getTime(), probe.getTime()) + endTime.getTime()) / 2);
                const sunPos = this.ephemeris.calculateSiderealPosition(middle, 'Sun');
                const moonPos = this.ephemeris.calculateSiderealPosition(middle, 'Moon');
                const karana = this.planetary.calculateKarana(sunPos.longitude, moonPos.longitude);

                transitions.push({ karana: karana.name, startTime, endTime });

                if (endTime.getTime() >= windowEnd) break;
                startTime = endTime;
                probe = new Date(endTime.getTime() + 60000);
            }

            return transitions;
        } catch (error) {
            console.warn('Could not calculate Karana transitions:', error);
            return [];
        }
    }

    /**
     * Most recent new moon (Amavasya end) at or before `date`
     */
    findPreviousNewMoon(date: Date): Date {
        const { value, rate } = this.angleAt('elongation', date.getTime());
        return this.solve('elongation', 0, date.getTime() - (value / rate) * MS_PER_DAY);
    }

    /**
     * First new moon (Amavasya end) after `date`
     */
    findNextNewMoon(date: Date): Date {
        const { value, rate } = this.angleAt('elongation', date.getTime());
        return this.solve('elongation', 0, date.getTime() + ((360 - value) / rate) * MS_PER_DAY);
    }

    private safely(label: string, fn: () => Date): Date | null {
        try {
            return fn();
        } catch (error) {
            console.warn(`Could not calculate ${label}:`, error);
            return null;
        }
    }

    /**
     * Value (degrees, 0-360) and rate of change (degrees/day) of the angle that
     * drives a Panchanga element:
     *   elongation = Moon - Sun   (Tithi, Karana)
     *   moon       = Moon         (Nakshatra)
     *   yoga       = Moon + Sun   (Yoga)
     */
    private angleAt(kind: AngleKind, timeMs: number): { value: number; rate: number } {
        const date = new Date(timeMs);
        const moon = this.ephemeris.calculateSiderealPositionWithSpeed(date, 'Moon');
        if (kind === 'moon') {
            return { value: moon.longitude, rate: moon.longitudeSpeed };
        }
        const sun = this.ephemeris.calculateSiderealPositionWithSpeed(date, 'Sun');
        if (kind === 'elongation') {
            return {
                value: normalizeAngle(moon.longitude - sun.longitude),
                rate: moon.longitudeSpeed - sun.longitudeSpeed
            };
        }
        return {
            value: normalizeAngle(moon.longitude + sun.longitude),
            rate: moon.longitudeSpeed + sun.longitudeSpeed
        };
    }

    /**
     * Start or end of the segment (of `width` degrees) that the angle is in at `date`.
     * All three angles only ever increase, so the end lies after `date` and the start before.
     */
    private segmentBoundary(kind: AngleKind, width: number, date: Date, edge: 'start' | 'end'): Date {
        const t0 = date.getTime();
        const { value, rate } = this.angleAt(kind, t0);
        const index = Math.floor(value / width + 1e-9);
        const target = (edge === 'end' ? index + 1 : index) * width;
        const guess = t0 + ((target - value) / rate) * MS_PER_DAY;
        return this.solve(kind, normalizeAngle(target), guess);
    }

    /**
     * Newton iteration for the instant near `guessMs` at which the angle equals `target`.
     * Converges to well under a second.
     */
    private solve(kind: AngleKind, target: number, guessMs: number): Date {
        let t = guessMs;
        for (let i = 0; i < 30; i++) {
            const { value, rate } = this.angleAt(kind, t);
            const diff = angleDifference(target, value);
            if (Math.abs(diff) < 1e-7) break;
            t += (diff / rate) * MS_PER_DAY;
        }
        return new Date(Math.round(t));
    }
}
