import { AUDIO_PACKS, AUDIO_RECORDS, type AudioPack, type AudioRecord } from "./sources";

export interface AudioCredit {
  readonly pack: AudioPack;
  readonly files: readonly string[];
}

export const audioCredits = (records: readonly AudioRecord[] = AUDIO_RECORDS): AudioCredit[] => {
  const byPack = new Map<string, AudioCredit & { files: string[] }>();
  for (const record of records) {
    const known = byPack.get(record.pack);
    if (known) known.files.push(record.id);
    else byPack.set(record.pack, { pack: AUDIO_PACKS[record.pack], files: [record.id] });
  }
  return [...byPack.values()];
};
