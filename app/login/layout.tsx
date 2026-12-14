import type { Metadata } from 'next';
import SupabaseRuntimeConfig from '@/app/components/SupabaseRuntimeConfig';

export const metadata: Metadata = {
  title: 'Sign In',
  robots: {
    index: false,
    follow: false,
  },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SupabaseRuntimeConfig />
      {children}
    </>
  );
}
