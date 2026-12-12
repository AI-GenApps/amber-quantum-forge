import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
/** Gitignored (`.agents/local/`), mode 0600: holds refresh tokens. Never commit. */
const DEFAULT_CACHE_PATH = join(REPO_ROOT, ".agents/local/chess-admin/players.json");

export interface CachedToken {
  token: string;
  /** Epoch ms. */
  expiresAt: number;
}

/** The admin identity: an anonymous Firebase user carrying the `chess_debug_admin` claim. */
export interface StoredAdmin {
  subject: string;
  firebaseRefreshToken: string;
  idToken?: CachedToken;
  apiAccessToken?: CachedToken & { baseUrl: string };
}

/** A test player (`chess-test:<handle>`) and its API tokens on one backend. */
export interface StoredPlayer {
  handle: string;
  uid: string;
  nickname: string;
  baseUrl: string;
  accessToken: CachedToken;
  refreshToken: string;
  createdAt: string;
}

interface CacheFile {
  admin?: StoredAdmin;
  players: Record<string, StoredPlayer>;
}

export class PlayerStore {
  constructor(private readonly path: string = DEFAULT_CACHE_PATH) {}

  get location(): string {
    return this.path;
  }

  private read(): CacheFile {
    if (!existsSync(this.path)) return { players: {} };
    try {
      const parsed = JSON.parse(readFileSync(this.path, "utf8")) as CacheFile;
      return { admin: parsed.admin, players: parsed.players ?? {} };
    } catch {
      throw new Error(`Cache file is not valid JSON: ${this.path}`);
    }
  }

  private write(file: CacheFile): void {
    mkdirSync(dirname(this.path), { recursive: true });
    const temporary = `${this.path}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(file, null, 2)}\n`, { mode: 0o600 });
    renameSync(temporary, this.path);
    chmodSync(this.path, 0o600);
  }

  admin(): StoredAdmin | undefined {
    return this.read().admin;
  }

  saveAdmin(admin: StoredAdmin): void {
    const file = this.read();
    file.admin = admin;
    this.write(file);
  }

  player(handle: string): StoredPlayer | undefined {
    return this.read().players[handle];
  }

  players(): StoredPlayer[] {
    return Object.values(this.read().players).sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
  }

  removePlayer(handle: string): void {
    const file = this.read();
    delete file.players[handle];
    this.write(file);
  }

  savePlayer(player: StoredPlayer): void {
    const file = this.read();
    file.players[player.handle] = player;
    this.write(file);
  }
}
