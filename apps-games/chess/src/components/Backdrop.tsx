import { useSettingsView } from "../app/hooks";
import { ArtImage } from "../art/ArtImage";
import type { SlotId } from "../art/slots";
import { effectiveAppTheme } from "../theme/appThemes";

/**
 * Screen backdrop. Shatranj Royale shows the painted art; the other themes use the code-drawn
 * scenes in their own colours, so indigo art never sits behind a light or green interface.
 */
export function Backdrop({ slot }: { readonly slot: SlotId }) {
  const settings = useSettingsView();
  const painted = effectiveAppTheme(settings.appTheme, settings.highContrast).backdrop === null;
  return (
    <div class="ch-backdrop" data-backdrop-slot={slot} aria-hidden="true">
      <ArtImage slot={slot} class="ch-backdrop-art" codeDrawn={!painted} />
    </div>
  );
}
