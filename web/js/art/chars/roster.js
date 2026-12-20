// The cast of Ruthless Reversi: 16 venue regulars and 4 champions.
// Every character is hand-specified (no random generation) so each one has a
// distinct silhouette, palette and personality.

import { hashString, f } from './util.js';

const L = (en, sv) => ({ en, sv });

export const SKIN = ['#f7e3d4', '#f2d2bc', '#ecc4a4', '#e3b593', '#d5a07b', '#c68c62', '#b2774e', '#9a613d', '#7e4c2f', '#633924', '#4b2b1b'];

/** Rex's hoodie logo: a glitched disc. */
const rexLogo = `<g transform="translate(200 352)"><circle r="17" fill="#121318" stroke="#39e6c8" stroke-width="2"/><path d="M-9,-5h12M-12,0h20M-6,5h14" stroke="#39e6c8" stroke-width="2.4"/><path d="M-9,-5h12" stroke="#ff3d7f" stroke-width="2.4" transform="translate(2 1)" opacity=".7"/></g>`;
/** Amélie's apron: embroidered coffee cup. */
const cafeLogo = `<g transform="translate(200 334)" fill="none" stroke="#e8d3b0" stroke-width="1.6"><path d="M-9,-4h16v6q-8,8,-16,0Z"/><path d="M7,-2q5,0,4,4q-1,3,-5,2"/><path d="M-4,-8q-2,-3,0,-6M1,-8q-2,-3,0,-6"/></g>`;

const CAST = [
  {
    id: 'greta', name: 'Grandma Greta', venue: 'garden', champion: 0,
    title: L('The Sweet Gardener', 'Den söta trädgårdsmästaren'),
    bio: L('Forty years of prize-winning roses taught Greta patience, pruning and no mercy for weeds. She offers you cake, then takes every corner.',
      'Fyrtio år av prisbelönta rosor lärde Greta tålamod, beskärning och noll nåd mot ogräs. Hon bjuder på kaka – och tar sedan varje hörn.'),
    colors: { primary: '#8fb88a', accent: '#f4a7c0' },
    t: {
      skin: SKIN[1], age: 0.86, face: 'round', eyes: 'round', eyeColor: '#4a7fb0', nose: 'button', eyeGap: 24, mouthW: 0.95,
      hair: 'bunUnderHat', hairColor: '#d9d5cf', hat: 'sunhat', hatColor: '#e6cc88', hatBand: '#7aa0d8',
      top: 'blouse', collar: 'peter', topColor: '#fbf4e6', topPattern: 'floral', topInk: '#f4a7c0', topInk2: '#9ac0e8', collarColor: '#ffffff',
      jacket: { type: 'cardigan', color: '#8fb88a', pattern: 'knit', depth: 330 }, buttonColor: '#f4e8d0',
      gloves: 'garden', gloveColor: '#7fae5a', gloveCuff: '#f2d98a', earrings: 'pearl', blush: 0.5, lips: '#c87a7a', lashes: 1,
      brow: 0.8, arch: 3, build: 'curvy', table: 'teacup', skirt: 'midi', skirtColor: '#6f8a62', skirtPattern: 'plain', shoes: 'flat', shoeColor: '#7a5434',
    },
  },
  {
    id: 'pip', name: 'Pip Holloway', venue: 'garden', champion: 0,
    title: L('The Eager Apprentice', 'Den ivriga lärlingen'),
    bio: L('Horticulture student, compost evangelist and Greta\'s apprentice. Talks to plants, trash-talks people.',
      'Trädgårdsstudent, kompostfrälst och Gretas lärling. Pratar med växter – och snackar skit med människor.'),
    colors: { primary: '#3f7a3a', accent: '#f2c94c' },
    t: {
      skin: SKIN[1], age: 0, face: 'oval', eyes: 'round', eyeColor: '#4c8d3c', nose: 'snub', freckles: true, eyeSize: 1.04,
      hair: 'short', hairColor: '#c0602a', hat: 'cap', hatColor: '#3f7a3a', logo: '#3f7a3a', brow: 1.05, arch: 2,
      top: 'tee', topColor: '#f2c94c', sleeve: 'short', overlay: ['dungarees'], denimColor: '#4a6fa5', build: 'slim', blush: 0.35,
      table: 'pot', pantsColor: '#4a6fa5', shoes: 'boots', shoeColor: '#6b4a2a', earrings: 'none',
    },
  },
  {
    id: 'amelie', name: 'Amélie Rousseau', venue: 'cafe', champion: 0,
    title: L('The Latte Artist', 'Latte-konstnären'),
    bio: L('Pours a perfect rosetta in four seconds flat and flips discs even faster. Has opinions about your milk.',
      'Häller en perfekt rosett på fyra sekunder blankt och vänder brickor ännu snabbare. Har åsikter om din mjölk.'),
    colors: { primary: '#a3142a', accent: '#1f2d4a' },
    t: {
      skin: SKIN[2], age: 0.1, face: 'heart', eyes: 'almond', eyeColor: '#5a3416', nose: 'straight', lashes: 2, eyeshadow: '#a87866', lips: '#b5403f', mole: [222, 190],
      hair: 'bobBangs', hairColor: '#2a1810', hat: 'beret', hatColor: '#a3142a', pin: '#f2c94c', brow: 0.85, arch: 3,
      top: 'tee', topPattern: 'breton', topColor: '#f8f4ec', topInk: '#1f2d4a', sleeve: 'long', overlay: ['apron'], apronColor: '#5a3a28', apronLogo: cafeLogo,
      neck: 'scarf', scarfColor: '#c8102e', earrings: 'stud', gem: '#f2c94c', build: 'slim', blush: 0.4, table: 'latte',
      pantsColor: '#1c1c22', shoes: 'flat', shoeColor: '#2a1a14',
    },
  },
  {
    id: 'oskar', name: 'Oskar Lind', venue: 'cafe', champion: 0,
    title: L('The Hipster Coder', 'Hipsterkodaren'),
    bio: L('Full-stack developer from Södermalm. Writes Reversi engines for fun, refactors your strategy for free.',
      'Fullstackutvecklare från Södermalm. Skriver Reversi-motorer på skoj och refaktorerar din strategi gratis.'),
    colors: { primary: '#d0602a', accent: '#3a5a4a' },
    t: {
      skin: SKIN[0], age: 0.15, face: 'long', eyes: 'hooded', eyeColor: '#5a8ac0', nose: 'straight', facial: 'beard', beardColor: '#b88a50',
      hair: 'beanieLong', hairColor: '#c9a46a', hat: 'beanie', hatColor: '#d0602a', beanieTag: '#2a2a2a', eyewear: 'round', frameColor: '#262626',
      top: 'shirt', topPattern: 'plaid', topColor: '#3a5a4a', topInk: '#1a2a24', topInk2: '#c8b080', openCollar: true, pocket: false, collarColor: '#3a5a4a',
      build: 'slim', table: 'oat', pantsColor: '#2a2a30', shoes: 'sneakers', shoeColor: '#e8e8e8', brow: 1.1, arch: 1.5, earrings: 'stud', gem: '#c0c0c8', watch: '#2a2a2a',
    },
  },
  {
    id: 'bertil', name: 'Uncle Bertil', venue: 'livingroom', champion: 0,
    title: L('The Storyteller', 'Historieberättaren'),
    bio: L('Has a story for every move, and every story is longer than the game. By the time he reaches the point, he has won.',
      'Har en historia för varje drag, och varje historia är längre än partiet. När han väl kommer till poängen har han redan vunnit.'),
    colors: { primary: '#8a5a3a', accent: '#c0392b' },
    t: {
      skin: SKIN[2], age: 0.76, face: 'round', eyes: 'hooded', eyeColor: '#6a8094', nose: 'bulb', jaw: 1.05,
      hair: 'balding', hairColor: '#bcb6ae', facial: 'walrus', beardColor: '#cfc9be', eyewear: 'halfmoon', frameColor: '#5a3a20', brow: 1.3, arch: 1,
      top: 'shirt', topColor: '#ece4d0', topPattern: 'check', topInk: '#b8a880', jacket: { type: 'cardigan', color: '#8a5a3a', pattern: 'knit', depth: 360 },
      neck: 'tie', tieColor: '#2f4f6a', buttonColor: '#5a3a20', build: 'heavy', blush: 0.55, table: 'mug', accent: '#c0392b',
      pantsColor: '#6a5a48', shoes: 'flat', shoeColor: '#4a2a18',
    },
  },
  {
    id: 'tiffany', name: 'Tiffany Sparks', venue: 'livingroom', champion: 0,
    title: L('The Streamer', 'Streamern'),
    bio: L('Two million followers, one ring light and zero chill. Every win is content; every loss is "a social experiment".',
      'Två miljoner följare, en ringlampa och noll lugn. Varje vinst är content; varje förlust är "ett socialt experiment".'),
    colors: { primary: '#ff5fa8', accent: '#6a3cc8' },
    t: {
      skin: SKIN[6], age: 0, face: 'heart', eyes: 'cat', eyeColor: '#7a5022', nose: 'button', lashes: 3, eyeshadow: '#c85ab8', lips: '#e0407a', gloss: true, eyeSize: 1.06,
      hair: 'longWavy', hairColor: '#e8b86a', streak: '#ff7ac0', brow: 0.9, arch: 3.4,
      top: 'tee', topColor: '#ffffff', jacket: { type: 'blazer', color: '#ff5fa8', lapel: 'notch', depth: 350 }, buttonColor: '#ffffff',
      neck: 'pendant', gem: '#ff4fc3', earrings: 'hoop', held: 'phone', nails: '#ff4f9a', accent: '#6a3cc8', build: 'slim', blush: 0.45,
      skirt: 'short', skirtColor: '#ff5fa8', skirtPattern: 'plain', legs: 'bare', shoes: 'heels', shoeColor: '#f4f4f4',
    },
  },
  {
    id: 'rex', name: 'Rex "Glitch" Moreno', venue: 'gameroom', champion: 0,
    title: L('The Pro Gamer', 'Proffsgamern'),
    bio: L('Three-time regional e-sports champion. Plays at 400 actions per minute and calls every corner a "clutch".',
      'Trefaldig regional e-sportmästare. Spelar i 400 handlingar per minut och kallar varje hörn för en "clutch".'),
    colors: { primary: '#39e6c8', accent: '#ff3d7f' },
    t: {
      skin: SKIN[7], age: 0.05, face: 'oval', eyes: 'narrow', eyeColor: '#2a1a10', nose: 'wide', facial: 'stubble',
      hair: 'undercut', hairColor: '#1b1311', tips: '#39e6c8', hat: 'headset', accent: '#39e6c8', brow: 1.15, arch: 1.5,
      top: 'tee', topColor: '#26262e', jacket: { type: 'hoodie', color: '#1e1f2a', open: false, logo: rexLogo },
      earrings: 'stud', gem: '#39e6c8', build: 'average', table: 'can', pantsColor: '#26262e', shoes: 'sneakers', shoeColor: '#f4f4f4',
    },
  },
  {
    id: 'ada', name: 'Professor Ada Quill', venue: 'gameroom', champion: 0,
    title: L('The Calculator', 'Kalkylatorn'),
    bio: L('Computer scientist who solved 6×6 Reversi on a napkin. Calculates every line, and tells you the odds of your doom.',
      'Datavetare som löste 6×6-Reversi på en servett. Räknar ut varje variant – och berättar oddsen för din undergång.'),
    colors: { primary: '#3a2a5a', accent: '#2a5bd7' },
    t: {
      skin: SKIN[3], age: 0.5, face: 'oval', eyes: 'almond', eyeColor: '#3c6ea8', nose: 'aquiline', lashes: 1, lips: '#a8504a',
      hair: 'sideBob', hairColor: '#8a3a1c', eyewear: 'rect', frameColor: '#3a2a5a', brow: 0.9, arch: 2.5,
      top: 'turtleneck', topColor: '#3a2a5a', jacket: { type: 'labcoat', color: '#f6f6f4', depth: 360 }, neck: 'lanyard', accent: '#2a5bd7',
      earrings: 'stud', gem: '#c0c0c8', build: 'slim', table: 'notebook', pantsColor: '#2a2a3a', shoes: 'flat', shoeColor: '#2a1a14',
    },
  },
  {
    id: 'mo', name: 'Big Mo', venue: 'bar', champion: 0,
    title: L('The Bartender', 'Bartendern'),
    bio: L('Twenty years behind the bar. Has heard every excuse, poured every drink, and flipped every disc in the house.',
      'Tjugo år bakom bardisken. Har hört varje ursäkt, hällt upp varje drink och vänt varenda bricka i huset.'),
    colors: { primary: '#c8102e', accent: '#2a2a2e' },
    t: {
      skin: SKIN[8], age: 0.35, face: 'square', jaw: 1.12, eyes: 'hooded', eyeColor: '#3a2010', nose: 'wide', noseW: 1.05,
      hair: 'bald', hairColor: '#2a1a12', facial: 'bigbeard', beardColor: '#231612', brow: 1.4, arch: 1,
      top: 'henley', topColor: '#2c2c30', sleeve: 'rolled', overlay: ['towel', 'tattoos'], accent: '#c8102e',
      earrings: 'stud', gem: '#e8c060', build: 'broad', table: 'shaker', pantsColor: '#2a3a5a', shoes: 'boots', shoeColor: '#3a2a1a',
    },
  },
  {
    id: 'lola', name: 'Lola Vega', venue: 'bar', champion: 0,
    title: L('The Rockabilly Siren', 'Rockabillysirenen'),
    bio: L('Headlines the bar on Fridays and the Reversi table every other night. Sings when she wins. She sings a lot.',
      'Står på scenen på fredagar och vid Reversibordet alla andra kvällar. Sjunger när hon vinner. Hon sjunger ofta.'),
    colors: { primary: '#c8102e', accent: '#151a26' },
    t: {
      skin: SKIN[0], age: 0.1, face: 'heart', eyes: 'cat', eyeColor: '#4c7d3c', nose: 'button', lashes: 3, eyeshadow: '#c09090', lips: '#c8102e', gloss: true, beautyMark: true,
      hair: 'victoryRolls', hairColor: '#151a26', hat: 'bandana', hatColor: '#c8102e', brow: 0.85, arch: 3.6,
      top: 'halter', topPattern: 'polka', topColor: '#c8102e', topInk: '#ffffff', earrings: 'drop', gem: '#c8102e', metal: '#e8c060', nails: '#c8102e',
      build: 'curvy', table: 'cocktail', blush: 0.4, skirt: 'knee', skirtColor: '#c8102e', skirtPattern: 'polka', shoes: 'heels', shoeColor: '#c8102e', legs: 'bare',
    },
  },
  {
    id: 'reginald', name: 'Sir Reginald Pembroke', venue: 'club', champion: 0,
    title: L('The Club Elder', 'Klubbens nestor'),
    bio: L('Member of the Gentlemen\'s Reversi Society since 1962. Considers losing "frightfully bad form" and has never done it twice.',
      'Medlem i Gentlemännens Reversisällskap sedan 1962. Anser att förlora är "fruktansvärt dålig stil" och har aldrig gjort det två gånger.'),
    colors: { primary: '#7a6a4a', accent: '#7a1530' },
    t: {
      skin: SKIN[1], age: 0.9, face: 'long', eyes: 'hooded', eyeColor: '#6a7884', nose: 'aquiline', blush: 0.5,
      hair: 'balding', hairColor: '#f0ede8', facial: 'muttonchops', beardColor: '#f4f1ec', eyewear: 'monocle', brow: 1.4, arch: 1, browColor: '#d8d4ce',
      top: 'shirt', topColor: '#fbf8f0', jacket: { type: 'blazer', color: '#7a6a4a', pattern: 'tweed', ink: '#4a3a2a', ink2: '#a04a2a', lapel: 'notch', depth: 340, watchChain: true },
      neck: 'bowtie', tieColor: '#7a1530', tiePattern: 'plain', pocketSquare: '#c8a040', buttonColor: '#5a3a20', build: 'average', table: 'teacup',
      pantsColor: '#6a5a3e', shoes: 'flat', shoeColor: '#5a2e14',
    },
  },
  {
    id: 'vera', name: 'Countess Vera Orlova', venue: 'club', champion: 0,
    title: L('The Aristocrat', 'Aristokraten'),
    bio: L('Exiled nobility with impeccable manners and a fan that can end conversations. Plays Reversi like a duel at dawn.',
      'Landsförvisad adel med oklanderliga manér och en solfjäder som kan avsluta samtal. Spelar Reversi som en duell i gryningen.'),
    colors: { primary: '#1f3a5f', accent: '#f4e8d8' },
    t: {
      skin: SKIN[0], age: 0.42, face: 'diamond', eyes: 'almond', eyeColor: '#4a6a8a', nose: 'aquiline', lashes: 2, eyeshadow: '#8a6a9a', lips: '#9a2a3a', mole: [178, 186],
      hair: 'updo', hairColor: '#5a2416', brow: 0.8, arch: 3.6,
      top: 'offshoulder', topColor: '#1f3a5f', topPattern: 'plain', gloves: 'long', gloveColor: '#f4f0e8',
      neck: 'pearls2', earrings: 'pearl', held: 'fan', fanA: '#1f3a5f', fanB: '#f4e8d8', build: 'slim', blush: 0.35,
      skirt: 'long', skirtColor: '#1f3a5f', shoes: 'heels', shoeColor: '#1f3a5f',
    },
  },
  {
    id: 'duke', name: 'Duke Ellison', venue: 'lounge', champion: 0,
    title: L('The Jazz Man', 'Jazzmannen'),
    bio: L('Plays tenor sax until midnight and Reversi until dawn. Improvises every move and never misses a beat.',
      'Spelar tenorsax till midnatt och Reversi till gryningen. Improviserar varje drag och missar aldrig ett slag.'),
    colors: { primary: '#a87a2a', accent: '#2a2e3e' },
    t: {
      skin: SKIN[9], age: 0.45, face: 'oval', eyes: 'almond', eyeColor: '#2a1a10', nose: 'wide', facial: 'goatee', beardColor: '#1b1311',
      hair: 'short', hairColor: '#1b1311', hat: 'fedora', hatColor: '#2a2a34', hatBand: '#a87a2a', brow: 1.15, arch: 2,
      top: 'shirt', topColor: '#ebe4d2', jacket: { type: 'blazer', color: '#262a3a', pattern: 'pinstripe', ink: '#c8c8d8', lapel: 'peak', depth: 360 },
      neck: 'tie', tieColor: '#a8202a', pocketSquare: '#e8c060', cufflinks: true, build: 'average', table: 'whisky',
      pantsColor: '#262a3a', pantsPattern: 'pinstripe', shoes: 'flat', shoeColor: '#4a2a18', earrings: 'none',
    },
  },
  {
    id: 'mei', name: 'Mei Tanaka', venue: 'lounge', champion: 0,
    title: L('The Card Shark', 'Korthajen'),
    bio: L('Never blinks, never bluffs, never loses track of a single disc. Cool as ice and twice as sharp.',
      'Blinkar aldrig, bluffar aldrig, tappar aldrig bort en enda bricka. Kall som is och dubbelt så vass.'),
    colors: { primary: '#1a1a1e', accent: '#c8102e' },
    t: {
      skin: SKIN[1], age: 0.15, face: 'oval', eyes: 'narrow', eyeColor: '#2a1a10', nose: 'straight', lashes: 2, lips: '#a83a4a',
      hair: 'sideBob', hairColor: '#141218', eyewear: 'shadesUp', frameColor: '#111', brow: 0.8, arch: 2.5,
      top: 'tee', topColor: '#c8102e', jacket: { type: 'leather', color: '#1c1c20', depth: 380 }, neck: 'chain',
      held: 'cards', earrings: 'stud', gem: '#e8e8f0', build: 'slim', pantsColor: '#18181e', shoes: 'boots', shoeColor: '#141414', nails: '#1a1a1e',
    },
  },
  {
    id: 'victor', name: 'Victor Crane', venue: 'penthouse', champion: 0,
    title: L('The Tycoon', 'Magnaten'),
    bio: L('Owns the penthouse, the building and probably the block. Treats every board as a hostile takeover.',
      'Äger takvåningen, huset och troligen hela kvarteret. Behandlar varje bräde som ett fientligt uppköp.'),
    colors: { primary: '#14161c', accent: '#c8a040' },
    t: {
      skin: SKIN[3], age: 0.48, face: 'square', jaw: 1.05, eyes: 'narrow', eyeColor: '#6a7a6a', nose: 'roman', cleft: true,
      hair: 'slick', hairColor: '#1e1a18', greyTemples: true, brow: 1.2, arch: 1.5,
      top: 'shirt', topColor: '#ffffff', jacket: { type: 'blazer', color: '#15171d', lapel: 'peak', depth: 350 },
      neck: 'tie', tieColor: '#c8a040', tiePattern: 'plain', tiepin: true, cufflinks: true, pocketSquare: '#c8a040', watch: '#1a1a1a',
      build: 'broad', table: 'whisky', pantsColor: '#15171d', shoes: 'flat', shoeColor: '#0c0c0c',
    },
  },
  {
    id: 'sasha', name: 'Sasha Blackwood', venue: 'penthouse', champion: 0,
    title: L('The Strategist', 'Strategen'),
    bio: L('Victor\'s chief strategist. Speaks rarely, smiles never, and has already planned your last twelve moves.',
      'Victors chefsstrateg. Talar sällan, ler aldrig och har redan planerat dina tolv sista drag.'),
    colors: { primary: '#1c2230', accent: '#aee6ff' },
    t: {
      skin: SKIN[0], age: 0.2, face: 'diamond', eyes: 'cat', eyeColor: '#8ab4d8', nose: 'straight', lashes: 2, eyeshadow: '#9ab0c8', lips: '#9a5a6a',
      hair: 'sleekLong', hairColor: '#ece6dc', brow: 0.8, arch: 2.4, browColor: '#b8b0a4',
      top: 'turtleneck', topColor: '#1c2230', jacket: { type: 'coat', color: '#1c2230', open: false },
      earrings: 'drop', gem: '#aee6ff', metal: '#d8dce4', build: 'slim', table: 'clock', blush: 0.2,
      pantsColor: '#1c2230', shoes: 'boots', shoeColor: '#101014',
    },
  },
  {
    id: 'baron', name: 'Baron von Flip', venue: 'cafe', champion: 1,
    title: L('Champion of Level 10 · The Showman', 'Mästare på nivå 10 · Showmannen'),
    bio: L('Ringmaster of the reversal, illusionist of the flip. Now you see your discs — now you don\'t!',
      'Vändningens cirkusdirektör, flippens illusionist. Nu ser du dina brickor – nu gör du inte det!'),
    colors: { primary: '#2a0f3a', accent: '#ffd76a' },
    t: {
      skin: SKIN[2], age: 0.5, face: 'long', eyes: 'round', eyeColor: '#5a3a8a', nose: 'aquiline', blush: 0.35,
      hair: 'curlyShort', hairColor: '#1b1311', facial: 'handlebar', beardColor: '#1b1311', hat: 'tophat', hatColor: '#16141a', hatBand: '#a3122a',
      brow: 1.2, arch: 4,
      top: 'shirt', topColor: '#fbf8f2', neck: 'jabot', jacket: { type: 'tailcoat', color: '#2a0f3a', lapel: 'peak', lapelColor: '#16141a', depth: 360 },
      overlay: ['cape'], restR: 'pinch', gloves: 'short', gloveColor: '#fbf8f2', build: 'slim',
      boss: 'baron', haloColor: '#ffd76a', portraitBox: [50, -34, 300, 300],
      pantsColor: '#16141a', shoes: 'flat', shoeColor: '#0c0c0c',
    },
  },
  {
    id: 'duchess', name: 'The Duchess', venue: 'gameroom', champion: 1,
    title: L('Champion of Level 20 · Her Grace', 'Mästare på nivå 20 · Hennes nåd'),
    bio: L('Has ruled the Reversi circuit for three decades. Inspects your moves through her lorgnette and finds them wanting.',
      'Har härskat över Reversi-cirkusen i tre decennier. Granskar dina drag genom sin lornjett och finner dem bristfälliga.'),
    colors: { primary: '#5a1a6a', accent: '#c89aff' },
    t: {
      skin: SKIN[1], age: 0.66, face: 'long', eyes: 'almond', eyeColor: '#5a4a8a', nose: 'aquiline', lashes: 2, eyeshadow: '#8a6aa8', lips: '#8a2040',
      hair: 'grandUpdo', hairColor: '#e8e4de', hat: 'tiara', gem: '#7a2a9a', brow: 0.85, arch: 4, browColor: '#a8a29a',
      top: 'gown', topPattern: 'velvet', topColor: '#5a1a6a', overlay: ['stole'], neck: 'pearls2', earrings: 'drop', held: 'lorgnette',
      build: 'curvy', boss: 'duchess', haloColor: '#c89aff', blush: 0.35, skirt: 'long', skirtColor: '#5a1a6a', shoes: 'heels', shoeColor: '#5a1a6a',
      portraitBox: [70, 12, 260, 260],
    },
  },
  {
    id: 'ingrid', name: 'Ironclad Ingrid', venue: 'club', champion: 1,
    title: L('Champion of Level 30 · The Grandmaster', 'Mästare på nivå 30 · Stormästaren'),
    bio: L('Undefeated in 412 tournament games. Her calm is the calm of a glacier: slow, silent, and utterly unstoppable.',
      'Obesegrad i 412 turneringspartier. Hennes lugn är glaciärens: långsamt, tyst och fullständigt ostoppbart.'),
    colors: { primary: '#2a2e36', accent: '#8ac8ff' },
    t: {
      skin: SKIN[1], age: 0.55, face: 'square', jaw: 0.95, eyes: 'narrow', eyeColor: '#7a8ea0', nose: 'straight', scar: true, lashes: 1, lips: '#a86a6a',
      hair: 'sideBraid', hairColor: '#c8ccd2', metal: '#8a929e', brow: 1.1, arch: 1, browColor: '#9aa0a8',
      top: 'turtleneck', topColor: '#1a1c22', jacket: { type: 'armour', color: '#2a2e36', depth: 330 },
      gloves: 'short', gloveColor: '#1e1e22', build: 'average', boss: 'ingrid', haloColor: '#8ac8ff', blush: 0.15,
      pantsColor: '#1a1c22', shoes: 'boots', shoeColor: '#141414',
    },
  },
  {
    id: 'noir', name: 'Madame Noir', venue: 'penthouse', champion: 2,
    title: L('Mega Champion of Level 40 · The Ruthless Queen', 'Megamästare på nivå 40 · Den skoningslösa drottningen'),
    bio: L('Black and white, light and shadow, every disc on the board belongs to her eventually. Nobody has ever taken her last corner.',
      'Svart och vitt, ljus och skugga – varje bricka på brädet blir till slut hennes. Ingen har någonsin tagit hennes sista hörn.'),
    colors: { primary: '#0c0c10', accent: '#b04cff' },
    t: {
      skin: SKIN[0], age: 0.25, face: 'heart', eyes: 'cat', eyeColor: '#7a3aa8', nose: 'straight', lashes: 3, eyeshadow: '#2a2a32', lips: '#3a0a1a', gloss: true,
      hair: 'bob', splitHair: true, hairColor: '#0c0c10', hat: 'veil', hatColor: '#0c0c10', brow: 0.85, arch: 4.2, glowEyes: true, glowColor: '#c060ff',
      top: 'gown', topPattern: 'split', topColor: '#0c0c10', neck: 'choker', gloves: 'long', gloveColor: '#141418', earrings: 'pearl',
      build: 'slim', boss: 'noir', haloColor: '#b04cff', blush: 0.15, skirt: 'long', skirtPattern: 'split', skirtColor: '#0c0c10', skirtFlare: 110, shoes: 'heels', shoeColor: '#0c0c10',
      portraitBox: [70, 22, 260, 260],
    },
  },
];

export const ROSTER_DATA = CAST.map((c) => {
  const t = { name: c.name, seed: hashString(c.id) % 100000, blush: 0.3, ...c.t };
  if (t.earrings === 'none') delete t.earrings;
  return { ...c, t };
});

export { f };
