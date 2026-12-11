export type AudioPackId =
  | "impact-sounds"
  | "interface-sounds"
  | "ui-audio"
  | "music-jingles"
  | "casino-audio"
  | "calm-loop";

export interface AudioPack {
  readonly name: string;
  readonly url: string;
  readonly author: string;
  readonly licence: "CC0 1.0";
  readonly licenceUrl: string;
  readonly licenceFile: string;
  readonly retrieved: string;
}

export interface AudioRecord {
  readonly id: string;
  readonly file: string;
  readonly pack: AudioPackId;
  readonly original: string;
  readonly processing: string;
  readonly sourceSha256: string;
  readonly sha256: string;
  readonly bytes: number;
}

export const AUDIO_PACKS: Readonly<Record<AudioPackId, AudioPack>> = {
  "impact-sounds": {
    name: "Kenney Impact Sounds",
    url: "https://kenney.nl/assets/impact-sounds",
    author: "Kenney (kenney.nl)",
    licence: "CC0 1.0",
    licenceUrl: "http://creativecommons.org/publicdomain/zero/1.0/",
    licenceFile: "LICENSES/kenney-impact-sounds.txt",
    retrieved: "2026-12-11",
  },
  "interface-sounds": {
    name: "Kenney Interface Sounds",
    url: "https://kenney.nl/assets/interface-sounds",
    author: "Kenney (kenney.nl)",
    licence: "CC0 1.0",
    licenceUrl: "http://creativecommons.org/publicdomain/zero/1.0/",
    licenceFile: "LICENSES/kenney-interface-sounds.txt",
    retrieved: "2026-12-11",
  },
  "ui-audio": {
    name: "Kenney UI Audio",
    url: "https://kenney.nl/assets/ui-audio",
    author: "Kenney (kenney.nl)",
    licence: "CC0 1.0",
    licenceUrl: "http://creativecommons.org/publicdomain/zero/1.0/",
    licenceFile: "LICENSES/kenney-ui-audio.txt",
    retrieved: "2026-12-11",
  },
  "music-jingles": {
    name: "Kenney Music Jingles",
    url: "https://kenney.nl/assets/music-jingles",
    author: "Kenney (kenney.nl)",
    licence: "CC0 1.0",
    licenceUrl: "http://creativecommons.org/publicdomain/zero/1.0/",
    licenceFile: "LICENSES/kenney-music-jingles.txt",
    retrieved: "2026-12-11",
  },
  "casino-audio": {
    name: "Kenney Casino Audio",
    url: "https://kenney.nl/assets/casino-audio",
    author: "Kenney (kenney.nl)",
    licence: "CC0 1.0",
    licenceUrl: "http://creativecommons.org/publicdomain/zero/1.0/",
    licenceFile: "LICENSES/kenney-casino-audio.txt",
    retrieved: "2026-12-11",
  },
  "calm-loop": {
    name: "OpenGameArt: Calm Loop by wipics",
    url: "https://opengameart.org/content/calm-loop",
    author: "wipics",
    licence: "CC0 1.0",
    licenceUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    licenceFile: "LICENSES/opengameart-calm-loop.txt",
    retrieved: "2026-12-11",
  },
};

const RESAMPLED = "ffmpeg -ac 1 -ar 44100 -c:a libmp3lame -b:a 64k -map_metadata -1";

export const AUDIO_RECORDS: readonly AudioRecord[] = [
  {
    id: "move",
    file: "move.mp3",
    pack: "impact-sounds",
    original: "Audio/impactWood_light_000.ogg",
    processing: RESAMPLED,
    sourceSha256: "eb45e35b4bed784d3f120de4afec4b0d6ac09d9e143cce8cfcb7d739e1b1f3c3",
    sha256: "23291aa4d18d6f22362a718833e304ab892e7a978d470a6cdc4d92704866c5a0",
    bytes: 2759,
  },
  {
    id: "capture",
    file: "capture.mp3",
    pack: "impact-sounds",
    original: "Audio/impactWood_medium_002.ogg",
    processing: RESAMPLED,
    sourceSha256: "3f3f1917428b828f733a963167833c707bf88296ff158e1559c57c5cb813d799",
    sha256: "f9bde11dfd6b6a2390baeb53966d68e0b47c08bc0daff0d20e7dd6a353645fad",
    bytes: 3177,
  },
  {
    id: "check",
    file: "check.mp3",
    pack: "impact-sounds",
    original: "Audio/impactMetal_medium_000.ogg",
    processing: RESAMPLED,
    sourceSha256: "a96f879fec0864a8938e0c745b6996a6c5679c16a234ce31a01cc995e8401003",
    sha256: "1246b0903ade6165d687fc3f03443bb7f2a674d98da84b3868dd3cb899e1605b",
    bytes: 2759,
  },
  {
    id: "castle",
    file: "castle.mp3",
    pack: "casino-audio",
    original: "Audio/chips-collide-2.ogg",
    processing: RESAMPLED,
    sourceSha256: "2a10c5ff4b2fbaa55a317fc258ddce3fec85bd26db2d3c2ad298b3b33ce23bc6",
    sha256: "0337ca8123009ad99e79b812b5e33e295fffd0076ccce5ca9af6f86d48da8956",
    bytes: 2341,
  },
  {
    id: "promote",
    file: "promote.mp3",
    pack: "interface-sounds",
    original: "Audio/confirmation_003.ogg",
    processing: RESAMPLED,
    sourceSha256: "3091bf0be0497f825769ee0733ca7bdc3bcd59bd6c6e8f2ba8f93d580ff38022",
    sha256: "d743b71781c9d3ce4251b743edc9e2c4ef9c8473d51fec4dd695dd38ff2b9cea",
    bytes: 3177,
  },
  {
    id: "select",
    file: "select.mp3",
    pack: "interface-sounds",
    original: "Audio/select_006.ogg",
    processing: RESAMPLED,
    sourceSha256: "b44550fa8d3276c072ce7c3c1315d949f7a28a95bc22b3618ad4eea62eac8abe",
    sha256: "888947271ba33d714a3325bc3ef262b2393a88660f79756a9070461cf89ec1e9",
    bytes: 16134,
  },
  {
    id: "illegal",
    file: "illegal.mp3",
    pack: "interface-sounds",
    original: "Audio/error_004.ogg",
    processing: RESAMPLED,
    sourceSha256: "0b574cea597d96507e782ae9764f88482ce49f46e931e57054bf7150047f2d69",
    sha256: "6fb7bffb0946fe67330c78236fb35dd04ce3b29ca7f7a8ef89fe3dfb862d9b71",
    bytes: 1296,
  },
  {
    id: "button",
    file: "button.mp3",
    pack: "ui-audio",
    original: "Audio/click1.ogg",
    processing: RESAMPLED,
    sourceSha256: "59175ac17cd49a68dd736285738441287636112a84a6f7ce0d89921bda5a5360",
    sha256: "4a51734cec88654698685982640f649d16765b6194398251b1c5e2f960eeb509",
    bytes: 1296,
  },
  {
    id: "sheet",
    file: "sheet.mp3",
    pack: "interface-sounds",
    original: "Audio/open_001.ogg",
    processing: RESAMPLED,
    sourceSha256: "a27c6bb0df7da1e6af5dd5937593c98bc58b6e513f42fe6a3254cd6a6949c648",
    sha256: "3949f05b0f4015fe3ebdff2917cecc3d760988ae751692cc38e17cd4725be448",
    bytes: 1714,
  },
  {
    id: "win",
    file: "win.mp3",
    pack: "music-jingles",
    original: "Audio/Steel jingles/jingles_STEEL10.ogg",
    processing: RESAMPLED,
    sourceSha256: "88a6645658b15dc327a2377ca7354e364625f081cd6ff9fda0b46dc54f664b71",
    sha256: "b579cd9d8a778f010347137d52e530768fb00b2864650343b6dd2118cd4b4e31",
    bytes: 7775,
  },
  {
    id: "lose",
    file: "lose.mp3",
    pack: "music-jingles",
    original: "Audio/Sax jingles/jingles_SAX13.ogg",
    processing: RESAMPLED,
    sourceSha256: "9a7d20a4e7d3196cded11bac0de584f230264a4bdb695a8b136493dff8f273d8",
    sha256: "3ef31a938bc07118d7178d75298dbd41cf1e13a5ae3950cf36d38f51a629c525",
    bytes: 6730,
  },
  {
    id: "draw",
    file: "draw.mp3",
    pack: "music-jingles",
    original: "Audio/Pizzicato jingles/jingles_PIZZI03.ogg",
    processing: RESAMPLED,
    sourceSha256: "88da900ec74a79fb845f2dcf2068383998833a9ee1b87a23f074924781af5700",
    sha256: "d648c8b117ceec2004c6de1f1543b9cdaf53e66ea79adc7b478e7f4020bee445",
    bytes: 9656,
  },
  {
    id: "puzzle-solved",
    file: "puzzle-solved.mp3",
    pack: "music-jingles",
    original: "Audio/Steel jingles/jingles_STEEL07.ogg",
    processing: RESAMPLED,
    sourceSha256: "206b5cb18870c1faa393047cb857eda28441b9682380c9eb5910119ea04c2ece",
    sha256: "b2a0f0bc04260dea27f7510ace70c88bfd54e749d98b4a2f97da1dcbb5459ec8",
    bytes: 12999,
  },
  {
    id: "puzzle-wrong",
    file: "puzzle-wrong.mp3",
    pack: "interface-sounds",
    original: "Audio/error_006.ogg",
    processing: RESAMPLED,
    sourceSha256: "a97513d7fd2b12b1210c423be943b4c1ab0e899b11db95855e9b74836e646ae0",
    sha256: "86271e22116e54a18ed6d485f7a5a134708fa582f8ba9e2f5d256122d289ce35",
    bytes: 4640,
  },
  {
    id: "star",
    file: "star.mp3",
    pack: "interface-sounds",
    original: "Audio/glass_004.ogg",
    processing: RESAMPLED,
    sourceSha256: "2379b58f953e3d86982aa8cddcae763022c6258e9820171bf905ce58b4e97766",
    sha256: "ba552fb0173fd4dde747872eb8290960f8872464f363c8147d4e61d72b070dcd",
    bytes: 6103,
  },
  {
    id: "unlock",
    file: "unlock.mp3",
    pack: "music-jingles",
    original: "Audio/Steel jingles/jingles_STEEL06.ogg",
    processing: RESAMPLED,
    sourceSha256: "7a332720d8a70ac87fe1eae55e440466c2b9a3b39068a946faa30da7753b1df8",
    sha256: "ce1f5222baba848f803b858d58a4d5c69965855f5378e752279a8c145017e57d",
    bytes: 11536,
  },
  {
    id: "calm-loop",
    file: "calm-loop.mp3",
    pack: "calm-loop",
    original: "Relaxing_0.mp3",
    processing: "none (shipped unmodified)",
    sourceSha256: "1d7e386c079d4add6b3b1592054846e4977035f26844466e409467c6dc7bdbde",
    sha256: "1d7e386c079d4add6b3b1592054846e4977035f26844466e409467c6dc7bdbde",
    bytes: 314222,
  },
];
