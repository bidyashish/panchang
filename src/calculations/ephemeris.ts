import swisseph = require('swisseph');
import { Position, Location } from '../types/astronomical';
import { normalizeAngle, startOfLocalDay } from '../utils/index';
import { PlanetaryPosition, Planetary } from './planetary';
import * as path from 'path';
import * as fs from 'fs';

const MS_PER_DAY = 86400000;
const JD_UNIX_EPOCH = 2440587.5;

// swe_close() resets the library-wide ephemeris path, so every instance re-applies
// its path lazily before the next calculation.
let activeEphemerisPath: string | null = null;

export interface AyanamsaInfo {
    name: string;
    id: number;
    degree: number;
    description: string;
}

export interface CelestialPosition extends Position {
    distance: number;
    longitudeSpeed: number;
    latitudeSpeed: number;
    distanceSpeed: number;
}

export class Ephemeris {
    private readonly planetMap: { [key: string]: number } = {
        'Sun': 0,      // SE_SUN
        'Moon': 1,     // SE_MOON
        'Mercury': 2,  // SE_MERCURY
        'Venus': 3,    // SE_VENUS
        'Mars': 4,     // SE_MARS
        'Jupiter': 5,  // SE_JUPITER
        'Saturn': 6,   // SE_SATURN
        'Uranus': 7,   // SE_URANUS
        'Neptune': 8,  // SE_NEPTUNE
        'Pluto': 9,    // SE_PLUTO
        'Rahu': 11,    // SE_TRUE_NODE (North Node)
        'Ketu': -1     // South Node: 180° from Rahu, handled in calc()
    };

    private ephemerisPath: string = '';

    constructor(ephemerisPath?: string) {
        if (ephemerisPath) {
            this.ephemerisPath = ephemerisPath;
        } else {
            // Data files ship in <package>/ephe. __dirname is <package>/dist in the
            // published bundle and <package>/src/calculations when run from source.
            const here = typeof __dirname !== 'undefined' ? __dirname : process.cwd();
            const possiblePaths = [
                path.join(here, '../ephe'),
                path.join(here, '../../ephe'),
                path.join(here, 'ephe'),
                path.join(process.cwd(), 'ephe'),
                path.join(process.cwd(), 'node_modules/@bidyashish/panchang/ephe')
            ];
            this.ephemerisPath = possiblePaths.find(p => {
                try {
                    return fs.existsSync(path.join(p, 'sepl_18.se1'));
                } catch {
                    return false;
                }
            }) || possiblePaths[0];
        }

        this.ensureInitialized();
    }

    /**
     * Point Swiss Ephemeris at the data files. Without them it silently falls back
     * to the less precise built-in Moshier ephemeris.
     */
    private ensureInitialized(): void {
        if (activeEphemerisPath === this.ephemerisPath) return;
        try {
            swisseph.swe_set_ephe_path(this.ephemerisPath);
            activeEphemerisPath = this.ephemerisPath;
        } catch (error) {
            console.warn('Could not set ephemeris path, using default built-in data');
        }
    }

    /**
     * Raw Swiss Ephemeris call. Rahu is the true lunar node; Ketu is the point opposite.
     */
    private calc(date: Date, body: string, flags: number): CelestialPosition {
        this.ensureInitialized();
        if (body !== 'Ketu' && this.planetMap[body] === undefined) {
            throw new Error(`Unknown celestial body: ${body}`);
        }
        const jd = this.dateToJulian(date);
        const planetId = body === 'Ketu' ? this.planetMap['Rahu'] : this.planetMap[body];
        const result: any = swisseph.swe_calc_ut(jd, planetId, flags | swisseph.SEFLG_SWIEPH | swisseph.SEFLG_SPEED);

        if (!result || typeof result.longitude !== 'number' || isNaN(result.longitude)) {
            throw new Error(`Swiss Ephemeris could not calculate ${body}: ${result?.error || 'unknown error'}`);
        }

        const isKetu = body === 'Ketu';
        return {
            longitude: normalizeAngle(result.longitude + (isKetu ? 180 : 0)),
            latitude: isKetu ? -result.latitude : result.latitude,
            distance: result.distance,
            longitudeSpeed: result.longitudeSpeed,
            latitudeSpeed: isKetu ? -result.latitudeSpeed : result.latitudeSpeed,
            distanceSpeed: result.distanceSpeed
        };
    }

    /**
     * Tropical (Sayana) ecliptic position of a body
     */
    calculatePosition(date: Date, body: string): Position {
        const position = this.calc(date, body, 0);
        return { longitude: position.longitude, latitude: position.latitude };
    }

    /**
     * Sidereal (Nirayana) position of a body. Uses Lahiri ayanamsa unless an
     * explicit ayanamsa value in degrees is supplied.
     */
    calculateSiderealPosition(date: Date, body: string, ayanamsa?: number): Position {
        if (ayanamsa !== undefined && ayanamsa !== null) {
            const tropicalPosition = this.calculatePosition(date, body);
            return {
                longitude: normalizeAngle(tropicalPosition.longitude - ayanamsa),
                latitude: tropicalPosition.latitude
            };
        }
        const position = this.calculateSiderealPositionWithSpeed(date, body);
        return { longitude: position.longitude, latitude: position.latitude };
    }

    /**
     * Lahiri sidereal position including daily motion (degrees per day)
     */
    calculateSiderealPositionWithSpeed(date: Date, body: string): CelestialPosition {
        this.ensureInitialized();
        swisseph.swe_set_sid_mode(swisseph.SE_SIDM_LAHIRI, 0, 0);
        return this.calc(date, body, swisseph.SEFLG_SIDEREAL);
    }

    calculateLahiriAyanamsa(date: Date): number {
        try {
            this.ensureInitialized();
            const jd = this.dateToJulian(date);
            // Set Lahiri ayanamsa (SE_SIDM_LAHIRI = 1)
            swisseph.swe_set_sid_mode(swisseph.SE_SIDM_LAHIRI, 0, 0);
            const ayanamsa = swisseph.swe_get_ayanamsa_ut(jd);
            return ayanamsa || this.getFallbackLahiriAyanamsa(date);
        } catch (error) {
            return this.getFallbackLahiriAyanamsa(date);
        }
    }

    private getFallbackLahiriAyanamsa(date: Date): number {
        // Simple Lahiri ayanamsa fallback
        const year = date.getFullYear() + (date.getMonth() + 1) / 12 + date.getDate() / 365.25;
        const t = (year - 1900.0) / 100.0;
        return 22.46000 + 1.3915817 * t - 0.0130125 * t * t;
    }

    /**
     * Get all available ayanamsa systems with their degrees for a given date
     * @param date Date for ayanamsa calculation
     * @returns Array of ayanamsa information including name, ID, degree, and description
     */
    getAyanamsa(date: Date): AyanamsaInfo[] {
        this.ensureInitialized();
        const jd = this.dateToJulian(date);
        
        // Swiss Ephemeris Ayanamsa Systems (SE_SIDM constants)
        const ayanamsaSystems = [
            { id: 0, name: 'Fagan/Bradley', description: 'Fagan/Bradley (Western Sidereal)' },
            { id: 1, name: 'Lahiri', description: 'Lahiri (Chitrapaksha) - Official Indian Government' },
            { id: 2, name: 'De Luce', description: 'De Luce ayanamsa' },
            { id: 3, name: 'Raman', description: 'B.V. Raman ayanamsa' },
            { id: 4, name: 'Ushashashi', description: 'Ushashashi ayanamsa' },
            { id: 5, name: 'Krishnamurti', description: 'Krishnamurti ayanamsa (KP System)' },
            { id: 6, name: 'Djwhal Khul', description: 'Djwhal Khul ayanamsa' },
            { id: 7, name: 'Yukteshwar', description: 'Sri Yukteshwar ayanamsa' },
            { id: 8, name: 'J.N. Bhasin', description: 'J.N. Bhasin ayanamsa' },
            { id: 9, name: 'Babylonian (Kugler 1)', description: 'Babylonian ayanamsa (Kugler 1)' },
            { id: 10, name: 'Babylonian (Kugler 2)', description: 'Babylonian ayanamsa (Kugler 2)' },
            { id: 11, name: 'Babylonian (Kugler 3)', description: 'Babylonian ayanamsa (Kugler 3)' },
            { id: 12, name: 'Babylonian (Huber)', description: 'Babylonian ayanamsa (Huber)' },
            { id: 13, name: 'Eta Piscium', description: 'Eta Piscium ayanamsa' },
            { id: 14, name: 'Aldebaran 15 Tau', description: 'Aldebaran at 15° Taurus' },
            { id: 15, name: 'Hipparchos', description: 'Hipparchos ayanamsa' },
            { id: 16, name: 'Sassanian', description: 'Sassanian ayanamsa' },
            { id: 17, name: 'Galact. Center (Brand)', description: 'Galactic Center ayanamsa (Brand)' },
            { id: 18, name: 'J2000', description: 'J2000.0 reference frame' },
            { id: 19, name: 'J1900', description: 'J1900.0 reference frame' },
            { id: 20, name: 'B1950', description: 'B1950.0 reference frame' },
            { id: 21, name: 'Suryasiddhanta', description: 'Suryasiddhanta ayanamsa' },
            { id: 22, name: 'Suryasiddhanta (mean Sun)', description: 'Suryasiddhanta (mean Sun)' },
            { id: 23, name: 'Aryabhata', description: 'Aryabhata ayanamsa' },
            { id: 24, name: 'Aryabhata 522', description: 'Aryabhata 522 CE ayanamsa' },
            { id: 25, name: 'Babylonian (Britton)', description: 'Babylonian ayanamsa (Britton)' },
            { id: 26, name: 'True Chitra', description: 'True Chitra ayanamsa' },
            { id: 27, name: 'True Revati', description: 'True Revati ayanamsa' },
            { id: 28, name: 'True Pushya', description: 'True Pushya ayanamsa' },
            { id: 29, name: 'Galactic (Gil Brand)', description: 'Galactic Center (Gil Brand)' },
            { id: 30, name: 'Galactic Equator (IAU1958)', description: 'Galactic Equator (IAU1958)' },
            { id: 31, name: 'Galactic Equator', description: 'Galactic Equator' },
            { id: 32, name: 'Galactic Equator (mid-Mula)', description: 'Galactic Equator at mid-Mula' },
            { id: 33, name: 'Skydram (Mardyks)', description: 'Skydram ayanamsa (Mardyks)' },
            { id: 34, name: 'True Mula', description: 'True Mula ayanamsa' },
            { id: 35, name: 'Dhruva Galactic Center', description: 'Dhruva Galactic Center ayanamsa' },
            { id: 36, name: 'Aryabhata Mean Sun', description: 'Aryabhata Mean Sun ayanamsa' },
            { id: 37, name: 'Lahiri VP285', description: 'Lahiri VP285 ayanamsa' },
            { id: 38, name: 'Krishnamurti VP291', description: 'Krishnamurti VP291 ayanamsa' },
            { id: 39, name: 'Lahiri ICRC', description: 'Lahiri ICRC ayanamsa' }
        ];

        const results: AyanamsaInfo[] = [];

        ayanamsaSystems.forEach(system => {
            try {
                // Set the ayanamsa mode
                swisseph.swe_set_sid_mode(system.id, 0, 0);
                
                // Get ayanamsa value for the given date
                const ayanamsaValue = swisseph.swe_get_ayanamsa_ut(jd);
                
                results.push({
                    name: system.name,
                    id: system.id,
                    degree: ayanamsaValue || this.getFallbackAyanamsa(system.id, date),
                    description: system.description
                });
            } catch (error) {
                // If Swiss Ephemeris fails, use fallback calculation
                results.push({
                    name: system.name,
                    id: system.id,
                    degree: this.getFallbackAyanamsa(system.id, date),
                    description: system.description
                });
            }
        });

        // Sort by degree value for easier comparison
        results.sort((a, b) => a.degree - b.degree);
        
        return results;
    }

    /**
     * Get a specific ayanamsa value by name or ID
     * @param date Date for calculation
     * @param ayanamsaId Ayanamsa ID or name
     * @returns Ayanamsa information
     */
    getSpecificAyanamsa(date: Date, ayanamsaId: number | string): AyanamsaInfo | null {
        const allAyanamsas = this.getAyanamsa(date);
        
        if (typeof ayanamsaId === 'number') {
            return allAyanamsas.find(a => a.id === ayanamsaId) || null;
        } else {
            // First try exact match
            const exactMatch = allAyanamsas.find(a => 
                a.name.toLowerCase() === ayanamsaId.toLowerCase()
            );
            
            if (exactMatch) {
                return exactMatch;
            }
            
            // Then try partial match
            return allAyanamsas.find(a => 
                a.name.toLowerCase().includes(ayanamsaId.toLowerCase())
            ) || null;
        }
    }

    private getFallbackAyanamsa(systemId: number, date: Date): number {
        const year = date.getFullYear();
        const t = (year - 1900) / 100;
        
        // Approximate calculations for different ayanamsa systems
        switch (systemId) {
            case 0: // Fagan/Bradley
                return 24.740 + 1.39 * t - 0.01 * t * t;
            case 1: // Lahiri
                return 22.460 + 1.39 * t - 0.01 * t * t;
            case 3: // Raman
                return 21.580 + 1.39 * t - 0.01 * t * t;
            case 5: // Krishnamurti
                return 23.230 + 1.39 * t - 0.01 * t * t;
            case 7: // Yukteshwar
                return 22.460 + 1.39 * t - 0.01 * t * t;
            default:
                // Default to Lahiri approximation
                return 22.460 + 1.39 * t - 0.01 * t * t;
        }
    }

    /**
     * Next rising or setting of a body after a given instant, as seen from a location.
     * Uses the Swiss Ephemeris definition: upper limb on the horizon with standard refraction.
     * @returns the event time, or null if there is none within `withinHours`
     *          (e.g. polar day/night, or the Moon skipping a day)
     */
    private nextRiseOrSet(
        body: 'Sun' | 'Moon',
        event: 'rise' | 'set',
        after: Date,
        location: Location,
        withinHours: number = 24
    ): Date | null {
        this.ensureInitialized();
        try {
            const result: any = swisseph.swe_rise_trans(
                this.dateToJulian(after),
                this.planetMap[body],
                '',
                swisseph.SEFLG_SWIEPH,
                event === 'rise' ? swisseph.SE_CALC_RISE : swisseph.SE_CALC_SET,
                location.longitude,
                location.latitude,
                location.altitude || 0,
                0, // atmospheric pressure: 0 lets Swiss Ephemeris estimate it from altitude
                0  // temperature (deg C); only used together with an explicit pressure
            );

            const jd = result?.transitTime;
            if (typeof jd !== 'number' || isNaN(jd) || jd < 0) {
                return null; // -2 = circumpolar, no event
            }
            const time = this.julianToDate(jd);
            if (time.getTime() - after.getTime() > withinHours * 3600000) {
                return null;
            }
            return time;
        } catch (error) {
            return null;
        }
    }

    /** Next sunrise after an instant */
    nextSunrise(after: Date, location: Location, withinHours: number = 24): Date | null {
        return this.nextRiseOrSet('Sun', 'rise', after, location, withinHours);
    }

    /** Next sunset after an instant */
    nextSunset(after: Date, location: Location, withinHours: number = 24): Date | null {
        return this.nextRiseOrSet('Sun', 'set', after, location, withinHours);
    }

    /** Next moonrise after an instant */
    nextMoonrise(after: Date, location: Location, withinHours: number = 24): Date | null {
        return this.nextRiseOrSet('Moon', 'rise', after, location, withinHours);
    }

    /** Next moonset after an instant */
    nextMoonset(after: Date, location: Location, withinHours: number = 24): Date | null {
        return this.nextRiseOrSet('Moon', 'set', after, location, withinHours);
    }

    /**
     * Sunrise on the local civil day that contains `date`.
     * The day is taken in `location.timezone` (UTC if not given).
     * @returns null when the Sun does not rise on that day (polar regions)
     */
    calculateSunrise(date: Date, location: Location): Date | null {
        const dayStart = startOfLocalDay(date, location.timezone || 'UTC');
        return this.nextSunrise(dayStart, location);
    }

    /**
     * Sunset on the local civil day that contains `date` (the first sunset after
     * that day's sunrise).
     * @returns null when the Sun does not set on that day (polar regions)
     */
    calculateSunset(date: Date, location: Location): Date | null {
        const sunrise = this.calculateSunrise(date, location);
        const from = sunrise || startOfLocalDay(date, location.timezone || 'UTC');
        return this.nextSunset(from, location);
    }

    /**
     * Moonrise belonging to the day of `date`: the first moonrise in the 24 hours
     * following that day's sunrise (traditional sunrise-to-sunrise day).
     * @returns null when the Moon does not rise in that period
     */
    calculateMoonrise(date: Date, location: Location): Date | null {
        const from = this.calculateSunrise(date, location) || startOfLocalDay(date, location.timezone || 'UTC');
        return this.nextMoonrise(from, location);
    }

    /**
     * Moonset belonging to the day of `date`: the first moonset in the 24 hours
     * following that day's sunrise.
     * @returns null when the Moon does not set in that period
     */
    calculateMoonset(date: Date, location: Location): Date | null {
        const from = this.calculateSunrise(date, location) || startOfLocalDay(date, location.timezone || 'UTC');
        return this.nextMoonset(from, location);
    }

    calculateNakshatra(longitude: number): { nakshatra: number; pada: number; name: string } {
        const nakshatraNames = [
            'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
            'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
            'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
            'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha',
            'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'
        ];

        const oneNakshatra = 360 / 27;  // 13°20'
        const onePada = oneNakshatra / 4;  // 3°20'
        
        const normalizedLon = normalizeAngle(longitude);
        const nakshatraNum = Math.floor(normalizedLon / oneNakshatra) + 1;
        const remainder = normalizedLon % oneNakshatra;
        const padaNum = Math.floor(remainder / onePada) + 1;
        
        return {
            nakshatra: nakshatraNum,
            pada: padaNum,
            name: nakshatraNames[nakshatraNum - 1] || 'Unknown'
        };
    }

    private dateToJulian(date: Date): number {
        // Julian Day (UT) of the exact instant represented by the Date
        return date.getTime() / MS_PER_DAY + JD_UNIX_EPOCH;
    }

    private julianToDate(jd: number): Date {
        return new Date(Math.round((jd - JD_UNIX_EPOCH) * MS_PER_DAY));
    }

    getCurrentPlanets(date: Date = new Date(), ayanamsaId: number = 1): PlanetaryPosition[] {
        const planetary = new Planetary();
        const planets = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
        const positions: PlanetaryPosition[] = [];

        // Get ayanamsa value for the date
        const ayanamsaInfo = this.getSpecificAyanamsa(date, ayanamsaId);
        const ayanamsa = ayanamsaInfo ? ayanamsaInfo.degree : 24.0; // Default to approximate Lahiri

        for (const planet of planets) {
            const position = this.calculatePosition(date, planet);

            // Convert to sidereal longitude by subtracting ayanamsa
            const siderealLongitude = normalizeAngle(position.longitude - ayanamsa);

            positions.push({
                planet: planet,
                longitude: siderealLongitude,
                latitude: position.latitude,
                rashi: planetary.calculateRashi(siderealLongitude),
                nakshatra: planetary.calculateNakshatra(siderealLongitude)
            });
        }

        return positions;
    }

    cleanup(): void {
        try {
            swisseph.swe_close();
            activeEphemerisPath = null;
        } catch (error) {
            console.warn('Error closing Swiss Ephemeris:', error);
        }
    }
}