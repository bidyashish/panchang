/**
 * Regional presentation of a Panchanga: native-script names and the calendar
 * conventions (month system, era) used in a region.
 *
 * The astronomy is identical everywhere; only naming and reckoning differ.
 * Adding a region means adding one entry to REGIONS below.
 */

import type { PanchangaOutput } from '../index';

const VARAS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
    'Chaitra', 'Vaisakha', 'Jyaistha', 'Ashadha', 'Shravana', 'Bhadrapada',
    'Ashwin', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna'
];
const KARANAS = [
    'Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti',
    'Shakuni', 'Chatushpada', 'Naga', 'Kimstughna'
];
const RASHIS = [
    'Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya',
    'Tula', 'Vrischika', 'Dhanus', 'Makara', 'Kumbha', 'Meena'
];
const RITUS = ['Vasanta', 'Grishma', 'Varsha', 'Sharad', 'Hemanta', 'Shishira'];

interface RegionDefinition {
    name: string;
    language: string;            // BCP 47 language tag
    script: string;
    recommendedFont: string;     // freely licensed font covering the script
    monthSystem: 'amanta' | 'purnimanta';
    era: { label: string; year: (p: PanchangaOutput) => number };
    digits: string;
    varas: string[];
    tithis: string[];            // 1-14
    purnima: string;
    amavasya: string;
    paksha: { Shukla: string; Krishna: string };
    nakshatras: string[];
    yogas: string[];
    karanas: string[];
    months: string[];            // Chaitra first
    adhika: string;
    rashis: string[];
    ritus: string[];
    ayana: { Uttarayana: string; Dakshinayana: string };
}

const REGIONS = {
    /** Gujarat: Amanta months, Vikram Samvat beginning on Kartak Sud 1 (the day after Diwali) */
    gujarat: {
        name: 'Gujarat',
        language: 'gu',
        script: 'Gujarati',
        recommendedFont: 'Noto Sans Gujarati',
        monthSystem: 'amanta',
        era: { label: 'વિક્રમ સંવત', year: p => p.samvata.gujarati },
        digits: '૦૧૨૩૪૫૬૭૮૯',
        varas: ['રવિવાર', 'સોમવાર', 'મંગળવાર', 'બુધવાર', 'ગુરુવાર', 'શુક્રવાર', 'શનિવાર'],
        tithis: [
            'એકમ', 'બીજ', 'ત્રીજ', 'ચોથ', 'પાંચમ', 'છઠ', 'સાતમ',
            'આઠમ', 'નોમ', 'દશમ', 'અગિયારસ', 'બારસ', 'તેરસ', 'ચૌદસ'
        ],
        purnima: 'પૂનમ',
        amavasya: 'અમાસ',
        paksha: { Shukla: 'સુદ', Krishna: 'વદ' },
        nakshatras: [
            'અશ્વિની', 'ભરણી', 'કૃત્તિકા', 'રોહિણી', 'મૃગશીર્ષ', 'આર્દ્રા', 'પુનર્વસુ', 'પુષ્ય', 'આશ્લેષા',
            'મઘા', 'પૂર્વા ફાલ્ગુની', 'ઉત્તરા ફાલ્ગુની', 'હસ્ત', 'ચિત્રા', 'સ્વાતિ', 'વિશાખા', 'અનુરાધા', 'જ્યેષ્ઠા',
            'મૂળ', 'પૂર્વાષાઢા', 'ઉત્તરાષાઢા', 'શ્રવણ', 'ધનિષ્ઠા', 'શતભિષા', 'પૂર્વા ભાદ્રપદ', 'ઉત્તરા ભાદ્રપદ', 'રેવતી'
        ],
        yogas: [
            'વિષ્કુંભ', 'પ્રીતિ', 'આયુષ્માન', 'સૌભાગ્ય', 'શોભન', 'અતિગંડ', 'સુકર્મા', 'ધૃતિ', 'શૂળ',
            'ગંડ', 'વૃદ્ધિ', 'ધ્રુવ', 'વ્યાઘાત', 'હર્ષણ', 'વજ્ર', 'સિદ્ધિ', 'વ્યતિપાત', 'વરિયાન',
            'પરિઘ', 'શિવ', 'સિદ્ધ', 'સાધ્ય', 'શુભ', 'શુક્લ', 'બ્રહ્મ', 'ઐન્દ્ર', 'વૈધૃતિ'
        ],
        karanas: ['બવ', 'બાલવ', 'કૌલવ', 'તૈતિલ', 'ગર', 'વણિજ', 'વિષ્ટિ', 'શકુનિ', 'ચતુષ્પાદ', 'નાગ', 'કિંસ્તુઘ્ન'],
        months: [
            'ચૈત્ર', 'વૈશાખ', 'જેઠ', 'અષાઢ', 'શ્રાવણ', 'ભાદરવો',
            'આસો', 'કારતક', 'માગશર', 'પોષ', 'મહા', 'ફાગણ'
        ],
        adhika: 'અધિક',
        rashis: ['મેષ', 'વૃષભ', 'મિથુન', 'કર્ક', 'સિંહ', 'કન્યા', 'તુલા', 'વૃશ્ચિક', 'ધન', 'મકર', 'કુંભ', 'મીન'],
        ritus: ['વસંત', 'ગ્રીષ્મ', 'વર્ષા', 'શરદ', 'હેમંત', 'શિશિર'],
        ayana: { Uttarayana: 'ઉત્તરાયણ', Dakshinayana: 'દક્ષિણાયન' }
    },

    /** North India (Hindi belt): Purnimanta months, Vikram Samvat beginning on Chaitra Shukla 1 */
    'north-india': {
        name: 'North India',
        language: 'hi',
        script: 'Devanagari',
        recommendedFont: 'Noto Sans Devanagari',
        monthSystem: 'purnimanta',
        era: { label: 'विक्रम संवत', year: p => p.samvata.vikrama },
        digits: '०१२३४५६७८९',
        varas: ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'],
        tithis: [
            'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी', 'षष्ठी', 'सप्तमी',
            'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी'
        ],
        purnima: 'पूर्णिमा',
        amavasya: 'अमावस्या',
        paksha: { Shukla: 'शुक्ल', Krishna: 'कृष्ण' },
        nakshatras: [
            'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा',
            'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
            'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वा भाद्रपद', 'उत्तरा भाद्रपद', 'रेवती'
        ],
        yogas: [
            'विष्कुम्भ', 'प्रीति', 'आयुष्मान', 'सौभाग्य', 'शोभन', 'अतिगण्ड', 'सुकर्मा', 'धृति', 'शूल',
            'गण्ड', 'वृद्धि', 'ध्रुव', 'व्याघात', 'हर्षण', 'वज्र', 'सिद्धि', 'व्यतीपात', 'वरीयान',
            'परिघ', 'शिव', 'सिद्ध', 'साध्य', 'शुभ', 'शुक्ल', 'ब्रह्म', 'इन्द्र', 'वैधृति'
        ],
        karanas: ['बव', 'बालव', 'कौलव', 'तैतिल', 'गर', 'वणिज', 'विष्टि', 'शकुनि', 'चतुष्पाद', 'नाग', 'किंस्तुघ्न'],
        months: [
            'चैत्र', 'वैशाख', 'ज्येष्ठ', 'आषाढ़', 'श्रावण', 'भाद्रपद',
            'आश्विन', 'कार्तिक', 'मार्गशीर्ष', 'पौष', 'माघ', 'फाल्गुन'
        ],
        adhika: 'अधिक',
        rashis: ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुम्भ', 'मीन'],
        ritus: ['वसंत', 'ग्रीष्म', 'वर्षा', 'शरद', 'हेमंत', 'शिशिर'],
        ayana: { Uttarayana: 'उत्तरायण', Dakshinayana: 'दक्षिणायन' }
    }
} satisfies Record<string, RegionDefinition>;

export type Region = keyof typeof REGIONS;

export const SUPPORTED_REGIONS = Object.keys(REGIONS) as Region[];

export function isSupportedRegion(region: string): region is Region {
    return Object.prototype.hasOwnProperty.call(REGIONS, region);
}

export interface RegionalDetails {
    region: Region;
    regionName: string;
    /** BCP 47 language tag, e.g. "gu" */
    language: string;
    script: string;
    /** A freely licensed font that covers the script (not bundled) */
    recommendedFont: string;
    /** Whether months run new moon to new moon (amanta) or full moon to full moon (purnimanta) */
    monthSystem: 'amanta' | 'purnimanta';
    vara: string;
    tithi: string;
    paksha: string;
    nakshatra: string;
    yoga: string;
    karana: string;
    /** Month name by the region's month system, prefixed when intercalary */
    month: string;
    adhika: boolean;
    samvat: { era: string; year: number; yearText: string };
    sunsign: string;
    moonsign: string;
    ritu: string;
    ayana: string;
    /** One-line date as a regional calendar prints it */
    summary: string;
}

function pick(names: string[], index: number, what: string): string {
    const name = names[index];
    if (name === undefined) {
        throw new Error(`Cannot localize ${what}`);
    }
    return name;
}

/**
 * Describe an already calculated Panchanga in a region's language and conventions.
 */
export function getRegionalDetails(panchanga: PanchangaOutput, region: Region): RegionalDetails {
    if (!isSupportedRegion(region)) {
        throw new Error(`Unsupported region "${region}". Supported: ${SUPPORTED_REGIONS.join(', ')}`);
    }
    const def: RegionDefinition = REGIONS[region];

    const tithi = panchanga.tithi.number === 15
        ? (panchanga.tithi.paksha === 'Shukla' ? def.purnima : def.amavasya)
        : pick(def.tithis, panchanga.tithi.number - 1, 'tithi');
    const paksha = def.paksha[panchanga.tithi.paksha];

    const monthName = def.monthSystem === 'amanta' ? panchanga.lunarMonth.amanta : panchanga.lunarMonth.purnimanta;
    const baseMonth = pick(def.months, MONTHS.indexOf(monthName), 'lunar month');
    const month = panchanga.lunarMonth.adhika ? `${def.adhika} ${baseMonth}` : baseMonth;

    const year = def.era.year(panchanga);
    const yearText = String(year).replace(/\d/g, digit => def.digits[Number(digit)]);
    const vara = pick(def.varas, VARAS.indexOf(panchanga.vara.name), 'weekday');

    return {
        region,
        regionName: def.name,
        language: def.language,
        script: def.script,
        recommendedFont: def.recommendedFont,
        monthSystem: def.monthSystem,
        vara,
        tithi,
        paksha,
        nakshatra: pick(def.nakshatras, panchanga.nakshatra.number - 1, 'nakshatra'),
        yoga: pick(def.yogas, panchanga.yoga.number - 1, 'yoga'),
        karana: pick(def.karanas, KARANAS.indexOf(panchanga.karana.name), 'karana'),
        month,
        adhika: panchanga.lunarMonth.adhika,
        samvat: { era: def.era.label, year, yearText },
        sunsign: pick(def.rashis, RASHIS.indexOf(panchanga.sunsign), 'sun sign'),
        moonsign: pick(def.rashis, RASHIS.indexOf(panchanga.moonsign), 'moon sign'),
        ritu: pick(def.ritus, RITUS.indexOf(panchanga.ritu.drik), 'ritu'),
        ayana: def.ayana[panchanga.ayana.drik as 'Uttarayana' | 'Dakshinayana'] ?? panchanga.ayana.drik,
        summary: `${def.era.label} ${yearText}, ${month} ${paksha} ${tithi}, ${vara}`
    };
}
