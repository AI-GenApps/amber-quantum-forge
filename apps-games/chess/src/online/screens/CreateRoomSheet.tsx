import { type TimeControl, timeControl } from "@web-games/chess-core";
import { Button, Toggle } from "@web-games/kit";
import { useState } from "preact/hooks";
import { TimeControlPicker } from "../../screens/TimeControlPicker";
import { t } from "../../strings";
import { AppSheet } from "../../ui/AppSheet";

export interface CreateRoomSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onCreate: (control: TimeControl | null, rated: boolean) => void;
}

/** Private rooms take any time control, including a custom one or none at all; casual by default. */
export function CreateRoomSheet({ open, onClose, onCreate }: CreateRoomSheetProps) {
  const [control, setControl] = useState<TimeControl | null>(timeControl(10, 0));
  const [rated, setRated] = useState(false);
  return (
    <AppSheet open={open} onClose={onClose} title={t("online.room.createTitle")}>
      <TimeControlPicker value={control} onChange={setControl} />
      <div class="ch-group">
        <Toggle label={t("online.rated")} checked={rated} onChange={setRated} />
        <p class="ch-muted ch-help">{t("online.ratedHelp")}</p>
      </div>
      <div class="ch-actions">
        <Button variant="secondary" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button variant="primary" onClick={() => onCreate(control, rated)}>
          {t("online.room.start")}
        </Button>
      </div>
    </AppSheet>
  );
}
