import type {
  ChatPhrase,
  WireEvent,
  WireMatch,
  WireProfile,
  WireRoom,
  WireTicket,
  WireTimeControl,
} from "../wire";
import type { Http } from "./http";

const BASE = "/api/games/chess";

export interface MoveRequest {
  readonly clientMoveId: string;
  readonly uci: string;
  readonly expectedSeq: number;
  readonly thinkMs?: number;
}

/** Typed calls of `/api/games/chess`; the same actions the socket offers, over HTTP. */
export interface ChessApi {
  profile(): Promise<WireProfile>;
  setNickname(nickname: string): Promise<WireProfile>;
  createRoom(control: WireTimeControl, rated: boolean): Promise<WireRoom>;
  getRoom(code: string): Promise<WireRoom>;
  joinRoom(code: string): Promise<{ room: WireRoom; match: WireMatch }>;
  cancelRoom(code: string): Promise<WireRoom>;
  createTicket(control: WireTimeControl, rated: boolean): Promise<WireTicket>;
  getTicket(id: string): Promise<WireTicket>;
  cancelTicket(id: string): Promise<WireTicket>;
  active(): Promise<readonly WireMatch[]>;
  match(id: string): Promise<WireMatch>;
  events(id: string, afterSeq: number): Promise<readonly WireEvent[]>;
  move(id: string, request: MoveRequest): Promise<{ match: WireMatch; duplicate: boolean }>;
  act(id: string, action: MatchAction): Promise<WireMatch>;
  chat(id: string, phrase: ChatPhrase): Promise<WireMatch>;
}

export type MatchAction =
  | "resign"
  | "abort"
  | "draw/offer"
  | "draw/accept"
  | "draw/decline"
  | "rematch/offer"
  | "rematch/accept";

export const createChessApi = (http: Http): ChessApi => {
  const enc = encodeURIComponent;
  return {
    async profile() {
      return (await http.request<{ profile: WireProfile }>("GET", `${BASE}/profile`)).profile;
    },
    async setNickname(nickname) {
      return (await http.request<{ profile: WireProfile }>("PUT", `${BASE}/profile`, { nickname }))
        .profile;
    },
    async createRoom(control, rated) {
      return (
        await http.request<{ room: WireRoom }>("POST", `${BASE}/rooms`, { ...control, rated })
      ).room;
    },
    async getRoom(code) {
      return (await http.request<{ room: WireRoom }>("GET", `${BASE}/rooms/${enc(code)}`)).room;
    },
    joinRoom(code) {
      return http.request("POST", `${BASE}/rooms/${enc(code)}/join`);
    },
    async cancelRoom(code) {
      return (await http.request<{ room: WireRoom }>("POST", `${BASE}/rooms/${enc(code)}/cancel`))
        .room;
    },
    async createTicket(control, rated) {
      return (
        await http.request<{ ticket: WireTicket }>("POST", `${BASE}/quickmatch`, {
          ...control,
          rated,
        })
      ).ticket;
    },
    async getTicket(id) {
      return (await http.request<{ ticket: WireTicket }>("GET", `${BASE}/quickmatch/${enc(id)}`))
        .ticket;
    },
    async cancelTicket(id) {
      return (await http.request<{ ticket: WireTicket }>("DELETE", `${BASE}/quickmatch/${enc(id)}`))
        .ticket;
    },
    async active() {
      return (await http.request<{ matches: WireMatch[] }>("GET", `${BASE}/matches/active`))
        .matches;
    },
    async match(id) {
      return (await http.request<{ match: WireMatch }>("GET", `${BASE}/matches/${enc(id)}`)).match;
    },
    async events(id, afterSeq) {
      return (
        await http.request<{ events: WireEvent[] }>(
          "GET",
          `${BASE}/matches/${enc(id)}/events?afterSeq=${afterSeq}`,
        )
      ).events;
    },
    move(id, request) {
      return http.request("POST", `${BASE}/matches/${enc(id)}/move`, request);
    },
    async act(id, action) {
      return (
        await http.request<{ match: WireMatch }>("POST", `${BASE}/matches/${enc(id)}/${action}`)
      ).match;
    },
    async chat(id, phrase) {
      return (
        await http.request<{ match: WireMatch }>("POST", `${BASE}/matches/${enc(id)}/chat`, {
          phrase,
        })
      ).match;
    },
  };
};
