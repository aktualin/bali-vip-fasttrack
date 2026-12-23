import { hash } from "bcryptjs";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// Never expose passwordHash to clients.
const publicAdminSelect = {
  id: true,
  email: true,
  name: true,
  createdAt: true,
} as const;

const createAdminSchema = z.object({
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().min(1).optional(),
});

/**
 * Admin-only API: list administrators.
 * Authorization is verified here, close to the data — never rely on
 * proxy.ts alone. Reading auth() makes this handler run at request time.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const users = await prisma.adminUser.findMany({
    select: publicAdminSelect,
    orderBy: { createdAt: "desc" },
  });

  return Response.json({ users });
}

/**
 * Admin-only API: create an administrator account.
 * Body: { email, password (min 8 chars), name? }
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = createAdminSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid payload", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const { email, password, name } = parsed.data;

  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    return Response.json({ error: "Email already in use" }, { status: 409 });
  }

  const user = await prisma.adminUser.create({
    data: {
      email,
      name,
      passwordHash: await hash(password, 10),
    },
    select: publicAdminSelect,
  });

  return Response.json({ user }, { status: 201 });
}
