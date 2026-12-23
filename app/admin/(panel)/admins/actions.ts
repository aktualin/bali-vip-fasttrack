"use server";

import { hash } from "bcryptjs";
import { refresh } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

export interface AdminFormState {
  error: string | null;
}

const createAdminSchema = z.object({
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().trim().min(1).optional().or(z.literal("")),
});

export async function createAdmin(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();

  const parsed = createAdminSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }
  const { email, password, name } = parsed.data;

  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    return { error: "An admin with this email already exists." };
  }

  await prisma.adminUser.create({
    data: { email, name: name || null, passwordHash: await hash(password, 10) },
  });
  refresh();
  return { error: null };
}

export async function deleteAdmin(id: string): Promise<{ error: string | null }> {
  const session = await requireAdmin();

  if (session.user.id === id) {
    return { error: "You cannot delete your own account." };
  }
  const adminCount = await prisma.adminUser.count();
  if (adminCount <= 1) {
    return { error: "The last remaining admin cannot be deleted." };
  }

  await prisma.adminUser.delete({ where: { id } });
  refresh();
  return { error: null };
}
