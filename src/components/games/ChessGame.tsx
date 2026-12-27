'use client';
import { useState, useEffect, useCallback } from 'react';
import { RotateCcw, Trophy, Cpu, Users, Crown, ArrowUpDown, Undo2 } from 'lucide-react';
import HowToPlayModal, { HowToPlayButton } from './HowToPlayModal';
import { playSfx } from '@/lib/soundEffects';
import { recordChessStat } from '@/lib/gameStats';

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

interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

interface ChessSnapshot {
  board: Board;
  turn: PieceColor;
  castling: CastlingRights;
  enPassant: [number, number] | null;
  moveHistory: string[];
  capturedW: Piece[];
  capturedB: Piece[];
  status: string;
}

const STATS_KEY = 'pritam_os_chess_stats';

const UNICODE_PIECES: Record<string, string> = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

const PIECE_VALUES: Record<PieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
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
  const pawnRow = r + (byColor === 'w' ? 1 : -1);
  for (const dc of [-1, 1]) {
    const pc = c + dc;
    if (inBounds(pawnRow, pc) && board[pawnRow][pc]?.color === byColor && board[pawnRow][pc]?.type === 'P') {
      return true;
    }
  }
  const knightDeltas = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of knightDeltas) {
    const nr = r + dr, nc = c + dc;
    if (inBounds(nr, nc) && board[nr][nc]?.color === byColor && board[nr][nc]?.type === 'N') return true;
  }
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = r + dr, kc = c + dc;
      if (inBounds(kr, kc) && board[kr][kc]?.color === byColor && board[kr][kc]?.type === 'K') return true;
    }
  }
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'R' || p.type === 'Q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'B' || p.type === 'Q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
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

function isInsufficientMaterial(board: Board): boolean {
  const pieces: { color: PieceColor; type: PieceType; squareColor: number }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type !== 'K') {
        pieces.push({ color: p.color, type: p.type, squareColor: (r + c) % 2 });
      }
    }
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].type === 'B' || pieces[0].type === 'N')) return true;
  if (
    pieces.length === 2 &&
    pieces[0].type === 'B' &&
    pieces[1].type === 'B' &&
    pieces[0].color !== pieces[1].color &&
    pieces[0].squareColor === pieces[1].squareColor
  ) {
    return true;
  }
  return false;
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

function computeNextStateMeta(
  board: Board,
  move: Move,
  castling: CastlingRights
): { castling: CastlingRights; enPassant: [number, number] | null } {
  const movingPiece = board[move.from[0]][move.from[1]];
  const nextCastling = { ...castling };

  if (movingPiece?.type === 'K') {
    if (movingPiece.color === 'w') {
      nextCastling.wK = false;
      nextCastling.wQ = false;
    } else {
      nextCastling.bK = false;
      nextCastling.bQ = false;
    }
  }
  if (movingPiece?.type === 'R') {
    if (move.from[0] === 7 && move.from[1] === 0) nextCastling.wQ = false;
    if (move.from[0] === 7 && move.from[1] === 7) nextCastling.wK = false;
    if (move.from[0] === 0 && move.from[1] === 0) nextCastling.bQ = false;
    if (move.from[0] === 0 && move.from[1] === 7) nextCastling.bK = false;
  }
  // If a rook in its starting corner is captured, revoke that side's castling right
  if (move.to[0] === 7 && move.to[1] === 0) nextCastling.wQ = false;
  if (move.to[0] === 7 && move.to[1] === 7) nextCastling.wK = false;
  if (move.to[0] === 0 && move.to[1] === 0) nextCastling.bQ = false;
  if (move.to[0] === 0 && move.to[1] === 7) nextCastling.bK = false;

  let nextEP: [number, number] | null = null;
  if (movingPiece?.type === 'P' && Math.abs(move.to[0] - move.from[0]) === 2) {
    nextEP = [(move.from[0] + move.to[0]) / 2, move.from[1]];
  }
  return { castling: nextCastling, enPassant: nextEP };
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
      } else if (
        enPassantTarget &&
        enPassantTarget[0] === nr &&
        enPassantTarget[1] === nc &&
        board[r][nc]?.color === enemy &&
        board[r][nc]?.type === 'P'
      ) {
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
    if (!isInCheck(board, p.color)) {
      if (p.color === 'w' && r === 7 && c === 4) {
        if (
          castling.wK &&
          board[7][7]?.color === 'w' &&
          board[7][7]?.type === 'R' &&
          !board[7][5] &&
          !board[7][6] &&
          !isSquareAttacked(board, 7, 5, 'b') &&
          !isSquareAttacked(board, 7, 6, 'b')
        ) {
          moves.push({ from: [7, 4], to: [7, 6], isCastle: 'K' });
        }
        if (
          castling.wQ &&
          board[7][0]?.color === 'w' &&
          board[7][0]?.type === 'R' &&
          !board[7][3] &&
          !board[7][2] &&
          !board[7][1] &&
          !isSquareAttacked(board, 7, 3, 'b') &&
          !isSquareAttacked(board, 7, 2, 'b')
        ) {
          moves.push({ from: [7, 4], to: [7, 2], isCastle: 'Q' });
        }
      } else if (p.color === 'b' && r === 0 && c === 4) {
        if (
          castling.bK &&
          board[0][7]?.color === 'b' &&
          board[0][7]?.type === 'R' &&
          !board[0][5] &&
          !board[0][6] &&
          !isSquareAttacked(board, 0, 5, 'w') &&
          !isSquareAttacked(board, 0, 6, 'w')
        ) {
          moves.push({ from: [0, 4], to: [0, 6], isCastle: 'K' });
        }
        if (
          castling.bQ &&
          board[0][0]?.color === 'b' &&
          board[0][0]?.type === 'R' &&
          !board[0][3] &&
          !board[0][2] &&
          !board[0][1] &&
          !isSquareAttacked(board, 0, 3, 'w') &&
          !isSquareAttacked(board, 0, 2, 'w')
        ) {
          moves.push({ from: [0, 4], to: [0, 2], isCastle: 'Q' });
        }
      }
    }
  } else {
    const dirs =
      p.type === 'R'
        ? [[-1, 0], [1, 0], [0, -1], [0, 1]]
        : p.type === 'B'
        ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
        : [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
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
        nr += dr;
        nc += dc;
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
    const meta = computeNextStateMeta(board, m, castling);
    const playerResponses = getAllLegalMoves(afterAI, 'w', meta.castling, meta.enPassant);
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
    const checkBonus = isInCheck(afterAI, 'w') ? 15 : 0;
    const jitter = Math.random() * 4;
    if (worstReply + checkBonus + jitter > bestScore) {
      bestScore = worstReply + checkBonus + jitter;
      bestMove = m;
    }
  }
  return bestMove;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

const CHESS_HOW_TO = [
  {
    heading: 'Goal & Modes',
    items: [
      'Checkmate the opponent’s King so it is under attack with no legal escape.',
      'Play against the AI opponent (Black) or switch to Local 2-Player mode anytime.',
    ],
  },
  {
    heading: 'Controls & Special Rules',
    items: [
      'Tap or click one of your pieces to highlight all legal destination squares, then tap a highlighted square to move.',
      'Full official rules supported: Castling (kingside & queenside), En Passant pawn captures, and interactive Pawn Promotion (Queen, Rook, Bishop, Knight).',
      'Use Undo to step back a turn, or Flip Board when playing 2-Player pass-and-play.',
    ],
  },
];

export default function ChessGame() {
  const [board, setBoard] = useState<Board>(createInitialBoard);
  const [turn, setTurn] = useState<PieceColor>('w');
  const [mode, setMode] = useState<'ai' | '2p'>('ai');
  const [flipped, setFlipped] = useState(false);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [lastMove, setLastMove] = useState<{ from: [number, number]; to: [number, number] } | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<Move | null>(null);
  const [castling, setCastling] = useState<CastlingRights>({ wK: true, wQ: true, bK: true, bQ: true });
  const [enPassant, setEnPassant] = useState<[number, number] | null>(null);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [capturedW, setCapturedW] = useState<Piece[]>([]);
  const [capturedB, setCapturedB] = useState<Piece[]>([]);
  const [status, setStatus] = useState<string>('White to move');
  const [gameEnded, setGameEnded] = useState(false);
  const [undoStack, setUndoStack] = useState<ChessSnapshot[]>([]);
  const [stats, setStats] = useState({ wins: 0, draws: 0, losses: 0 });
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STATS_KEY);
      if (saved) setStats(JSON.parse(saved));
    } catch {
      /* ignore */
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
    setLastMove(null);
    setPendingPromotion(null);
    setCastling({ wK: true, wQ: true, bK: true, bQ: true });
    setEnPassant(null);
    setMoveHistory([]);
    setCapturedW([]);
    setCapturedB([]);
    setUndoStack([]);
    setStatus('White to move');
    setGameEnded(false);
  }, []);

  const executeMove = useCallback(
    (
      move: Move,
      currentBoard: Board,
      currentCastling: CastlingRights,
      currentEP: [number, number] | null,
      currentTurn: PieceColor
    ) => {
      const movingPiece = currentBoard[move.from[0]][move.from[1]];
      if (!movingPiece) return;

      setUndoStack((prev) => [
        ...prev.slice(-29),
        {
          board: cloneBoard(currentBoard),
          turn: currentTurn,
          castling: { ...currentCastling },
          enPassant: currentEP,
          moveHistory: [...moveHistory],
          capturedW: [...capturedW],
          capturedB: [...capturedB],
          status,
        },
      ]);

      const captured = move.isEnPassant
        ? currentBoard[move.from[0]][move.to[1]]
        : currentBoard[move.to[0]][move.to[1]];

      if (captured) {
        if (captured.color === 'w') setCapturedW((p) => [...p, captured]);
        else setCapturedB((p) => [...p, captured]);
      }

      const nextBoard = applyMove(currentBoard, move);
      const { castling: nextCastling, enPassant: nextEP } = computeNextStateMeta(currentBoard, move, currentCastling);

      const notation = move.isCastle
        ? move.isCastle === 'K'
          ? 'O-O'
          : 'O-O-O'
        : `${movingPiece.type === 'P' ? '' : movingPiece.type}${FILES[move.from[1]]}${8 - move.from[0]}${
            captured ? '×' : '→'
          }${FILES[move.to[1]]}${8 - move.to[0]}${move.promotion ? `=${move.promotion}` : ''}`;

      setMoveHistory((prev) => [...prev, notation]);
      setLastMove({ from: move.from, to: move.to });

      const nextTurn: PieceColor = currentTurn === 'w' ? 'b' : 'w';
      setBoard(nextBoard);
      setCastling(nextCastling);
      setEnPassant(nextEP);
      setSelected(null);
      setPendingPromotion(null);
      setTurn(nextTurn);

      const oppMoves = getAllLegalMoves(nextBoard, nextTurn, nextCastling, nextEP);
      const inCheck = isInCheck(nextBoard, nextTurn);

      if (oppMoves.length === 0) {
        setGameEnded(true);
        if (inCheck) {
          const winner = currentTurn === 'w' ? 'White' : 'Black';
          setStatus(`Checkmate! ${winner} wins.`);
          playSfx(currentTurn === 'w' ? 'win' : 'lose');
          if (mode === 'ai') {
            const res = currentTurn === 'w' ? 'win' : 'loss';
            recordResult(res);
            recordChessStat(res);
          }
        } else {
          setStatus('Stalemate — Draw.');
          playSfx('move');
          if (mode === 'ai') {
            recordResult('draw');
            recordChessStat('draw');
          }
        }
      } else if (isInsufficientMaterial(nextBoard)) {
        setGameEnded(true);
        setStatus('Draw — Insufficient material.');
        playSfx('move');
        if (mode === 'ai') {
          recordResult('draw');
          recordChessStat('draw');
        }
      } else {
        playSfx(captured ? 'hit' : 'move');
        setStatus(`${nextTurn === 'w' ? 'White' : 'Black'} to move${inCheck ? ' (Check!)' : ''}`);
      }
    },
    [capturedB, capturedW, mode, moveHistory, recordResult, status]
  );

  useEffect(() => {
    if (mode === 'ai' && turn === 'b' && !gameEnded && !pendingPromotion) {
      const timer = setTimeout(() => {
        const aiMove = chooseBestAIMove(board, castling, enPassant);
        if (aiMove) executeMove(aiMove, board, castling, enPassant, 'b');
      }, 280);
      return () => clearTimeout(timer);
    }
  }, [mode, turn, gameEnded, pendingPromotion, board, castling, enPassant, executeMove]);

  const legalMovesForSelected = selected
    ? getAllLegalMoves(board, turn, castling, enPassant).filter(
        (m) => m.from[0] === selected[0] && m.from[1] === selected[1]
      )
    : [];

  const handleSquareClick = (r: number, c: number) => {
    if (gameEnded || pendingPromotion) return;
    if (mode === 'ai' && turn === 'b') return;

    if (selected) {
      const matched = legalMovesForSelected.find((m) => m.to[0] === r && m.to[1] === c);
      if (matched) {
        if (matched.promotion) {
          setPendingPromotion(matched);
          return;
        }
        executeMove(matched, board, castling, enPassant, turn);
        return;
      }
    }

    const clicked = board[r][c];
    if (clicked && clicked.color === turn) setSelected([r, c]);
    else setSelected(null);
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || pendingPromotion) return;
    const stepsBack = mode === 'ai' && turn === 'w' && undoStack.length >= 2 ? 2 : 1;
    const targetIdx = Math.max(0, undoStack.length - stepsBack);
    const snap = undoStack[targetIdx];
    setBoard(cloneBoard(snap.board));
    setTurn(snap.turn);
    setCastling({ ...snap.castling });
    setEnPassant(snap.enPassant);
    setMoveHistory(snap.moveHistory);
    setCapturedW(snap.capturedW);
    setCapturedB(snap.capturedB);
    setStatus(snap.status);
    setGameEnded(false);
    setSelected(null);
    setLastMove(null);
    setUndoStack((prev) => prev.slice(0, targetIdx));
  };

  const rowIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const colIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const kingInCheckPos = isInCheck(board, turn) ? findKing(board, turn) : null;

  return (
    <div className="w-full h-full flex flex-col md:flex-row bg-[#141416] text-zinc-100 p-3 sm:p-4 gap-3 sm:gap-4 overflow-y-auto md:overflow-hidden select-none">
      {/* Main Board Column */}
      <div className="flex-1 flex flex-col items-center justify-center min-w-0 min-h-0">
        <div className="w-full max-w-[min(92vw,420px)] flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 text-xs font-semibold min-w-0">
            <Crown size={15} className="text-amber-400 shrink-0" />
            <span className={`truncate ${status.includes('Check') ? 'text-amber-400' : gameEnded ? 'text-emerald-400' : 'text-zinc-200'}`}>
              {status}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => { setMode('ai'); resetGame(); }}
              className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 ${mode === 'ai' ? 'bg-amber-600 text-white' : 'bg-white/5 text-zinc-400 hover:text-white'}`}
            >
              <Cpu size={12} /> AI
            </button>
            <button
              onClick={() => { setMode('2p'); resetGame(); }}
              className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 ${mode === '2p' ? 'bg-amber-600 text-white' : 'bg-white/5 text-zinc-400 hover:text-white'}`}
            >
              <Users size={12} /> 2P
            </button>
            <HowToPlayButton compact onClick={() => setHelpOpen(true)} />
          </div>
        </div>

        {/* Compact Captured Top Strip */}
        <div className="w-full max-w-[min(92vw,420px)] flex items-center justify-between text-xs text-zinc-300 mb-1.5 px-1 min-h-[20px]">
          <div className="flex items-center gap-1 truncate">
            <span className="text-[10px] uppercase text-zinc-500 mr-1">Black</span>
            {capturedW.map((p, i) => <span key={i}>{UNICODE_PIECES[`w${p.type}`]}</span>)}
          </div>
          <div className="flex items-center gap-1 truncate">
            {capturedB.map((p, i) => <span key={i}>{UNICODE_PIECES[`b${p.type}`]}</span>)}
            <span className="text-[10px] uppercase text-zinc-500 ml-1">White</span>
          </div>
        </div>

        {/* Responsive Aspect-Square Board */}
        <div className="relative w-full max-w-[min(92vw,420px)] aspect-square rounded-xl overflow-hidden border-2 border-zinc-700 shadow-2xl grid grid-cols-8 grid-rows-8 shrink-0">
          {rowIndices.map((r) =>
            colIndices.map((c) => {
              const piece = board[r][c];
              const isDark = (r + c) % 2 === 1;
              const isSelected = selected?.[0] === r && selected?.[1] === c;
              const isTarget = legalMovesForSelected.some((m) => m.to[0] === r && m.to[1] === c);
              const isLast = (lastMove?.from[0] === r && lastMove?.from[1] === c) || (lastMove?.to[0] === r && lastMove?.to[1] === c);
              const isCheckedKing = kingInCheckPos?.[0] === r && kingInCheckPos?.[1] === c;

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleSquareClick(r, c)}
                  className={`relative flex items-center justify-center touch-manipulation transition-colors ${
                    isCheckedKing
                      ? 'bg-red-600/80'
                      : isSelected
                      ? 'bg-amber-500/70'
                      : isLast
                      ? isDark ? 'bg-[#5c7246]' : 'bg-[#e6e5a8]'
                      : isDark
                      ? 'bg-[#4b6043]'
                      : 'bg-[#d8d9c8]'
                  }`}
                >
                  {isTarget && (
                    <span
                      className={`absolute rounded-full pointer-events-none ${
                        piece ? 'inset-1 border-[3px] border-amber-400/90' : 'w-3 h-3 bg-black/35'
                      }`}
                    />
                  )}
                  {piece && (
                    <span
                      className={`text-[clamp(22px,5.6vw,34px)] leading-none select-none ${
                        piece.color === 'w'
                          ? 'text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]'
                          : 'text-zinc-900 [text-shadow:0_1px_1px_rgba(255,255,255,0.25)]'
                      }`}
                    >
                      {UNICODE_PIECES[`${piece.color}${piece.type}`]}
                    </span>
                  )}
                </button>
              );
            })
          )}

          {/* Pawn Promotion Picker Modal */}
          {pendingPromotion && (
            <div className="absolute inset-0 z-20 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">Promote Pawn To</div>
              <div className="flex gap-2">
                {(['Q', 'R', 'B', 'N'] as PieceType[]).map((pt) => (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => executeMove({ ...pendingPromotion, promotion: pt }, board, castling, enPassant, turn)}
                    className="w-12 h-12 rounded-xl bg-zinc-800 hover:bg-amber-600 border border-white/20 text-2xl flex items-center justify-center transition-colors"
                  >
                    {UNICODE_PIECES[`${turn}${pt}`]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Action Strip */}
        <div className="w-full max-w-[min(92vw,420px)] flex items-center justify-between gap-2 mt-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-35 text-[11px] font-medium flex items-center gap-1"
            >
              <Undo2 size={12} /> Undo
            </button>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-medium flex items-center gap-1"
            >
              <ArrowUpDown size={12} /> Flip
            </button>
          </div>
          <button
            type="button"
            onClick={resetGame}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold flex items-center gap-1"
          >
            <RotateCcw size={12} /> New Game
          </button>
        </div>
      </div>

      {/* Right / Bottom Info Panel */}
      <div className="w-full md:w-56 bg-[#1b1b1f] border border-white/10 rounded-xl p-3 flex flex-col gap-2.5 shrink-0 max-h-56 md:max-h-none">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold flex items-center gap-1.5">
            <Trophy size={13} className="text-amber-400" /> AI Record
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg py-1">
            <div className="text-sm font-bold text-emerald-400">{stats.wins}</div>
            <div className="text-[9px] text-zinc-400 uppercase">Win</div>
          </div>
          <div className="bg-zinc-500/10 border border-zinc-500/20 rounded-lg py-1">
            <div className="text-sm font-bold text-zinc-300">{stats.draws}</div>
            <div className="text-[9px] text-zinc-400 uppercase">Draw</div>
          </div>
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg py-1">
            <div className="text-sm font-bold text-red-400">{stats.losses}</div>
            <div className="text-[9px] text-zinc-400 uppercase">Loss</div>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col">
          <div className="text-zinc-400 text-[10px] uppercase mb-1">Moves ({moveHistory.length})</div>
          <div className="flex-1 overflow-y-auto bg-black/30 rounded-lg p-2 font-mono text-[11px] grid grid-cols-2 md:grid-cols-1 gap-x-3 gap-y-0.5 mac-scrollbar">
            {moveHistory.length === 0 ? (
              <div className="text-zinc-600 col-span-2">No moves yet</div>
            ) : (
              moveHistory.map((m, i) => (
                <div key={i} className="text-zinc-300">
                  <span className="text-zinc-500 mr-1.5">{i + 1}.</span>
                  {m}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <HowToPlayModal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="How to Play Chess"
        subtitle="Full standard rules • AI or Local 2P"
        sections={CHESS_HOW_TO}
        tip="Try controlling the center squares (d4, d5, e4, e5) early and castle your King to safety."
      />
    </div>
  );
}
