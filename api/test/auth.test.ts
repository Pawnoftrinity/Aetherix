import { beforeAll, describe, expect, it } from 'vitest';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWTVerifyGetKey } from 'jose';
import { authenticate } from '../src/auth';

const env = {
  ACCESS_TEAM_DOMAIN: 'team.example.cloudflareaccess.com',
  ACCESS_AUD: 'test-aud',
  ALLOWED_EMAIL: 'owner@example.com',
};
const issuer = `https://${env.ACCESS_TEAM_DOMAIN}`;

let key: CryptoKey;
let otherKey: CryptoKey;
let keys: JWTVerifyGetKey;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  key = pair.privateKey;
  otherKey = (await generateKeyPair('RS256')).privateKey;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), alg: 'RS256' }] });
});

function sign(
  o: { email?: string; aud?: string; iss?: string; exp?: string; signWith?: CryptoKey } = {},
) {
  return new SignJWT(o.email === '' ? {} : { email: o.email ?? 'owner@example.com' })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(o.iss ?? issuer)
    .setAudience(o.aud ?? 'test-aud')
    .setIssuedAt()
    .setExpirationTime(o.exp ?? '5m')
    .sign(o.signWith ?? key);
}

const run = (token?: string, e: object = env) =>
  authenticate(
    new Request('https://app.example/api/me', {
      headers: token ? { 'Cf-Access-Jwt-Assertion': token } : {},
    }),
    e,
    () => keys,
  );

describe('authenticate', () => {
  it('accepts a valid token for the allowed email', async () => {
    const r = await run(await sign({ email: 'Owner@Example.com' }));
    expect(r.ok && r.identity.email).toBe('owner@example.com');
  });

  it.each(['ACCESS_TEAM_DOMAIN', 'ACCESS_AUD', 'ALLOWED_EMAIL'])('fails closed without %s', async (name) => {
    expect(await run(await sign(), { ...env, [name]: '' })).toMatchObject({ ok: false, status: 503 });
  });

  it('rejects a request without a token', async () => {
    expect(await run()).toMatchObject({ ok: false, status: 401 });
  });

  it.each([
    ['wrong audience', { aud: 'someone-else' }],
    ['wrong issuer', { iss: 'https://evil.example' }],
    ['expired', { exp: '-1m' }],
  ])('rejects: %s', async (_name, opts) => {
    expect(await run(await sign(opts))).toMatchObject({ ok: false, status: 401 });
  });

  it('rejects a token signed by another key', async () => {
    expect(await run(await sign({ signWith: otherKey }))).toMatchObject({ ok: false, status: 401 });
  });

  it('rejects another email, and a token with no email', async () => {
    expect(await run(await sign({ email: 'intruder@example.com' }))).toMatchObject({ status: 403 });
    expect(await run(await sign({ email: '' }))).toMatchObject({ status: 403 });
  });
});
