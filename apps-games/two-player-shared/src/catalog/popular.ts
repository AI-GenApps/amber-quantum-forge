import { fill } from "../i18n";
import { countryName } from "../i18n/format";
import { homeText } from "../shell/messages/home";
import type { CatalogEntry } from "./types";

/** Time zones by country. Chrome still reports some old names, such as Asia/Calcutta. */
const ZONES: Record<string, string> = {
  US: "America/New_York America/Chicago America/Denver America/Los_Angeles America/Phoenix America/Detroit America/Boise America/Anchorage America/Indiana America/Indianapolis America/Kentucky America/Louisville Pacific/Honolulu",
  CA: "America/Toronto America/Vancouver America/Edmonton America/Winnipeg America/Halifax America/Regina America/St_Johns America/Moncton",
  MX: "America/Mexico_City America/Monterrey America/Tijuana America/Cancun America/Merida America/Hermosillo America/Chihuahua America/Mazatlan America/Ciudad_Juarez",
  BR: "America/Sao_Paulo America/Bahia America/Fortaleza America/Recife America/Manaus America/Belem America/Maceio America/Cuiaba America/Campo_Grande America/Porto_Velho America/Rio_Branco America/Araguaina America/Boa_Vista America/Santarem America/Noronha",
  AR: "America/Argentina America/Buenos_Aires America/Cordoba America/Mendoza",
  CO: "America/Bogota",
  VE: "America/Caracas",
  EC: "America/Guayaquil",
  PE: "America/Lima",
  BO: "America/La_Paz",
  CL: "America/Santiago America/Punta_Arenas",
  PY: "America/Asuncion",
  UY: "America/Montevideo",
  GB: "Europe/London",
  IE: "Europe/Dublin",
  ES: "Europe/Madrid Atlantic/Canary",
  IT: "Europe/Rome",
  FR: "Europe/Paris",
  DE: "Europe/Berlin",
  AT: "Europe/Vienna",
  CH: "Europe/Zurich",
  PL: "Europe/Warsaw",
  RU: "Europe/Moscow Europe/Samara Europe/Volgograd Asia/Yekaterinburg Asia/Omsk Asia/Novosibirsk Asia/Krasnoyarsk Asia/Irkutsk Asia/Vladivostok",
  UA: "Europe/Kyiv Europe/Kiev",
  TR: "Europe/Istanbul",
  IN: "Asia/Kolkata Asia/Calcutta",
  PK: "Asia/Karachi",
  BD: "Asia/Dhaka",
  LK: "Asia/Colombo",
  NP: "Asia/Kathmandu Asia/Katmandu",
  ID: "Asia/Jakarta Asia/Makassar Asia/Jayapura Asia/Pontianak",
  MY: "Asia/Kuala_Lumpur",
  SG: "Asia/Singapore",
  PH: "Asia/Manila",
  TH: "Asia/Bangkok",
  VN: "Asia/Ho_Chi_Minh Asia/Saigon",
  JP: "Asia/Tokyo",
  KR: "Asia/Seoul",
  CN: "Asia/Shanghai Asia/Urumqi",
  TW: "Asia/Taipei",
  HK: "Asia/Hong_Kong",
  SA: "Asia/Riyadh",
  AE: "Asia/Dubai",
  EG: "Africa/Cairo",
  NG: "Africa/Lagos",
  GH: "Africa/Accra",
  KE: "Africa/Nairobi",
  ZA: "Africa/Johannesburg",
  AU: "Australia", // english: a time zone.
  NZ: "Pacific/Auckland",
};

const WORLD =
  "chess ludo four-in-a-row pool-8 dominoes checkers tint-twist crazy-eights rummy tic-tac-toe carrom sketch-guess impostor charades backgammon fleet-hunt dice-sheet air-hockey gomoku truco";

/** First choices by country; the worldwide list follows. Based on App Store charts, 2027-01-01. */
const FAVOURITES: readonly (readonly [countries: string, slugs: string])[] = [
  [
    "US",
    "chess four-in-a-row pool-8 fleet-hunt dominoes dice-sheet rummy checkers poker tint-twist impostor charades",
  ],
  [
    "CA AU NZ GB IE",
    "chess ludo four-in-a-row pool-8 fleet-hunt dice-sheet rummy dominoes checkers poker tint-twist impostor charades",
  ],
  ["ZA", "ludo chess pool-8 tint-twist crazy-eights"],
  [
    "IN",
    "ludo chess carrom housie rummy snakes-ladders tint-twist crazy-eights table-tennis charades",
  ],
  ["PK BD LK NP", "ludo chess carrom rummy tint-twist crazy-eights snakes-ladders"],
  ["ID MY SG", "ludo chess tint-twist crazy-eights rummy dominoes carrom"],
  ["PH", "chess crazy-eights tint-twist housie pool-8 charades"],
  ["TH", "chess tint-twist crazy-eights dominoes checkers"],
  ["VN", "chess gomoku pool-8 table-tennis"],
  ["JP", "reversi tint-twist gomoku crazy-eights chess rock-paper-scissors"],
  ["KR", "chess gomoku tint-twist crazy-eights reversi rock-paper-scissors"],
  ["CN TW HK", "pool-8 gomoku chess table-tennis reversi rock-paper-scissors"],
  [
    "BR PY",
    "chess truco ludo tint-twist rummy dominoes checkers crazy-eights pool-8 mini-soccer impostor charades",
  ],
  [
    "AR UY",
    "truco chess ludo rummy tint-twist crazy-eights mini-soccer dice-sheet dominoes impostor charades",
  ],
  [
    "CO VE EC PE BO CL",
    "ludo chess dominoes rummy tint-twist truco crazy-eights mini-soccer pool-8 impostor charades",
  ],
  ["MX", "chess ludo dominoes rummy tint-twist crazy-eights housie mini-soccer impostor charades"],
  ["ES", "chess rummy ludo dominoes tint-twist crazy-eights mini-soccer impostor charades truco"],
  ["IT", "chess housie tint-twist crazy-eights poker dominoes mini-soccer impostor"],
  ["FR", "chess tint-twist crazy-eights poker sketch-guess dominoes impostor"],
  ["DE AT CH", "chess ludo rummy tint-twist crazy-eights dice-sheet impostor"],
  ["PL", "chess ludo rummy checkers tint-twist crazy-eights"],
  ["RU UA", "chess checkers fleet-hunt dominoes tint-twist crazy-eights backgammon"],
  ["TR", "chess backgammon rummy housie tint-twist crazy-eights pool-8"],
  ["SA AE EG", "ludo chess carrom backgammon dominoes tint-twist crazy-eights"],
  ["NG GH", "ludo chess checkers tint-twist crazy-eights dominoes"],
  ["KE", "ludo chess checkers mancala tint-twist crazy-eights"],
];

/** The player's country from the device's time zone, then its language. Nothing leaves the device. */
export function countryOf(zone: string | undefined, language: string | undefined): string | null {
  if (zone) {
    for (const [country, zones] of Object.entries(ZONES))
      if (zones.split(" ").some((name) => zone === name || zone.startsWith(`${name}/`)))
        return country;
  }
  return /[-_]([A-Z]{2})(?:[-_]|$)/.exec(language ?? "")?.[1] ?? null;
}

export const deviceCountry = (): string | null =>
  countryOf(Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.language);

const favourites = (country: string | null): readonly string[] => {
  const local = FAVOURITES.find(([countries]) => country && countries.split(" ").includes(country));
  return [...new Set(`${local?.[1] ?? ""} ${WORLD}`.trim().split(" "))];
};

/** The games best known in a country, most popular first. */
export const popularGames = <T extends CatalogEntry>(
  games: readonly T[],
  country: string | null,
): readonly T[] =>
  favourites(country).flatMap((slug) => games.find((game) => game.slug === slug) ?? []);

/** Every game, with the ones best known in a country first and the rest as they were. */
export const byPopularity = <T extends CatalogEntry>(
  games: readonly T[],
  country: string | null,
): readonly T[] => [...new Set([...popularGames(games, country), ...games])];

/** "Popular in India", or "Popular games" where we have no list for the country. */
export function popularTitle(country: string | null): string {
  if (!country || !FAVOURITES.some(([countries]) => countries.split(" ").includes(country)))
    return homeText.popular;
  const [usual, ...others] = homeText.places.split("; ");
  const before = others.find((entry) => entry.split(/[: ]+/).includes(country));
  const place = `${(before ?? usual ?? "").split(":")[0]} ${countryName(country)}`;
  return fill(homeText.popularIn, { place });
}
