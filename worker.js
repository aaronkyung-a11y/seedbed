// Seedbed 중계 서버 (Cloudflare Worker)
// 하는 일: BytePlus API 키를 서버에 숨기고, 접속 코드가 맞는 요청만 BytePlus로 전달해요.
//
// 필수 설정 (Worker › Settings › Variables and Secrets)
//   ARK_API_KEY  (Secret)  BytePlus ModelArk API 키
//   ACCESS_CODE  (Secret)  사이트에 넣을 접속 코드. 길고 추측하기 어렵게.
// 선택 설정
//   BUCKET           (R2 바인딩)  참고 '영상'을 올릴 때 필요. 이미지·오디오만 쓰면 없어도 돼요.
//   ALLOWED_ORIGINS  (변수)       이 사이트 주소에서 온 요청만 받기. 예: https://아이디.github.io
//   ARK_BASE         (변수)       BytePlus API 주소를 바꿀 때만.

const ARK_DEFAULT = 'https://ark.ap-southeast.bytepluses.com/api/v3';
const API_PATHS = [/^\/contents\/generations\/tasks(\/[A-Za-z0-9_\-]+)?$/, /^\/images\/generations$/];

export default {
  async fetch(req, env) {
    try {
      return await handle(req, env);
    } catch (e) {
      // 처리 중 예외가 나도 브라우저가 읽을 수 있게 CORS 헤더를 붙여 돌려줘요
      return new Response(JSON.stringify({ error: { code: 'RelayError', message: '중계 서버 처리 중 오류: ' + String((e && e.message) || e).slice(0, 200) } }), {
        status: 502,
        headers: { 'Access-Control-Allow-Origin': req.headers.get('Origin') || '*', 'Content-Type': 'application/json; charset=utf-8', 'Vary': 'Origin' }
      });
    }
  }
};

async function handle(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin');
    const allow = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);
    const originOk = !allow.length || !origin || allow.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': origin && originOk ? origin : '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,X-Access-Code',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin'
    };
    const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
    const fail = (s, code, message) => json({ error: { code, message } }, s);

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    // 올려둔 참고 영상 공개 읽기 (BytePlus 서버가 이 주소로 가져가요. 주소는 추측 불가능한 무작위 이름)
    if (url.pathname.startsWith('/f/') && req.method === 'GET') {
      if (!env.BUCKET) return fail(404, 'NoBucket', 'R2 버킷이 연결되지 않았어요');
      const obj = await env.BUCKET.get(url.pathname.slice(3));
      if (!obj) return fail(404, 'NotFound', '파일이 없어요');
      const h = new Headers(cors);
      obj.writeHttpMetadata(h);
      h.set('Cache-Control', 'public, max-age=86400');
      return new Response(obj.body, { headers: h });
    }

    if (!originOk) return fail(403, 'OriginDenied', '허용되지 않은 사이트에서 온 요청이에요');
    if (!env.ACCESS_CODE || !env.ARK_API_KEY) return fail(500, 'NotConfigured', '중계 서버에 ARK_API_KEY와 ACCESS_CODE를 설정해주세요');
    if (!same(req.headers.get('X-Access-Code') || '', env.ACCESS_CODE)) return fail(401, 'AccessDenied', '접속 코드가 맞지 않아요');

    if (url.pathname === '/ping') return json({ ok: true, r2: !!env.BUCKET });

    // BytePlus API 중계 (영상 작업 만들기·조회·취소, 이미지 생성만 허용)
    if (url.pathname.startsWith('/api/')) {
      const p = url.pathname.slice(4);
      if (!API_PATHS.some(r => r.test(p))) return fail(404, 'NotAllowed', '허용되지 않은 경로예요');
      const hasBody = !['GET', 'HEAD', 'DELETE'].includes(req.method);
      const r = await fetch((env.ARK_BASE || ARK_DEFAULT) + p + url.search, {
        method: req.method,
        headers: { Authorization: 'Bearer ' + env.ARK_API_KEY, 'Content-Type': 'application/json' },
        body: hasBody ? req.body : undefined
      });
      return new Response(r.body, { status: r.status, headers: { ...cors, 'Content-Type': r.headers.get('Content-Type') || 'application/json' } });
    }

    // 결과물 내려받기 중계 (브라우저가 BytePlus 저장소에서 직접 못 받을 때)
    if (url.pathname === '/media' && req.method === 'GET') {
      let t;
      try { t = new URL(url.searchParams.get('u') || ''); } catch { return fail(400, 'BadUrl', '주소가 잘못됐어요'); }
      if (t.protocol !== 'https:') return fail(400, 'BadUrl', 'https 주소만 돼요');
      const r = await fetch(t.toString());
      if (!r.ok) return fail(r.status, 'FetchFailed', '원본을 받지 못했어요 (' + r.status + ')');
      return new Response(r.body, { headers: { ...cors, 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } });
    }

    // 참고 영상 올리기 (R2)
    if (url.pathname === '/upload' && req.method === 'PUT') {
      if (!env.BUCKET) return fail(501, 'NoBucket', '참고 영상을 쓰려면 중계 서버에 R2 버킷(BUCKET)을 연결해주세요');
      const ext = (url.searchParams.get('ext') || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
      const key = crypto.randomUUID().replace(/-/g, '') + '.' + ext;
      await env.BUCKET.put(key, req.body, { httpMetadata: { contentType: req.headers.get('Content-Type') || 'application/octet-stream' } });
      return json({ url: url.origin + '/f/' + key });
    }

    return fail(404, 'NotFound', '없는 경로예요');
}

function same(a, b) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
