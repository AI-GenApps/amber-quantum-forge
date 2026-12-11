/// The slice of Redis the realtime layer uses, kept narrow so tests can run
/// against an in-memory fake and the node-redis adapter stays trivial.

export interface StreamEntry {
  id: string;
  fields: Record<string, string>;
}

export interface StreamReply {
  key: string;
  entries: StreamEntry[];
}

export interface RedisPort {
  /** `XADD key MAXLEN ~ maxLen * field value ...`; resolves with the new entry id. */
  xAdd(key: string, fields: Record<string, string>, maxLen: number): Promise<string>;
  /** Id of the newest entry (`XREVRANGE key + - COUNT 1`), or null for an empty or missing stream. */
  xLastId(key: string): Promise<string | null>;
  /** `XREAD BLOCK blockMs COUNT count STREAMS ...`; null when the block expired. */
  xReadBlock(
    streams: ReadonlyArray<{ key: string; id: string }>,
    blockMs: number,
    count: number,
  ): Promise<StreamReply[] | null>;
  zAdd(key: string, members: ReadonlyArray<{ member: string; score: number }>): Promise<void>;
  zRem(key: string, member: string): Promise<void>;
  /** Members with `min <= score <= max` (inclusive; `"+inf"` / `"-inf"` allowed). */
  zRangeByScore(key: string, min: number | string, max: number | string): Promise<string[]>;
  zRemRangeByScore(key: string, min: number | string, max: number | string): Promise<void>;
  expire(key: string, seconds: number): Promise<void>;
  disconnect(): Promise<void>;
}
