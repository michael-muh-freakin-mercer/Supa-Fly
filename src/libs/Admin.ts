import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import { Env } from './Env';

/**
 * Stops the request with a 404 unless the signed-in user is the admin in `ADMIN_USER_ID`.
 * With no admin set, nobody gets in.
 * @returns The admin's user id.
 */
export const requireAdmin = async () => {
  const { userId } = await auth();

  if (!Env.ADMIN_USER_ID || userId !== Env.ADMIN_USER_ID) {
    notFound();
  }

  return userId;
};
