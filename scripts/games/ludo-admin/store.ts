import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
export const DEFAULT_PLAYERS_PATH = join(REPO_ROOT, ".agents/local/ludo-admin/players.json");

export interface CachedToken {
  token: string;
  /** Epoch ms. */
  expiresAt: number;
}

/** One anonymous Firebase user plus cached tokens. Lives only in the gitignored players file. */
export interface StoredPlayer {
  name: string;
  /** Firebase uid; equals the `subject` in game tokens. */
  subject: string;
  firebaseRefreshToken: string;
  idToken?: CachedToken;
  apiAccessToken?: CachedToken & { baseUrl: string };
  /** Keyed by `<baseUrl>#<env>`. */
  gameTokens?: Record<string, CachedToken>;
  isAdmin?: boolean;
  createdAt: string;
}

interface PlayersFile {
  players: Record<string, StoredPlayer>;
}

export class PlayerStore {
  constructor(private readonly path: string = DEFAULT_PLAYERS_PATH) {}

  private read(): PlayersFile {
    if (!existsSync(this.path)) return { players: {} };
    try {
      const parsed = JSON.parse(readFileSync(this.path, "utf8")) as PlayersFile;
      return { players: parsed.players ?? {} };
    } catch {
      throw new Error(`Players file is not valid JSON: ${this.path}`);
    }
  }

  private write(file: PlayersFile): void {
    mkdirSync(dirname(this.path), { recursive: true });
    const temporary = `${this.path}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(file, null, 2)}\n`, { mode: 0o600 });
    renameSync(temporary, this.path);
    chmodSync(this.path, 0o600);
  }

  get(name: string): StoredPlayer | undefined {
    return this.read().players[name];
  }

  require(name: string): StoredPlayer {
    const player = this.get(name);
    if (!player)
      throw new Error(`Unknown player '${name}'. Create it with: player new --name ${name}`);
    return player;
  }

  list(): StoredPlayer[] {
    return Object.values(this.read().players).sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
  }

  /** Inserts or replaces by `name` (re-reads the file first so parallel CLIs do not clobber each other). */
  save(player: StoredPlayer): void {
    const file = this.read();
    file.players[player.name] = player;
    this.write(file);
  }

  update(name: string, mutate: (player: StoredPlayer) => void): StoredPlayer {
    const file = this.read();
    const player = file.players[name];
    if (!player) throw new Error(`Unknown player '${name}'`);
    mutate(player);
    this.write(file);
    return player;
  }
}
