/**
 * Muhurat calculations for Hindu calendar system
 * Provides auspicious time periods for various activities
 */

export interface MuhuratPeriods {
    abhijita: { start: Date | null; end: Date | null };
    amritKalam: Array<{ start: Date | null; end: Date | null }>;
    sarvarthaSiddhiYoga: string;
    amritSiddhiYoga: { start: Date | null; end: Date | null };
    vijaya: { start: Date | null; end: Date | null };
    godhuli: { start: Date | null; end: Date | null };
    sayahnaSandhya: { start: Date | null; end: Date | null };
    nishita: { start: Date | null; end: Date | null };
    brahma: { start: Date | null; end: Date | null };
    pratahSandhya: { start: Date | null; end: Date | null };
}

/**
 * Day-specific inputs the weekday/nakshatra based yogas depend on
 */
export interface MuhuratContext {
    /** Weekday of the local day, 0 = Sunday ... 6 = Saturday */
    weekday: number;
    /** Nakshatra (1-27) prevailing at sunrise */
    nakshatra?: number;
    /** When that nakshatra ends */
    nakshatraEndTime?: Date | null;
    /** Sunrise of the following day (end of the night) */
    nextSunrise?: Date | null;
}

// Weekday (0 = Sunday) -> nakshatra numbers (1-27) that form Sarvartha Siddhi Yoga
const SARVARTHA_SIDDHI: number[][] = [
    [1, 8, 12, 13, 19, 21, 26], // Sunday: Ashwini, Pushya, U.Phalguni, Hasta, Mula, U.Ashadha, U.Bhadrapada
    [4, 5, 8, 17, 22],          // Monday: Rohini, Mrigashira, Pushya, Anuradha, Shravana
    [1, 3, 9, 26],              // Tuesday: Ashwini, Krittika, Ashlesha, U.Bhadrapada
    [3, 4, 5, 13, 17],          // Wednesday: Krittika, Rohini, Mrigashira, Hasta, Anuradha
    [1, 7, 8, 17, 27],          // Thursday: Ashwini, Punarvasu, Pushya, Anuradha, Revati
    [1, 7, 17, 22, 27],         // Friday: Ashwini, Punarvasu, Anuradha, Shravana, Revati
    [4, 15, 22]                 // Saturday: Rohini, Swati, Shravana
];

// Weekday (0 = Sunday) -> the single nakshatra that forms Amrit Siddhi Yoga
// Hasta, Mrigashira, Ashwini, Anuradha, Pushya, Revati, Rohini
const AMRIT_SIDDHI: number[] = [13, 5, 1, 17, 8, 27, 4];

export class MuhuratCalculator {
    /**
     * Calculate all Muhurat periods for a given day
     * @param sunrise Sunrise time
     * @param sunset Sunset time
     * @param date Date for calculation (only used for the weekday when no context is given)
     * @param context Weekday, sunrise nakshatra and next sunrise for the day
     * @returns All muhurat periods for the day
     */
    static calculateMuhurats(
        sunrise: Date | null,
        sunset: Date | null,
        date: Date,
        context?: MuhuratContext
    ): MuhuratPeriods {
        if (!sunrise || !sunset) {
            return {
                abhijita: { start: null, end: null },
                amritKalam: [],
                sarvarthaSiddhiYoga: 'Unknown',
                amritSiddhiYoga: { start: null, end: null },
                vijaya: { start: null, end: null },
                godhuli: { start: null, end: null },
                sayahnaSandhya: { start: null, end: null },
                nishita: { start: null, end: null },
                brahma: { start: null, end: null },
                pratahSandhya: { start: null, end: null }
            };
        }

        const dayLength = sunset.getTime() - sunrise.getTime();
        const dayEnd = context?.nextSunrise || new Date(sunrise.getTime() + 24 * 60 * 60 * 1000);
        const nightLength = dayEnd.getTime() - sunset.getTime();
        
        // Divide day and night into 15 muhurat periods each
        const dayMuhurat = dayLength / 15;
        const nightMuhurat = nightLength / 15;

        // Abhijita Muhurat - 8th muhurat of the day, centred on local noon
        const abhijita = {
            start: new Date(sunrise.getTime() + 7 * dayMuhurat),
            end: new Date(sunrise.getTime() + 8 * dayMuhurat)
        };

        // Amrit Kalam depends on nakshatra-specific offsets that this library does not
        // model yet; an empty list is returned rather than an invented time.
        const amritKalam: Array<{ start: Date | null; end: Date | null }> = [];

        // Sarvartha Siddhi / Amrit Siddhi Yoga - weekday + nakshatra combinations.
        // They last from sunrise until the nakshatra ends or the day ends, whichever is first.
        const weekday = context ? context.weekday : date.getDay();
        const nakshatra = context?.nakshatra;
        const yogaEnd = context?.nakshatraEndTime && context.nakshatraEndTime.getTime() < dayEnd.getTime()
            ? context.nakshatraEndTime
            : dayEnd;

        let sarvarthaSiddhiYoga = 'Unknown';
        let amritSiddhiYoga: { start: Date | null; end: Date | null } = { start: null, end: null };
        if (nakshatra) {
            sarvarthaSiddhiYoga = SARVARTHA_SIDDHI[weekday].includes(nakshatra) ? 'Present' : 'None';
            if (AMRIT_SIDDHI[weekday] === nakshatra) {
                amritSiddhiYoga = { start: sunrise, end: yogaEnd };
            }
        }

        // Vijaya Muhurat - 11th muhurat of the day
        const vijaya = {
            start: new Date(sunrise.getTime() + 10 * dayMuhurat),
            end: new Date(sunrise.getTime() + 11 * dayMuhurat)
        };

        // Godhuli - 48 minutes around sunset
        const godhuli = {
            start: new Date(sunset.getTime() - 24 * 60 * 1000), // 24 minutes before sunset
            end: new Date(sunset.getTime() + 24 * 60 * 1000)    // 24 minutes after sunset
        };

        // Sayahna Sandhya - Evening twilight
        const sayahnaSandhya = {
            start: new Date(sunset.getTime() - 12 * 60 * 1000), // 12 minutes before sunset
            end: new Date(sunset.getTime() + 12 * 60 * 1000)    // 12 minutes after sunset
        };

        // Nishita - Midnight muhurat (8th night muhurat)
        const nishita = {
            start: new Date(sunset.getTime() + 7 * nightMuhurat),
            end: new Date(sunset.getTime() + 8 * nightMuhurat)
        };

        // Brahma Muhurat - Pre-dawn period (14th night muhurat)
        const brahma = {
            start: new Date(sunrise.getTime() - 2 * nightMuhurat),
            end: new Date(sunrise.getTime() - nightMuhurat)
        };

        // Pratah Sandhya - Morning twilight (15th night muhurat to sunrise)
        const pratahSandhya = {
            start: new Date(sunrise.getTime() - nightMuhurat),
            end: sunrise
        };

        return {
            abhijita,
            amritKalam,
            sarvarthaSiddhiYoga,
            amritSiddhiYoga,
            vijaya,
            godhuli,
            sayahnaSandhya,
            nishita,
            brahma,
            pratahSandhya
        };
    }

    /**
     * Check if a given time falls within any auspicious muhurat
     * @param time Time to check
     * @param muhurats Muhurat periods to check against
     * @returns Array of muhurat names that contain the given time
     */
    static getActiveMusurats(time: Date, muhurats: MuhuratPeriods): string[] {
        const activeMuhurats: string[] = [];

        // Check each muhurat period
        Object.entries(muhurats).forEach(([name, period]) => {
            if (name === 'amritKalam') {
                // Handle array of periods
                const periods = period as Array<{ start: Date | null; end: Date | null }>;
                periods.forEach((p, index) => {
                    if (p.start && p.end && time >= p.start && time <= p.end) {
                        activeMuhurats.push(`${name}-${index + 1}`);
                    }
                });
            } else if (name === 'sarvarthaSiddhiYoga') {
                // Skip string values
                return;
            } else {
                // Handle single period
                const p = period as { start: Date | null; end: Date | null };
                if (p.start && p.end && time >= p.start && time <= p.end) {
                    activeMuhurats.push(name);
                }
            }
        });

        return activeMuhurats;
    }

    /**
     * Get the next upcoming auspicious muhurat
     * @param currentTime Current time
     * @param muhurats Muhurat periods
     * @returns Next muhurat name and start time
     */
    static getNextMuhurat(currentTime: Date, muhurats: MuhuratPeriods): { name: string; start: Date } | null {
        const upcomingMuhurats: Array<{ name: string; start: Date }> = [];

        // Collect all upcoming muhurats
        Object.entries(muhurats).forEach(([name, period]) => {
            if (name === 'amritKalam') {
                const periods = period as Array<{ start: Date | null; end: Date | null }>;
                periods.forEach((p, index) => {
                    if (p.start && p.start > currentTime) {
                        upcomingMuhurats.push({ name: `${name}-${index + 1}`, start: p.start });
                    }
                });
            } else if (name === 'sarvarthaSiddhiYoga') {
                return;
            } else {
                const p = period as { start: Date | null; end: Date | null };
                if (p.start && p.start > currentTime) {
                    upcomingMuhurats.push({ name, start: p.start });
                }
            }
        });

        // Sort by start time and return the earliest
        upcomingMuhurats.sort((a, b) => a.start.getTime() - b.start.getTime());
        return upcomingMuhurats[0] || null;
    }
}