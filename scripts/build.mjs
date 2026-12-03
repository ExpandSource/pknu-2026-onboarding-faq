// faq/user-<GitHub 아이디>.md 를 읽어 site/ 에 웹페이지와 JSON을 만듭니다. 외부 패키지가 필요 없습니다.
// 형식이 틀린 파일은 건너뛰어 한 파일의 실수로 전체 배포가 멈추지 않게 합니다.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, lstatSync } from 'node:fs';

const REPO = 'https://github.com/ExpandSource/pknu-2026-onboarding-faq';
const escape = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function parse(text) {
  const parts = text.replace(/\r\n/g, '\n').split(/^#{1,2} +(.+?)\s*$/m);
  const heads = [];
  for (let i = 1; i < parts.length; i += 2) heads.push([parts[i], (parts[i + 1] ?? '').trim()]);
  const body = (name) => heads.find(([h]) => h === name)?.[1] ?? '';
  const question = heads[0]?.[0] === '질문' ? body('질문') : heads[0]?.[0] ?? '';
  const link = /\[([^\]]+)\]\(\.\.\/(docs\/[a-z-]+\.md)(#[^)\s]*)?\)/.exec(body('출처'));
  if (!question || ['답변', '출처'].includes(question)) throw new Error('질문이 없습니다');
  if (!body('답변')) throw new Error('답변이 없습니다');
  if (!link) throw new Error('출처에 ../docs/ 문서 링크가 없습니다');
  return { question, answer: body('답변'), source: link[2] + (link[3] ?? ''), sourceTitle: link[1] };
}

rmSync('site', { recursive: true, force: true });
mkdirSync('site/api/faq', { recursive: true });
const items = [];
for (const name of readdirSync('faq').sort()) {
  const id = /^user-([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\.md$/.exec(name)?.[1]?.toLowerCase();
  if (!id) { if (name !== 'template.md') console.warn(`건너뜀 faq/${name}: 파일 이름은 user-아이디.md 형식입니다`); continue; }
  try {
    const path = `faq/${name}`;
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.size > 20000) throw new Error('일반 텍스트 파일이 아니거나 너무 큽니다');
    if (items.some((item) => item.id === id)) throw new Error(`아이디 ${id}의 글이 이미 있습니다`);
    items.push({ id, ...parse(readFileSync(path, 'utf8')) });
  } catch (error) { console.warn(`건너뜀 faq/${name}: ${error.message}`); }
}
for (const item of items) writeFileSync(`site/api/faq/${item.id}.json`, JSON.stringify(item, null, 2));
writeFileSync('site/api/faq/index.json', JSON.stringify(items, null, 2));
const cards = items.map((i) => `<article id="faq-${i.id}"><p class="no">@${escape(i.id)}</p><h2>${escape(i.question)}</h2><p>${escape(i.answer).replace(/\n+/g, '<br>')}</p><p class="meta">출처 <a href="${REPO}/blob/main/${escape(i.source)}">${escape(i.sourceTitle)}</a> · <a href="api/faq/${i.id}.json">JSON 보기</a></p></article>`).join('\n');
writeFileSync('site/index.html', `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>모아랩 첫 출근 FAQ</title><style>
body{margin:0;background:#f4f6f3;color:#1f2a26;font:17px/1.7 Pretendard,"Malgun Gothic",system-ui,sans-serif;word-break:keep-all}
header{background:#12423a;color:#fff;padding:36px 20px}header>*,main{max-width:760px;margin:0 auto!important}h1{font-size:30px;margin:0 auto 6px}
main{padding:24px 20px 80px}article{background:#fff;border:1px solid #d5ddd7;border-radius:10px;padding:20px 24px;margin:0 0 14px}
h2{font-size:20px;margin:0 0 8px}p{margin:0 0 8px}.no{color:#0e7a63;font-weight:700;font-size:14px;margin:0}.meta{font-size:14px;color:#52605a;margin:0}a{color:#0e6b58}
</style></head><body><header><h1>모아랩 첫 출근 FAQ</h1><p>수업용 가상 회사입니다. 지금 ${items.length}건이 등록돼 있습니다.</p></header><main>${cards || '<p>아직 등록된 FAQ가 없습니다.</p>'}</main></body></html>`);
console.log(`FAQ ${items.length}건을 만들었습니다.`);
