// app/api/auth/github/callback/route.ts
// Step 2: Handle GitHub OAuth callback, store encrypted token

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { encrypt, decrypt } from '@/lib/crypto';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const stateParam = searchParams.get('state');

  if (!code || !stateParam) {
    return NextResponse.redirect('/dashboard?error=github_oauth_missing_params');
  }

  // 1. Verify CSRF state
  let stateData: { userId: string; projectId: string; orgId: string; nonce: string };
  try {
    const decrypted = decrypt(decodeURIComponent(stateParam));
    stateData = JSON.parse(decrypted);
  } catch {
    return NextResponse.redirect('/dashboard?error=github_oauth_invalid_state');
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user || user.id !== stateData.userId) {
    return NextResponse.redirect('/auth/login?error=github_oauth_user_mismatch');
  }

  // 2. Exchange code for access_token
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: process.env.GITHUB_CALLBACK_URL,
    }),
  });

  const tokenData = await tokenRes.json();
  if (tokenData.error || !tokenData.access_token) {
    console.error('GitHub token exchange failed:', tokenData);
    return NextResponse.redirect(
      `/projects/${stateData.projectId}/sources?error=github_token_failed`
    );
  }

  const accessToken: string = tokenData.access_token;

  // 3. Fetch GitHub user info
  const userRes = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `token ${accessToken}`,
      Accept: 'application/vnd.github.v3+json',
    },
  });
  const githubUser = await userRes.json();

  // 4. Fetch user email (separate endpoint)
  let githubEmail: string | null = githubUser.email;
  if (!githubEmail) {
    const emailRes = await fetch('https://api.github.com/user/emails', {
      headers: { Authorization: `token ${accessToken}` },
    });
    const emails: Array<{ email: string; primary: boolean; verified: boolean }> =
      await emailRes.json();
    githubEmail = emails.find((e) => e.primary && e.verified)?.email ?? null;
  }

  // 5. Encrypt access_token
  const accessTokenEncrypted = encrypt(accessToken);

  // 6. Upsert into github_connections
  const { error: upsertError } = await supabase
    .from('github_connections')
    .upsert(
      {
        user_id: user.id,
        org_id: stateData.orgId || null,
        project_id: stateData.projectId || null,
        github_user_id: String(githubUser.id),
        github_username: githubUser.login,
        github_email: githubEmail,
        github_avatar_url: githubUser.avatar_url,
        access_token_encrypted: accessTokenEncrypted,
        scopes: (tokenData.scope ?? '').split(',').map((s: string) => s.trim()),
        connected_at: new Date().toISOString(),
        last_used_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,github_user_id', ignoreDuplicates: false }
    );

  if (upsertError) {
    console.error('GitHub connection upsert failed:', upsertError);
    return NextResponse.redirect(
      `/projects/${stateData.projectId}/sources?error=db_save_failed`
    );
  }

  // 7. Redirect back to sources page
  const redirectTo = stateData.projectId
    ? `/projects/${stateData.projectId}/sources?github=connected`
    : '/dashboard?github=connected';

  return NextResponse.redirect(new URL(redirectTo, request.url));
}
