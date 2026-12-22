'use client';
import { useState, useEffect, useCallback } from 'react';
import { RotateCcw, Trophy, Cpu, Users, Crown } from 'lucide-react';

type PieceColor = 'w' | 'b';
type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
interface Piece {
  color: PieceColor;
  type: PieceType;
}
type Board = (Piece | null)[][];

interface Move {
  from: [number, number];
  to: [number, number];
  promotion?: PieceType;
  isCastle?: 'K' | 'Q';
  isEnPassant?: boolean;
}

const STATS_KEY = 'pritam_os_chess_stats';

const UNICODE_PIECES: Record<string, string> = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

const PIECE_VALUES: Record<PieceType, number> = {
  P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000,
};

function createInitialBoard(): Board {
  const backRank: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const board: Board = Array(8).fill(null).map(() => Array(8).fill(null));
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRank[c] };
    board[1][c] = { color: 'b', type: 'P' };
    board[6][c] = { color: 'w', type: 'P' };
    board[7][c] = { color: 'w', type: backRank[c] };
  }
  return board;
}

function cloneBoard(b: Board): Board {
  return b.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

const inBounds = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

function isSquareAttacked(board: Board, r: number, c: number, byColor: PieceColor): boolean {
  // Pawns
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir;
    const pc = c + dc;
    if (inBounds(pr, pc) && board[pr][pc]?.color === byColor && board[pr][pc]?.type === 'P') return true;
  }
  // Knights
  const knightDeltas = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of knightDeltas) {
    const nr = r + dr, nc = c + dc;
    if (inBounds(nr, nc) && board[nr][nc]?.color === byColor && board[nr][nc]?.type === 'N') return true;
  }
  // Kings
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = r + dr, kc = c + dc;
      if (inBounds(kr, kc) && board[kr][kc]?.color === byColor && board[kr][kc]?.type === 'K') return true;
    }
  }
  // Rook / Queen straight lines
  const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of ortho) {
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'R' || p.type === 'Q')) return true;
        break;
      }
      nr += dr; nc += dc;
    }
  }
  // Bishop / Queen diagonals
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'B' || p.type === 'Q')) return true;
        break;
      }
      nr += dr; nc += dc;
    }
  }
  return false;
}

function findKing(board: Board, color: PieceColor): [number, number] | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color === color && board[r][c]?.type === 'K') return [r, c];
    }
  }
  return null;
}

function isInCheck(board: Board, color: PieceColor): boolean {
  const kingPos = findKing(board, color);
  if (!kingPos) return false;
  return isSquareAttacked(board, kingPos[0], kingPos[1], color === 'w' ? 'b' : 'w');
}

interface CastlingRights {
  wK: boolean; wQ: boolean; bK: boolean; bQ: boolean;
}

function applyMove(board: Board, move: Move): Board {
  const next = cloneBoard(board);
  const piece = next[move.from[0]][move.from[1]];
  if (!piece) return next;
  next[move.from[0]][move.from[1]] = null;
  if (move.isEnPassant) {
    next[move.from[0]][move.to[1]] = null;
  }
  if (move.isCastle) {
    const row = move.from[0];
    if (move.isCastle === 'K') {
      next[row][5] = next[row][7];
      next[row][7] = null;
    } else {
      next[row][3] = next[row][0];
      next[row][0] = null;
    }
  }
  next[move.to[0]][move.to[1]] = move.promotion ? { color: piece.color, type: move.promotion } : piece;
  return next;
}

function getPseudoMoves(
  board: Board,
  r: number,
  c: number,
  castling: CastlingRights,
  enPassantTarget: [number, number] | null
): Move[] {
  const p = board[r][c];
  if (!p) return [];
  const moves: Move[] = [];
  const enemy: PieceColor = p.color === 'w' ? 'b' : 'w';

  if (p.type === 'P') {
    const dir = p.color === 'w' ? -1 : 1;
    const startRow = p.color === 'w' ? 6 : 1;
    const promoRow = p.color === 'w' ? 0 : 7;

    if (inBounds(r + dir, c) && !board[r + dir][c]) {
      moves.push({ from: [r, c], to: [r + dir, c], promotion: r + dir === promoRow ? 'Q' : undefined });
      if (r === startRow && !board[r + 2 * dir][c]) {
        moves.push({ from: [r, c], to: [r + 2 * dir, c] });
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir, nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      if (board[nr][nc]?.color === enemy) {
        moves.push({ from: [r, c], to: [nr, nc], promotion: nr === promoRow ? 'Q' : undefined });
      } else if (enPassantTarget && enPassantTarget[0] === nr && enPassantTarget[1] === nc) {
        moves.push({ from: [r, c], to: [nr, nc], isEnPassant: true });
      }
    }
  } else if (p.type === 'N') {
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc]?.color !== p.color) moves.push({ from: [r, c], to: [nr, nc] });
    }
  } else if (p.type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (inBounds(nr, nc) && board[nr][nc]?.color !== p.color) moves.push({ from: [r, c], to: [nr, nc] });
      }
    }
    // Castling
    if (!isInCheck(board, p.color)) {
      if (p.color === 'w' && r === 7 && c === 4) {
        if (castling.wK && !board[7][5] && !board[7][6] && !isSquareAttacked(board, 7, 5, 'b') && !isSquareAttacked(board, 7, 6, 'b')) {
          moves.push({ from: [7, 4], to: [7, 6], isCastle: 'K' });
        }
        if (castling.wQ && !board[7][3] && !board[7][2] && !board[7][1] && !isSquareAttacked(board, 7, 3, 'b') && !isSquareAttacked(board, 7, 2, 'b')) {
          moves.push({ from: [7, 4], to: [7, 2], isCastle: 'Q' });
        }
      } else if (p.color === 'b' && r === 0 && c === 4) {
        if (castling.bK && !board[0][5] && !board[0][6] && !isSquareAttacked(board, 0, 5, 'w') && !isSquareAttacked(board, 0, 6, 'w')) {
          moves.push({ from: [0, 4], to: [0, 6], isCastle: 'K' });
        }
        if (castling.bQ && !board[0][3] && !board[0][2] && !board[0][1] && !isSquareAttacked(board, 0, 3, 'w') && !isSquareAttacked(board, 0, 2, 'w')) {
          moves.push({ from: [0, 4], to: [0, 2], isCastle: 'Q' });
        }
      }
    }
  } else {
    const dirs =
      p.type === 'R' ? [[-1, 0], [1, 0], [0, -1], [0, 1]] :
      p.type === 'B' ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] :
      [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, dc] of dirs) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) {
          moves.push({ from: [r, c], to: [nr, nc] });
        } else {
          if (target.color !== p.color) moves.push({ from: [r, c], to: [nr, nc] });
          break;
        }
        nr += dr; nc += dc;
      }
    }
  }
  return moves;
}

function getAllLegalMoves(
  board: Board,
  color: PieceColor,
  castling: CastlingRights,
  enPassantTarget: [number, number] | null
): Move[] {
  const legal: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color === color) {
        const pseudo = getPseudoMoves(board, r, c, castling, enPassantTarget);
        for (const m of pseudo) {
          const next = applyMove(board, m);
          if (!isInCheck(next, color)) legal.push(m);
        }
      }
    }
  }
  return legal;
}

function evaluateBoard(board: Board): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const centerBonus = (3.5 - Math.abs(3.5 - r)) * 4 + (3.5 - Math.abs(3.5 - c)) * 4;
      const val = PIECE_VALUES[p.type] + (p.type !== 'K' ? centerBonus : 0);
      score += p.color === 'b' ? val : -val;
    }
  }
  return score;
}

function chooseBestAIMove(
  board: Board,
  castling: CastlingRights,
  enPassantTarget: [number, number] | null
): Move | null {
  const moves = getAllLegalMoves(board, 'b', castling, enPassantTarget);
  if (moves.length === 0) return null;

  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const m of moves) {
    const afterAI = applyMove(board, m);
    const playerResponses = getAllLegalMoves(afterAI, 'w', castling, null);
    let worstReply = Infinity;
    if (playerResponses.length === 0) {
      worstReply = isInCheck(afterAI, 'w') ? 100000 : 0;
    } else {
      for (const reply of playerResponses) {
        const afterReply = applyMove(afterAI, reply);
        const s = evaluateBoard(afterReply);
        if (s < worstReply) worstReply = s;
      }
    }
    const jitter = Math.random() * 6;
    if (worstReply + jitter > bestScore) {
      bestScore = worstReply + jitter;
      bestMove = m;
    }
  }
  return bestMove;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export default function ChessGame() {
  const [board, setBoard] = useState<Board>(createInitialBoard);
  const [turn, setTurn] = useState<PieceColor>('w');
  const [mode, setMode] = useState<'ai' | '2p'>('ai');
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [castling, setCastling] = useState<CastlingRights>({ wK: true, wQ: true, bK: true, bQ: true });
  const [enPassant, setEnPassant] = useState<[number, number] | null>(null);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [capturedW, setCapturedW] = useState<Piece[]>([]);
  const [capturedB, setCapturedB] = useState<Piece[]>([]);
  const [status, setStatus] = useState<string>('White to move');
  const [gameEnded, setGameEnded] = useState(false);
  const [stats, setStats] = useState({ wins: 0, draws: 0, losses: 0 });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STATS_KEY);
      if (saved) setStats(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, []);

  const recordResult = useCallback((outcome: 'win' | 'draw' | 'loss') => {
    setStats((prev) => {
      const next = {
        wins: prev.wins + (outcome === 'win' ? 1 : 0),
        draws: prev.draws + (outcome === 'draw' ? 1 : 0),
        losses: prev.losses + (outcome === 'loss' ? 1 : 0),
      };
      localStorage.setItem(STATS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const resetGame = useCallback(() => {
    setBoard(createInitialBoard());
    setTurn('w');
    setSelected(null);
    setCastling({ wK: true, wQ: true, bK: true, bQ: true });
    setEnPassant(null);
    setMoveHistory([]);
    setCapturedW([]);
    setCapturedB([]);
    setStatus('White to move');
    setGameEnded(false);
  }, []);

  const executeMove = useCallback(
    (move: Move, currentBoard: Board, currentCastling: CastlingRights, currentTurn: PieceColor) => {
      const movingPiece = currentBoard[move.from[0]][move.from[1]];
      if (!movingPiece) return;

      const captured = move.isEnPassant
        ? currentBoard[move.from[0]][move.to[1]]
        : currentBoard[move.to[0]][move.to[1]];

      if (captured) {
        if (captured.color === 'w') setCapturedW((p) => [...p, captured]);
        else setCapturedB((p) => [...p, captured]);
      }

      const nextBoard = applyMove(currentBoard, move);
      const nextCastling = { ...currentCastling };
      if (movingPiece.type === 'K') {
        if (movingPiece.color === 'w') { nextCastling.wK = false; nextCastling.wQ = false; }
        else { nextCastling.bK = false; nextCastling.bQ = false; }
      }
      if (movingPiece.type === 'R') {
        if (move.from[0] === 7 && move.from[1] === 0) nextCastling.wQ = false;
        if (move.from[0] === 7 && move.from[1] === 7) nextCastling.wK = false;
        if (move.from[0] === 0 && move.from[1] === 0) nextCastling.bQ = false;
        if (move.from[0] === 0 && move.from[1] === 7) nextCastling.bK = false;
      }

      let nextEP: [number, number] | null = null;
      if (movingPiece.type === 'P' && Math.abs(move.to[0] - move.from[0]) === 2) {
        nextEP = [(move.from[0] + move.to[0]) / 2, move.from[1]];
      }

      const notation = `${movingPiece.type === 'P' ? '' : movingPiece.type}${FILES[move.from[1]]}${8 - move.from[0]}→${FILES[move.to[1]]}${8 - move.to[0]}${move.promotion ? '=Q' : ''}`;
      setMoveHistory((prev) => [...prev, notation]);

      const nextTurn: PieceColor = currentTurn === 'w' ? 'b' : 'w';
      setBoard(nextBoard);
      setCastling(nextCastling);
      setEnPassant(nextEP);
      setSelected(null);
      setTurn(nextTurn);

      const oppMoves = getAllLegalMoves(nextBoard, nextTurn, nextCastling, nextEP);
      const inCheck = isInCheck(nextBoard, nextTurn);

      if (oppMoves.length === 0) {
        setGameEnded(true);
        if (inCheck) {
          const winner = currentTurn === 'w' ? 'White' : 'Black';
          setStatus(`Checkmate! ${winner} wins.`);
          if (mode === 'ai') recordResult(currentTurn === 'w' ? 'win' : 'loss');
        } else {
          setStatus('Stalemate — Draw.');
          if (mode === 'ai') recordResult('draw');
        }
      } else {
        setStatus(`${nextTurn === 'w' ? 'White' : 'Black'} to move${inCheck ? ' (Check!)' : ''}`);
      }
    },
    [mode, recordResult]
  );

  // Trigger AI move on Black's turn
  useEffect(() => {
    if (mode === 'ai' && turn === 'b' && !gameEnded) {
      const timer = setTimeout(() => {
        const aiMove = chooseBestAIMove(board, castling, enPassant);
        if (aiMove) executeMove(aiMove, board, castling, 'b');
      }, 320);
      return () => clearTimeout(timer);
    }
  }, [mode, turn, gameEnded, board, castling, enPassant, executeMove]);

  const legalMovesForSelected = selected
    ? getAllLegalMoves(board, turn, castling, enPassant).filter(
        (m) => m.from[0] === selected[0] && m.from[1] === selected[1]
      )
    : [];

  const handleSquareClick = (r: number, c: number) => {
    if (gameEnded) return;
    if (mode === 'ai' && turn === 'b') return;

    if (selected) {
      const matched = legalMovesForSelected.find((m) => m.to[0] === r && m.to[1] === c);
      if (matched) {
        executeMove(matched, board, castling, turn);
        return;
      }
    }

    const clicked = board[r][c];
    if (clicked && clicked.color === turn) {
      setSelected([r, c]);
    } else {
      setSelected(null);
    }
  };

  return (
    <div className="w-full h-full flex flex-col md:flex-row bg-[#141416] text-zinc-100 p-4 gap-4 overflow-hidden select-none">
      {/* Board Area */}
      <div className="flex-1 flex flex-col items-center justify-center min-h-0">
        <div className="w-full max-w-[440px] flex items-center justify-between mb-2 px-1">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Crown size={15} className="text-amber-400" />
            <span className={status.includes('Check') ? 'text-amber-400' : 'text-zinc-200'}>{status}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => { setMode('ai'); resetGame(); }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 ${mode === 'ai' ? 'bg-amber-600 text-white' : 'bg-white/5 text-zinc-400 hover:text-white'}`}
            >
              <Cpu size={12} /> vs AI
            </button>
            <button
              onClick={() => { setMode('2p'); resetGame(); }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 ${mode === '2p' ? 'bg-amber-600 text-white' : 'bg-white/5 text-zinc-400 hover:text-white'}`}
            >
              <Users size={12} /> 2P
            </button>
          </div>
        </div>

        <div className="grid grid-cols-8 w-full max-w-[440px] aspect-square rounded-xl overflow-hidden border-2 border-zinc-700 shadow-2xl">
          {board.map((row, r) =>
            row.map((piece, c) => {
              const isDark = (r + c) % 2 === 1;
              const isSelected = selected?.[0] === r && selected?.[1] === c;
              const isTarget = legalMovesForSelected.some((m) => m.to[0] === r && m.to[1] === c);
              return (
                <button
                  key={`${r}-${c}`}
                  onClick={() => handleSquareClick(r, c)}
                  className={`relative flex items-center justify-center text-2xl sm:text-3xl transition-colors ${
                    isSelected
                      ? 'bg-amber-500/60'
                      : isDark
                      ? 'bg-[#4b6043]'
                      : 'bg-[#d8d9c8]'
                  }`}
                >
                  {isTarget && (
                    <span
                      className={`absolute rounded-full pointer-events-none ${
                        piece
                          ? 'inset-1 border-2 border-amber-400/90'
                          : 'w-3 h-3 bg-black/30'
                      }`}
                    />
                  )}
                  {piece && (
                    <span
                      className={`leading-none drop-shadow ${
                        piece.color === 'w' ? 'text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.8)]' : 'text-zinc-900'
                      }`}
                    >
                      {UNICODE_PIECES[`${piece.color}${piece.type}`]}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Side Telemetry */}
      <div className="w-full md:w-56 bg-[#1b1b1f] border border-white/10 rounded-xl p-3.5 flex flex-col gap-3 shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold flex items-center gap-1.5">
            <Trophy size={13} className="text-amber-400" /> Record (vs AI)
          </span>
          <button
            onClick={resetGame}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-zinc-300 transition-colors"
            title="New Game"
          >
            <RotateCcw size={13} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg py-1.5">
            <div className="text-sm font-bold text-emerald-400">{stats.wins}</div>
            <div className="text-[9px] text-zinc-400 uppercase">Wins</div>
          </div>
          <div className="bg-zinc-500/10 border border-zinc-500/20 rounded-lg py-1.5">
            <div className="text-sm font-bold text-zinc-300">{stats.draws}</div>
            <div className="text-[9px] text-zinc-400 uppercase">Draws</div>
          </div>
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg py-1.5">
            <div className="text-sm font-bold text-red-400">{stats.losses}</div>
            <div className="text-[9px] text-zinc-400 uppercase">Loss</div>
          </div>
        </div>

        <div className="text-[11px] space-y-1">
          <div className="text-zinc-400 text-[10px] uppercase">Captured</div>
          <div className="min-h-5 text-sm tracking-wide text-white">
            {capturedB.map((p, i) => <span key={i}>{UNICODE_PIECES[`b${p.type}`]}</span>)}
          </div>
          <div className="min-h-5 text-sm tracking-wide text-zinc-400">
            {capturedW.map((p, i) => <span key={i}>{UNICODE_PIECES[`w${p.type}`]}</span>)}
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col">
          <div className="text-zinc-400 text-[10px] uppercase mb-1">Moves</div>
          <div className="flex-1 overflow-y-auto bg-black/30 rounded-lg p-2 font-mono text-[11px] space-y-0.5 mac-scrollbar">
            {moveHistory.length === 0 ? (
              <div className="text-zinc-600">No moves yet</div>
            ) : (
              moveHistory.map((m, i) => (
                <div key={i} className="text-zinc-300">
                  <span className="text-zinc-500 mr-1.5">{i + 1}.</span>{m}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
