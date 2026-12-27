'use client';

const GAME_STATS_KEY = 'pritam_os_game_stats_v1';

export interface GameStats {
  gamesPlayed: number;
  totalWins: number;
  typingBestWpm: number;
  typingBestAccuracy: number;
  chess: { wins: number; losses: number; draws: number };
  minesweeper: {
    wins: number;
    easyBestSec: number | null;
    mediumBestSec: number | null;
    hardBestSec: number | null;
  };
  driftRacing: { wins: number; bestLapMs: number | null };
  battleground: { wins: number; eliminations: number };
  tron: { wins: number };
  tetrisBestScore: number;
  snakeBestScore: number;
  score2048Best: number;
}

export interface GameBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export const DEFAULT_GAME_STATS: GameStats = {
  gamesPlayed: 0,
  totalWins: 0,
  typingBestWpm: 0,
  typingBestAccuracy: 0,
  chess: { wins: 0, losses: 0, draws: 0 },
  minesweeper: { wins: 0, easyBestSec: null, mediumBestSec: null, hardBestSec: null },
  driftRacing: { wins: 0, bestLapMs: null },
  battleground: { wins: 0, eliminations: 0 },
  tron: { wins: 0 },
  tetrisBestScore: 0,
  snakeBestScore: 0,
  score2048Best: 0,
};

function mergeWithLegacyLocalStorage(base: GameStats): GameStats {
  if (typeof window === 'undefined') return base;
  try {
    const legacyChess = localStorage.getItem('pritam_os_chess_stats');
    if (legacyChess) {
      const c = JSON.parse(legacyChess) as { wins?: number; losses?: number; draws?: number };
      base.chess = {
        wins: Math.max(base.chess.wins, c.wins || 0),
        losses: Math.max(base.chess.losses, c.losses || 0),
        draws: Math.max(base.chess.draws, c.draws || 0),
      };
    }
    const bestTyping = Number(localStorage.getItem('pritam_os_typing_studio_best') || '0');
    if (bestTyping > base.typingBestWpm) base.typingBestWpm = bestTyping;

    const bestTetris = Number(localStorage.getItem('pritam_os_tetris_best') || '0');
    if (bestTetris > base.tetrisBestScore) base.tetrisBestScore = bestTetris;

    const bestSnake = Number(localStorage.getItem('pritam_os_snake_highscore') || '0');
    if (bestSnake > base.snakeBestScore) base.snakeBestScore = bestSnake;

    const best2048 = Number(localStorage.getItem('pritam_os_2048_best') || '0');
    if (best2048 > base.score2048Best) base.score2048Best = best2048;

    const mineWins = Number(localStorage.getItem('pritam_os_minesweeper_wins') || '0');
    if (mineWins > base.minesweeper.wins) base.minesweeper.wins = mineWins;

    const mineEasy = Number(localStorage.getItem('pritam_os_minesweeper_best_Easy') || '0');
    if (mineEasy > 0 && (base.minesweeper.easyBestSec === null || mineEasy < base.minesweeper.easyBestSec)) {
      base.minesweeper.easyBestSec = mineEasy;
    }
    const mineMed = Number(localStorage.getItem('pritam_os_minesweeper_best_Medium') || '0');
    if (mineMed > 0 && (base.minesweeper.mediumBestSec === null || mineMed < base.minesweeper.mediumBestSec)) {
      base.minesweeper.mediumBestSec = mineMed;
    }
    const mineHard = Number(localStorage.getItem('pritam_os_minesweeper_best_Hard') || '0');
    if (mineHard > 0 && (base.minesweeper.hardBestSec === null || mineHard < base.minesweeper.hardBestSec)) {
      base.minesweeper.hardBestSec = mineHard;
    }
  } catch {
    /* ignore */
  }
  return base;
}

export function getGameStats(): GameStats {
  if (typeof window === 'undefined') return { ...DEFAULT_GAME_STATS };
  try {
    const raw = localStorage.getItem(GAME_STATS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<GameStats>) : {};
    const merged: GameStats = {
      ...DEFAULT_GAME_STATS,
      ...parsed,
      chess: { ...DEFAULT_GAME_STATS.chess, ...(parsed.chess || {}) },
      minesweeper: { ...DEFAULT_GAME_STATS.minesweeper, ...(parsed.minesweeper || {}) },
      driftRacing: { ...DEFAULT_GAME_STATS.driftRacing, ...(parsed.driftRacing || {}) },
      battleground: { ...DEFAULT_GAME_STATS.battleground, ...(parsed.battleground || {}) },
      tron: { ...DEFAULT_GAME_STATS.tron, ...(parsed.tron || {}) },
    };
    return mergeWithLegacyLocalStorage(merged);
  } catch {
    return { ...DEFAULT_GAME_STATS };
  }
}

function saveStats(next: GameStats): GameStats {
  if (typeof window === 'undefined') return next;
  try {
    localStorage.setItem(GAME_STATS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('game-stats-updated'));
  } catch {
    /* ignore */
  }
  return next;
}

function mutateStats(fn: (curr: GameStats) => void): GameStats {
  const curr = getGameStats();
  fn(curr);
  return saveStats(curr);
}

export function recordGamePlayed() {
  return mutateStats((s) => {
    s.gamesPlayed += 1;
  });
}

export function recordWin() {
  return mutateStats((s) => {
    s.totalWins += 1;
  });
}

export function recordTypingStat(wpm: number, accuracy: number) {
  return mutateStats((s) => {
    s.gamesPlayed += 1;
    if (wpm > s.typingBestWpm) s.typingBestWpm = wpm;
    if (accuracy > s.typingBestAccuracy) s.typingBestAccuracy = accuracy;
  });
}

export function recordChessStat(outcome: 'win' | 'loss' | 'draw') {
  return mutateStats((s) => {
    s.gamesPlayed += 1;
    if (outcome === 'win') {
      s.chess.wins += 1;
      s.totalWins += 1;
    } else if (outcome === 'loss') {
      s.chess.losses += 1;
    } else {
      s.chess.draws += 1;
    }
  });
}

export function recordMinesweeperWin(difficulty: 'Easy' | 'Medium' | 'Hard', seconds: number) {
  return mutateStats((s) => {
    s.gamesPlayed += 1;
    s.minesweeper.wins += 1;
    s.totalWins += 1;
    if (difficulty === 'Easy' && (s.minesweeper.easyBestSec === null || seconds < s.minesweeper.easyBestSec)) {
      s.minesweeper.easyBestSec = seconds;
    } else if (difficulty === 'Medium' && (s.minesweeper.mediumBestSec === null || seconds < s.minesweeper.mediumBestSec)) {
      s.minesweeper.mediumBestSec = seconds;
    } else if (difficulty === 'Hard' && (s.minesweeper.hardBestSec === null || seconds < s.minesweeper.hardBestSec)) {
      s.minesweeper.hardBestSec = seconds;
    }
  });
}

export function recordDriftRacingStat(won: boolean, bestLapMs?: number | null) {
  return mutateStats((s) => {
    s.gamesPlayed += 1;
    if (won) {
      s.driftRacing.wins += 1;
      s.totalWins += 1;
    }
    if (bestLapMs && bestLapMs > 500 && (s.driftRacing.bestLapMs === null || bestLapMs < s.driftRacing.bestLapMs)) {
      s.driftRacing.bestLapMs = bestLapMs;
    }
  });
}

export function recordBattlegroundStat(won: boolean, kills: number) {
  return mutateStats((s) => {
    s.gamesPlayed += 1;
    s.battleground.eliminations += Math.max(0, kills);
    if (won) {
      s.battleground.wins += 1;
      s.totalWins += 1;
    }
  });
}

export function recordTronWin() {
  return mutateStats((s) => {
    s.gamesPlayed += 1;
    s.tron.wins += 1;
    s.totalWins += 1;
  });
}

export function recordHighScoreStat(game: 'tetris' | 'snake' | '2048', score: number) {
  return mutateStats((s) => {
    s.gamesPlayed += 1;
    if (game === 'tetris' && score > s.tetrisBestScore) s.tetrisBestScore = score;
    else if (game === 'snake' && score > s.snakeBestScore) s.snakeBestScore = score;
    else if (game === '2048' && score > s.score2048Best) s.score2048Best = score;
  });
}

export function resetGameStats(): GameStats {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(GAME_STATS_KEY);
      localStorage.removeItem('pritam_os_chess_stats');
      localStorage.removeItem('pritam_os_tetris_best');
      localStorage.removeItem('pritam_os_snake_highscore');
      localStorage.removeItem('pritam_os_2048_best');
      localStorage.removeItem('pritam_os_typing_studio_best');
      localStorage.removeItem('pritam_os_minesweeper_wins');
      localStorage.removeItem('pritam_os_minesweeper_best_Easy');
      localStorage.removeItem('pritam_os_minesweeper_best_Medium');
      localStorage.removeItem('pritam_os_minesweeper_best_Hard');
      localStorage.removeItem('pritam_os_minesweeper_best');
    } catch {
      /* ignore */
    }
  }
  return saveStats({ ...DEFAULT_GAME_STATS });
}

export function getUnlockedBadges(stats: GameStats): GameBadge[] {
  const aggregateWins =
    stats.totalWins +
    stats.chess.wins +
    stats.minesweeper.wins +
    stats.driftRacing.wins +
    stats.battleground.wins +
    stats.tron.wins;

  return [
    {
      id: 'first-win',
      title: 'First Win',
      description: 'Win your first match or board clear',
      unlocked: aggregateWins >= 1,
    },
    {
      id: 'speed-demon',
      title: 'Speed Demon',
      description: 'Hit 60+ WPM in Typing Studio or Type Racer',
      unlocked: stats.typingBestWpm >= 60,
    },
    {
      id: 'mine-sweeper',
      title: 'Mine Sweeper',
      description: 'Clear a CyberSweeper board',
      unlocked: stats.minesweeper.wins >= 1,
    },
    {
      id: 'grandmaster',
      title: 'Grandmaster',
      description: 'Defeat the Chess AI',
      unlocked: stats.chess.wins >= 1,
    },
    {
      id: 'arena-champ',
      title: 'Arena Champion',
      description: 'Win in Battleground or Light-Cycle',
      unlocked: stats.battleground.wins >= 1 || stats.tron.wins >= 1,
    },
    {
      id: 'drift-king',
      title: 'Apex Drifter',
      description: 'Finish 1st in Top-Down Drift Racing',
      unlocked: stats.driftRacing.wins >= 1,
    },
    {
      id: 'arcade-regular',
      title: 'Arcade Regular',
      description: 'Complete 10+ game sessions',
      unlocked: stats.gamesPlayed >= 10,
    },
  ];
}
