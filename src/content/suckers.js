// Each run is a fresh, randomly generated sucker (docs/02-run-structure.md).
// Flavor only: name, job, the house they lost, how they lost it.

const FIRST = ['Denise', 'Gary', 'Linda', 'Ray', 'Tammy', 'Dale', 'Rhonda', 'Vince', 'Patti', 'Hector',
  'Sheila', 'Lyle', 'Bonnie', 'Marty', 'Darlene', 'Earl', 'Gloria', 'Wendell', 'Trish', 'Duane'];
const LAST = ['Albright', 'Kowalski', 'Pruitt', 'Dobbs', 'Szabo', 'Ferraro', 'McNally', 'Okafor', 'Lindqvist',
  'Delgado', 'Hargrove', 'Tran', 'Bettencourt', 'Pike', 'Mendoza', 'Galloway', 'Stroud', 'Ingram'];
const JOBS = ['dental hygienist', 'tow truck driver', 'substitute teacher', 'insurance adjuster',
  'wedding DJ', 'pool cleaner', 'night-shift baker', 'notary public', 'karaoke host', 'HVAC repairman',
  'bowling alley manager', 'claims processor', 'hearing aid salesperson', 'school bus driver'];
const HOUSES = ['a two-bedroom in Henderson', 'a split-level with a koi pond', 'a ranch house with a carport',
  'a condo near the airport', 'a townhouse with a shared wall', 'a bungalow with a lemon tree'];
const CAUSES = ['a slot machine called Pharaoh\'s Fortune', 'a "can\'t-miss" roulette system from a pamphlet',
  'one very confident night of blackjack', 'a horse named Second Mortgage', 'scratch-offs, mostly',
  'a cousin\'s sports picks', 'a keno ticket that was one number off'];

/** Generate a sucker from the 'sucker' RNG stream. */
export function generateSucker(stream) {
  return {
    name: `${stream.pick(FIRST)} ${stream.pick(LAST)}`,
    job: stream.pick(JOBS),
    house: stream.pick(HOUSES),
    cause: stream.pick(CAUSES),
  };
}
