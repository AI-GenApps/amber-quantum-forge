interface ImportMetaEnv {
  readonly VITE_GAME_MEASUREMENT_ID?: string;
  readonly VITE_GAME_SLUG?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
