// app/api/auth/github/route.ts
// Step 1: Redirect user to GitHub OAuth authorization page

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { encrypt } from '@/lib/crypto';

export async function GET(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL('/auth/login', request.url));
  }

  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get('projectId') ?? '';
  const orgId = searchParams.get('orgId') ?? '';

  // CSRF state token: encrypt user ID + project/org context
  const statePayload = JSON.stringify({
    userId: user.id,
    projectId,
    orgId,
    nonce: crypto.randomUUID(),
  });
  const state = encrypt(statePayload);

  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json({ error: 'GitHub OAuth not configured' }, { status: 500 });
  }

  const callbackUrl = process.env.GITHUB_CALLBACK_URL
    ?? `${process.env.NEXTAUTH_URL}/api/auth/github/callback`;

  const githubAuthUrl = new URL('https://github.com/login/oauth/authorize');
  githubAuthUrl.searchParams.set('client_id', clientId);
  githubAuthUrl.searchParams.set('redirect_uri', callbackUrl);
  githubAuthUrl.searchParams.set('scope', 'repo read:org read:user user:email');
  githubAuthUrl.searchParams.set('state', encodeURIComponent(state));

  return NextResponse.redirect(githubAuthUrl.toString());
}
