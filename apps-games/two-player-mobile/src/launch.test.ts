import { expect, test, vi } from "vitest";
import { listen, offer } from "./launch";

test("coalesces duplicate cold and warm launch actions", () => {
  const receive = vi.fn();
  offer({ slug: "chess" });
  listen(receive);
  offer({ slug: "chess" });
  expect(receive).toHaveBeenCalledTimes(1);
  offer({ invite: "test" });
  offer({ invite: "test" });
  expect(receive).toHaveBeenCalledTimes(2);
});
