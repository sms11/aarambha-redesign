'use server';

import { prisma } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { createSession, deleteSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientIp } from '@/lib/client-ip';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const TOO_MANY_ATTEMPTS = 'Too many login attempts. Please try again in 15 minutes.';

const loginSchema = z.object({
  email: z.string().email().max(100),
  password: z.string().min(1).max(100),
});

export async function login(
  _prevState: { error: string } | null,
  formData: FormData
): Promise<{ error: string }> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { error: 'Invalid email or password.' };
  }

  // Per-IP limit stops one source guessing many accounts; per-email limit
  // stops a distributed attack on the single admin account.
  const ip = await getClientIp();
  const email = parsed.data.email.toLowerCase();
  if (
    !checkRateLimit(`login-ip:${ip}`, { max: 20, windowMs: LOGIN_WINDOW_MS }) ||
    !checkRateLimit(`login-email:${email}`, { max: 10, windowMs: LOGIN_WINDOW_MS })
  ) {
    return { error: TOO_MANY_ATTEMPTS };
  }

  const user = await prisma.adminUser.findUnique({
    where: { email: parsed.data.email },
  });

  if (!user) {
    return { error: 'Invalid email or password.' };
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    return { error: 'Invalid email or password.' };
  }

  await createSession(user.id, user.email);
  redirect('/admin');
}

export async function logout() {
  await deleteSession();
  redirect('/admin/login');
}
