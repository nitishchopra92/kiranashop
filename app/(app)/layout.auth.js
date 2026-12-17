/*
 * Login ke peeche wale saare pages (bill, menu) yahan se guzarte hain.
 * proxy.js pehle hi rok deta hai; ye doosri, pakki jaanch hai server par.
 */
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE, verifySession } from '@/lib/auth';

export default async function ProtectedLayout({ children }) {
  const store = await cookies();
  if (!(await verifySession(store.get(COOKIE)?.value))) redirect('/login');
  return children;
}
