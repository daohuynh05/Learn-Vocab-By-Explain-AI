import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { hashApiToken } from '@/lib/crypto';
import { LOCAL_DEMO_USER_ID, LocalFileRepository } from './local-repo';
import type { AppRepository } from './repository';
import { SupabaseRepository } from './supabase-repo';

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

let localRepoSingleton: LocalFileRepository | null = null;

export function getRepository(): AppRepository {
  if (isSupabaseConfigured()) {
    return new SupabaseRepository();
  }
  if (!localRepoSingleton) {
    localRepoSingleton = new LocalFileRepository();
  }
  return localRepoSingleton;
}

export interface AuthContext {
  userId: string;
  repo: AppRepository;
  authMethod: 'session' | 'api_token' | 'local_demo';
}

/**
 * Resolve authenticated user from either:
 * 1. `Authorization: Bearer lvai_...` (iOS Shortcut & Auto_Vocab_Study4 Extension)
 * 2. Supabase Auth cookie session (Web App in Supabase mode)
 * 3. Instant Local Demo User (when Supabase env vars are not configured)
 */
export async function resolveAuthContext(request?: Request): Promise<AuthContext | null> {
  const repo = getRepository();

  const authHeader = request?.headers.get('authorization') || '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const rawToken = authHeader.slice(7).trim();
    if (!rawToken) return null;
    const tokenHash = hashApiToken(rawToken);
    const userId = await repo.resolveUserIdByTokenHash(tokenHash);
    if (!userId) return null;
    return { userId, repo, authMethod: 'api_token' };
  }

  if (!isSupabaseConfigured()) {
    return { userId: LOCAL_DEMO_USER_ID, repo, authMethod: 'local_demo' };
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Read-only in Server Components
          }
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;
  return { userId: user.id, repo, authMethod: 'session' };
}
