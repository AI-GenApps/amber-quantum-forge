import type {
  AccountKind,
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

interface MoveRequest {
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
  /** A token (and the address) for the match's relay socket; 503 while the relay is off. */
  relayToken(id: string): Promise<RelayTokenAnswer>;
  /** Deletes the player, their sessions and their Firebase user. Idempotent. */
  deleteAccount(): Promise<void>;
}

interface RelayTokenAnswer {
  readonly token: string;
  /** `ws(s)://` address of the relay. */
  readonly url: string;
  readonly protocol: string;
  /** ISO time the token stops being accepted at the upgrade. */
  readonly expiresAt: string;
}

export type MatchAction =
  | "resign"
  | "abort"
  | "draw/offer"
  | "draw/accept"
  | "draw/decline"
  | "rematch/offer"
  | "rematch/accept";

/** The profile answers carry `account` next to `profile`; the client reads them as one. */
interface ProfileAnswer {
  readonly profile: WireProfile;
  readonly account?: { readonly kind: AccountKind };
}

const withAccount = ({ profile, account }: ProfileAnswer): WireProfile =>
  account === undefined ? profile : { ...profile, account };

export const createChessApi = (http: Http): ChessApi => {
  const enc = encodeURIComponent;
  return {
    async profile() {
      return withAccount(await http.request<ProfileAnswer>("GET", `${BASE}/profile`));
    },
    async setNickname(nickname) {
      return withAccount(await http.request<ProfileAnswer>("PUT", `${BASE}/profile`, { nickname }));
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
    relayToken(id) {
      return http.request("POST", `${BASE}/matches/${enc(id)}/relay-token`);
    },
    async deleteAccount() {
      await http.request<{ deleted: boolean }>("DELETE", `${BASE}/account`);
    },
  };
};
