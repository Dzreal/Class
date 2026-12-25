// 用自设密码换取 GitHub Token。网页文件由 Cloudflare 直接返回，只有找不到对应文件的请求才会到这里。
// 需要在 Cloudflare 后台（class → Settings → Variables and Secrets）填写两个 Secret：
//   LOGIN_PASSWORD  自设的登录密码，至少 8 位
//   GITHUB_TOKEN    只能访问 Class-Data 的 GitHub Token
// 两者都不能写进代码，这个仓库是公开的。
import { DurableObject } from 'cloudflare:workers';

const MIN_PASSWORD = 8;
const MINUTE = 60 * 1000;
const PER_IP = { max: 5, lock: 15 * MINUTE };  // 同一网络连续错 5 次，锁 15 分钟
const TOTAL = { max: 30, lock: 60 * MINUTE };  // 所有网络一小时内共错 30 次，全部锁 1 小时，防止换着 IP 猜

const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// 先各自算成等长的摘要再比较，比较用时不会透露密码内容
async function samePassword(a, b) {
    const digest = text => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    const [x, y] = await Promise.all([digest(a), digest(b)]);
    return crypto.subtle.timingSafeEqual(x, y);
}

async function login(request, env) {
    if (request.method !== 'POST') return reply(405, { error: 'method' });
    // 只接受 JSON：别的网站无法借用访客的浏览器悄悄提交
    if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return reply(415, { error: 'type' });

    const secret = String(env.LOGIN_PASSWORD || '').trim();
    const token = String(env.GITHUB_TOKEN || '').trim();
    if (!secret || !token) return reply(503, { error: 'setup' });
    if (secret.length < MIN_PASSWORD) return reply(503, { error: 'short' });

    let password = '';
    try { password = String((await request.json()).password ?? '').trim(); } catch (e) { /* 按空密码处理 */ }
    if (!password || password.length > 200) return reply(400, { error: 'empty' });

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const guard = env.LOGIN_GUARD.get(env.LOGIN_GUARD.idFromName('login'));
    const result = await guard.attempt(ip, await samePassword(password, secret));
    if (result.locked) return reply(429, { error: 'locked', minutes: result.minutes });
    if (!result.ok) return reply(401, { error: 'wrong', left: result.left });
    return reply(200, { token });
}

export default {
    async fetch(request, env) {
        if (new URL(request.url).pathname === '/api/login') return login(request, env);
        return env.ASSETS.fetch(request);
    }
};

// 全站只有一个实例，所有登录都经过它，所以次数是准确的。锁定期间即使密码正确也不放行。
export class LoginGuard extends DurableObject {
    attempt(ip, ok) {
        const kv = this.ctx.storage.kv, now = Date.now();
        const read = key => {
            const saved = kv.get(key);
            return saved && saved.until > now ? saved : { count: 0, until: 0 };
        };
        const mine = read('ip:' + ip), all = read('all');
        const lockedUntil = Math.max(mine.count >= PER_IP.max ? mine.until : 0, all.count >= TOTAL.max ? all.until : 0);
        if (lockedUntil) return { locked: true, minutes: Math.ceil((lockedUntil - now) / MINUTE) };

        if (ok) { kv.delete('ip:' + ip); return { ok: true }; }

        // 顺手清掉过期的记录
        for (const [key, value] of [...kv.list()]) if (value.until <= now) kv.delete(key);
        mine.count++; mine.until = now + PER_IP.lock;
        all.count++;
        if (!all.until || all.count >= TOTAL.max) all.until = now + TOTAL.lock;
        kv.put('ip:' + ip, mine);
        kv.put('all', all);
        if (mine.count >= PER_IP.max) return { locked: true, minutes: PER_IP.lock / MINUTE };
        return { ok: false, left: PER_IP.max - mine.count };
    }
}
