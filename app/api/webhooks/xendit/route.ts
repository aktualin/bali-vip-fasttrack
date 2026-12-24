import { notification, validCallback } from "@/lib/payments/xendit";
import { settleSession } from "@/lib/payments/settle";

export async function POST(request: Request) {
  if (!validCallback(request.headers.get("x-callback-token"))) {
    return new Response(null, { status: 401 });
  }
  const parsed = notification.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const result = await settleSession(parsed.data.data);
  if (result === "retry") return new Response(null, { status: 503 });
  if (result === "mismatch") return new Response(null, { status: 409 });
  return Response.json({ received: true });
}
