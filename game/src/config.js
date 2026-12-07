// config.js — one job: all of the game's static data. The 24 fictional
// clubs, the 8 formations, the 24 player traits, and the name pools the
// squads are built from. Nothing here is copied from any real club, league
// or player: every name is invented for the Golden Boot Cup.

export const GAME_TITLE = 'GOLDEN BOOT CUP';
export const LEAGUE_NAME = 'Golden Boot League';
export const CUP_NAME = 'Golden Boot Cup';
export const DIVISION2_NAME = 'Golden Boot Division 2';

// Pitch geometry in canvas pixels (canvas is 1280 x 720).
export const PITCH = { x: 92, y: 96, w: 1096, h: 556 };
export const GOAL_MOUTH = 132; // goal mouth height in px
export const GOAL_DEPTH = 34;

// A full match lasts 90 game-minutes. The clock runs this many game-minutes
// per real second, so a full match takes about three minutes of play.
export const MINUTES_PER_SECOND = 0.5;

// ---------------------------------------------------------------- clubs
// 16 clubs in the top league, 8 more in Division 2 (promotion/relegation).
// shirt: main kit colour, trim: sleeve/sock accent, shorts: shorts colour.

export const CLUBS = [
  // Division 1 — the Golden Boot League
  { id: 'har', name: 'Harbor City Rovers', short: 'HAR', town: 'Harbor City', shirt: '#e63946', shorts: '#1d3557', trim: '#ffffff', div: 1 },
  { id: 'nor', name: 'Northgate United', short: 'NOR', town: 'Northgate', shirt: '#1d3557', shorts: '#ffffff', trim: '#f1fa8c', div: 1 },
  { id: 'rav', name: 'Ravenwood FC', short: 'RAV', town: 'Ravenwood', shirt: '#6a0dad', shorts: '#2b2b2b', trim: '#ffd60a', div: 1 },
  { id: 'sun', name: 'Sunfield Athletic', short: 'SUN', town: 'Sunfield', shirt: '#f4a261', shorts: '#264653', trim: '#ffffff', div: 1 },
  { id: 'bla', name: 'Blackrock Town', short: 'BLA', town: 'Blackrock', shirt: '#222222', shorts: '#222222', trim: '#e63946', div: 1 },
  { id: 'gre', name: 'Greenvale Wanderers', short: 'GRE', town: 'Greenvale', shirt: '#2a9d8f', shorts: '#ffffff', trim: '#e9c46a', div: 1 },
  { id: 'kil', name: 'Kilnford City', short: 'KIL', town: 'Kilnford', shirt: '#e9c46a', shorts: '#264653', trim: '#264653', div: 1 },
  { id: 'por', name: 'Portside Albion', short: 'POR', town: 'Portside', shirt: '#0077b6', shorts: '#03045e', trim: '#90e0ef', div: 1 },
  { id: 'ash', name: 'Ashford Rangers', short: 'ASH', town: 'Ashford', shirt: '#b08968', shorts: '#5a3e2b', trim: '#ffffff', div: 1 },
  { id: 'win', name: 'Windermere Stars', short: 'WIN', town: 'Windermere', shirt: '#ffbe0b', shorts: '#3a0ca3', trim: '#3a0ca3', div: 1 },
  { id: 'cor', name: 'Coral Bay FC', short: 'COR', town: 'Coral Bay', shirt: '#fb8500', shorts: '#023047', trim: '#ffffff', div: 1 },
  { id: 'mil', name: 'Millbrook Rovers', short: 'MIL', town: 'Millbrook', shirt: '#8ac926', shorts: '#1b4332', trim: '#ffffff', div: 1 },
  { id: 'eas', name: 'Eastvale Iron', short: 'EAS', town: 'Eastvale', shirt: '#6c757d', shorts: '#212529', trim: '#ff6b35', div: 1 },
  { id: 'bri', name: 'Brambleton FC', short: 'BRI', town: 'Brambleton', shirt: '#d62828', shorts: '#003049', trim: '#fcbf49', div: 1 },
  { id: 'lak', name: 'Lakeside Olympic', short: 'LAK', town: 'Lakeside', shirt: '#00b4d8', shorts: '#ffffff', trim: '#0077b6', div: 1 },
  { id: 'fal', name: 'Falcon Ridge', short: 'FAL', town: 'Falcon Ridge', shirt: '#7b2cbf', shorts: '#10002b', trim: '#e0aaff', div: 1 },
  // Division 2
  { id: 'oak', name: 'Oakfield Town', short: 'OAK', town: 'Oakfield', shirt: '#606c38', shorts: '#283618', trim: '#dda15e', div: 2 },
  { id: 'sto', name: 'Stonebridge FC', short: 'STO', town: 'Stonebridge', shirt: '#9c6644', shorts: '#432818', trim: '#ffe6a7', div: 2 },
  { id: 'wes', name: 'Westhaven Rovers', short: 'WES', town: 'Westhaven', shirt: '#5a189a', shorts: '#10002b', trim: '#c77dff', div: 2 },
  { id: 'dun', name: 'Dunmore Athletic', short: 'DUN', town: 'Dunmore', shirt: '#2b9348', shorts: '#081c15', trim: '#b7e4c7', div: 2 },
  { id: 'pin', name: 'Pinecrest United', short: 'PIN', town: 'Pinecrest', shirt: '#3e5c76', shorts: '#1d2d50', trim: '#fcdab7', div: 2 },
  { id: 'red', name: 'Redmoor City', short: 'RED', town: 'Redmoor', shirt: '#ba181b', shorts: '#660708', trim: '#ffffff', div: 2 },
  { id: 'sil', name: 'Silverton FC', short: 'SIL', town: 'Silverton', shirt: '#adb5bd', shorts: '#343a40', trim: '#212529', div: 2 },
  { id: 'gol', name: 'Goldfield Miners', short: 'GOL', town: 'Goldfield', shirt: '#ff9e00', shorts: '#370617', trim: '#370617', div: 2 },
];

// ---------------------------------------------------------------- formations
// 8 formations. Each outfield slot is a fraction of the pitch: x runs from
// 0 (own goal) to 1 (opponent goal), y from 0 (top touchline) to 1 (bottom).

export const FORMATIONS = [
  {
    name: '4-4-2', style: 'Balanced',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DF', x: 0.20, y: 0.12 }, { role: 'DF', x: 0.17, y: 0.36 }, { role: 'DF', x: 0.17, y: 0.64 }, { role: 'DF', x: 0.20, y: 0.88 },
      { role: 'MF', x: 0.42, y: 0.12 }, { role: 'MF', x: 0.38, y: 0.38 }, { role: 'MF', x: 0.38, y: 0.62 }, { role: 'MF', x: 0.42, y: 0.88 },
      { role: 'FW', x: 0.66, y: 0.35 }, { role: 'FW', x: 0.66, y: 0.65 },
    ],
  },
  {
    name: '4-3-3', style: 'Attacking',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DF', x: 0.20, y: 0.12 }, { role: 'DF', x: 0.17, y: 0.36 }, { role: 'DF', x: 0.17, y: 0.64 }, { role: 'DF', x: 0.20, y: 0.88 },
      { role: 'MF', x: 0.38, y: 0.25 }, { role: 'MF', x: 0.35, y: 0.50 }, { role: 'MF', x: 0.38, y: 0.75 },
      { role: 'FW', x: 0.66, y: 0.15 }, { role: 'FW', x: 0.70, y: 0.50 }, { role: 'FW', x: 0.66, y: 0.85 },
    ],
  },
  {
    name: '3-5-2', style: 'Midfield control',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DF', x: 0.18, y: 0.25 }, { role: 'DF', x: 0.16, y: 0.50 }, { role: 'DF', x: 0.18, y: 0.75 },
      { role: 'MF', x: 0.40, y: 0.08 }, { role: 'MF', x: 0.38, y: 0.32 }, { role: 'MF', x: 0.36, y: 0.50 }, { role: 'MF', x: 0.38, y: 0.68 }, { role: 'MF', x: 0.40, y: 0.92 },
      { role: 'FW', x: 0.66, y: 0.35 }, { role: 'FW', x: 0.66, y: 0.65 },
    ],
  },
  {
    name: '4-2-3-1', style: 'Patient build-up',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DF', x: 0.20, y: 0.12 }, { role: 'DF', x: 0.17, y: 0.36 }, { role: 'DF', x: 0.17, y: 0.64 }, { role: 'DF', x: 0.20, y: 0.88 },
      { role: 'MF', x: 0.32, y: 0.35 }, { role: 'MF', x: 0.32, y: 0.65 },
      { role: 'MF', x: 0.52, y: 0.15 }, { role: 'MF', x: 0.55, y: 0.50 }, { role: 'MF', x: 0.52, y: 0.85 },
      { role: 'FW', x: 0.72, y: 0.50 },
    ],
  },
  {
    name: '5-3-2', style: 'Solid at the back',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DF', x: 0.20, y: 0.08 }, { role: 'DF', x: 0.17, y: 0.28 }, { role: 'DF', x: 0.16, y: 0.50 }, { role: 'DF', x: 0.17, y: 0.72 }, { role: 'DF', x: 0.20, y: 0.92 },
      { role: 'MF', x: 0.40, y: 0.25 }, { role: 'MF', x: 0.38, y: 0.50 }, { role: 'MF', x: 0.40, y: 0.75 },
      { role: 'FW', x: 0.66, y: 0.35 }, { role: 'FW', x: 0.66, y: 0.65 },
    ],
  },
  {
    name: '3-4-3', style: 'All-out attack',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DF', x: 0.18, y: 0.25 }, { role: 'DF', x: 0.16, y: 0.50 }, { role: 'DF', x: 0.18, y: 0.75 },
      { role: 'MF', x: 0.40, y: 0.12 }, { role: 'MF', x: 0.38, y: 0.38 }, { role: 'MF', x: 0.38, y: 0.62 }, { role: 'MF', x: 0.40, y: 0.88 },
      { role: 'FW', x: 0.66, y: 0.18 }, { role: 'FW', x: 0.70, y: 0.50 }, { role: 'FW', x: 0.66, y: 0.82 },
    ],
  },
  {
    name: '4-1-4-1', style: 'Counter attack',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DF', x: 0.20, y: 0.12 }, { role: 'DF', x: 0.17, y: 0.36 }, { role: 'DF', x: 0.17, y: 0.64 }, { role: 'DF', x: 0.20, y: 0.88 },
      { role: 'MF', x: 0.30, y: 0.50 },
      { role: 'MF', x: 0.50, y: 0.12 }, { role: 'MF', x: 0.48, y: 0.38 }, { role: 'MF', x: 0.48, y: 0.62 }, { role: 'MF', x: 0.50, y: 0.88 },
      { role: 'FW', x: 0.72, y: 0.50 },
    ],
  },
  {
    name: '5-4-1', style: 'Park the bus',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DF', x: 0.20, y: 0.08 }, { role: 'DF', x: 0.17, y: 0.28 }, { role: 'DF', x: 0.16, y: 0.50 }, { role: 'DF', x: 0.17, y: 0.72 }, { role: 'DF', x: 0.20, y: 0.92 },
      { role: 'MF', x: 0.42, y: 0.15 }, { role: 'MF', x: 0.40, y: 0.38 }, { role: 'MF', x: 0.40, y: 0.62 }, { role: 'MF', x: 0.42, y: 0.85 },
      { role: 'FW', x: 0.70, y: 0.50 },
    ],
  },
];

// ---------------------------------------------------------------- traits
// 24 skills / traits. Each player carries one or two; the match engine
// reads them (Speedster runs faster, Finisher shoots harder, and so on).

export const TRAITS = [
  { name: 'Speedster', effect: '+pace on the break' },
  { name: 'Playmaker', effect: 'passes find their man' },
  { name: 'Finisher', effect: 'shots hit harder' },
  { name: 'Wall', effect: 'wins tackles' },
  { name: 'Engine', effect: 'stamina drains slower' },
  { name: 'Sniper', effect: 'long shots on target' },
  { name: 'Tackler', effect: 'clean challenges' },
  { name: 'Aerial Threat', effect: 'wins high balls' },
  { name: 'Set-Piece King', effect: 'deadly free kicks' },
  { name: 'Leader', effect: 'team keeps shape' },
  { name: 'Workhorse', effect: 'presses all game' },
  { name: 'Dribbler', effect: 'beats his marker' },
  { name: 'Long Shot', effect: 'shoots from distance' },
  { name: 'Poacher', effect: 'always in the box' },
  { name: 'Sweeper', effect: 'reads the danger' },
  { name: 'Cross Master', effect: 'whips in crosses' },
  { name: 'Free-Kick Ace', effect: 'curls it over the wall' },
  { name: 'Iron Lungs', effect: 'never tires' },
  { name: 'Clutch', effect: 'scores late goals' },
  { name: 'Visionary', effect: 'sees the through ball' },
  { name: 'Interceptor', effect: 'cuts out passes' },
  { name: 'Powerhouse', effect: 'shrugs off tackles' },
  { name: 'Finesse', effect: 'places shots in the corner' },
  { name: 'Rocket Shot', effect: 'unstoppable power' },
];

// ---------------------------------------------------------------- name pools
// Invented first and last names for the squads. Squads are built from a
// seeded RNG, so the same seed always builds the same players.

export const FIRST_NAMES = [
  'Arlo', 'Bram', 'Caspian', 'Dario', 'Emil', 'Felix', 'Gideon', 'Hugo',
  'Ivo', 'Jasper', 'Kian', 'Luca', 'Milo', 'Nico', 'Oscar', 'Piotr',
  'Quinn', 'Rasmus', 'Stefan', 'Tomas', 'Umar', 'Viktor', 'Wesley', 'Yusuf',
  'Zane', 'Anders', 'Bruno', 'Callum', 'Dante', 'Edwin', 'Finn', 'Gus',
  'Henrik', 'Ivan', 'Jonas', 'Kai', 'Liam', 'Marco', 'Nils', 'Owen',
  'Pavel', 'Rory', 'Silas', 'Theo', 'Ulric', 'Vince', 'Willem', 'Xander',
];

export const LAST_NAMES = [
  'Ashworth', 'Blackwood', 'Calloway', 'Dunfield', 'Everhart', 'Fairchild',
  'Grimsby', 'Halloway', 'Ironwood', 'Jenkins', 'Kowalski', 'Lindqvist',
  'Marsh', 'Nightingale', 'Osborne', 'Pemberton', 'Quill', 'Ravenshaw',
  'Stonebridge', 'Thornton', 'Underwood', 'Vance', 'Whitfield', 'Yates',
  'Zamora', 'Ashford', 'Barlow', 'Crestwell', 'Davenport', 'Ellery',
  'Frost', 'Galloway', 'Hargreaves', 'Ingram', 'Jagger', 'Keller',
  'Lockwood', 'Merrick', 'Norwood', 'Oakley', 'Prescott', 'Radcliffe',
  'Sinclair', 'Tudor', 'Voss', 'Wainwright', 'Yardley', 'Zielinski',
  'Bramwell', 'Carrow', 'Draper', 'Emsworth', 'Fletcher', 'Graves',
  'Hawthorne', 'Iversen', 'Jeffries', 'Kendall', 'Langley', 'Montague',
  'Newbury', 'Oswald', 'Pickering', 'Ridgeway', 'Sterling', 'Trelawney',
  'Valentine', 'Wexford', 'Youngblood', 'Fairbanks', 'Goodwin', 'Holt',
];
