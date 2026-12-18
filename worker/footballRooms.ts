import type { Hono } from 'hono';
import { bad, bearerToken, rateLimited, sha256, type Bindings } from './lib';

const invitePattern = /^[0-9a-f]{32}$/;
const token = () => crypto.randomUUID().replaceAll('-', '');

async function readSdp(request: Request) {
  if (!request.body || !request.headers.get('content-type')?.startsWith('text/plain')) return '';
  const decoder = new TextDecoder();
  const reader = request.body.getReader();
  let bytes = 0, sdp = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 24_000) { await reader.cancel(); return ''; }
      sdp += decoder.decode(value, { stream: true });
    }
    sdp += decoder.decode();
    return sdp.startsWith('v=0\r\n') && sdp.includes('\r\nm=application ') ? sdp : '';
  } finally { reader.releaseLock(); }
}

export function mountFootballRooms(app: Hono<{ Bindings: Bindings }>) {
  app.post('/football/rooms', async c => {
    if (await rateLimited(c, 'football-create', 16, 600)) return bad(c, '잠시 후 다시 방을 만들어 주세요.', 429);
    const offer = await readSdp(c.req.raw);
    if (!offer) return bad(c, '연결 정보를 만들지 못했어요. 다시 시도해 주세요.');
    const id = token(), hostKey = token(), now = Date.now();
    await c.env.DB.batch([
      c.env.DB.prepare('DELETE FROM football_invites WHERE id IN (SELECT id FROM football_invites WHERE expires_at <= ? LIMIT 50)').bind(now),
      c.env.DB.prepare('INSERT INTO football_invites (id, host_digest, offer, expires_at) VALUES (?, ?, ?, ?)').bind(id, await sha256(hostKey), offer, now + 600_000),
    ]);
    return c.json({ id, hostKey }, 201);
  });

  app.get('/football/rooms/:id', async c => {
    const id = c.req.param('id');
    const missing = () => bad(c, '초대 링크가 만료됐거나 이미 사용됐어요. 새 링크를 받아 주세요.', 404);
    if (!invitePattern.test(id)) return missing();
    const key = bearerToken(c.req.header('authorization'));
    if (key) {
      if (!invitePattern.test(key)) return missing();
      const row = await c.env.DB.prepare('SELECT answer FROM football_invites WHERE id = ? AND host_digest = ? AND expires_at > ?').bind(id, await sha256(key), Date.now()).first<{answer:string|null}>();
      return row ? c.json(row) : missing();
    }
    const row = await c.env.DB.prepare('SELECT offer FROM football_invites WHERE id = ? AND answer IS NULL AND expires_at > ?').bind(id, Date.now()).first<{offer:string}>();
    return row ? c.json(row) : missing();
  });

  app.put('/football/rooms/:id', async c => {
    const id = c.req.param('id');
    if (!invitePattern.test(id)) return bad(c, '잘못된 초대 링크예요.', 404);
    if (await rateLimited(c, 'football-join', 28, 600)) return bad(c, '잠시 후 다시 참가해 주세요.', 429);
    const answer = await readSdp(c.req.raw);
    if (!answer) return bad(c, '참가 정보를 만들지 못했어요. 다시 시도해 주세요.');
    const result = await c.env.DB.prepare('UPDATE football_invites SET answer = ? WHERE id = ? AND answer IS NULL AND expires_at > ?').bind(answer, id, Date.now()).run();
    return result.meta.changes ? c.json({ok:true}) : bad(c, '다른 친구가 참가했거나 초대가 만료됐어요.', 409);
  });

  app.delete('/football/rooms/:id', async c => {
    const id=c.req.param('id'), key=bearerToken(c.req.header('authorization'));
    if(invitePattern.test(id)&&invitePattern.test(key)) await c.env.DB.prepare('DELETE FROM football_invites WHERE id = ? AND host_digest = ?').bind(id,await sha256(key)).run();
    return c.body(null,204);
  });
}
