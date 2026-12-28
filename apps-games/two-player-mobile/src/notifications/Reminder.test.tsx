import { render } from "preact";
import { act } from "preact/test-utils";
import { expect, test, vi } from "vitest";
import { Reminder } from "./Reminder";
import { id } from "./time";

const fake = vi.hoisted(() => ({
  checkPermissions: vi.fn().mockResolvedValue({ display: "prompt" }),
  getPending: vi.fn().mockResolvedValue({ notifications: [] }),
  requestPermissions: vi
    .fn()
    .mockResolvedValueOnce({ display: "denied" })
    .mockResolvedValue({ display: "granted" }),
  schedule: vi.fn().mockResolvedValue({}),
  cancel: vi.fn().mockResolvedValue({}),
}));
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: fake }));
test("shows the time before consent, handles denial, replaces one private reminder and cancels", async () => {
  const root = document.createElement("section");
  document.body.append(root);
  const click = async (label: string) => {
    const button = [...root.querySelectorAll("button")].find((b) => b.textContent === label);
    if (!button || button.disabled) throw Error("Unavailable: " + label);
    await act(async () => {
      button.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  };
  render(<Reminder slug="chess" />, root);
  expect(fake.checkPermissions).not.toHaveBeenCalled();
  await click("Remind me tomorrow");
  expect(root.querySelector("dialog strong")?.textContent).toBeTruthy();
  expect(fake.requestPermissions).not.toHaveBeenCalled();
  await click("Set reminder");
  expect(fake.schedule).not.toHaveBeenCalled();
  expect(root.textContent).toContain("Open phone settings");
  await click("Set reminder");
  fake.getPending.mockResolvedValue({ notifications: [{ id }] });
  await click("Replace reminder");
  expect(fake.schedule).toHaveBeenCalledTimes(2);
  for (const [request] of fake.schedule.mock.calls) {
    expect(request.notifications).toHaveLength(1);
    expect(request.notifications[0]).toMatchObject({
      id,
      isExactNotification: false,
      schedule: { at: expect.any(Date) },
    });
    expect(request.notifications[0].extra).toEqual({ slug: "chess" });
  }
  await click("Cancel reminder");
  expect(fake.cancel).toHaveBeenCalledWith({ notifications: [{ id }] });
  expect(root.textContent).toContain("Reminder cancelled");
  render(null, root);
  root.remove();
});
