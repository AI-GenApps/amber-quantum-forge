import { type Position, parseFen } from "@web-games/chess-core";
import { EG_TABLE, MG_TABLE, PHASE_WEIGHT } from "./tables";
import {
  BISHOP_DIRS,
  BLACK,
  F_CASTLE,
  F_DOUBLE,
  F_EP,
  KING,
  KING_OFFSETS,
  KNIGHT,
  KNIGHT_OFFSETS,
  makePiece,
  PAWN,
  QUEEN,
  ROOK,
  ROOK_DIRS,
  WHITE,
} from "./types";
import {
  CASTLE_HI,
  CASTLE_LO,
  EP_HI,
  EP_LO,
  PIECE_HI,
  PIECE_LO,
  SIDE_HI,
  SIDE_LO,
} from "./zobrist";

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export const HISTORY_CAPACITY = 4096;

const toSquare0x88 = (square: number): number => (square >> 3) * 16 + (square & 7);

export class Board {
  readonly sq = new Int8Array(128);
  turn = WHITE as number;
  castling = 0;
  ep = -1;
  halfmove = 0;
  fullmove = 1;
  hashLo = 0;
  hashHi = 0;
  mg = 0;
  eg = 0;
  phase = 0;
  chess960 = false;
  hply = 0;
  readonly plist = new Int8Array(256);
  readonly pcnt = new Int8Array(16);
  readonly pidx = new Int8Array(128);
  readonly castleMask = new Uint8Array(128).fill(15);
  readonly rookStart = new Int8Array(4).fill(-1);
  readonly hLo = new Int32Array(HISTORY_CAPACITY);
  readonly hHi = new Int32Array(HISTORY_CAPACITY);
  readonly uMove = new Int32Array(HISTORY_CAPACITY);
  readonly uCap = new Int8Array(HISTORY_CAPACITY);
  readonly uCastle = new Uint8Array(HISTORY_CAPACITY);
  readonly uEp = new Int8Array(HISTORY_CAPACITY);
  readonly uHalf = new Int16Array(HISTORY_CAPACITY);

  setFen(fen: string): string | null {
    const padded = fen.trim().split(/\s+/);
    while (padded.length < 6 && padded.length >= 4) padded.push(padded.length === 4 ? "0" : "1");
    const parsed = parseFen(padded.join(" "));
    if (!parsed.ok) return parsed.error.message;
    this.load(parsed.position);
    return null;
  }

  private load(position: Position): void {
    this.sq.fill(0);
    this.pcnt.fill(0);
    this.castleMask.fill(15);
    this.rookStart.fill(-1);
    this.mg = 0;
    this.eg = 0;
    this.phase = 0;
    this.hashLo = 0;
    this.hashHi = 0;
    this.hply = 0;
    this.turn = position.turn;
    this.castling = position.castling;
    this.halfmove = position.halfmove;
    this.fullmove = position.fullmove;
    this.chess960 = position.chess960;
    for (let square = 0; square < 64; square++) {
      const piece = position.board[square] ?? 0;
      if (piece !== 0) this.put(piece, toSquare0x88(square));
    }
    for (let color = 0; color < 2; color++) {
      const king = toSquare0x88(position.kings[color] ?? 0);
      if (!(position.castling & (3 << (color * 2)))) continue;
      this.castleMask[king] = (this.castleMask[king] ?? 15) & ~(3 << (color * 2));
    }
    for (let index = 0; index < 4; index++) {
      if (!(position.castling & (1 << index))) continue;
      const rook = toSquare0x88(position.rooks[index] ?? 0);
      this.rookStart[index] = rook;
      this.castleMask[rook] = (this.castleMask[rook] ?? 15) & ~(1 << index);
    }
    this.ep = position.ep >= 0 ? toSquare0x88(position.ep) : -1;
    if (this.turn === BLACK) this.hashLo ^= SIDE_LO;
    if (this.turn === BLACK) this.hashHi ^= SIDE_HI;
    this.hashLo ^= CASTLE_LO[this.castling] ?? 0;
    this.hashHi ^= CASTLE_HI[this.castling] ?? 0;
    if (this.ep >= 0 && this.epCapturable()) {
      this.hashLo ^= EP_LO[this.ep & 7] ?? 0;
      this.hashHi ^= EP_HI[this.ep & 7] ?? 0;
    }
  }

  toFen(): string {
    const rows: string[] = [];
    for (let rank = 7; rank >= 0; rank--) {
      let row = "";
      let empty = 0;
      for (let file = 0; file < 8; file++) {
        const piece = this.sq[rank * 16 + file] as number;
        if (piece === 0) {
          empty++;
          continue;
        }
        if (empty > 0) row += String(empty);
        empty = 0;
        const letter = " PNBRQK".charAt(piece & 7);
        row += piece >> 3 === WHITE ? letter : letter.toLowerCase();
      }
      rows.push(empty > 0 ? row + String(empty) : row);
    }
    let rights = "";
    for (let index = 0; index < 4; index++) {
      if (!(this.castling & (1 << index))) continue;
      const letter = this.chess960
        ? String.fromCharCode(97 + ((this.rookStart[index] as number) & 7))
        : "kq".charAt(index & 1);
      rights += index < 2 ? letter.toUpperCase() : letter;
    }
    const ep =
      this.ep >= 0 ? String.fromCharCode(97 + (this.ep & 7)) + String((this.ep >> 4) + 1) : "-";
    return `${rows.join("/")} ${this.turn === WHITE ? "w" : "b"} ${rights || "-"} ${ep} ${this.halfmove} ${this.fullmove}`;
  }

  kingSquare(side: number): number {
    return this.plist[makePiece(side, KING) << 4] ?? 0;
  }

  put(piece: number, square: number): void {
    this.sq[square] = piece;
    const count = this.pcnt[piece] ?? 0;
    this.plist[(piece << 4) + count] = square;
    this.pidx[square] = count;
    this.pcnt[piece] = count + 1;
    const key = (piece << 7) | square;
    this.hashLo ^= PIECE_LO[key] ?? 0;
    this.hashHi ^= PIECE_HI[key] ?? 0;
    this.mg += MG_TABLE[key] ?? 0;
    this.eg += EG_TABLE[key] ?? 0;
    this.phase += PHASE_WEIGHT[piece & 7] ?? 0;
  }

  remove(square: number): void {
    const piece = this.sq[square] ?? 0;
    this.sq[square] = 0;
    const last = (this.pcnt[piece] ?? 1) - 1;
    this.pcnt[piece] = last;
    const index = this.pidx[square] ?? 0;
    const moved = this.plist[(piece << 4) + last] ?? 0;
    this.plist[(piece << 4) + index] = moved;
    this.pidx[moved] = index;
    const key = (piece << 7) | square;
    this.hashLo ^= PIECE_LO[key] ?? 0;
    this.hashHi ^= PIECE_HI[key] ?? 0;
    this.mg -= MG_TABLE[key] ?? 0;
    this.eg -= EG_TABLE[key] ?? 0;
    this.phase -= PHASE_WEIGHT[piece & 7] ?? 0;
  }

  private epCapturable(): boolean {
    const target = this.ep;
    const pawn = makePiece(this.turn, PAWN);
    const behind = this.turn === WHITE ? -16 : 16;
    const left = target + behind - 1;
    const right = target + behind + 1;
    return (
      ((left & 0x88) === 0 && this.sq[left] === pawn) ||
      ((right & 0x88) === 0 && this.sq[right] === pawn)
    );
  }

  isAttacked(square: number, by: number): boolean {
    const sq = this.sq;
    const pawn = makePiece(by, PAWN);
    const back = by === WHITE ? -16 : 16;
    let s = square + back - 1;
    if ((s & 0x88) === 0 && sq[s] === pawn) return true;
    s = square + back + 1;
    if ((s & 0x88) === 0 && sq[s] === pawn) return true;
    const knight = makePiece(by, KNIGHT);
    for (let i = 0; i < 8; i++) {
      s = square + (KNIGHT_OFFSETS[i] as number);
      if ((s & 0x88) === 0 && sq[s] === knight) return true;
    }
    const king = makePiece(by, KING);
    for (let i = 0; i < 8; i++) {
      s = square + (KING_OFFSETS[i] as number);
      if ((s & 0x88) === 0 && sq[s] === king) return true;
    }
    const queen = makePiece(by, QUEEN);
    const bishop = makePiece(by, 3);
    for (let i = 0; i < 4; i++) {
      const step = BISHOP_DIRS[i] as number;
      s = square + step;
      while ((s & 0x88) === 0) {
        const piece = sq[s] as number;
        if (piece !== 0) {
          if (piece === bishop || piece === queen) return true;
          break;
        }
        s += step;
      }
    }
    const rook = makePiece(by, ROOK);
    for (let i = 0; i < 4; i++) {
      const step = ROOK_DIRS[i] as number;
      s = square + step;
      while ((s & 0x88) === 0) {
        const piece = sq[s] as number;
        if (piece !== 0) {
          if (piece === rook || piece === queen) return true;
          break;
        }
        s += step;
      }
    }
    return false;
  }

  inCheck(): boolean {
    return this.isAttacked(this.kingSquare(this.turn), this.turn ^ 1);
  }

  make(move: number): boolean {
    const from = move & 127;
    const to = (move >> 7) & 127;
    const promo = (move >> 14) & 7;
    const h = this.hply;
    const us = this.turn;
    this.hLo[h] = this.hashLo;
    this.hHi[h] = this.hashHi;
    this.uMove[h] = move;
    this.uCastle[h] = this.castling;
    this.uEp[h] = this.ep;
    this.uHalf[h] = this.halfmove;
    this.hashLo ^= SIDE_LO ^ (CASTLE_LO[this.castling] ?? 0);
    this.hashHi ^= SIDE_HI ^ (CASTLE_HI[this.castling] ?? 0);
    if (this.ep >= 0 && this.epCapturable()) {
      this.hashLo ^= EP_LO[this.ep & 7] ?? 0;
      this.hashHi ^= EP_HI[this.ep & 7] ?? 0;
    }
    const piece = this.sq[from] as number;
    let captured = 0;
    if (move & F_CASTLE) {
      const kingSide = to > from;
      const base = us === WHITE ? 0 : 0x70;
      const rook = this.sq[to] as number;
      this.remove(from);
      this.remove(to);
      this.put(piece, base + (kingSide ? 6 : 2));
      this.put(rook, base + (kingSide ? 5 : 3));
    } else {
      if (move & F_EP) {
        const captureSquare = us === WHITE ? to - 16 : to + 16;
        captured = this.sq[captureSquare] as number;
        this.remove(captureSquare);
      } else {
        captured = this.sq[to] as number;
        if (captured !== 0) this.remove(to);
      }
      this.remove(from);
      this.put(promo !== 0 ? makePiece(us, promo) : piece, to);
    }
    this.uCap[h] = captured;
    this.castling &= (this.castleMask[from] as number) & (this.castleMask[to] as number);
    if (move & F_DOUBLE) {
      this.ep = (from + to) >> 1;
    } else {
      this.ep = -1;
    }
    this.halfmove = (piece & 7) === PAWN || captured !== 0 ? 0 : this.halfmove + 1;
    if (us === BLACK) this.fullmove++;
    this.turn = us ^ 1;
    this.hashLo ^= CASTLE_LO[this.castling] ?? 0;
    this.hashHi ^= CASTLE_HI[this.castling] ?? 0;
    if (this.ep >= 0 && this.epCapturable()) {
      this.hashLo ^= EP_LO[this.ep & 7] ?? 0;
      this.hashHi ^= EP_HI[this.ep & 7] ?? 0;
    }
    this.hply = h + 1;
    if (this.isAttacked(this.kingSquare(us), us ^ 1)) {
      this.unmake();
      return false;
    }
    return true;
  }

  unmake(): void {
    const h = this.hply - 1;
    this.hply = h;
    const move = this.uMove[h] as number;
    const from = move & 127;
    const to = (move >> 7) & 127;
    const promo = (move >> 14) & 7;
    const us = this.turn ^ 1;
    this.turn = us;
    if (move & F_CASTLE) {
      const kingSide = to > from;
      const base = us === WHITE ? 0 : 0x70;
      const kingTo = base + (kingSide ? 6 : 2);
      const rookTo = base + (kingSide ? 5 : 3);
      const king = this.sq[kingTo] as number;
      const rook = this.sq[rookTo] as number;
      this.remove(kingTo);
      this.remove(rookTo);
      this.put(king, from);
      this.put(rook, to);
    } else {
      const placed = this.sq[to] as number;
      this.remove(to);
      this.put(promo !== 0 ? makePiece(us, PAWN) : placed, from);
      const captured = this.uCap[h] as number;
      if (captured !== 0) {
        const captureSquare = move & F_EP ? (us === WHITE ? to - 16 : to + 16) : to;
        this.put(captured, captureSquare);
      }
    }
    if (us === BLACK) this.fullmove--;
    this.castling = this.uCastle[h] as number;
    this.ep = this.uEp[h] as number;
    this.halfmove = this.uHalf[h] as number;
    this.hashLo = this.hLo[h] as number;
    this.hashHi = this.hHi[h] as number;
  }

  makeNull(): void {
    const h = this.hply;
    this.hLo[h] = this.hashLo;
    this.hHi[h] = this.hashHi;
    this.uMove[h] = 0;
    this.uEp[h] = this.ep;
    this.uHalf[h] = this.halfmove;
    this.hashLo ^= SIDE_LO;
    this.hashHi ^= SIDE_HI;
    if (this.ep >= 0 && this.epCapturable()) {
      this.hashLo ^= EP_LO[this.ep & 7] ?? 0;
      this.hashHi ^= EP_HI[this.ep & 7] ?? 0;
    }
    this.ep = -1;
    this.halfmove = 0;
    this.turn ^= 1;
    this.hply = h + 1;
  }

  unmakeNull(): void {
    const h = this.hply - 1;
    this.hply = h;
    this.turn ^= 1;
    this.ep = this.uEp[h] as number;
    this.halfmove = this.uHalf[h] as number;
    this.hashLo = this.hLo[h] as number;
    this.hashHi = this.hHi[h] as number;
  }

  isRepetition(rootHply: number): boolean {
    const limit = Math.max(0, this.hply - this.halfmove);
    let seen = 0;
    for (let i = this.hply - 4; i >= limit; i -= 2) {
      if (this.hLo[i] === this.hashLo && this.hHi[i] === this.hashHi) {
        if (i >= rootHply) return true;
        if (++seen >= 2) return true;
      }
    }
    return false;
  }

  insufficientMaterial(): boolean {
    const c = this.pcnt;
    if ((c[1] ?? 0) + (c[9] ?? 0) + (c[4] ?? 0) + (c[12] ?? 0) + (c[5] ?? 0) + (c[13] ?? 0) !== 0) {
      return false;
    }
    const knights = (c[2] ?? 0) + (c[10] ?? 0);
    const bishops = (c[3] ?? 0) + (c[11] ?? 0);
    if (knights + bishops <= 1) return true;
    if (knights !== 0) return false;
    let colors = 0;
    for (const piece of [3, 11]) {
      for (let i = 0; i < (c[piece] ?? 0); i++) {
        const square = this.plist[(piece << 4) + i] as number;
        colors |= 1 << (((square >> 4) + (square & 7)) & 1);
      }
    }
    return colors !== 3;
  }

  hasNonPawnMaterial(side: number): boolean {
    const base = side << 3;
    return (
      (this.pcnt[base | KNIGHT] ?? 0) +
        (this.pcnt[base | 3] ?? 0) +
        (this.pcnt[base | ROOK] ?? 0) +
        (this.pcnt[base | QUEEN] ?? 0) >
      0
    );
  }
}
