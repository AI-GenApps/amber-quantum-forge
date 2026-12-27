import { fail } from "./http";
export async function admit(req: Request, percent: number, create: () => Promise<Response>) {
  if (!Number.isInteger(percent) || percent <= 0 || percent > 100) return fail("closed", 403);
  if (percent === 100) return create();
  const existing = req.headers
    .get("Cookie")
    ?.match(/(?:^|;\s*)__Host-duo-bucket=(\d{1,2})(?:;|$)/)?.[1];
  const bucket = existing === undefined ? Math.floor(Math.random() * 100) : Number(existing);
  const response = bucket < percent ? await create() : fail("closed", 403);
  if (existing !== undefined) return response;
  const assigned = new Response(response.body, response);
  assigned.headers.append(
    "Set-Cookie",
    `__Host-duo-bucket=${bucket}; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`,
  );
  return assigned;
}
