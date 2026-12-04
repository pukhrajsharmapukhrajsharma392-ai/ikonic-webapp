import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { authOptions } from '@/lib/auth';
import { isGoogleOAuthConfigured } from '@/lib/env';
import { getDashboardPathForRole, normalizeRole } from '@/lib/permissions';
import { sanitizeCallbackUrl } from '@/lib/utils';
import AuthForm from '@/components/portal/AuthForm';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { callbackUrl?: string; error?: string };
}) {
  const session = await getServerSession(authOptions);
  if (session?.user?.id && !session.revoked) {
    const role = normalizeRole(session.user.role);
    if (role === 'STUDENT' && !session.user.registrationCompleted) {
      redirect('/register-profile');
    }
    redirect(getDashboardPathForRole(role));
  }

  const googleReady = isGoogleOAuthConfigured();
  const safeCallbackUrl = sanitizeCallbackUrl(searchParams.callbackUrl);

  return (
    <div className="min-h-screen bg-[#eeeef0] text-[#171717] py-10 px-4 flex flex-col justify-center">
      <div className="max-w-4xl w-full mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#e8e8eb] text-xs font-semibold text-[#171717] hover:bg-[#f4f4f5] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Ikonic Education</span>
          </Link>

          <div className="flex items-center gap-2">
            <img
              src="/images/ikonic-logo.jpg"
              alt="Ikonic Education logo"
              className="h-9 w-auto object-contain mix-blend-multiply"
            />
            <span className="font-sans font-bold text-base text-[#171717]">
              Ikonic <span className="text-[#163a70]">Education</span>
            </span>
          </div>
        </div>

        <AuthForm
          googleReady={googleReady}
          callbackUrl={safeCallbackUrl}
          initialError={searchParams.error}
        />
      </div>
    </div>
  );
}
