import type { MultiplayerGameId, SinglePlayerGameId } from './multiplayerRoom';
import type { HowToPlaySection } from '@/components/games/HowToPlayModal';

export interface MultiplayerGameMeta {
  id: MultiplayerGameId;
  title: string;
  tagline: string;
  minPlayers: number;
  maxPlayers: number;
  modeTag: 'Social Deduction' | '60 FPS Arena' | '60 FPS Racing' | 'Quick Play';
  badgeText: string;
  accentClass: string;
  iconBg: string;
  iconName:
    | 'venetian-mask'
    | 'crosshair'
    | 'flag-checkered'
    | 'zap'
    | 'circle-dot'
    | 'grid-3x3'
    | 'anchor'
    | 'eye'
    | 'spell-check'
    | 'gauge';
  howTo: {
    subtitle: string;
    sections: HowToPlaySection[];
    tip: string;
  };
}

export interface SinglePlayerGameMeta {
  id: SinglePlayerGameId;
  title: string;
  tagline: string;
  category: 'Strategy' | 'Arcade' | 'Puzzle' | 'Skill';
  badgeText: string;
  accentClass: string;
  iconBg: string;
  iconName: 'crown' | 'bomb' | 'blocks' | 'snake' | 'hash' | 'keyboard';
  howTo: {
    subtitle: string;
    sections: HowToPlaySection[];
    tip: string;
  };
}

export const SINGLE_PLAYER_GAMES: SinglePlayerGameMeta[] = [
  {
    id: 'chess',
    title: 'Grandmaster Chess',
    tagline: 'Play vs Smart AI or Pass-and-Play with legal highlights, checkmate & undo',
    category: 'Strategy',
    badgeText: 'Single Player / Local 2P',
    accentClass: 'from-amber-500 to-yellow-600',
    iconBg: 'bg-gradient-to-br from-amber-500 via-orange-500 to-yellow-700',
    iconName: 'crown',
    howTo: {
      subtitle: 'Full legal Chess rules with castling, en passant & promotion',
      sections: [
        {
          heading: 'Objective & Rules',
          items: [
            'Checkmate your opponent’s King so it is under attack with no legal escape.',
            'Supports Castling, En Passant, Pawn Promotion, Check/Checkmate/Stalemate detection, and Move Undo.',
          ],
        },
        {
          heading: 'Controls',
          items: [
            'Tap or click any friendly piece to highlight all valid target squares, then tap a highlighted square to move.',
          ],
        },
      ],
      tip: 'Develop Knights and Bishops toward the center early and castle your King behind pawns.',
    },
  },
  {
    id: 'minesweeper',
    title: 'CyberSweeper',
    tagline: 'Classic Minesweeper with Flag Mode for touch devices & beginner-safe first click',
    category: 'Puzzle',
    badgeText: 'Single Player',
    accentClass: 'from-rose-500 to-orange-600',
    iconBg: 'bg-gradient-to-br from-rose-500 via-red-600 to-orange-700',
    iconName: 'bomb',
    howTo: {
      subtitle: 'Deduce hidden mines from neighbor counts',
      sections: [
        {
          heading: 'Goal',
          items: [
            'Reveal every safe tile on the board without detonating a mine.',
          ],
        },
        {
          heading: 'What Numbers Mean & Controls',
          items: [
            'Each number shows how many mines sit in the 8 squares touching that tile.',
            'Desktop: Left-Click reveals, Right-Click flags. Mobile: Tap reveals, Flag Mode / Long-Press flags.',
          ],
        },
      ],
      tip: 'Start with a 1 touching a corner of unrevealed tiles to deduce guaranteed mine spots.',
    },
  },
  {
    id: 'tetris',
    title: 'Neon Tetris',
    tagline: '60 FPS block stacker with 7-bag pieces, Ghost piece, Hold & mobile pad',
    category: 'Arcade',
    badgeText: 'Single Player • 60 FPS',
    accentClass: 'from-cyan-500 to-blue-600',
    iconBg: 'bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-700',
    iconName: 'blocks',
    howTo: {
      subtitle: 'Stack falling tetrominoes and clear full lines',
      sections: [
        {
          heading: 'Gameplay',
          items: [
            'Fill horizontal rows cleanly without gaps to clear them and level up.',
            'Use the Hold slot (C / Shift) to bank an I-piece for 4-line Tetris clears.',
          ],
        },
        {
          heading: 'Controls',
          items: [
            'Desktop: Arrow keys / WASD, Space = Hard Drop, C = Hold, P = Pause. Mobile: Bottom arcade buttons.',
          ],
        },
      ],
      tip: 'Keep the stack flat with one open column on the right for 4-line clears.',
    },
  },
  {
    id: 'snake',
    title: 'Retro Canvas Snake',
    tagline: 'Smooth neon grid Snake with swipe/button controls & persistent high score',
    category: 'Arcade',
    badgeText: 'Single Player',
    accentClass: 'from-emerald-500 to-green-700',
    iconBg: 'bg-gradient-to-br from-emerald-400 via-green-500 to-teal-700',
    iconName: 'snake',
    howTo: {
      subtitle: 'Eat apples, grow longer, never hit walls or your own tail',
      sections: [
        {
          heading: 'Controls',
          items: [
            'Desktop: Arrow Keys or W A S D to steer.',
            'Mobile: On-screen directional pad.',
          ],
        },
      ],
      tip: 'Loop neatly along board edges as your tail lengthens so you never trap yourself.',
    },
  },
  {
    id: 'game2048',
    title: '2048 Neon',
    tagline: 'Slide and merge power-of-two tiles with Undo step & personal best tracking',
    category: 'Puzzle',
    badgeText: 'Single Player',
    accentClass: 'from-violet-500 to-purple-700',
    iconBg: 'bg-gradient-to-br from-violet-400 via-purple-500 to-indigo-700',
    iconName: 'hash',
    howTo: {
      subtitle: 'Combine matching numbered tiles up to 2048 and beyond',
      sections: [
        {
          heading: 'Controls',
          items: [
            'Desktop: Arrow Keys or W A S D. Mobile: Directional controls below the board.',
          ],
        },
      ],
      tip: 'Anchor your highest tile in one corner and avoid sliding away from that edge.',
    },
  },
  {
    id: 'typing-trainer',
    title: 'Typing Studio',
    tagline: 'Live WPM, accuracy, timed runs & structured touch-typing drills',
    category: 'Skill',
    badgeText: 'Single Player • Pro Drills',
    accentClass: 'from-teal-500 to-emerald-600',
    iconBg: 'bg-gradient-to-br from-teal-400 via-cyan-500 to-emerald-700',
    iconName: 'keyboard',
    howTo: {
      subtitle: 'Build speed, rhythm, and home-row accuracy',
      sections: [
        {
          heading: 'Modes',
          items: [
            'Timed Test (15s / 30s / 60s) measures raw WPM and net accuracy.',
            'Guided Lessons walk through Home Row, Top Row, Numbers, and Code Symbols.',
          ],
        },
      ],
      tip: 'Keep fingers resting lightly on ASDF JKL; and avoid looking down at keys.',
    },
  },
];

export const MULTIPLAYER_GAMES: MultiplayerGameMeta[] = [
  {
    id: 'impostor',
    title: 'Impostor / Undercover',
    tagline: 'Secret word bluffing, 1-word hints, live vote & role reveal',
    minPlayers: 3,
    maxPlayers: 8,
    modeTag: 'Social Deduction',
    badgeText: 'Multiplayer • 3–8 Players',
    accentClass: 'from-rose-500 to-amber-600',
    iconBg: 'bg-gradient-to-br from-rose-500 via-pink-600 to-amber-600',
    iconName: 'venetian-mask',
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
    tagline: '60 FPS top-down arena shooter with safe zone, cover, dash & shields',
    minPlayers: 2,
    maxPlayers: 8,
    modeTag: '60 FPS Arena',
    badgeText: 'Multiplayer • 2–8 Players',
    accentClass: 'from-orange-500 to-red-600',
    iconBg: 'bg-gradient-to-br from-orange-500 via-red-500 to-rose-700',
    iconName: 'crosshair',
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
    tagline: '3-lap 60 FPS racer with drift physics, tire skidmarks & boost pads',
    minPlayers: 2,
    maxPlayers: 6,
    modeTag: '60 FPS Racing',
    badgeText: 'Multiplayer • 2–6 Players',
    accentClass: 'from-cyan-500 to-blue-600',
    iconBg: 'bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-700',
    iconName: 'flag-checkered',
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
    tagline: 'High-speed Tron trails, boost burns & shrinking arena walls',
    minPlayers: 2,
    maxPlayers: 6,
    modeTag: '60 FPS Arena',
    badgeText: 'Multiplayer • 2–6 Players',
    accentClass: 'from-indigo-500 to-fuchsia-600',
    iconBg: 'bg-gradient-to-br from-indigo-500 via-purple-600 to-fuchsia-600',
    iconName: 'zap',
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
    tagline: 'Classic 7×6 gravity disc duel with animated winning 4-line',
    minPlayers: 2,
    maxPlayers: 2,
    modeTag: 'Quick Play',
    badgeText: 'Multiplayer • 2 Players',
    accentClass: 'from-red-500 to-yellow-500',
    iconBg: 'bg-gradient-to-br from-red-500 via-amber-500 to-yellow-500',
    iconName: 'circle-dot',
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
    tagline: 'Claim edges, capture squares & earn chained bonus turns',
    minPlayers: 2,
    maxPlayers: 4,
    modeTag: 'Quick Play',
    badgeText: 'Multiplayer • 2–4 Players',
    accentClass: 'from-emerald-500 to-teal-600',
    iconBg: 'bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-700',
    iconName: 'grid-3x3',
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
    tagline: 'Secret 5-ship fleet setup & tactical 8×8 naval salvo duel',
    minPlayers: 2,
    maxPlayers: 2,
    modeTag: 'Quick Play',
    badgeText: 'Multiplayer • 2 Players',
    accentClass: 'from-sky-500 to-slate-700',
    iconBg: 'bg-gradient-to-br from-sky-500 via-blue-700 to-slate-800',
    iconName: 'anchor',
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
    tagline: 'Red vs Blue 5×5 team word clues, Spymaster view & Assassin card',
    minPlayers: 2,
    maxPlayers: 8,
    modeTag: 'Quick Play',
    badgeText: 'Multiplayer • 2–8 Players',
    accentClass: 'from-blue-600 to-rose-600',
    iconBg: 'bg-gradient-to-br from-blue-600 via-violet-600 to-rose-600',
    iconName: 'eye',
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
    tagline: 'Simultaneous 5-letter deduction race on one shared mystery word',
    minPlayers: 2,
    maxPlayers: 8,
    modeTag: 'Quick Play',
    badgeText: 'Multiplayer • 2–8 Players',
    accentClass: 'from-emerald-500 to-lime-600',
    iconBg: 'bg-gradient-to-br from-lime-500 via-emerald-500 to-green-700',
    iconName: 'spell-check',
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
    tagline: 'Live head-to-head WPM sprint linked to Typing Studio engine',
    minPlayers: 2,
    maxPlayers: 6,
    modeTag: 'Quick Play',
    badgeText: 'Multiplayer • 2–6 Players',
    accentClass: 'from-teal-500 to-cyan-600',
    iconBg: 'bg-gradient-to-br from-teal-400 via-cyan-500 to-blue-700',
    iconName: 'gauge',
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

export function getSinglePlayerMeta(id: SinglePlayerGameId): SinglePlayerGameMeta {
  return SINGLE_PLAYER_GAMES.find((g) => g.id === id) || SINGLE_PLAYER_GAMES[0];
}
