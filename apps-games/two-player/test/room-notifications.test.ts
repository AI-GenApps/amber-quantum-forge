import { afterEach, expect, it, vi } from "vitest";
import {
  clearNotifications,
  getNotifications,
  notify,
} from "../../two-player-shared/src/shell/notifications";

afterEach(clearNotifications);
it("keeps a pending approval actionable after four newer toasts", () => {
  const approve = vi.fn();
  notify({
    id: "approval",
    text: "Friend wants to join",
    persistent: true,
    actions: [{ label: "Approve", onClick: approve }],
  });
  for (let i = 0; i < 4; i++) notify({ text: "Copied" });
  const approval = getNotifications().find((n) => n.id === "approval");
  approval?.actions?.[0]?.onClick();
  expect(approve).toHaveBeenCalledOnce();
});
