import type { MultiplayerGameId } from './multiplayerRoom';
import type { HowToPlaySection } from '@/components/games/HowToPlayModal';

export interface MultiplayerGameMeta {
  id: MultiplayerGameId;
  title: string;
  tagline: string;
  minPlayers: number;
  maxPlayers: number;
  modeTag: 'Social Deduction' | '60 FPS Arena' | '60 FPS Racing' | 'Quick Play';
  accentClass: string;
  howTo: {
    subtitle: string;
    sections: HowToPlaySection[];
    tip: string;
  };
}

export const MULTIPLAYER_GAMES: MultiplayerGameMeta[] = [
  {
    id: 'impostor',
    title: 'Impostor / Undercover',
    tagline: '3–8 players • Secret word bluffing & deduction',
    minPlayers: 3,
    maxPlayers: 8,
    modeTag: 'Social Deduction',
    accentClass: 'from-rose-500 to-amber-600',
    howTo: {
      subtitle: 'Social word bluffing for 3–8 players',
      sections: [
        {
          heading: 'Roles & Secret Words',
          items: [
            'Most players receive the exact same Citizen word (e.g., "Coffee").',
            'One player is the Undercover/Impostor who receives a closely related word (e.g., "Tea") — or occasionally Mr. White (blank word).',
          ],
        },
        {
          heading: 'Phases',
          items: [
            '1. Hint Turns: Take turns giving a 1-word clue that proves you know the secret without making it too obvious to the Impostor.',
            '2. Discussion & Vote: Inspect all clues, spot anyone suspiciously vague, and vote who to eliminate.',
            '3. Reveal & Rematch: Roles and secret words unlock at the end!',
          ],
        },
      ],
      tip: 'As a Citizen, avoid giving away the defining trait too early; as the Impostor, listen to early clues and mirror their theme.',
    },
  },
  {
    id: 'battleground',
    title: 'Mini 2D Battleground',
    tagline: '2–8 players • 60 FPS top-down shooter with shrinking safe zone',
    minPlayers: 2,
    maxPlayers: 8,
    modeTag: '60 FPS Arena',
    accentClass: 'from-orange-500 to-red-600',
    howTo: {
      subtitle: 'Fast top-down 60 FPS arena combat',
      sections: [
        {
          heading: 'Goal & Arena Mechanics',
          items: [
            'Be the last survivor standing inside the shrinking neon safe zone.',
            'Use arena cover crates to block incoming shots, manage your HP & Shield bars, and reload before pushing.',
            'Special Abilities: Dash (Shift / Space) gives a burst of speed with brief evasion; Shield Pulse (E) blocks damage briefly on cooldown.',
          ],
        },
        {
          heading: 'Controls (Desktop & Mobile)',
          items: [
            'Desktop: W A S D to move, Mouse cursor to aim, Left-Click to shoot, R to reload, Space/Shift to Dash, E for Shield.',
            'Mobile: Left virtual joystick moves your fighter, Right virtual joystick aims & fires, plus dedicated Reload / Dash / Shield buttons.',
          ],
        },
      ],
      tip: 'Stay ahead of the closing gas ring and peak around solid crates instead of fighting in the open center.',
    },
  },
  {
    id: 'drift-racing',
    title: 'Top-Down Drift Racing',
    tagline: '2–6 players • 3-lap physics racer with skidmarks & boost pads',
    minPlayers: 2,
    maxPlayers: 6,
    modeTag: '60 FPS Racing',
    accentClass: 'from-cyan-500 to-blue-600',
    howTo: {
      subtitle: '3-lap arcade drift circuit',
      sections: [
        {
          heading: 'Goal & Track Physics',
          items: [
            'Complete 3 full laps around the circuit ahead of rival racers.',
            'Cars carry lateral momentum while steering — hold Drift/Brake slightly entering tight hairpins to leave fading tire marks and exit fast.',
            'Hit glowing chevron Boost Pads for bursts of top speed, and avoid cutting onto the slow grass/sand outer shoulder.',
          ],
        },
        {
          heading: 'Controls (Desktop & Mobile)',
          items: [
            'Desktop: W / Up Arrow to accelerate, S / Down to brake/reverse, A/D or Left/Right to steer, Space for handbrake drift.',
            'Mobile: Left/Right steer buttons plus Gas & Drift pedals.',
          ],
        },
      ],
      tip: 'Clip the apex of corners tightly to line up straight shots over the blue boost pads!',
    },
  },
  {
    id: 'tron-arena',
    title: 'Neon Light-Cycle',
    tagline: '2–6 players • High-speed Tron trails, boosts & shrinking walls',
    minPlayers: 2,
    maxPlayers: 6,
    modeTag: '60 FPS Arena',
    accentClass: 'from-indigo-500 to-fuchsia-600',
    howTo: {
      subtitle: 'High-speed light trail survival',
      sections: [
        {
          heading: 'Goal',
          items: [
            'Every light-cycle leaves a solid glowing neon wall behind it. Cut off opponents so they crash into trails or arena walls!',
            'Arena walls slowly shrink inward over time, forcing intense close-quarters duels. Last cycle alive wins.',
          ],
        },
        {
          heading: 'Controls (Desktop & Mobile)',
          items: [
            'Desktop: Arrow Keys or W A S D to turn 90 degrees (cannot reverse directly into your own neck). Hold Space or Shift to burn Boost energy.',
            'Mobile: On-screen D-pad controls + Boost button.',
          ],
        },
      ],
      tip: 'Save your Boost meter to sprint in front of an opponent and close their exit corridor.',
    },
  },
  {
    id: 'connect4',
    title: 'Connect 4',
    tagline: '2 players • Classic gravity disc strategy',
    minPlayers: 2,
    maxPlayers: 2,
    modeTag: 'Quick Play',
    accentClass: 'from-red-500 to-yellow-500',
    howTo: {
      subtitle: 'Connect 4 in a row vertically, horizontally, or diagonally',
      sections: [
        {
          heading: 'Rules & Controls',
          items: [
            'Players take turns dropping colored discs into any of the 7 columns.',
            'First player to line up 4 discs horizontally, vertically, or diagonally wins!',
          ],
        },
      ],
      tip: 'Control the center column early — it opens the widest number of diagonal and horizontal threats.',
    },
  },
  {
    id: 'dots-boxes',
    title: 'Dots & Boxes',
    tagline: '2–4 players • Claim edges, chain squares & win bonus turns',
    minPlayers: 2,
    maxPlayers: 4,
    modeTag: 'Quick Play',
    accentClass: 'from-emerald-500 to-teal-600',
    howTo: {
      subtitle: 'Close 1×1 boxes to score and earn extra moves',
      sections: [
        {
          heading: 'Rules & Controls',
          items: [
            'Click or tap between two adjacent dots to draw a line.',
            'Whenever your line completes the 4th side of a square, you claim that box (+1 point) AND immediately take another turn!',
          ],
        },
      ],
      tip: 'Avoid drawing the 3rd edge of a square unless you want your opponent to chain-capture it!',
    },
  },
  {
    id: 'battleship',
    title: 'Battleship',
    tagline: '2 players • Secret fleet placement & naval salvos',
    minPlayers: 2,
    maxPlayers: 2,
    modeTag: 'Quick Play',
    accentClass: 'from-sky-500 to-slate-700',
    howTo: {
      subtitle: 'Sink your opponent’s 5-ship fleet before they sink yours',
      sections: [
        {
          heading: 'How to Play',
          items: [
            'Setup Phase: Position or Randomize your fleet (Carrier 5, Battleship 4, Cruiser 3, Submarine 3, Destroyer 2) on your 8×8 grid, then press Ready.',
            'Battle Phase: Take turns firing on enemy coordinates. Red = Hit, Slate = Miss.',
          ],
        },
      ],
      tip: 'Once you score a Hit, fire orthogonally around it to pinpoint the ship’s orientation and finish sinking it.',
    },
  },
  {
    id: 'spy-words',
    title: 'Codenames / Spy Words',
    tagline: '4+ players (or Bots) • Team 5×5 word-grid deduction',
    minPlayers: 2,
    maxPlayers: 8,
    modeTag: 'Quick Play',
    accentClass: 'from-blue-600 to-rose-600',
    howTo: {
      subtitle: 'Red vs Blue Spymasters & Operatives',
      sections: [
        {
          heading: 'Rules',
          items: [
            'A 5×5 board contains Red agents, Blue agents, Neutral bystanders, and 1 deadly Black Assassin.',
            'Spymasters see the secret keycard and give a clue `[Word + Number]` linking multiple friendly cards.',
            'Operatives tap words matching that clue. Hitting an enemy card ends your turn; hitting the Assassin loses immediately!',
          ],
        },
      ],
      tip: 'Switch to the "Spymaster View" toggle only if you are the Spymaster giving clues for your team!',
    },
  },
  {
    id: 'wordle-duel',
    title: 'Wordle Duel',
    tagline: '2+ players • Simultaneous 5-letter deduction race',
    minPlayers: 2,
    maxPlayers: 8,
    modeTag: 'Quick Play',
    accentClass: 'from-emerald-500 to-lime-600',
    howTo: {
      subtitle: 'Crack the shared 5-letter secret word in fewer guesses/time',
      sections: [
        {
          heading: 'Color Feedback',
          items: [
            'Green: Right letter in the exact right position.',
            'Yellow: Letter exists in the secret word, different position.',
            'Gray: Letter is not in the word. First/fewest guesses to solve wins!',
          ],
        },
      ],
      tip: 'Start with vowel-rich 5-letter words like STARE, AUDIO, or CRANE to eliminate letters fast.',
    },
  },
  {
    id: 'type-racer',
    title: 'Type Racer Duel',
    tagline: '2–6 players • Live WPM sprint linked to Typing Studio engine',
    minPlayers: 2,
    maxPlayers: 6,
    modeTag: 'Quick Play',
    accentClass: 'from-teal-500 to-cyan-600',
    howTo: {
      subtitle: 'Real-time competitive typing sprint',
      sections: [
        {
          heading: 'Rules',
          items: [
            'Powered by the Pritam_OS Typing Studio engine (`computeTypingMetrics`).',
            'Type the shared prompt as fast and cleanly as possible — live WPM and progress bars race all players to 100%.',
          ],
        },
      ],
      tip: 'Clean accuracy beats frantic backspacing — stay smooth on punctuation!',
    },
  },
];

export function getMultiplayerMeta(id: MultiplayerGameId): MultiplayerGameMeta {
  return MULTIPLAYER_GAMES.find((g) => g.id === id) || MULTIPLAYER_GAMES[0];
}
