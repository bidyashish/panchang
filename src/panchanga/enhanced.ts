/**
 * Enhanced Panchanga calculations with all advanced features
 * Traditional Hindu calendar system with Muhurat, Transitions, and more
 */

import { Ephemeris } from '../calculations/ephemeris';
import { Planetary, TithiInfo } from '../calculations/planetary';
import { Location } from '../types/astronomical';
import { normalizeAngle, getLocalDateParts, startOfLocalDay, isValidTimezone } from '../utils/index';
import { MuhuratCalculator, MuhuratPeriods } from './muhurat';
import { TransitionCalculator } from './transitions';

export interface EnhancedPanchangaData {
    date: Date;
    location?: { latitude: number; longitude: number; timezone: string; name?: string };
    tithi: TithiInfo & { endTime?: Date | null };
    nakshatra: { nakshatra: number; pada: number; name: string; endTime?: Date | null; percentage: number };
    yoga: { yoga: number; name: string; endTime?: Date | null; percentage: number };
    karana: { karana: number; name: string; endTime?: Date | null };
    karanaTransitions: Array<{ karana: string; startTime: Date; endTime: Date | null }>;
    vara: { vara: number; name: string };
    sunrise: Date | null;
    sunset: Date | null;
    moonrise: Date | null;
    moonset: Date | null;
    moonPhase: string;
    lunarMonth: {
        amanta: string;
        purnimanta: string;
        /** True in an intercalary (Adhika) month */
        adhika: boolean;
    };
    paksha: string;
    samvata: {
        shaka: number;
        vikrama: number;
        gujarati: number;
        name: string;
    };
    sunsign: string;
    moonsign: string;
    suryaNakshatra: {
        nakshatra: number;
        pada: number;
        name: string;
    };
    ritu: {
        drik: string;
        vedic: string;
    };
    ayana: {
        drik: string;
        vedic: string;
    };
    madhyahna: Date | null;
    dinamana: { hours: number; minutes: number; seconds: number };
    ratrimana: { hours: number; minutes: number; seconds: number };
    muhurat: MuhuratPeriods;
    kalam: {
        rahu: { start: Date | null; end: Date | null };
        gulikai: { start: Date | null; end: Date | null };
        yamaganda: { start: Date | null; end: Date | null };
    };
}

export class EnhancedPanchanga {
    private ephemeris: Ephemeris;
    private planetary: Planetary;
    private transitionCalculator: TransitionCalculator;

    private varaNames = [
        'Sunday', 'Monday', 'Tuesday', 'Wednesday', 
        'Thursday', 'Friday', 'Saturday'
    ];

    private lunarMonths = [
        'Chaitra', 'Vaisakha', 'Jyaistha', 'Ashadha',
        'Shravana', 'Bhadrapada', 'Ashwin', 'Kartika',
        'Margashirsha', 'Pausha', 'Magha', 'Phalguna'
    ];

    private seasons = ['Vasanta', 'Grishma', 'Varsha', 'Sharad', 'Hemanta', 'Shishira'];

    // The 60-year Samvatsara cycle
    private samvatsaras = [
        'Prabhava', 'Vibhava', 'Shukla', 'Pramoda', 'Prajapati', 'Angira', 'Shrimukha', 'Bhava', 'Yuva', 'Dhata',
        'Ishvara', 'Bahudhanya', 'Pramathi', 'Vikrama', 'Vrisha', 'Chitrabhanu', 'Subhanu', 'Tarana', 'Parthiva', 'Vyaya',
        'Sarvajit', 'Sarvadhari', 'Virodhi', 'Vikriti', 'Khara', 'Nandana', 'Vijaya', 'Jaya', 'Manmatha', 'Durmukha',
        'Hemalamba', 'Vilamba', 'Vikari', 'Sharvari', 'Plava', 'Shubhakrit', 'Shobhakrit', 'Krodhi', 'Vishvavasu', 'Parabhava',
        'Plavanga', 'Kilaka', 'Saumya', 'Sadharana', 'Virodhakrit', 'Paridhavi', 'Pramadi', 'Ananda', 'Rakshasa', 'Nala',
        'Pingala', 'Kalayukta', 'Siddharthi', 'Raudra', 'Durmati', 'Dundubhi', 'Rudhirodgari', 'Raktaksha', 'Krodhana', 'Akshaya'
    ];

    constructor() {
        this.ephemeris = new Ephemeris();
        this.planetary = new Planetary();
        this.transitionCalculator = new TransitionCalculator();
    }

    /**
     * Calculate the Panchanga for the local civil day (in `location.timezone`) that
     * contains `date`. Following the traditional method, Tithi, Nakshatra, Yoga and
     * Karana are the ones prevailing at that day's sunrise; each `endTime` is the
     * moment that element gives way to the next.
     */
    calculatePanchanga(date: Date, location: Location, useSidereal: boolean = true): EnhancedPanchangaData {
        const inputDate = date;
        if (!(inputDate instanceof Date) || isNaN(inputDate.getTime())) {
            throw new Error('Invalid date supplied to calculatePanchanga');
        }
        if (!isFinite(location.latitude) || Math.abs(location.latitude) > 90 ||
            !isFinite(location.longitude) || Math.abs(location.longitude) > 180) {
            throw new Error(`Invalid coordinates: latitude ${location.latitude}, longitude ${location.longitude}`);
        }
        const timezone = location.timezone || 'UTC';
        if (!isValidTimezone(timezone)) {
            throw new Error(`Invalid timezone: ${timezone}`);
        }

        try {
            const localDay = getLocalDateParts(inputDate, timezone);
            const dayStart = startOfLocalDay(inputDate, timezone);

            // Solar and lunar events for the local day
            const sunrise = this.ephemeris.calculateSunrise(inputDate, location);
            const sunset = this.ephemeris.calculateSunset(inputDate, location);
            const nextSunrise = sunset ? this.ephemeris.nextSunrise(sunset, location) : null;
            const moonrise = this.ephemeris.calculateMoonrise(inputDate, location);
            const moonset = this.ephemeris.calculateMoonset(inputDate, location);

            // Calculate day/night durations and madhyahna
            const { dinamana, ratrimana, madhyahna } = this.calculateTimeIntervals(sunrise, sunset, nextSunrise);

            // Calculate Kalam periods
            const kalam = this.calculateKalamPeriods(sunrise, sunset, localDay.weekday);

            // CRITICAL: Traditional Panchanga uses positions at SUNRISE, not the input time.
            // Where the Sun does not rise (polar day/night) fall back to 6 AM local time.
            const calculationTime = sunrise || new Date(dayStart.getTime() + 6 * 60 * 60 * 1000);

            // Get celestial positions at sunrise for accurate Panchanga
            const sunPos = this.ephemeris.calculateSiderealPosition(calculationTime, 'Sun');
            const moonPos = this.ephemeris.calculateSiderealPosition(calculationTime, 'Moon');
            const tropicalSun = this.ephemeris.calculatePosition(calculationTime, 'Sun');

            // Calculate basic Panchanga elements
            const tithiData = this.planetary.calculateTithi(sunPos.longitude, moonPos.longitude);
            const nakshatraData = this.ephemeris.calculateNakshatra(moonPos.longitude);
            const yogaData = this.planetary.calculateYoga(sunPos.longitude, moonPos.longitude);
            const karanaData = this.planetary.calculateKarana(sunPos.longitude, moonPos.longitude);
            
            // Calculate when each of those elements ends
            const tithiWithEnd = {
                ...tithiData,
                endTime: this.transitionCalculator.calculateTithiEndTime(calculationTime, location)
            };

            const nakshatraWithEnd = {
                ...nakshatraData,
                endTime: this.transitionCalculator.calculateNakshatraEndTime(calculationTime, location),
                percentage: this.calculateNakshatraPercentage(moonPos.longitude, nakshatraData.nakshatra)
            };

            const yogaWithEnd = {
                ...yogaData,
                endTime: this.transitionCalculator.calculateYogaEndTime(calculationTime, location),
                percentage: this.calculateYogaPercentage(sunPos.longitude, moonPos.longitude, yogaData.yoga)
            };

            const karanaWithEnd = {
                ...karanaData,
                endTime: this.transitionCalculator.calculateKaranaEndTime(calculationTime, location)
            };

            // Karanas in effect from this sunrise to the next
            const karanaTransitions = this.transitionCalculator.calculateKaranaTransitions(
                calculationTime,
                location,
                nextSunrise || undefined
            );

            // Calculate Muhurat periods
            const muhurat = MuhuratCalculator.calculateMuhurats(sunrise, sunset, inputDate, {
                weekday: localDay.weekday,
                nakshatra: nakshatraData.nakshatra,
                nakshatraEndTime: nakshatraWithEnd.endTime,
                nextSunrise
            });
            
            // Calculate vara (day of week)
            const vara = {
                vara: localDay.weekday,
                name: this.varaNames[localDay.weekday]
            };
            
            // Moon phase
            const moonPhase = this.calculateMoonPhase(sunPos.longitude, moonPos.longitude);
            
            // Calculate lunar month
            const lunarMonthInfo = this.calculateLunarMonth(calculationTime, tithiData.isWaxing);
            const lunarMonth = {
                amanta: lunarMonthInfo.amanta,
                purnimanta: lunarMonthInfo.purnimanta,
                adhika: lunarMonthInfo.adhika
            };
            
            // Calculate Paksha
            const paksha = this.calculatePaksha(sunPos.longitude, moonPos.longitude);
            
            // Calculate Samvata years
            const samvata = this.calculateSamvata(localDay.year, localDay.month, lunarMonthInfo.index);
            
            // Calculate sun and moon signs
            const sunsign = this.calculateSunSign(sunPos.longitude);
            const moonsign = this.calculateMoonSign(moonPos.longitude);
            
            // Calculate Surya Nakshatra
            const suryaNakshatra = this.ephemeris.calculateNakshatra(sunPos.longitude);
            
            // Calculate seasons and Ayana
            const ritu = this.calculateRitu(tropicalSun.longitude, lunarMonthInfo.index);
            const ayana = this.calculateAyana(tropicalSun.longitude, sunPos.longitude);

            return {
                date: inputDate,
                location: {
                    latitude: location.latitude,
                    longitude: location.longitude,
                    timezone: location.timezone || 'UTC'
                },
                tithi: tithiWithEnd,
                nakshatra: nakshatraWithEnd,
                yoga: yogaWithEnd,
                karana: karanaWithEnd,
                karanaTransitions,
                vara,
                sunrise,
                sunset,
                moonrise,
                moonset,
                moonPhase,
                lunarMonth,
                paksha,
                samvata,
                sunsign,
                moonsign,
                suryaNakshatra,
                ritu,
                ayana,
                madhyahna,
                dinamana,
                ratrimana,
                muhurat,
                kalam
            };
        } catch (error) {
            throw new Error(`Panchanga calculation failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    private toDuration(milliseconds: number): { hours: number; minutes: number; seconds: number } {
        const totalSeconds = Math.max(0, Math.round(milliseconds / 1000));
        return {
            hours: Math.floor(totalSeconds / 3600),
            minutes: Math.floor((totalSeconds % 3600) / 60),
            seconds: totalSeconds % 60
        };
    }

    private calculateTimeIntervals(sunrise: Date | null, sunset: Date | null, nextSunrise: Date | null) {
        let dinamana = { hours: 12, minutes: 0, seconds: 0 };
        let ratrimana = { hours: 12, minutes: 0, seconds: 0 };
        let madhyahna: Date | null = null;

        if (sunrise && sunset) {
            const dayDuration = sunset.getTime() - sunrise.getTime();
            // Night runs from sunset to the next sunrise
            const nightDuration = nextSunrise
                ? nextSunrise.getTime() - sunset.getTime()
                : 24 * 60 * 60 * 1000 - dayDuration;

            dinamana = this.toDuration(dayDuration);
            ratrimana = this.toDuration(nightDuration);
            madhyahna = new Date(sunrise.getTime() + dayDuration / 2);
        }

        return { dinamana, ratrimana, madhyahna };
    }

    private calculateKalamPeriods(sunrise: Date | null, sunset: Date | null, dayOfWeek: number) {
        if (!sunrise || !sunset) {
            return {
                rahu: { start: null, end: null },
                gulikai: { start: null, end: null },
                yamaganda: { start: null, end: null }
            };
        }

        // The day (sunrise to sunset) is split into 8 equal parts; each weekday
        // assigns one part (0-based below) to each Kalam.
        const dayLength = sunset.getTime() - sunrise.getTime();
        const oneEighth = dayLength / 8;
        const period = (part: number) => ({
            start: new Date(sunrise.getTime() + part * oneEighth),
            end: new Date(sunrise.getTime() + (part + 1) * oneEighth)
        });

        //                      Sun Mon Tue Wed Thu Fri Sat
        const rahuPeriods =      [7, 1, 6, 4, 5, 3, 2];
        const gulikaiPeriods =   [6, 5, 4, 3, 2, 1, 0];
        const yamagandaPeriods = [4, 3, 2, 1, 0, 6, 5];

        return {
            rahu: period(rahuPeriods[dayOfWeek]),
            gulikai: period(gulikaiPeriods[dayOfWeek]),
            yamaganda: period(yamagandaPeriods[dayOfWeek])
        };
    }

    private calculateNakshatraPercentage(moonLongitude: number, nakshatraNumber: number): number {
        const nakshatraWidth = 360 / 27;
        const nakshatraStart = (nakshatraNumber - 1) * nakshatraWidth;
        const positionInNakshatra = normalizeAngle(moonLongitude - nakshatraStart);
        return (positionInNakshatra / nakshatraWidth) * 100;
    }

    private calculateYogaPercentage(sunLongitude: number, moonLongitude: number, yogaNumber: number): number {
        const combined = normalizeAngle(sunLongitude + moonLongitude);
        const yogaWidth = 360 / 27;
        const yogaStart = (yogaNumber - 1) * yogaWidth;
        const positionInYoga = normalizeAngle(combined - yogaStart);
        return (positionInYoga / yogaWidth) * 100;
    }

    private calculateMoonPhase(sunLongitude: number, moonLongitude: number): string {
        const elongation = normalizeAngle(moonLongitude - sunLongitude);
        const phases = [
            'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous',
            'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'
        ];
        // Each phase is a 45° band centred on its exact point (0°, 45°, 90°, ...)
        return phases[Math.floor(normalizeAngle(elongation + 22.5) / 45)];
    }

    /**
     * Lunar month by the standard rule: an Amanta month runs from new moon to new moon
     * and is named after the sidereal sign the Sun is in at its starting new moon
     * (Sun in Meena -> Chaitra, Mesha -> Vaisakha, ...). If the Sun does not change
     * sign before the next new moon the month is Adhika (intercalary).
     * The Purnimanta month runs full moon to full moon, so in Krishna Paksha it is
     * already the following month.
     */
    private calculateLunarMonth(
        time: Date,
        isWaxing: boolean
    ): { amanta: string; purnimanta: string; adhika: boolean; index: number } {
        const previousNewMoon = this.transitionCalculator.findPreviousNewMoon(time);
        const nextNewMoon = this.transitionCalculator.findNextNewMoon(time);
        const rashiAtStart = Math.floor(this.ephemeris.calculateSiderealPosition(previousNewMoon, 'Sun').longitude / 30);
        const rashiAtEnd = Math.floor(this.ephemeris.calculateSiderealPosition(nextNewMoon, 'Sun').longitude / 30);

        const adhika = rashiAtStart === rashiAtEnd;
        const index = (rashiAtStart + 1) % 12;
        const purnimantaIndex = isWaxing || adhika ? index : (index + 1) % 12;

        return {
            amanta: this.lunarMonths[index],
            purnimanta: this.lunarMonths[purnimantaIndex],
            adhika,
            index
        };
    }

    private calculatePaksha(sunLongitude: number, moonLongitude: number): string {
        const elongation = normalizeAngle(moonLongitude - sunLongitude);
        return elongation < 180 ? 'Shukla' : 'Krishna';
    }

    /**
     * Era years. Shaka and Vikrama years change at Chaitra Shukla Pratipada; the
     * Gujarati (Kartikadi) Vikrama year changes at Kartika Shukla Pratipada.
     * `name` is the Samvatsara of the Vikrama year (North Indian reckoning).
     */
    private calculateSamvata(
        year: number,
        month: number,
        amantaMonthIndex: number
    ): { shaka: number; vikrama: number; gujarati: number; name: string } {
        // January-April dates still in Pausha/Magha/Phalguna belong to the previous lunar year
        const beforeNewYear = month <= 4 && amantaMonthIndex >= 9;
        const shaka = year - (beforeNewYear ? 79 : 78);
        const vikrama = year + (beforeNewYear ? 56 : 57);
        // Chaitra..Ashwin (index 0-6) fall before the Kartika new year
        const gujarati = amantaMonthIndex <= 6 ? vikrama - 1 : vikrama;

        return {
            shaka,
            vikrama,
            gujarati,
            name: this.samvatsaras[(vikrama + 9) % 60]
        };
    }

    private calculateSunSign(sunLongitude: number): string {
        const rashis = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya',
                       'Tula', 'Vrischika', 'Dhanus', 'Makara', 'Kumbha', 'Meena'];
        return rashis[Math.floor(sunLongitude / 30)];
    }

    private calculateMoonSign(moonLongitude: number): string {
        const rashis = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya',
                       'Tula', 'Vrischika', 'Dhanus', 'Makara', 'Kumbha', 'Meena'];
        return rashis[Math.floor(moonLongitude / 30)];
    }

    /**
     * Drik Ritu follows the tropical Sun (Vasanta begins at tropical Meena, 330°);
     * Vedic Ritu follows the lunar months (Chaitra-Vaisakha = Vasanta, ...).
     */
    private calculateRitu(tropicalSunLongitude: number, amantaMonthIndex: number): { drik: string; vedic: string } {
        return {
            drik: this.seasons[Math.floor(normalizeAngle(tropicalSunLongitude + 30) / 60)],
            vedic: this.seasons[Math.floor(amantaMonthIndex / 2)]
        };
    }

    /**
     * Uttarayana is the Sun's northward course from Makara (270°) to Mithuna (90°).
     * Drik uses the tropical Sun (solstices), Vedic the sidereal Sun (Makara Sankranti).
     */
    private calculateAyana(tropicalSunLongitude: number, siderealSunLongitude: number): { drik: string; vedic: string } {
        const ayanaOf = (longitude: number) =>
            longitude >= 90 && longitude < 270 ? 'Dakshinayana' : 'Uttarayana';
        return {
            drik: ayanaOf(tropicalSunLongitude),
            vedic: ayanaOf(siderealSunLongitude)
        };
    }
}

// For backward compatibility, export both old and new interfaces
export { EnhancedPanchangaData as PanchangaData };
export { EnhancedPanchanga as Panchanga };
