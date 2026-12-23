// 가게나와 사이트 워커: 정적 파일은 그대로 내보내고, /kakao 만 처리합니다.
// /kakao = 카카오톡 채널 챗봇(챗봇 관리자센터) 스킬 주소.
// 사장님이 채널에 보낸 말·사진을 구글 시트 '요청' 탭에 저장하고 대표에게 알림 메일을 보냅니다.
// 카카오는 5초 안에 답을 받아야 해서, 먼저 '받았어요'로 답하고 저장은 뒤에서 합니다.
const API = 'https://script.google.com/macros/s/AKfycbw08okSrQ7a890nRCkGaZEAYYH2ckxcdjx5xtAMCd4w2apOgbNmggWFlQ0nWIYfcz6Zfw/exec';

function reply(text) {
  return new Response(JSON.stringify({ version: '2.0', template: { outputs: [{ simpleText: { text } }] } }),
    { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/kakao') {
      if (request.method !== 'POST') return new Response('ok');
      let body;
      try { body = await request.json(); } catch (e) { return reply('잠깐 문제가 생겼어요. 다시 보내 주세요.'); }
      const ur = body.userRequest || {};
      const user = (ur.user && ur.user.id) || '';
      const text = String(ur.utterance || '').slice(0, 2000);
      // 사진은 카카오 이미지 주소로 옵니다(params 또는 말 자체가 주소)
      const p = (body.action && (body.action.params || body.action.detailParams)) || {};
      const media = Object.values(p).map(v => typeof v === 'string' ? v : (v && v.value) || '').filter(v => /^https?:\/\//.test(v));
      if (!user || (!text && !media.length)) return reply('받았어요.');
      ctx.waitUntil(fetch(API, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'kakao', user, text, media })
      }).catch(() => {}));
      return reply('받았어요. 담당자에게 바로 전달했고, 보내 주신 내용은 모두 저장돼요. 확인하고 답 드릴게요.\n\n처음 보내시면 가게 이름도 한 번 적어 주세요.');
    }
    return env.ASSETS.fetch(request);
  }
};
