import type { AudioManager } from "@web-games/kit";
import type { FeedbackEvent } from "../feedback/events";
import { audioUrl, MUSIC_FADE_MS, MUSIC_FILE, MUSIC_ID, SOUNDS } from "./sounds";

export type AudioLoader = Pick<AudioManager, "load" | "playMusic">;

export const preloadAudio = async (
  audio: AudioLoader,
  onProgress: (fraction: number) => void,
): Promise<number> => {
  const entries: Array<[string, string]> = [
    ...(Object.entries(SOUNDS) as Array<[FeedbackEvent, (typeof SOUNDS)[FeedbackEvent]]>).map(
      ([id, spec]): [string, string] => [id, audioUrl(spec.file)],
    ),
    [MUSIC_ID, audioUrl(MUSIC_FILE)],
  ];
  let done = 0;
  let loaded = 0;
  await Promise.all(
    entries.map(async ([id, url]) => {
      const ok = await audio.load(id, url);
      if (ok) loaded += 1;
      done += 1;
      onProgress(done / entries.length);
    }),
  );
  audio.playMusic(MUSIC_ID, { fadeMs: MUSIC_FADE_MS });
  return loaded;
};
