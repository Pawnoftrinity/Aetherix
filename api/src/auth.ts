// The only file that knows about Cloudflare Access. Swap it to change sign-in later.
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

export interface AuthEnv {
  ACCESS_TEAM_DOMAIN?: string; // e.g. your-team.cloudflareaccess.com
  ACCESS_AUD?: string;         // Application Audience (AUD) tag
  ALLOWED_EMAIL?: string;      // one address, or several separated by commas
}

export interface Identity {
  email: string;
  sessionIat: number;
}

export type AuthResult =
  | { ok: true; identity: Identity }
  | { ok: false; status: 401 | 403 | 503; error: string };

const keySets = new Map<string, JWTVerifyGetKey>();

function remoteKeys(issuer: string): JWTVerifyGetKey {
  let keys = keySets.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    keySets.set(issuer, keys);
  }
  return keys;
}

export async function authenticate(
  request: Request,
  env: AuthEnv,
  getKeys: (issuer: string) => JWTVerifyGetKey = remoteKeys,
): Promise<AuthResult> {
  const team = env.ACCESS_TEAM_DOMAIN?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const aud = env.ACCESS_AUD?.trim();
  const allowed = (env.ALLOWED_EMAIL ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  // Fail closed: with any setting missing, nobody gets in.
  if (!team || !aud || allowed.length === 0) {
    return { ok: false, status: 503, error: 'Sign-in is not configured yet.' };
  }

  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return { ok: false, status: 401, error: 'Not signed in.' };

  const issuer = `https://${team}`;
  try {
    const { payload } = await jwtVerify(token, getKeys(issuer), {
      issuer,
      audience: aud,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'iat'],
    });
    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    if (!email || !allowed.includes(email)) {
      return { ok: false, status: 403, error: 'This account is not allowed.' };
    }
    return { ok: true, identity: { email, sessionIat: payload.iat! } };
  } catch {
    return { ok: false, status: 401, error: 'Your session is invalid or has expired.' };
  }
}
