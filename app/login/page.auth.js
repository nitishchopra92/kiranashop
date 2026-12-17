import LoginForm from '@/components/LoginForm';
import { authConfigured, safeNext } from '@/lib/auth';

export const metadata = { title: 'Login - Kirana Bill' };

export default async function LoginPage({ searchParams }) {
  const sp = await searchParams;
  const errors = {
    wrong: 'ID ya password galat hai.',
    config: 'Server par LOGIN_ID, LOGIN_PASSWORD aur AUTH_SECRET set nahi hain.'
  };
  return <LoginForm next={safeNext(sp?.next)} configured={authConfigured()} initialError={errors[sp?.error] || ''} />;
}
