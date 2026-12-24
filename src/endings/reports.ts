import { pickRandom } from '../core/random';

const CAUSES: [pattern: RegExp, cause: string][] = [
  [/balloon/, 'Collision with a hot air balloon. The balloonists have hired a lawyer'],
  [/Brianair/, 'Collision with a Brianair jumbo jet. The airline has charged the sleigh for an extra seat'],
  [/fighter jet/, 'Missile fired by a fighter jet'],
  [/bunker/, 'Missile fired from a bunker'],
  [/submarine/, 'A submarine, in a lake. This line is under review'],
  [/real drone/, 'Collision with an actual drone, which nobody was looking for'],
  [/witch/, 'Struck by a second unidentified object, on a broom'],
  [/goose/, 'Goose'],
  [/lightning/, 'Lightning'],
  [/power line/, 'Power line. The grid operator has sent an invoice'],
  [/mast|pylon/, 'Collision with a mast'],
  [/spruce/, 'Spruce'],
  [/hillside|landing/, 'Terrain. It was where the map said it would be'],
  [/house|flats|block|cottage|landmark/, 'Collision with a building'],
];

const describeCause = (reason: string) =>
  CAUSES.find(([pattern]) => pattern.test(reason))?.[1] ?? 'Accumulated damage';

export interface Report {
  title: string;
  kind: string;
  rank?: string;
  rows: [label: string, value: string | number][];
  items: string[];
  quote: string;
  by: string;
}

interface Incident {
  place: string;
  time: string;
  got: number;
  all: number;
  why: string;
  missiles: number;
}

interface Homecoming {
  time: string;
  secs: number;
  all: number;
  /** All the damage of the whole trip added up, where 1 is one zone gone. */
  hurt: number;
  missed: number;
}

export function writeIncidentReport({
  place,
  time,
  got: delivered,
  all: total,
  why: reason,
  missiles,
}: Incident): Report {
  const caseNumber = 'KJ-' + ((1000 + Math.random() * 9000) | 0);
  return {
    title: 'Santa is down',
    kind: 'Incident report ' + caseNumber,
    rows: [
      ['Classified as', 'Drone, probably'],
      ['Came down', place],
      ['Time in the air', time],
      ['Cause', describeCause(reason)],
      ['Missiles fired', missiles],
      ['Presents delivered', `${delivered} of ${total}`],
    ],
    items: [
      delivered < total
        ? `${total - delivered} wrapped ${total - delivered > 1 ? 'parcels' : 'parcel'} recovered. X-ray shows ${pickRandom(['a wooden train', 'a doll', 'knitted socks', 'ice skates, size 31'])}.`
        : 'Cargo hold empty. Whatever it carried has been delivered.',
      'One red coat, large. No pilot found.',
      'Antlers, several. Hoof prints lead north from the site.',
      pickRandom([
        'The object was not on any flight plan. It never has been.',
        'Black box contained gingerbread.',
        'Wreckage smells of cinnamon and something worse.',
      ]),
    ],
    quote: pickRandom([
      'We acted on the information we had. We did not have much information.',
      'We cannot confirm that it was a drone. We can confirm that it was jingling.',
      'Parents are asked to speak to their children before the press conference.',
    ]),
    by: 'Press officer, airspace incident desk',
  };
}

export function writeHomecoming({
  time,
  secs: seconds,
  all: total,
  hurt: damageTaken,
  missed,
}: Homecoming): Report {
  const score =
    (seconds < 570 ? 2 : seconds < 720 ? 1 : 0) +
    (damageTaken < 2 ? 2 : damageTaken < 4 ? 1 : 0) +
    (missed < 2 ? 1 : 0);
  const rank = ['D', 'C', 'C', 'B', 'A', 'S'][score];
  return {
    title: "Another job well done. Let's get the elves back to work until next year.",
    kind: '',
    rank,
    rows: [
      ['Presents', `${total} of ${total}`],
      ['Time', time],
      ['Damage taken', Math.round(damageTaken * 100) + '%'],
    ],
    items: [],
    quote: '',
    by: '',
  };
}
