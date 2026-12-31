'use strict';
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const won = n => Number(n).toLocaleString('ko-KR') + '원';
// 적은 금액 읽기. 「3,000,000」 「300만원」 「1억 2천만원」을 읽고, 조금이라도 애매하면 null을 준다. 숫자만 뽑아 쓰면 안 된다(300만원이 300원이 된다).
function wonOf(v) {
  let t = String(v ?? '').normalize('NFKC').trim().replace(/^[₩\\]\s*/, '').replace(/\s*원$/, ''), sum = 0, seen = false;
  if (/^\d{1,3}(,\d{3})+$|^\d+$/.test(t)) return +t.replace(/,/g, '') > 0 && +t.replace(/,/g, '') <= 1e12 ? +t.replace(/,/g, '') : null;
  if (/\d\s+\d/.test(t)) return null;
  t = t.replace(/(\d{1,3}(?:,\d{3})+)(?![\d,])/g, x => x.replace(/,/g, '')).replace(/\s+/g, '');
  const part = (x, wide) => { // 만이나 억 앞의 수. 단위 뒤의 낱숫자는 자릿수가 맞을 때만 읽는다(3천5만처럼 두 가지로 읽히는 것은 받지 않는다)
    const m = /^(?:(\d*\.?\d*)천)?(?:(\d*\.?\d*)백)?(?:(\d*\.?\d*)십)?(\d+(?:\.\d+)?)?$/.exec(x); if (!m || !x) return NaN;
    const u = [m[1], m[2], m[3]], last = u[2] !== undefined ? 1 : u[1] !== undefined ? 2 : u[0] !== undefined ? 3 : wide; if (m[4] && last && !(/^\d+$/.test(m[4]) && m[4].length === last)) return NaN;
    if (u.some(y => y === '.')) return NaN; return u.reduce((a, y, i) => a + (y === undefined ? 0 : (y === '' ? 1 : +y) * [1000, 100, 10][i]), 0) + (m[4] ? +m[4] : 0);
  };
  for (const [u, k] of [['억', 1e8], ['만', 1e4]]) { const i = t.indexOf(u); if (i < 0) continue; const x = t.slice(0, i); sum += (x === '' && !seen ? 1 : part(x, 0)) * k; t = t.slice(i + 1); seen = k; }
  if (t) sum += /^\d+$/.test(t) ? seen && t.length > (seen === 1e8 ? 4 : 2) && +t < seen ? +t : NaN : /[천백십]/.test(t) ? part(t, 0) : NaN; // 「1억5」 「1만5」는 1억 5천만, 1만 5천으로도 읽히므로 받지 않는다
  const n = Math.round(sum); return Math.abs(sum - n) < 1e-4 && n > 0 && n <= 1e12 ? n : null;
}
// 엑셀이나 구글 시트에서 붙인 표. 내용에는 칸 사이를 탭으로 적어 글자로 저장하고(지문에도 들어간다), 보일 때만 표로 그린다.
const sheetRows = t => { // 클립보드 글을 줄과 칸으로 나눈다. 칸 안에서 줄을 바꾼 것은 따옴표로 싸여 온다
  const out = [[]]; let i = 0; t = t.replace(/\r\n?/g, '\n');
  while (i <= t.length) {
    let c = ''; const m = t[i] === '"' && /^"((?:[^"]|"")*)"(?=[\t\n]|$)/.exec(t.slice(i));
    if (m) { c = m[1].replace(/""/g, '"'); i += m[0].length; } else while (i < t.length && t[i] !== '\t' && t[i] !== '\n') c += t[i++];
    out.at(-1).push(c.replace(/[\s\u00a0]+/g, ' ').trim()); if (i >= t.length) break; if (t[i++] === '\n') out.push([]);
  }
  return out.filter(r => r.some(Boolean));
};
const isNum = c => /^[-−△(₩]?\s*₩?[\d,]+(\.\d+)?\s*(원|%|개|건|명|부|일)?\)?$/.test(c);
function gridOf(rows) {
  const w = Math.max(...rows.map(r => r.findLastIndex(Boolean) + 1)), all = rows.map(r => Array.from({ length: w }, (_, j) => (r[j] || '').trim())), head = all.length > 1 && !all[0].some(isNum);
  const tr = (r, t) => `<tr${t === 'td' && /^(합\s*계|총\s*계|소\s*계|총\s*액|계)/.test(r.find(Boolean) || '') ? ' class="tot"' : ''}>${r.map((c, j) => `<${t}${t === 'th' ? ' scope="col"' : ''}${(t === 'td' ? isNum(c) : all.slice(1).some(x => isNum(x[j])) && all.slice(1).every(x => !x[j] || isNum(x[j]))) ? ' class="n"' : ''}>${esc(c)}</${t}>`).join('')}</tr>`;
  return `<div class="tw" tabindex="0" role="region" aria-label="표"><table>${head ? `<thead>${tr(all[0], 'th')}</thead>` : ''}<tbody>${all.slice(head ? 1 : 0).map(r => tr(r, 'td')).join('')}</tbody></table></div>`;
}
function withTables(t) {
  const out = []; for (const l of String(t || '').split('\n')) { const g = l.includes('\t'), z = out.at(-1); if (z && z.g === g) z.l.push(l); else out.push({ g, l: [l] }); }
  return out.map(z => z.g ? (r => r.length ? gridOf(r) : '')(z.l.map(l => l.split('\t')).filter(r => r.some(c => c.trim()))) : z.l.join('').trim() ? `<div style="white-space:pre-wrap">${esc(z.l.join('\n').replace(/^\n+|\n+$/g, ''))}</div>` : '').join('');
}
const tablePrev = () => String(F.body || '').includes('\t') ? `<small>결재자에게는 이렇게 보입니다</small>${withTables(F.body)}` : '';
const kst = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
// 기안 종류. 일반과 비용은 데이터베이스에서는 같은 품의(pay)이고 지급 내역이 있는지로 나뉜다. 인감날인은 일반으로 올린다.
const PICK = { gen: '일반', pay: '비용', exp: '지출', leave: '휴가' }, KIND = { gen: '일반 품의', pay: '비용 품의', exp: '지출 결의', leave: '휴가 품의' };
const kindOf = d => d.kind === 'pay' && !d.payments.length || d.kind === 'seal' ? 'gen' : d.kind;
// 하이웍스 회계지원에 등록되어 있던 계정과목. 회의비는 쓰지 않고 교육회의비를 쓴다(임미선 차장, 2026-12-31).
const ACC = ['컨설팅지출', '수수료비용', '복리후생비(야근식대)', '복리후생비(기타식대)', '복리후생비(기타그외)', '여비교통비', '접대비', '교육회의비', '소모품비', '도서인쇄비', '통신비(우편발송)', '운반비(택배발송)', '차량유지비', '보험료', '교육운영비', '급여', '기타'];
// 먹는 것은 누구와 왜 먹었는지에 따라 계정과목이 갈린다
const ACCH = { '교육회의비': '교육을 진행할 때 쓰는 다과비, 장소 대관료. 사내 회의의 간식은 복리후생비(기타식대)입니다.', '복리후생비(야근식대)': '임직원이 야근할 때의 식대입니다.', '복리후생비(기타식대)': '임직원의 일반 식사, 간식, 다과비. 사내 회의 때 먹은 것도 여기입니다.', '접대비': '거래처 등 외부 사람에게 제공한 식사, 간식, 다과비, 선물입니다.' };
const accHint = a => ACCH[a] ? `${ACCH[a]} <b>누구와 무슨 일로 썼는지 내용에 적어 주십시오.</b>` : '';
const PROOF = ['세금계산서', '계산서', '현금영수증', '카드 전표·영수증', '원천징수 (사업소득·기타소득)', '증빙 대상 아님'];
const LEAVE = { '연차': ['연차', 8], '오전 반차': ['연차', 4], '오후 반차': ['연차', 4], '경조휴가': ['경조휴가', 8], '대체휴무': ['대체휴무', 8] };
let suring = false, db, D, tab = 'box', open = null, kind = 'gen', F = {}, errs = [], busy = false, sub = '', armed = '', aud = null, chatBad = null, feedKey = '', backKey = '', backState = null, ret = 0, armedAt = 0, just = null, holOpen = false, W = {}, O = { q: '', year: '', page: 0, data: null, doc: null };
// 문장 검색: 서버의 AI가 문장을 조건으로만 바꾸고, 찾는 일은 데이터베이스가 내 권한으로 한다. AI를 못 쓰면 낱말 검색으로 넘어간다.
async function askTest() { const { data, error } = await db.functions.invoke('ask', { body: { q: '작년 300만원 이상 인쇄비' } }); if (error || data?.error || data.filter?.min !== 3000000) throw new Error('열쇠는 저장되어 있으나 연결 시험에 실패했습니다: ' + (data?.error || '검색 서버가 답하지 않습니다.')); }
async function askLoad() {
  const { data, error } = await db.functions.invoke('ask', { body: { q: O.q } }); if (error || data?.error) { O.f = null; say((data?.error || '문장 해석을 하지 못했습니다.') + ' 낱말로 찾았습니다.'); return easyLoad(); }
  O.f = inYear(data.filter); await askPage();
}
// 검색창은 하나다. 새 문서와 하이웍스 문서를 함께 찾고, 볼 수 있는 문서만 나온다(find_docs).
// AI 없이도 금액, 기간, 회사, 기안자 조건은 읽는다(find.js). 읽은 조건으로 한 건도 없으면 적은 글자 그대로 찾는다.
const inYear = f => O.year ? { ...f, from: O.year + '-01-01', to: O.year + '-12-31' } : f;
async function easyLoad() {
  const plain = { words: O.q.trim().split(/\s+/).filter(Boolean).map(w => [w]), people: [], from: null, to: null, min: null, max: null, company: null, kinds: [], status: null, sort: 'date' };
  const f = Find(O.q, { today: today(), me: M(D.me).name, people: D.members.map(m => m.name), companies: D.companies.map(c => c.name) });
  O.f = inYear(f || plain); await askPage(); if (f && !O.data.total && !f.min && !f.max) { O.f = inYear(plain); await askPage(); }
}
const askPage = async () => {
  O.years ??= (await rpc('old_search', { p_q: '', p_year: null, p_page: 0 })).years; O.data = await rpc('find_docs', { p: { ...O.f, page: O.page } });
};
const yearsAll = () => [...new Set([+today().slice(0, 4), ...(O.years || []), ...D.docs.map(d => +kst(d.created_at).slice(0, 4))])].sort((a, b) => b - a);
const findForm = year => `<form class="act" id="oldfind" role="search"><input id="oq" aria-label="문서 검색" placeholder="${C.ask ? '예: 작년에 김봉수가 올린 300만원 넘는 인쇄비' : '예: 천만원 이상, 작년 인쇄비, 기안자, 문서번호'}" value="${esc(tab === 'old' ? O.q : '')}">${year ? `<select id="oy" aria-label="연도"><option value="">전체 연도</option>${yearsAll().map(y => `<option ${String(y) === String(O.year) ? 'selected' : ''}>${y}</option>`).join('')}</select>` : ''}<button>검색</button></form>`;
const askSay = f => [f.from || f.to ? `기간 ${f.from || '처음'}~${f.to || '지금'}` : '', f.people.length ? '기안자 ' + f.people.join(', ') : '', f.company ? '회사 ' + f.company : '', f.kinds.length ? '종류 ' + f.kinds.join(', ') : '', f.min || f.max ? `금액 ${f.min ? won(f.min) + ' 이상' : ''}${f.min && f.max ? ' ' : ''}${f.max ? won(f.max) + ' 이하' : ''}` : '', f.status ? '상태 ' + f.status : '', ...f.words.map(g => '낱말 ' + g.join(' 또는 '))].filter(Boolean).join(' / ') || '';
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
// 게시할 때마다 버전과 날짜를 올린다. 푸터에 보인다.
const VER = ['0.42', '2026-12-31'];
$('foot').textContent = `WK마케팅그룹  |  WK Sign 버전 ${VER[0]} (${VER[1]})`;
const C = window.WK_CONFIG || {};
// 새 버전이 게시되면 스스로 새 화면으로 바꾼다. 기안을 쓰는 중이면 바꾸지 않고 알리기만 한다. index.html의 ?v= 숫자가 기준이다.
let seen = VER[0];
async function fresh() {
  try {
    const v = /app\.js\?v=([\d.]+)/.exec(await (await fetch('index.html?t=' + Date.now(), { cache: 'no-store' })).text())?.[1]; if (!v || v === VER[0] || new URLSearchParams(location.search).get('r') === v) return;
    if (tab === 'new' || document.activeElement?.matches('input,textarea,select')) { if (seen !== v) { seen = v; say('새 버전이 나왔습니다. 쓰던 것을 마친 뒤 화면을 새로 고쳐 주십시오.'); } return; }
    location.replace(location.pathname + '?r=' + v + location.hash);
  } catch { /* 인터넷이 끊긴 때는 다음에 다시 본다 */ }
}
// 1분마다, 그리고 화면으로 돌아올 때 새 이력이 있는지만 본다(번호 하나). 있을 때만 문서를 다시 읽는다.
let pulse = null, asking = false;
async function refresh() {
  if (!D || busy || asking || document.hidden) return; asking = true;
  try {
    const { data, error } = await db.from('history').select('id').order('id', { ascending: false }).limit(1), n = data?.[0]?.id; if (error || !n || busy) return;
    if (pulse === null) pulse = Math.max(0, ...D.docs.flatMap(d => d.history.map(h => +h.id || 0))); if (n === pulse) return;
    const look = () => JSON.stringify(open ? D.docs.find(d => d.id === open) : D.docs.map(d => [d.id, d.status, d.step, d.history.length])), was = look(), my = open && mine(D.docs.find(d => d.id === open));
    await load(); pulse = n; if (busy || document.querySelector('dialog.sure')) return;
    const at = document.activeElement, typing = at?.matches('input,textarea,select'), q = $('oq'); if (look() === was || !open && (tab !== 'box' || typing || q && q.value !== O.q)) return tabs();
    const y = scrollY, m = at?.id === 'memo' && [at.selectionStart, at.selectionEnd]; if (open && typing && !m) return; armed = ''; draw(); scrollTo(0, y);
    if (m && $('memo')) { $('memo').focus({ preventScroll: true }); $('memo').setSelectionRange(...m); } if (open && my && !mine(D.docs.find(d => d.id === open) || { status: '' })) say('방금 이 문서의 상태가 바뀌어 새로 읽었습니다.');
  } catch { /* 다음에 다시 본다 */ } finally { asking = false; }
}
setInterval(refresh, 60000); addEventListener('online', refresh);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { fresh(); refresh(); } }); setInterval(fresh, 300000); setTimeout(fresh, 3000);
// 휴가가 승인되거나 회수되면 회사 캘린더를 바로 맞춘다. 실패해도 매일 보관 작업이 다시 맞춘다.
const calendar = () => { if (C.files) fetch(C.files + '?leave=1', { mode: 'no-cors' }).catch(() => {}); };
const onDrive = async f => (await db.from('drive_files').select('drive_id,moved_at').eq('attachment_id', f.id).maybeSingle()).data;
// 드라이브에 있는 첨부는 표를 받아 스크립트에서 꺼낸다. 문서와 그림만 바로 보이고, 나머지는 내려받는다(파일 속 코드가 앱에서 실행되지 않게).
const SHOW = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const typeOf = name => SHOW[(name.split('.').pop() || '').toLowerCase()];
async function blobUrl(name, args) {
  const r = await (await fetch(C.files + '?t=' + await rpc('file_ticket', args))).json(); if (r.error) throw new Error(r.error);
  const b = Uint8Array.from(atob(r.data), c => c.charCodeAt(0)); if (r.sha256 && await sha(b) !== r.sha256) throw new Error('파일이 올릴 때와 다릅니다. 관리자에게 알려 주십시오.');
  return URL.createObjectURL(new Blob([b], { type: typeOf(name) || 'application/octet-stream' }));
}
// 본문 그림은 문서를 열면 차례로 불러와 제자리에 보여 준다. 못 불러오면 「보기」 단추를 그대로 둔다.
const PICS = {};
async function pics() {
  const d = tab === 'old' && !open && O.doc; if (!d || !d.images?.length || !C.files) return;
  for (const [i, f] of d.images.entries()) {
    const k = d.id + ':' + i; if (!typeOf(f.name)?.startsWith('image/')) continue;
    try { PICS[k] ??= await blobUrl(f.name, { p_old: true, p_id: d.id, p_idx: d.files.length + i }); } catch { continue; }
    if (O.doc !== d) return;
    const box = document.querySelector(`[data-pic="${i}"]`); if (box && !box.querySelector('img')) { const m = new Image(); m.src = PICS[k]; m.alt = '본문 그림 ' + (i + 1); box.replaceChildren(m); }
  }
}
async function fromDrive(name, args) {
  const type = typeOf(name), w = type ? window.open('', '_blank') : null;
  try {
    if (!C.files) throw new Error('드라이브 연결이 아직 설정되지 않았습니다.');
    say('첨부를 여는 중입니다. 몇 초 걸릴 수 있습니다.');
    const u = await blobUrl(name, args); setTimeout(() => URL.revokeObjectURL(u), 600000);
    if (w) w.location = u; else { const a = document.createElement('a'); a.href = u; a.download = name; a.click(); } say('첨부를 열었습니다.');
  } catch (x) { w?.close(); say(x.message || '첨부를 열지 못했습니다.'); }
}
const sha = async b => hex(await crypto.subtle.digest('SHA-256', b));
const today = () => kst(Date.now());
const wd = day => '일월화수목금토'[new Date(day + 'T00:00').getDay()];
const staff = () => ['support', 'admin'].includes(me().role);
// 이 문서를 정정하는 문서 (결재 중이거나 끝난 것)
const fixedBy = d => D.docs.find(x => x.amends === d.id && ['진행', '완료'].includes(x.status));
// 근거 품의: 지출 결의를 얼마나 올렸고 얼마 남았는지
const usedOf = d => d.payments.filter(p => p.paid_at).reduce((t, p) => t + p.amount, 0) + d.kids.reduce((t, k) => t + Number(k.amount), 0);
const leftOf = d => total(d) - usedOf(d), leftSay = d => leftOf(d) < 0 ? `품의 금액을 ${won(-leftOf(d))} 넘음` : `남은 금액 ${won(leftOf(d))}`;
const byExp = d => d.byexp || d.kids.length > 0;
const canExp = d => d.kind === 'pay' && d.status === '완료' && d.payments.length && !fixedBy(d) && (d.drafter === D.me || me().role === 'support') && d.payments.some(p => !p.paid_at);
const dueOf = p => p.op.due || p.due, accOf = d => d.acct?.account || d.account;
const waited = d => Math.floor((Date.now() - new Date(d.history.filter(h => h.action !== '의견').at(-1)?.at || d.created_at)) / 864e5);
// 쓰던 기안은 이 기기에만 임시로 둔다. 첨부는 담지 않는다.
const keep = () => { try { localStorage.setItem('wk-draft:' + D.me, JSON.stringify({ kind, F: { ...F, files: undefined, lost: F.files?.length ? F.files.map(f => f.name) : F.lost } })); } catch {} };
const unkeep = () => { try { const v = JSON.parse(localStorage.getItem('wk-draft:' + D.me) || 'null'); if (v?.F) { kind = v.kind; F = v.F; } } catch {} };
const ROLES = ['결재', '합의', '참조'];

const M = e => D.members.find(m => m.email === e) || { name: e, company: '', dept: '' };
const CO = c => D.companies.find(x => x.code === c)?.name || c;
const me = () => M(D.me);
const isCard = d => d.pay_method === '법인카드';
const turn = d => d.status === '진행' ? d.approvers.find(a => a.seq === d.step) : null;
const mine = d => turn(d)?.email === D.me;
const days = d => d.leave_days.reduce((s, l) => s + Number(l.hours) / 8, 0);
const total = d => d.payments.reduce((s, p) => s + p.amount, 0);
// 영어로 오는 오류를 우리말로 바꾼다
const net = m => /failed to fetch|load failed|networkerror|network ?(request|connection)|connection was lost|err_internet|offline/i.test(m);
const why = e => { const m = String(e?.message || e || ''); return net(m) ? '인터넷 연결을 확인해 주십시오.' + (tab === 'new' || W[open] ? ' 적은 내용은 남아 있습니다.' : '') : /jwt|refresh token/i.test(m) ? '로그인이 풀렸습니다. 화면을 새로 고쳐 주십시오.' : /[가-힣]/.test(m) ? m : `처리하지 못했습니다. 잠시 뒤 다시 눌러 주십시오.${m ? ` (${m})` : ''}`; };
const say = m => { $('toast').textContent = why(m); clearTimeout(say.t); say.t = setTimeout(() => $('toast').textContent = '', 5000); };

async function rpc(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(error.message || '처리하지 못했습니다.');
  return data;
}
async function load() { const [a, c, w, k, h, bk, ex] = await Promise.all([rpc('load_all', {}), rpc('cc_all', {}), rpc('leave_due', {}), rpc('ask_on', {}), rpc('chat_on', {}), rpc('backup_last', {}).catch(() => null), rpc('pay_extra', {})]); C.ask = k; C.chat = h; C.back = bk; a.auto = w || { due: [], next: [] }; a.docs.forEach(d => { d.byexp = d.later === true || d.kind === 'pay' && d.pay_method === '계좌이체' && !d.payments.some(y => y.paid_at); d.later = c.filter(x => +x.doc_id === +d.id); d.kids = ex.kids.filter(x => +x.parent === +d.id); d.acct = ex.acc.find(x => +x.doc_id === +d.id); d.payments.forEach(y => { y.op = ex.ops.find(x => +x.payment_id === +y.id) || {}; }); }); D = a; }
// 쌓인 챗 알림을 보내 달라고 서버에 알린다. 실패해도 다음에 누가 앱을 쓸 때 다시 보낸다.
const chat = () => { if (C.chat) db.functions.invoke('notify', { body: {} }).catch(() => {}); };
async function run(job, done) {
  if (busy) return; busy = true; $('app').classList.add('busy');
  try { await job(); await load(); chat(); if (done) say(done); draw(); return true; }
  catch (e) { say(e.message); return false; }
  finally { busy = false; $('app').classList.remove('busy'); }
}

function state(d) {
  if (d.status === '진행') return `${M(turn(d)?.email).name}${off(turn(d)?.email) ? '(사용 중지)' : ''} ${turn(d)?.role} 대기${waited(d) >= 3 ? ', ' + waited(d) + '일째' : ''}`;
  if (d.status === '완료' && fixedBy(d)) return fixedBy(d).status === '완료' ? '정정됨' : '정정 결재 중';
  if (d.status === '완료' && d.payments.length && !isCard(d)) {
    const n = d.payments.filter(p => p.paid_at).length;
    return n === d.payments.length ? '이체 완료' : n ? '일부 이체' : '결재 완료';
  }
  return d.status === '완료' ? '결재 완료' : d.status;
}
const nd = t => esc(t).replace(/\d{4}-\d{2}-\d{2}/g, '<span class="nb">$&</span>'); // 날짜가 줄 끝에서 나뉘지 않게 한다
// 적던 의견은 문서마다 이 창이 닫힐 때까지 둔다
try { W = JSON.parse(sessionStorage.getItem('wk-memo') || '{}'); } catch {}
const memoKeep = (id, v) => { if (v) W[id] = v; else delete W[id]; try { sessionStorage.setItem('wk-memo', JSON.stringify(W)); } catch {} };
const grow = () => { const m = $('memo'); if (!m) return; const p = m.parentElement; if (!m.value) p.classList.remove('long'); m.style.height = 'auto'; if (m.scrollHeight > 60 && !p.classList.contains('long')) p.classList.add('long'); m.style.height = m.scrollHeight + 2 + 'px'; };
const did = d => d.drafter !== D.me && d.approvers.some(a => a.email === D.me && a.decision);
// 결재 띠: 문서 어디를 보고 있어도 화면 아래에 있다. 승인은 두 번 눌러야 확정된다.
function decideBar(d) {
  const agree = turn(d)?.role === '합의', y = agree ? '동의' : '승인', on = armed === 'ok';
  return `<div class="decide" id="decide">${on ? `<p role="status">「${y} 확정」을 누르면 되돌릴 수 없습니다.</p>` : ''}<div><textarea id="memo" rows="1" aria-label="의견" placeholder="의견 (${agree ? '반대' : '반려'} 때 필수)">${esc(W[d.id] || '')}</textarea>${on ? '<button data-okno>취소</button>' : `<button data-no>${agree ? '반대' : '반려'}</button>`}<button class="go" data-ok>${on ? y + ' 확정' : y}</button></div></div>`;
}
const row = d => `<button class="doc" data-open="${d.id}"><strong>${d.secret ? '[비공개] ' : ''}${esc(ownLeave(d) ? '휴가 ' + leaveSay(d) : d.title)}</strong><span class="r">${d.payments.length ? won(total(d)) : d.leave_days.length ? days(d) + '일' : ''}</span><small>${KIND[kindOf(d)]}, ${esc(CO(d.company))}, ${esc(M(d.drafter).name)}, ${nd(kst(d.created_at))}</small><span class="st r ${d.status === '완료' ? '' : 'on'}">${esc(state(d))}</span></button>`;
const list = (t, a, e) => `<section class="sec"><h3>${t} ${a.length}건</h3>${a.slice(0, 100).map(row).join('') || `<p class="none">${e}</p>`}${a.length > 100 ? '<p class="none">최근 100건만 보입니다. 검색으로 좁혀 주십시오.</p>' : ''}</section>`;
function leaveUse(email, y = today().slice(0, 4)) {
  const g = D.ledger.filter(x => x.email === email && String(x.year) === String(y));
  const used = D.cal.filter(l => l.email === email && l.kind === '연차' && l.day.startsWith(y)).reduce((s, l) => s + Number(l.hours) / 8, 0);
  return { y, total: g.length ? g.reduce((s, x) => s + Number(x.days), 0) : null, used };
}
const size = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + 'KB' : (n / 1048576).toFixed(1) + 'MB';
const items = () => F.items || (F.items = [{}]);
const ldays = () => F.ldays || (F.ldays = [{ type: '연차' }]);
const co = () => kind === 'leave' ? 'WK' : F.company || me().company;
const parentOf = () => F.parent && D.docs.find(d => d.id === F.parent), later = () => kind === 'pay';
const paying = () => kind === 'exp' || kind === 'pay';
const method = () => F.how || (kind === 'exp' ? '개인 선지출' : '계좌이체');
const salary = () => paying() && F.account === '급여';
const usable = l => l.filter(x => x.email !== D.me && D.members.some(m => m.email === x.email && m.active));
// 나중에 더한 참조: 끝난 품의와 과거 품의에도 볼 사람을 더한다.
const ccs = d => [...d.ccs, ...d.later.map(c => c.email)];
const ccForm = (old, d, have, own) => {
  const may = old || !d.secret || d.drafter === D.me, pick = D.members.filter(m => m.active && m.email !== D.me && !have.includes(m.email) && !d.later.some(c => c.email === m.email));
  if (!may && !d.later.length) return '';
  return `<section class="sec"><h3>참조 추가</h3><p class="sub" style="padding-top:12px">더한 사람은 이 문서와 첨부를 볼 수 있습니다.</p>${d.later.map(c => `<div class="pay"><span><strong>${esc(M(c.email).name)}</strong><small>${esc(M(c.by).name)}님이 더함</small></span>${c.by === D.me || own || me().role === 'admin' ? `<button data-rmcc="${c.id}" aria-label="${esc(M(c.email).name)} 참조 빼기">빼기</button>` : ''}</div>`).join('')}${may ? `<div class="act"><select id="ccwho" aria-label="참조할 사람"><option value="">참조할 사람 선택</option>${pick.map(m => `<option value="${esc(m.email)}">${esc(m.name)}</option>`).join('')}</select><button data-addcc>참조 추가</button></div>` : ''}</section>`;
};
// 문서 화면의 공통 조각: 머리, 결재 칸, 첨부 줄, 이력 줄
const docHead = (kind, title, meta, amount) => `<div class="dh"><div><p class="sub">${esc(kind.filter(Boolean).join(' · '))}</p><h2>${esc(title)}</h2><p class="meta">${meta.filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</p></div>${amount ? `<p class="amt"><small>금액</small>${won(amount)}</p>` : ''}</div>`;
const stamps = l => l.length ? `<ol class="path">${l.map(a => `<li class="${a.cls}"><small>${esc(a.act)}</small><b>${esc(a.name)}</b><small class="at">${esc(a.at || '')}</small></li>`).join('')}</ol>` : '';
const fileRow = (name, size, at) => { const m = /^(.*)\.([^.]{1,5})$/.exec(name) || [0, name, '파일']; return `<button class="fl" ${at}><i>${esc(m[2].toUpperCase())}</i><span>${esc(name)}</span><small>${esc(size || '')}</small></button>`; };
const logRow = (at, who, what, note) => `<div class="lg"><small>${esc(at)}</small><b>${esc(who)}</b><span>${esc(what || '')}${note ? `<em>${esc(note)}</em>` : ''}</span></div>`;
const kstm = t => new Date(t).toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(0, 16);
const docLine = d => [...d.approvers.map(a => ({ email: a.email, role: a.role })), ...d.ccs.map(email => ({ email, role: '참조' }))];
// 결재선은 칸으로 쌓는다. 처음에는 1차 칸 하나만 있고, 추가할 때마다 다음 차례 칸이 생긴다. 참조는 순서가 없어 뒤로 모은다.
const lineNow = () => F.line || [{ email: '', role: '결재' }];
const order = l => [...l.filter(x => x.role !== '참조'), ...l.filter(x => x.role === '참조')];
const filled = l => l.filter(x => x.email);
function lineForm(hint) {
  const line = lineNow(), n = line.filter(x => x.role !== '참조').length;
  const row = (x, j) => { const cc = x.role === '참조', nth = cc ? '참조' : n > 1 && j === n - 1 ? `${n}차(최종)` : `${j + 1}차`, who = D.members.filter(m => m.active && m.email !== D.me && (m.email === x.email || !line.some(y => y.email === m.email)));
    return `<li><small>${nth}</small><select class="who" data-who="${j}" aria-label="${nth}${cc ? '' : ' 결재자'}"><option value="">${cc ? '참조할 사람' : '결재자'} 선택</option>${who.map(m => `<option value="${esc(m.email)}" ${m.email === x.email ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>${cc ? '' : `<select data-role="${j}" aria-label="${nth} 역할">${['결재', '합의'].map(r => `<option ${r === x.role ? 'selected' : ''}>${r}</option>`).join('')}</select>`}${!cc && j ? `<button type="button" data-up="${j}" aria-label="${nth}를 앞 순서로">↑</button>` : ''}${cc || n > 1 ? `<button type="button" data-del="${j}" aria-label="${nth} 빼기">×</button>` : ''}</li>`; };
  return `<div class="full"><b>결재선</b>
    ${D.lines.length ? `<div class="grp"><small>내 결재선 불러오기</small><div class="kinds">${D.lines.map((l, j) => `<span class="duo"><button type="button" data-load="${j}">${esc(l.name)}</button><button type="button" data-drop="${j}" aria-label="${esc(l.name)} 결재선 지우기">×</button></span>`).join('')}</div></div>` : ''}
    <ol class="ln">${line.map(row).join('')}</ol>
    <div class="kinds"><button type="button" data-addstep="결재">결재선 추가</button><button type="button" data-addstep="참조">참조 추가</button></div>
    ${filled(line).length ? `<div class="grp"><small>이 결재선 저장</small><div class="act"><input id="lname" aria-label="결재선 이름" maxlength="30" placeholder="예: 외주비"><button type="button" data-saveline>저장</button></div></div>` : ''}
    <small>1차부터 차례로 결재합니다. 합의는 동의나 반대로 답하고, 반대해도 사유가 남은 채 다음 사람에게 넘어갑니다. 참조는 보기와 의견만 가능합니다. ${hint}</small></div>`;
}

// 기안하기에서 휴가를 고르면 위에는 남은 연차, 아래에는 신청 내역과 전사 일정을 보여 준다.
// 휴가 화면의 위쪽: 내 연차가 얼마나 생겼고 얼마나 썼는지, 언제 무엇 때문에 늘고 줄었는지
const LY = () => F.ly || today().slice(0, 4), n1 = x => String(Math.round(x * 100) / 100), sg = x => (x > 0 ? '+' : x < 0 ? '−' : '') + n1(Math.abs(x)) + '일';
function leaveRows(y, who = D.me) {
  const g = D.ledger.filter(x => x.email === who && String(x.year) === y).map(x => ({ day: x.day || kst(x.at), first: x.kind === '정기' ? 0 : 1, what: x.kind === '정기' ? `${y}년 정기 연차 발생` : x.kind === '월차' ? '1개월 개근 연차 발생' : '연차 조정', note: x.note, d: Number(x.days) }));
  const c = D.cal.filter(l => l.email === who && l.day.startsWith(y)).map(l => ({ day: l.day, first: 1, what: `${l.kind} ${l.status === '진행' ? '신청 (결재 중)' : l.day > today() ? '예정' : '사용'}`, note: [Number(l.hours) < 8 ? Number(l.hours) + '시간' : '', l.kind === '연차' ? '' : '연차에서 빠지지 않음'].filter(Boolean).join(', '), d: l.kind === '연차' ? -Number(l.hours) / 8 : 0, doc: l.doc }));
  let left = 0; return [...g, ...c].sort((p, q) => p.first - q.first || (p.day < q.day ? -1 : p.day > q.day ? 1 : 0)).map(r => ({ ...r, left: left += r.d })).reverse();
}
// 휴가 한 줄은 하루 또는 기간이다. 기간이면 주말과 공휴일을 빼고 하루씩 풀어 올린다. 반차는 하루만.
const nextDay = d => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + 1); return x.toLocaleDateString('sv-SE'); };
const offDay = d => D.holidays[d] || ([0, 6].includes(new Date(d + 'T00:00').getDay()) ? wd(d) + '요일' : ''), halfOf = x => /반차/.test(x.type || '');
const mdSay = (d, prev) => { const [y, m, n] = d.split('-').map(Number); return (y === +(prev || today()).slice(0, 4) ? '' : y + '년 ') + (prev && prev.slice(0, 7) === d.slice(0, 7) ? '' : m + '월 ') + n + '일'; };
const leaveSpan = x => { if (!x.day || halfOf(x) || !x.to || x.to === x.day) return x.day ? [x.day] : []; const l = []; for (let d = x.day, i = 0; d <= x.to && i < 366; d = nextDay(d), i++) if (!offDay(d)) l.push(d); return l; };
const leaveList = () => ldays().flatMap(x => leaveSpan(x).filter(d => !offDay(d)).map(day => ({ day, type: x.type || '연차' })));
// 한 줄의 문제: bad면 올릴 수 없고, 아니면 알리기만 한다
function leaveNote(j) {
  const x = ldays()[j], no = m => ({ bad: true, m }); if (!x?.day) return null;
  const range = x.to && !halfOf(x) && x.to !== x.day; if (range && x.to < x.day) return no('마지막 날이 첫날보다 빠릅니다.');
  if (!range && offDay(x.day)) return no(`${mdSay(x.day)}은 ${offDay(x.day)}입니다. 휴가로 넣을 수 없습니다.`);
  const l = leaveSpan(x); if (!l.length) return no('이 기간에는 근무일이 없습니다.');
  const same = l.find(d => ldays().some((y, i) => i !== j && leaveSpan(y).includes(d))); if (same) return no(`${mdSay(same)}이 두 번 들어 있습니다.`);
  const h = LEAVE[x.type || '연차'][1], had = l.filter(d => h + D.cal.filter(c => c.email === D.me && c.day === d).reduce((t, c) => t + Number(c.hours), 0) > 8); if (had.length) return no(`${had.length > 3 ? mdSay(had[0]) + ' 등 ' + had.length + '일' : had.map(d => mdSay(d)).join(', ')}에 이미 신청한 휴가가 있습니다.`);
  const say = []; if (range) { let all = 0; for (let d = x.day; d <= x.to && all < 366; d = nextDay(d)) all++; say.push(`${l.length}일${all > l.length ? ` (주말·공휴일 ${all - l.length}일 제외)` : ''}`); } if (x.day < today()) say.push('지난 날짜입니다.');
  return say.length ? { warn: x.day < today(), m: say.join('. ').replace(/\.\./g, '.') } : null;
}
const noteHtml = j => { const n = leaveNote(j); return n ? `<span class="${n.bad || n.warn ? 'err' : ''}">${esc(n.m)}</span>` : ''; };
// 해마다 쓰는 날과 남는 날
const leaveSum = () => { const l = leaveList().filter(x => LEAVE[x.type][0] === '연차'), by = {}; l.forEach(x => by[x.day.slice(0, 4)] = (by[x.day.slice(0, 4)] || 0) + LEAVE[x.type][1] / 8); return Object.entries(by).sort().map(([y, d]) => { const u = leaveUse(D.me, y); return { y, d, left: u.total === null ? null : u.total - u.used - d }; }); };
const leaveAfter = () => {
  if (me().no_leave || !leaveList().length) return ''; const s = leaveSum(); if (!s.length) return '이번 신청은 연차에서 빠지지 않습니다.';
  return s.map(({ y, d, left }) => `${s.length > 1 ? y + '년 ' : '이번 신청 '}${n1(d)}일${left === null ? (s.length > 1 || y !== today().slice(0, 4) ? ` (${y}년 연차는 아직 확정 전)` : '') : `, 신청 후 ${n1(left)}일 남음${left < 0 ? ' (연차 초과)' : ''}`}`).join(' / ');
};
// 올린 휴가를 짧게: 12월 28일~29일 연차 2일. 오전·오후 반차는 제목에만 적혀 있다(캘린더 기록도 제목을 읽으므로 올릴 때의 제목 모양은 바꾸지 않는다)
function leaveSay(d) {
  const name = l => Number(l.hours) >= 8 ? l.kind : new RegExp(l.day + ' (오[전후] 반차)').exec(d.title)?.[1] || `${l.kind} ${Number(l.hours)}시간`, out = [];
  for (const l of [...d.leave_days].sort((a, b) => a.day < b.day ? -1 : 1)) {
    const z = out.at(-1), n = name(l); let near = z && z.n === n && Number(l.hours) >= 8; if (near) for (let x = nextDay(z.to), i = 0; x < l.day; x = nextDay(x)) if (!offDay(x) || ++i > 15) { near = false; break; }
    if (near) { z.to = l.day; z.c++; } else out.push({ n, from: l.day, to: l.day, c: 1 });
  }
  return out.map(z => `${mdSay(z.from)}${z.c > 1 ? '~' + mdSay(z.to, z.from) : ''} ${z.n}${z.c > 1 ? ' ' + z.c + '일' : ''}`).join(', ');
}
const ownLeave = d => d.kind === 'leave' && d.leave_days.length && /^휴가 (신청|기록|등록)?\s*\(/.test(d.title), titleOf = d => ownLeave(d) ? `휴가 신청 (${M(d.drafter).name}) ${leaveSay(d)}` : d.title;
const leaveTable = (l, none) => `<div class="tw" tabindex="0" role="region" aria-label="휴가 발생과 사용 내역"><table class="lvt"><thead><tr><th>날짜</th><th>내용</th><th class="n">일수</th><th class="n">잔여</th></tr></thead><tbody>${l.map(r => `<tr><td><span class="nb">${esc(r.day)}</span></td><td>${r.doc && D.docs.some(d => d.id === r.doc) ? `<button type="button" class="ln2" data-open="${r.doc}">${esc(r.what)}</button>` : esc(r.what)}${r.note ? `<br><small>${esc(r.note)}</small>` : ''}</td><td class="n">${r.d ? sg(r.d) : '-'}</td><td class="n">${none ? '-' : n1(r.left) + '일'}</td></tr>`).join('')}</tbody></table></div>`;
// 연차 부여: 시스템이 입사일로 계산해 올리고, 경영지원이 줄마다 확정한다. 확정한 뒤의 수정은 차이만큼 조정 줄로 남는다.
const G = { mode: '입사일', v: {}, a: {}, who: '', check: '', bad: '' };
const hasLeave = m => m.active && !m.no_leave;
const canGrant = () => me().role === 'support', numOf = x => Number(String(x ?? '').replace('−', '-').trim()), dkey = x => x.email + '|' + x.kind + '|' + x.day;
const kindSay = x => x.kind === '정기' ? `${x.day.slice(0, 4)}년 정기 연차` : '1개월 개근 연차';
const gList = () => Object.entries(G.v).filter(([, x]) => String(x.d || '').trim()).map(([email, x]) => ({ email, d: numOf(x.d), note: (x.n || '').trim() }));
const oddDay = d => !Number.isFinite(d) || Math.abs(d) > 60 || (d * 8) % 1;
function autoBox() {
  const now = +today().slice(0, 4), dec = today().slice(5, 7) === '12', due = D.auto.due, first = Math.max(2027, now), yrs = [...new Set([first, ...(dec ? [Math.max(2027, now + 1)] : [])])];
  const y = yrs.includes(+G.ay) ? +G.ay : due.length ? first : yrs[yrs.length - 1], ok = canGrant();
  const net = g => Number(g.days) + D.ledger.filter(x => +x.ref === +g.id).reduce((t, x) => t + Number(x.days), 0);
  const wait = [...due, ...(dec || now < 2027 ? D.auto.next : [])].filter(x => +x.day.slice(0, 4) === y), done = D.ledger.filter(g => g.day && +g.year === y && !M(g.email).no_leave && M(g.email).active !== false);
  const rows = [...wait.map(x => ({ ...x, d: Number(x.days) })), ...done.map(g => ({ ...g, d: net(g), why: g.note, done: 1 }))].sort((p, q) => !!p.done - !!q.done || (p.day < q.day ? -1 : p.day > q.day ? 1 : 0) || (M(p.email).name < M(q.email).name ? -1 : 1));
  const none = D.members.filter(m => hasLeave(m) && !m.joined), nm = x => esc(M(x.email).name);
  const act = x => !x.done ? (ok ? `<button type="button" class="go" data-aok="${esc(dkey(x))}" aria-label="${nm(x)} ${n1(x.d)}일 확정">확정</button>` : '<span class="st on">확정 전</span>')
    : `<span class="st">확정됨</span>${ok && +G.ed !== +x.id ? ` <button type="button" data-aed="${x.id}" aria-label="${nm(x)} 연차 수정">수정</button>` : ''}`;
  const form = x => { const v = G.a[x.id] || {}; return `<tr class="hist"><td colspan="4"><div class="edl"><label>${nm(x)}님의 일수<input data-ad="${x.id}" inputmode="decimal" autocomplete="off" value="${esc(v.d ?? n1(x.d))}"></label><label class="wide">수정 사유<input data-an="${x.id}" autocomplete="off" placeholder="예: 휴직 기간 반영" value="${esc(v.n ?? '')}"></label><button type="button" data-aca>취소</button><button type="button" class="go" data-asv="${x.id}">수정 저장</button></div>${G.bad && G.at === 'edit' ? `<p class="err" role="alert">${esc(G.bad)}</p>` : ''}</td></tr>`; };
  return `<section class="lvbox"><div class="lvh"><h3>${y}년 연차 확정${wait.length ? ` (남은 ${wait.length}건)` : ''}</h3>${yrs.length > 1 ? `<div class="kinds">${yrs.map(v => `<button type="button" data-ay="${v}" aria-pressed="${v === y}">${v}년</button>`).join('')}</div>` : ''}</div>
    <p class="sub" style="margin:8px 0 12px">시스템이 입사일로 계산한 일수입니다. ${ok ? '「확정」을 누르면 바로 반영되고, 확정한 뒤에도 「수정」으로 고칠 수 있습니다.' : '확정과 수정은 경영지원이 합니다.'}</p>
    ${rows.length ? `<div class="tw" tabindex="0" role="region" aria-label="${y}년 연차 확정 표"><table class="gt nx au"><thead><tr><th>직원</th><th>계산 근거</th><th class="n">일수</th><th class="n">상태</th></tr></thead><tbody>${rows.map(x => `<tr><td><b>${nm(x)}</b><br><small>입사 ${esc(M(x.email).joined || '')}</small></td><td>${x.kind === '월차' ? `${esc(kindSay(x))}<br><small>${esc(x.day)}, ${esc(x.why)}</small>` : esc(x.why)}${x.done && x.d !== Number(x.days) ? `<br><small>확정 때 ${n1(x.days)}일, 이후 수정</small>` : ''}</td><td class="n"><b>${n1(x.d)}일</b></td><td class="n ab">${act(x)}</td></tr>${x.done && +G.ed === +x.id && ok ? form(x) : ''}`).join('')}</tbody></table></div>` : `<p class="none">${y}년에 확정할 연차가 없습니다.</p>`}
    ${none.length ? `<p class="note">입사일이 없어 계산하지 못한 직원 ${none.length}명: ${esc(none.map(m => m.name).join(', '))}. 휴가가 따로 없는 직원은 비워 두면 됩니다.</p>` : ''}</section>`;
}
function grantBox() {
  const now = +today().slice(0, 4), y = F.gy || String(now), act = D.members.filter(hasLeave), adj = G.mode === '조정' && canGrant(), ck = G.check === 'adj', l = gList();
  const years = [...new Set([now + 1, now, +y])].sort((p, q) => q - p), tab2 = (k, v, on, t) => `<button type="button" data-${k}="${v}" aria-pressed="${on}" ${ck ? 'disabled' : ''}>${t}</button>`;
  const row = m => { const u = leaveUse(m.email, y), none = u.total === null, x = G.v[m.email] || {}, add = numOf(x.d) || 0, h = leaveRows(y, m.email);
    return `<tr class="${G.who === m.email ? 'sel' : ''}"><td><button type="button" class="ln2" data-gwho="${esc(m.email)}" aria-expanded="${G.who === m.email}">${esc(m.name)}</button><br><small>${esc(CO(m.company))}</small></td>
      <td class="gj">${adj || !staff() ? esc(m.joined || '-') : `<input type="date" data-gj="${esc(m.email)}" aria-label="${esc(m.name)} 입사일" value="${esc(m.joined || '')}">`}</td><td class="n">${none ? '-' : n1(u.total)}</td><td class="n">${n1(u.used)}</td><td class="n"><b>${none ? '-' : n1(u.total - u.used)}</b></td>
      ${adj ? `<td class="gi">${ck ? (add ? `<b>${sg(add)}</b>` : '') : `<input data-gd="${esc(m.email)}" inputmode="decimal" autocomplete="off" aria-label="${esc(m.name)} 조정 일수" placeholder="+1, -1" value="${esc(x.d ?? '')}">`}</td><td class="gn">${ck ? esc(add ? x.n || '' : '') : `<input data-gn="${esc(m.email)}" autocomplete="off" aria-label="${esc(m.name)} 조정 사유" placeholder="사유 (필수)" value="${esc(x.n ?? '')}">`}</td><td class="n" data-gleft="${esc(m.email)}">${add ? n1((u.total || 0) - u.used + add) : ''}</td>` : ''}</tr>${G.who === m.email ? `<tr class="hist"><td colspan="8"><p class="sub">${esc(m.name)}님의 ${y}년 발생과 사용 내역</p>${h.length ? leaveTable(h, none) : '<p class="none">아직 등록된 내역이 없습니다.</p>'}</td></tr>` : ''}`; };
  return `<section class="lvbox"><div class="lvh"><h3>직원별 연차</h3><div class="kinds">${years.map(x => tab2('gy', x, String(x) === y, x + '년')).join('')}</div></div>
    ${canGrant() ? `<div class="kinds gm">${tab2('gmode', '입사일', !adj, '입사일 넣기')}${tab2('gmode', '조정', adj, '더하거나 빼기')}</div>` : ''}
    <p class="sub" style="margin:10px 0">${adj ? '이월, 포상, 정정처럼 일수를 바꿀 때 씁니다. 빼려면 -1처럼 적고 사유를 남깁니다.' : '입사일을 고르면 바로 저장되고 예정 연차가 다시 계산됩니다.'} 이름을 누르면 그 직원의 내역이 보입니다.</p>
    <div class="tw" tabindex="0" role="region" aria-label="직원별 연차 표"><table class="gt${adj ? '' : ' nx'}"><thead><tr><th>직원</th><th>입사일</th><th class="n">발생</th><th class="n">사용·예정</th><th class="n">잔여</th>${adj ? '<th>조정 일수</th><th>사유</th><th class="n">조정 후</th>' : ''}</tr></thead><tbody>${act.map(row).join('')}</tbody></table></div>
    ${G.bad && G.at === 'adj' ? `<p class="err" role="alert" style="padding-top:14px">${esc(G.bad)}</p>` : ''}
    ${!adj ? '' : ck ? `<div class="note gc"><p><b>${l.length}명의 ${y}년 연차를 조정합니다.</b> 확정하면 고치거나 지울 수 없습니다.</p><div class="act"><button type="button" data-gback>다시 고치기</button><button type="button" class="go" data-gsave>확정</button></div></div>` : '<div class="act"><button type="button" class="go" data-gcheck>입력한 내용 확인하기</button></div>'}</section>`;
}
function leaveTop() {
  if (me().no_leave) return '';
  const now = today().slice(0, 4), y = LY(), u = leaveUse(D.me, y), c = D.cal.filter(l => l.email === D.me && l.kind === '연차' && l.day.startsWith(y)), sum = f => c.filter(f).reduce((s, l) => s + Number(l.hours) / 8, 0), t = today();
  const used = sum(l => l.status !== '진행' && l.day <= t), wait = u.used - used, none = u.total === null, rows = leaveRows(y), years = [...new Set([+now + 1, +now, ...D.ledger.filter(x => x.email === D.me).map(x => +x.year), ...D.cal.filter(l => l.email === D.me).map(l => +l.day.slice(0, 4))])].sort((p, q) => q - p);
  const table = l => leaveTable(l, none);
  return `<section class="lvbox"><div class="lvh"><h3>내 휴가</h3><div class="kinds">${years.map(x => `<button type="button" data-ly="${x}" aria-pressed="${String(x) === y}">${x}년</button>`).join('')}</div></div>
    <div class="lvs"><div class="main"><small>남은 연차</small><b>${none ? '-' : n1(u.total - u.used) + '일'}</b></div><div><small>발생</small><b>${none ? '-' : n1(u.total) + '일'}</b></div><div><small>사용</small><b>${n1(used)}일</b></div><div><small>예정·결재 중</small><b>${n1(wait)}일</b></div></div>
    ${none && !D.auto.due.concat(D.auto.next).some(x => x.email === D.me && x.day.startsWith(y)) ? `<p class="note">${y}년 연차 일수가 아직 등록되지 않았습니다. 경영지원이 확정하면 여기에 보입니다.</p>` : ''}
    ${(w => w ? `<p class="note">${esc(w)}</p>` : '')((() => { const d = D.auto.due.filter(x => x.email === D.me && x.day.startsWith(y)), n = D.auto.next.find(x => x.email === D.me && x.day.startsWith(y)); return d.length ? `연차 ${n1(d.reduce((t, x) => t + Number(x.days), 0))}일이 경영지원의 확정을 기다리고 있습니다.` : n ? `${y}년 1월 1일에 ${n1(n.days)}일이 발생할 예정입니다 (${n.why}).` : ''; })())}
    <h4>발생과 사용 내역</h4>${rows.length ? table(rows.slice(0, 6)) + (rows.length > 6 ? `<details><summary>이전 내역 ${rows.length - 6}건 더 보기</summary>${table(rows.slice(6))}</details>` : '') : `<p class="none">WK Sign에 기록된 ${y}년 휴가가 없습니다.</p>`}</section>`;
}
function leaveBottom() {
  const t = today(), by = {}; D.cal.filter(l => l.day >= t && !off(l.email)).forEach(l => (by[l.day] = by[l.day] || []).push(l));
  return list('내 휴가 신청 내역', D.docs.filter(d => d.kind === 'leave' && d.drafter === D.me), '신청한 휴가가 없습니다.')
    + `<section class="sec"><h3>전사 휴가 일정</h3>${Object.keys(by).sort().slice(0, 60).map(day => `<div class="pay"><span><strong>${+day.slice(5, 7)}월 ${+day.slice(8)}일 (${wd(day)})</strong></span><span>${by[day].map(l => esc(M(l.email).name) + (Number(l.hours) < 8 ? ` ${Number(l.hours)}시간` : '') + (l.status === '진행' ? ' (결재 중)' : '')).join(', ')}</span></div>`).join('') || '<p class="none">잡힌 휴가가 없습니다.</p>'}</section>`;
}
// 경영지원과 관리자는 「관리자」, 일부 화면만 열린 사람은 「관리」가 위쪽 메뉴에 보인다.
const more = () => staff() ? [] : [...(me().bank ? [['bank', '품의·출금 대조']] : []), ...(me().pj ? [['pj', '귀속']] : []), ...(Object.values(D.final).includes(D.me) ? [['send', '이체 예정']] : [])], inMore = () => more().some(([k]) => k === tab);
// 관리자 화면은 경영지원과 관리자만, 대조는 열어 준 사람도 본다
const locked = t => !staff() && (t === 'bank' ? !me().bank : t === 'pj' ? !me().pj : ['lv', 'mem', 'member', 'set'].includes(t));
// 관리자 메뉴: 경영지원과 관리자에게만 보인다. 직원·권한과 연결 열쇠는 관리자만 본다. 권한은 데이터베이스에서 한 번 더 막는다.
const ADM = () => [['lv', '휴가 부여'], ['send', '이체 예정'], ['bank', '품의·출금 대조'], ...(me().role === 'admin' ? [['mem', '직원과 권한']] : []), ['pj', '귀속'], ['set', me().role === 'admin' ? '기록과 연결' : '기록 점검']];
const inAdm = () => staff() && ['lv', 'send', 'bank', 'mem', 'member', 'pj', 'set'].includes(tab);
const todoAdm = () => canGrant() ? D.auto.due.length : 0;
const admTop = h => inAdm() ? `<div class="top"><h2>관리자</h2></div><div class="kinds" role="group" aria-label="관리자 메뉴">${ADM().map(([k, l]) => `<button data-tab="${k}" aria-pressed="${k === (tab === 'member' ? 'mem' : tab)}">${l}${k === 'lv' && todoAdm() ? ` <span class="cnt">${todoAdm()}</span>` : ''}</button>`).join('')}</div>` : inMore() ? `<div class="top"><h2>관리</h2></div><div class="kinds" role="group" aria-label="관리 메뉴">${more().map(([k, l]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${l}</button>`).join('')}</div>` : `<div class="top"><h2>${h}</h2></div>`;

// 품의·출금 대조: 통장 출금은 자금 시트의 통장 탭을 누른 사람의 구글 권한으로 읽기만 한다. 짝짓기는 match.js가 한다.
const SHEET = '1nT1I49Sp2o1uUA9MBnRTc3V5j85x0vuKxtkzT2be_pE', BANK = { WK9743: ['신한 9743', 'WK'], WK9736: ['신한 9736', 'WK'], PP6341: ['신한 6341', 'PP'], PP4210: ['신한 4210', 'PP'], DX8977: ['신한 8977', 'DX'], DX9004: ['신한 9004', 'DX'] };
const BST = { check: '확인 필요', none: '출금만 있음', open: '품의만 있음', only: '통장 탭에 없음', ok: '일치', skip: '대조 제외', plan: '예정' }; let B = { r: null, dir: 'out', st: 'check', m: '', c: '', id: 0, n: 100, qa: [], q: '', wait: false, fix: '', memo: '', hs: '' };
const IST = { due: '덜 들어옴', got: '다 들어옴', free: '입금만 있음', iskip: '대조 제외', plan: '예정' };
const bankLoad = async () => { const [x, y, s, h] = await Promise.all([rpc('bank_recon', {}), rpc('bank_in', {}), rpc('bank_sheet', {}), rpc('bank_history', {})]), t = await rpc('bank_docs', { p: [...new Set(s.flatMap(z => Sheet.nos(z.payee + ' ' + z.detail)))] }); B.r = { ...Match(x, s, t), in: MatchIn(y, s), from: x.from, last: x.last, sheet: s.length, log: h }; };
async function bankAsk(q) {
  if (B.wait) return; q = q.trim(); if (q.length < 2) return say('물어볼 내용을 적어 주십시오.'); B.q = ''; B.wait = true; const x = { q }; B.qa.push(x); draw();
  const { data, error } = await db.functions.invoke('askbank', { body: { q, history: B.qa.slice(0, -1).filter(y => y.a).slice(-3).map(({ q, a }) => ({ q, a })) } }).catch(e => ({ error: e }));
  B.wait = false; if (error || data?.error || !data?.text) x.err = data?.error || '답을 받지 못했습니다. 잠시 뒤 다시 물어봐 주십시오.'; else { x.a = data.text; x.refs = data.refs || []; }
  if (tab === 'bank' && !open) { const y = scrollY; draw(); scrollTo(0, y); }
}
const day0 = v => typeof v === 'number' ? new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 19).replace('T', ' ') : String(v ?? '');
const rawRows = (l, from) => (l || []).map(([d, c, g, a, who, what, amt, dept]) => { const m = /^(20\d\d)[.-] ?(\d\d?)[.-] ?(\d\d?)/.exec(day0(d)), day = m && `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; return m && day >= from && Number(amt) > 0 && ['입금', '출금'].includes(g) && ['WK', 'PP', 'DX'].includes(c) ? { day, company: c, dir: g === '입금' ? 'in' : 'out', account: String(a ?? '').replace(/\((\d+)\)/, ' $1'), payee: String(who ?? '').trim(), detail: String(what ?? '').trim(), amount: Math.round(Number(amt)), dept: String(dept ?? '') } : null; }).filter(Boolean);
const bankRows = tabs => Object.keys(BANK).flatMap((k, i) => (tabs[i] || []).map(([t, inn, out, memo, bal]) => { const m = /^(20\d\d)[.-](\d\d)[.-](\d\d)[ T]?(\d\d:\d\d:\d\d)?/.exec(day0(t)); const dir = Number(out) > 0 ? 'out' : Number(inn) > 0 ? 'in' : ''; return m && dir ? { dir, account: BANK[k][0], company: BANK[k][1], at: `${m[1]}-${m[2]}-${m[3]} ${m[4] || '00:00:00'}`, amount: Math.round(Number(dir === 'in' ? inn : out)), memo: String(memo ?? '').trim(), balance: Math.round(Number(bal) || 0) } : null; }).filter(Boolean));
const gsi = () => window.google?.accounts?.oauth2 ? Promise.resolve() : new Promise((ok, no) => { const g = document.createElement('script'); g.src = 'https://accounts.google.com/gsi/client'; g.onload = ok; g.onerror = () => no(new Error('구글 연결을 불러오지 못했습니다.')); document.head.append(g); });
async function bankSheet() {
  await gsi(); const tok = await new Promise((ok, no) => google.accounts.oauth2.initTokenClient({ client_id: C.google, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly', login_hint: D.me, prompt: '', callback: t => t.error ? no(new Error('시트를 읽도록 허용하지 않아 멈췄습니다.')) : ok(t.access_token), error_callback: () => no(new Error('구글 창이 닫혀 통장 내역을 읽지 못했습니다.')) }).requestAccessToken());
  const q = Object.keys(BANK).map(k => 'ranges=' + encodeURIComponent(k + '!B2:F')).join('&') + '&ranges=' + encodeURIComponent('RawData!A2:H'), x = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET}/values:batchGet?${q}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`, { headers: { Authorization: 'Bearer ' + tok } }), j = await x.json();
  if (!x.ok) { console.error(j.error?.message); throw new Error(x.status === 403 ? '자금 시트를 볼 권한이 없거나 구글 시트 연결이 꺼져 있습니다.' : '자금 시트를 읽지 못했습니다.'); }
  const v = j.valueRanges.map(x => x.values || []), n = await rpc('bank_put', { p: bankRows(v) }); await bankLoad(); const raw = rawRows(v[Object.keys(BANK).length], B.r.from); if (raw.length) { await rpc('sheet_put', { p: raw }); await bankLoad(); } say(n ? `새 입출금 ${n}건을 가져왔습니다.` : '새로 생긴 입출금이 없습니다.');
}
const bankDoc = c => `<button class="lk" ${c.src === 'old' ? `data-bold="${c.id}"` : `data-open="${c.id}"`} ${c.id ? '' : 'disabled'}>${esc(c.doc_no)} ${esc(c.title)}</button>`;
// 조치 기록: 데이터베이스가 남긴 줄을 말로 옮긴다. 고치거나 지울 수 없다.
const logWas = w => !w ? '' : w.doc_no ? w.doc_no : `품의 없음${w.note ? `(${w.note})` : ''}`;
const logWho = x => x.by ? M(x.by)?.name || x.by : '시스템';
const logDo = x => { const io = x.bank?.dir === 'in' ? '입금' : '출금', w = x.was; return {
  link: () => `${x.doc_no}의 ${io}으로 정함${w && w.doc_no !== x.doc_no ? `. 이전: ${logWas(w)}` : ''}`, none: () => `품의 없는 ${io}으로 정함${w?.doc_no ? `. 이전: ${logWas(w)}` : ''}`, undo: () => `정한 것을 되돌림. 이전: ${logWas(w)}`,
  flow: () => w && w.dir !== x.dir || !x.due ? (x.dir === 'in' ? '받을 돈으로 옮김' : '나간 돈으로 옮김') : `받을 금액을 ${w?.due ? won(w.due) + '에서 ' : ''}${won(x.due)}으로 고침`, note: () => '메모', read: () => `통장 내역 ${x.n}건을 새로 가져옴` }[x.act](); };
const logLine = x => `<li><span>${esc(logDo(x))}${x.note ? `<br>${x.act === 'none' ? '사유: ' : x.act === 'link' ? '확인한 내용: ' : ''}${esc(x.note)}` : ''}<br><small>${esc(x.at)} ${esc(logWho(x))}</small></span></li>`;
function logBox(key, l, can = staff()) {
  if (can && B.memo === key) return `<div class="act"><input id="bmemo" aria-label="메모" placeholder="확인한 내용 (예: 12월 24일 거래처와 통화, 재발행 요청)" maxlength="300"><button data-bmemosave="${esc(key)}">남기기</button><button data-bmemo="">닫기</button></div>`;
  return l.length || can ? `<div class="bl">${l.length ? `<details ${B.hs === key ? 'open' : ''}><summary>조치 기록 ${l.length}건</summary><ul class="bi">${l.map(logLine).join('')}</ul></details>` : ''}${can ? `<button class="lk" data-bmemo="${esc(key)}">메모 남기기</button>` : ''}</div>` : '';
}
const rowLog = b => b.only ? '' : logBox('b' + b.id, B.r.log.filter(x => x.bank_id === +b.id)), docLog = d => logBox('d' + d.doc_no, B.r.log.filter(x => x.doc_no === d.doc_no || x.was?.doc_no === d.doc_no));
const actRow = x => { const b = x.bank, r = b && [...B.r.rows, ...B.r.in.rows].find(y => +y.id === x.bank_id); return `<div class="bk"><div class="bh"><span><strong>${esc(logDo(x))}</strong><small>${esc(x.at)} ${esc(logWho(x))}</small>${x.note ? `<small class="dt">${x.act === 'none' ? '사유: ' : x.act === 'link' ? '확인한 내용: ' : ''}${esc(x.note)}</small>` : ''}${b ? `<small class="dt">${esc(b.at)} ${b.dir === 'in' ? '입금' : '출금'} ${esc(r?.who || b.memo || '내용 없음')}, ${esc(CO(b.company))} ${esc(b.account)}</small>` : ''}</span>${b ? `<b>${won(b.amount)}</b>` : ''}</div>${x.doc ? `<p>${bankDoc({ ...x.doc, doc_no: x.doc_no })}</p>` : ''}</div>`; };
function bankRow(b) {
  const on = B.id === b.id, near = b.cands.slice(0, 4);
  return `<div class="bk"><div class="bh"><span><strong>${esc(b.who || b.memo || '내용 없음')}</strong><small>${esc(b.at.slice(0, 10))} ${esc(CO(b.company))} ${esc(b.account)}${b.who && b.memo && b.who !== b.memo ? `, 통장 표시 「${esc(b.memo)}」` : ''}</small>${b.detail ? `<small class="dt">${esc(b.detail)}</small>` : ''}</span><b>${won(b.amount)}</b></div>${b.note ? `<p class="${b.state === 'check' ? 'st on' : 'st'}">${esc(b.note)}</p>` : ''}${b.doc ? (b.docs || [b.doc]).map(c => `<p>${bankDoc(c)}</p>`).join('') : ''}
    ${!staff() || b.only ? '' : on ? `<div class="bf">${near.map(c => `<div class="bc"><span>${bankDoc(c)}<small>${esc(c.drafted)} ${esc(c.drafter)}, ${esc(c.status)}</small></span><button data-bdoc="${esc(c.doc_no)}">이 문서의 출금</button></div>`).join('') || '<p class="sub">금액이 같은 문서를 찾지 못했습니다. 여러 품의를 합쳐 보냈거나 외화로 보낸 건일 수 있습니다.</p>'}
      <div class="act"><input id="bno" aria-label="문서번호" placeholder="다른 문서번호"><button data-bno>이 번호로 정하기</button></div><div class="act"><input id="bwhy" aria-label="품의가 없는 사유" placeholder="품의가 없는 사유 (예: 자동이체, 세금)" maxlength="100"><button data-bwhy>품의 없는 출금</button></div><button data-bsel="0">닫기</button></div>`
      : `<div class="ba">${b.fixed ? `<span class="st">${esc(M(b.link.by).name)} 확인</span><button data-bundo="${b.id}">되돌리기</button>` : `${b.state === 'check' && b.doc ? `<button data-byes="${b.id}">확인함</button>` : ''}<button data-bsel="${b.id}">${b.state === 'ok' || b.state === 'skip' ? '고치기' : '정하기'}</button>`}</div>`}${rowLog(b)}</div>`;
}
// 받을 돈: 수금 문서 한 건과 입금 한 건
const inLine = b => `<li><span>${esc(b.at.slice(0, 10))} ${esc(b.who || b.memo)}${b.detail ? `<br><small>${esc(b.detail)}</small>` : ''}</span><b>${won(b.amount)}</b>${staff() && b.fixed ? `<button data-bundo="${b.id}">되돌리기</button>` : ''}</li>`;
function inDoc(d) {
  const left = d.total - d.paid;
  return `<div class="bk"><div class="bh"><span>${bankDoc(d)}<small>${esc(d.drafted)} 기안, ${esc(d.drafter)}, ${esc(CO(d.company))}, ${esc(d.status)}</small></span><b>${d.total ? won(d.total) : '금액 확인'}</b></div>
    <p class="${left > 0 || !d.total ? 'st on' : 'st'}">${!d.total ? '문서에서 받을 금액을 읽지 못했습니다.' : left > 0 ? `${won(d.paid)} 들어옴, ${won(left)} 남음` : left < 0 ? `받을 금액보다 ${won(-left)} 더 들어옴` : '받을 금액이 모두 들어옴'}${d.items.length > 1 ? ` (받을 금액: ${d.items.map(won).join(' + ')})` : ''}</p>
    ${d.got.length ? `<ul class="bi">${d.got.map(inLine).join('')}</ul>` : ''}${staff() && left > 0 && d.near.length ? `<p class="sub">이 문서의 입금일 수 있습니다.</p>${d.near.filter(b => !b.only).slice(0, 5).map(b => `<div class="bc"><span>${esc(b.at.slice(0, 10))} ${esc(b.memo)}<small>${won(b.amount)}</small></span><button data-bget="${b.id}" data-no="${esc(d.doc_no)}">이 문서의 입금</button></div>`).join('')}` : ''}
    ${!staff() ? '' : B.fix === d.doc_no ? `<div class="act"><input id="bdue" inputmode="numeric" aria-label="받을 금액" placeholder="받을 금액(부가세 포함)" value="${d.total ? Number(d.total).toLocaleString('ko-KR') : ''}"><button data-bduesave="${esc(d.doc_no)}">저장</button><button data-bfix="">닫기</button></div>` : `<div class="ba"><button data-bfix="${esc(d.doc_no)}">받을 금액 고치기</button><button data-bflow="out" data-no="${esc(d.doc_no)}">나간 돈으로 옮기기</button></div>`}${docLog(d)}</div>`;
}
const planRow = b => `<div class="bk"><div class="bh"><span><strong>${esc(b.who || b.detail)}</strong><small>${esc(b.day)} ${esc(CO(b.company))} ${esc(b.account)}</small>${b.detail && b.detail !== b.who ? `<small class="dt">${esc(b.detail)}</small>` : ''}</span><b>${won(b.amount)}</b></div>${b.doc ? `<p>${bankDoc(b.doc)}</p>` : ''}</div>`;
function inRow(b) {
  const l = B.r.in.docs.filter(d => d.company === b.company && d.state === 'due').slice(0, 4);
  return `<div class="bk"><div class="bh"><span><strong>${esc(b.who || b.memo || '내용 없음')}</strong><small>${esc(b.at.slice(0, 10))} ${esc(CO(b.company))} ${esc(b.account)}${b.who && b.memo && b.who !== b.memo ? `, 통장 표시 「${esc(b.memo)}」` : ''}</small>${b.detail ? `<small class="dt">${esc(b.detail)}</small>` : ''}</span><b>${won(b.amount)}</b></div>${b.note ? `<p class="st">${esc(b.note)}</p>` : ''}
    ${!staff() || b.only ? '' : B.id === b.id ? `<div class="bf">${l.map(c => `<div class="bc"><span>${bankDoc(c)}<small>${won(c.total)} 가운데 ${won(c.total - c.paid)} 남음</small></span><button data-bdoc="${esc(c.doc_no)}">이 문서의 입금</button></div>`).join('')}<div class="act"><input id="bno" aria-label="문서번호" placeholder="수금 품의 문서번호"><button data-bno>이 번호로 정하기</button></div><div class="act"><input id="bwhy" aria-label="수금 품의가 없는 사유" placeholder="수금 품의가 없는 사유 (예: 도매 판매 대금)" maxlength="100"><button data-bwhy>품의 없는 입금</button></div><button data-bsel="0">닫기</button></div>`
      : `<div class="ba">${b.fixed ? `<span class="st">${esc(M(b.link.by).name)} 확인</span><button data-bundo="${b.id}">되돌리기</button>` : `<button data-bsel="${b.id}">정하기</button>`}</div>`}${rowLog(b)}</div>`;
}
// 대조 자료에 대해 묻는 창. 계산은 서버가 하고 AI는 필요한 줄만 받아 답한다.
const EX = ['받을 돈 가운데 품의 조건과 다르게 들어온 것은?', '결재 전에 나간 돈은 무엇이고 누구에게 확인해야 하나?', '두 번 나간 것으로 의심되는 출금은?', '아직 덜 들어온 계약 대금은 얼마인가?', '이번 달 품의 없이 나간 돈을 거래처별로 정리해 줘'];
function askRef(x) {
  if (x && typeof x === 'object') return `<li><span>${bankDoc(x)}</span></li>`;
  if (typeof x === 'string' && !/^s\d+$/.test(x)) { const d = [...B.r.open, ...B.r.in.docs].find(y => y.doc_no === x) || B.r.rows.map(y => y.doc).find(y => y?.doc_no === x); return d ? `<li><span>${bankDoc(d)}</span><b>${d.total ?? d.amount ? won(d.total ?? d.amount) : ''}</b></li>` : ''; }
  const o = B.r.rows.find(y => String(y.id) === String(x)), i = B.r.in.rows.find(y => String(y.id) === String(x)), b = o || i; return b ? `<li><span>${esc(b.at.slice(0, 10))} ${o ? '출금' : '입금'} ${esc(b.who || b.memo)}${b.detail ? `<br><small>${esc(b.detail)}</small>` : ''}${b.doc ? `<br>${bankDoc(b.doc)}` : ''}</span><b>${won(b.amount)}</b></li>` : '';
}
function askBox() {
  if (!C.ask) return staff() ? '<p class="sub">「기록과 연결」에 Claude API 열쇠를 넣으면 여기에서 대조 내용을 물어볼 수 있습니다.</p>' : '';
  return `<section class="ask" aria-label="대조 내용 물어보기">${B.qa.map(x => `<div class="qa"><p class="q">${esc(x.q)}</p>${x.a ? `<p class="a">${esc(x.a)}</p>${x.refs.length ? `<details><summary>근거 ${x.refs.length}건</summary><ul class="bi">${x.refs.map(askRef).join('')}</ul></details>` : ''}` : x.err ? `<p class="st on">${esc(x.err)}</p>` : '<p class="a wait" role="status">자료를 찾아 보고 있습니다.</p>'}</div>`).join('')}
    <form class="act" id="bqform" style="margin-top:0"><input id="bq" aria-label="대조 내용에 대해 묻기" placeholder="${B.qa.length ? '이어서 물어보기' : '대조 내용에 대해 물어보기'}" maxlength="500" autocomplete="off" value="${esc(B.q)}" ${B.wait ? 'disabled' : ''}><button class="go" ${B.wait ? 'disabled' : ''}>물어보기</button></form>
    ${B.qa.length ? '<button class="lk" data-bqclear>대화 지우기</button>' : ''}
    <p class="sub">질문과 관련된 거래처, 금액, 품의 내용이 Claude API로 보내집니다.</p>
    <details><summary>질문 예시와 안내</summary><div class="kinds ex">${EX.map(q => `<button data-bq="${esc(q)}">${esc(q)}</button>`).join('')}</div><p class="sub">자금 시트의 통장 내역과 품의 문서를 찾아 읽고 답합니다. 계좌번호, 급여 받는 사람 이름, 비공개 문서는 보내지 않습니다. 답은 화면을 벗어나면 남지 않으며, 틀릴 수 있으니 근거를 확인하십시오.</p></details></section>`;
}
// 지급 한 줄: 송금 확정 → 이체 완료. 보류와 지급일 변경은 사유를 적는다
let PW = { id: 0 }, LW = { co: '', from: '', to: '', y: '' };
function payLine(d, p, fx) {
  const sup = me().role === 'support', card = isCard(d), o = p.op, open1 = sup && d.status === '완료' && !card && !p.paid_at && !fx && !byExp(d), due = dueOf(p);
  const st = card ? '' : p.paid_at ? `<span class="st">이체 완료</span>${sup ? `<button data-unpaid="${p.id}">${armed === 'un' + p.id ? '취소 확정' : '되돌리기'}</button>` : ''}`
    : fx ? '<span class="st on">정정 문서 확인</span>' : byExp(d) ? `<span class="st">${d.status === '완료' ? '지출 결의로 지급' : ''}</span>` : d.status !== '완료' ? '' : o.hold ? '<span class="st on">송금 보류</span>' : !sup ? `<span class="st on">${o.ready_at ? '송금 확정' : '이체 전'}</span>`
      : o.ready_at ? `<button class="go" data-paid="${p.id}">${armed === String(p.id) ? '한 번 더 누르면 확정' : '이체 완료'}</button>` : `<button class="go" data-ready="${p.id}">금액·증빙 확인하고 송금 확정</button>`;
  return `<div class="pay"><span><strong>${esc(p.payee)}</strong><small>${card ? '법인카드 결제' : [p.bank && esc(p.bank), due && `${d.byexp ? '예상 ' : ''}${nd(due)}${d.byexp ? '' : '까지'}${o.due && o.due !== p.due ? ` (처음 ${nd(p.due)})` : ''}`].filter(Boolean).join(', ')}</small>${o.hold ? `<small class="err">보류: ${esc(o.note)}</small>` : ''}</span><b>${won(p.amount)}</b>${st}</div>${open1 ? `<div class="ba pw">${o.ready_at ? `<button data-unready="${p.id}">송금 확정 취소</button>` : ''}<button data-pw="${p.id}" aria-expanded="${PW.id === p.id}">${o.hold ? '보류 풀기·지급일 변경' : '지급일 변경·송금 보류'}</button></div>` : ''}${open1 && PW.id === p.id ? `<div class="form pwb" id="pwbox"><label for="pw_due">지급예정일<input id="pw_due" type="date" value="${esc(due || '')}"></label><label class="ck" for="pw_hold"><input id="pw_hold" type="checkbox" ${o.hold ? 'checked' : ''}> 송금 보류</label><label class="full" for="pw_note">사유<input id="pw_note" maxlength="200" placeholder="예: 세금계산서 수정 발행 대기"></label><button class="go full" data-pwsave="${p.id}">저장</button></div>` : ''}${armed === 'un' + p.id ? '<div class="act"><input id="unnote" maxlength="200" aria-label="되돌리는 사유" placeholder="되돌리는 사유 (예: 다른 건을 잘못 누름)"></div>' : ''}`;
}
const accForm = d => me().role !== 'support' || byExp(d) || d.status !== '완료' || !d.account ? '' : `<div class="act" id="accbox"><select id="acfix" aria-label="회계처리용 계정과목">${[...new Set([accOf(d), ...ACC])].map(a => `<option ${a === accOf(d) ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select><button data-acfix>${d.acct ? '계정과목 다시 확정' : '계정과목 확정'}</button></div>`;
function kidsBox(d) {
  const may = canExp(d); if (!may && !d.kids.length) return '';
  return `<section class="sec" id="kids"><h3>지출 결의 ${d.kids.length}건</h3><p class="sub" style="padding:12px 0 4px">품의 금액 ${won(total(d))}, 올린 금액 ${won(usedOf(d))}, <b>${leftSay(d)}</b>${d.kids.length ? `, 지급을 마친 금액 ${won(d.kids.reduce((t, k) => t + Number(k.paid), 0) + d.payments.filter(p => p.paid_at).reduce((t, p) => t + p.amount, 0))}` : ''}</p>${d.kids.map(k => `<div class="pay"><span><strong>${esc(k.title)}</strong><small>${k.see && D.docs.some(x => x.id === k.id) ? `<button class="lk" data-open="${k.id}">${esc(k.doc_no)}</button>` : esc(k.doc_no)}</small></span><b>${won(Number(k.amount))}</b><span class="st ${k.status === '진행' ? 'on' : ''}">${k.status === '진행' ? '결재 중' : Number(k.paid) >= Number(k.amount) ? '지급 완료' : '결재 완료'}</span></div>`).join('')}${may ? `<div class="act"><button class="${d.byexp ? 'go' : ''}" data-mkexp>지출 결의 만들기</button></div>${d.byexp ? '' : '<p class="sub">금액이나 지급일이 바뀌었거나 나누어 지급할 때 씁니다. 지출 결의를 올리면 이 품의로는 이체하지 않습니다.</p>'}` : ''}</section>`;
}
// 엑셀로 내려받기: 송금리스트와 지출 원장
const down = (blob, name) => { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
const inLW = o => (!LW.co || o.d.company === LW.co) && (!LW.from || (dueOf(o.p) || '') >= LW.from) && (!LW.to || (dueOf(o.p) || '') <= LW.to);
function sendXlsx(l) {
  const head = ['회사', '지급예정일', '받는 곳', '금액', '입금 계좌', '문서번호', '제목', '계정과목', '귀속', '증빙', '기안자', '확정한 사람'], row = ({ d, p }) => [CO(d.company), dueOf(p) || '', p.payee, p.amount, p.bank || '', d.doc_no, d.title, accOf(d) || '', d.project || '', d.proof || '', M(d.drafter).name, p.op.ready_by ? M(p.op.ready_by).name : ''], cols = [16, 13, 22, 14, 34, 27, 36, 20, 22, 18, 10, 12];
  const by = D.companies.map(c => [c, l.filter(o => o.d.company === c.code)]).filter(([, a]) => a.length), days = [...new Set(l.map(o => o.d.company + '|' + dueOf(o.p)))].sort();
  return Xlsx([{ name: '합계', cols: [16, 13, 8, 16], rows: [['회사', '지급예정일', '건수', '금액'], ...days.map(k => { const [c, day] = k.split('|'), a = l.filter(o => o.d.company === c && dueOf(o.p) === day); return [CO(c), day, a.length, a.reduce((t, o) => t + o.p.amount, 0)]; }), ['전체', '', l.length, l.reduce((t, o) => t + o.p.amount, 0)]] }, ...by.map(([c, a]) => ({ name: c.name, cols, rows: [head, ...a.map(row)] }))]);
}
// 원장에는 이체를 마친 건(이체일 기준)과 법인카드 건(결재가 끝난 날 기준)을 넣는다. 품의와 지출 결의가 이어진 것은 지출 결의만 넣어 두 번 잡히지 않는다.
const ledger = y => D.docs.filter(d => d.status === '완료' && d.payments.length && !(byExp(d) && !d.payments.some(p => p.paid_at))).flatMap(d => d.payments.filter(p => isCard(d) ? !fixedBy(d) : p.paid_at).map(p => ({ d, p, day: kst(isCard(d) ? d.completed_at : p.paid_at) }))).filter(o => o.day.startsWith(y)).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : 0);
function ledgerXlsx(l) {
  const no = d => D.docs.find(x => x.id === d.parent)?.doc_no || '', ms = [...new Set(l.map(o => o.day.slice(0, 7)))].sort(), sum = a => a.reduce((t, o) => t + o.p.amount, 0);
  const head = ['회사', '지급일', '월', '계정과목', '확정 여부', '받는 곳', '금액', '결제 방법', '증빙', '귀속', '제목', '문서번호', '근거 품의', '기안자', '결재 완료일'], row = ({ d, p, day }) => [CO(d.company), day, day.slice(0, 7), accOf(d) || '', d.acct ? '확정' : '기안 그대로', p.payee, p.amount, d.pay_method, d.proof || '', d.project || '', d.title, d.doc_no, no(d), M(d.drafter).name, kst(d.completed_at)];
  const pivot = [['회사', '계정과목', ...ms, '합계'], ...D.companies.flatMap(c => { const a = l.filter(o => o.d.company === c.code); if (!a.length) return []; return [...[...new Set(a.map(o => accOf(o.d) || ''))].sort().map(k => { const b = a.filter(o => (accOf(o.d) || '') === k); return [c.name, k, ...ms.map(m => sum(b.filter(o => o.day.startsWith(m)))), sum(b)]; }), [c.name, '소계', ...ms.map(m => sum(a.filter(o => o.day.startsWith(m)))), sum(a)]]; }), ['전체', '', ...ms.map(m => sum(l.filter(o => o.day.startsWith(m)))), sum(l)]];
  return Xlsx([{ name: '월별 계정과목별', cols: [16, 22, ...ms.map(() => 14), 16], rows: pivot }, { name: '전체 내역', cols: [16, 12, 10, 22, 12, 22, 14, 12, 18, 22, 36, 27, 27, 10, 13], rows: [head, ...l.map(row)] }]);
}
const V = {
  bank() {
    const head = admTop('품의·출금 대조'); if (!B.r) return `${head}<p class="none">통장 내역과 품의를 맞춰 보고 있습니다.</p>`;
    const inn = B.dir === 'in', S = inn ? IST : BST, mo = x => (x.at || x.completed || x.drafted || '').slice(0, 7), sum = a => a.reduce((t, x) => t + Number(x.total ?? x.amount), 0);
    const plan = B.r.plan.filter(x => x.dir === B.dir), all = inn ? [...B.r.in.rows.filter(x => x.state !== 'in'), ...B.r.in.docs.map(d => ({ ...d, isDoc: true })), ...plan] : [...B.r.rows, ...plan, ...B.r.open.map(d => ({ ...d, state: 'open' }))];
    const ms = [...new Set(all.map(mo))].filter(Boolean).sort().reverse(), sel = all.filter(x => (!B.m || mo(x) === B.m) && (!B.c || x.company === B.c)), l = B.st === 'plan' ? sel.filter(x => x.state === 'plan') : sel.filter(x => x.state === B.st).reverse(), left = l.reduce((t, x) => t + (x.isDoc ? Math.max(0, x.total - x.paid) : 0), 0);
    const why = { check: '금액이 같은 품의는 있으나 결재 전에 나갔거나, 두 번 나갔거나, 거래처가 다른 출금입니다.', none: '통장에서 나갔는데 금액이 같은 품의를 찾지 못했습니다. 여러 품의를 합쳐 보낸 경우와 외화 송금도 여기에 나옵니다.', open: '결재는 끝났는데 금액이 같은 출금을 찾지 못했습니다. 카드로 냈거나, 다른 건과 합쳐 보냈거나, 아직 보내지 않은 품의입니다.', only: '경영지원이 적은 내역(RawData)에는 있으나 자금 시트의 통장 탭에는 없는 출금입니다. 통장 탭에 빠진 날이 있는지 확인이 필요합니다.', ok: '금액과 거래처가 맞거나, 금액이 같은 문서가 하나뿐인 출금입니다.', skip: '회사 계좌 사이의 이동과 급여, 세금처럼 품의 없이 나가는 출금, 품의가 없다고 정한 출금입니다.',
      due: '우리가 돈을 받는 계약 가운데 받을 금액이 아직 다 들어오지 않은 문서입니다.', got: '받을 금액이 모두 들어온 문서입니다. 부가세를 따로 보낸 것처럼 나누어 들어온 입금도 합쳐서 봅니다.', free: '수금 품의를 찾지 못한 입금입니다. 품의 없이 받은 대금이나 도매 거래처의 입금이 여기에 나옵니다.', iskip: '회사 계좌 사이의 이동, 쇼핑몰과 결제사의 정산, 이자, 수금 품의가 없다고 정한 입금입니다.', plan: `자금 시트에 적힌, 통장 내역이 끝난 날 뒤의 ${inn ? '입금' : '출금'} 예정입니다. 아직 확정된 금액이 아닙니다.` }[B.st];
    const dirs = `<div class="kinds" role="group" aria-label="돈의 방향" style="margin-top:28px"><button data-bdir="out" aria-pressed="${B.dir === 'out'}">나간 돈</button><button data-bdir="in" aria-pressed="${inn}">받을 돈</button><button data-bdir="log" aria-pressed="${B.dir === 'log'}">조치 기록 ${B.r.log.length}</button></div>`;
    if (B.dir === 'log') { const lm = [...new Set(B.r.log.map(x => x.at.slice(0, 7)))], g = B.r.log.filter(x => (!B.m || x.at.startsWith(B.m))); return `${head}${askBox()}${dirs}
    <div class="act" style="margin-top:14px"><select id="bm" aria-label="달"><option value="">전체 기간</option>${lm.map(m => `<option value="${m}" ${B.m === m ? 'selected' : ''}>${+m.slice(0, 4)}년 ${+m.slice(5)}월</option>`).join('')}</select></div>
    <section class="sec"><h3>조치 기록 ${g.length}건</h3><p class="sub" style="padding:12px 0 4px">누가 언제 무엇을 정하고, 되돌리고, 확인했는지 최신순으로 남습니다. 고치거나 지울 수 없습니다. 규칙에 따라 저절로 맞춰진 결과는 여기에 남지 않습니다.</p>${g.slice(0, B.n).map(actRow).join('') || '<p class="none">아직 조치한 기록이 없습니다.</p>'}${g.length > B.n ? `<div class="act"><button data-bmore>${g.length - B.n}건 더 보기</button></div>` : ''}</section>`; }
    return `${head}${askBox()}${dirs}
    <div class="act" style="margin-top:14px"><select id="bm" aria-label="달"><option value="">전체 기간</option>${ms.map(m => `<option value="${m}" ${B.m === m ? 'selected' : ''}>${+m.slice(0, 4)}년 ${+m.slice(5)}월</option>`).join('')}</select><select id="bc" aria-label="회사"><option value="">세 회사</option>${D.companies.map(c => `<option value="${c.code}" ${B.c === c.code ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>${staff() ? '<button data-bload>통장 내역 새로 읽기</button>' : ''}</div>
    <p class="sub" style="margin:10px 0 18px">${B.r.last ? `통장 내역 ${nd(B.r.from)}부터 ${nd(B.r.last.slice(0, 10))}까지` : '아직 가져온 통장 내역이 없습니다.'}${staff() ? '' : ', 급여 이체 제외'}. 자금 시트는 읽기만 합니다.</p>
    <div class="kinds" role="group" aria-label="대조 결과">${Object.entries(S).map(([k, n]) => `<button data-bst="${k}" aria-pressed="${k === B.st}">${n} ${sel.filter(x => x.state === k).length}</button>`).join('')}</div>
    <section class="sec"><h3>${S[B.st]} ${l.length}건, ${won(sum(l))}${B.st === 'due' && l.length ? ` 가운데 ${won(left)} 남음` : ''}</h3><p class="sub" style="padding:12px 0 4px">${why}</p>
    ${l.slice(0, B.n).map(x => x.state === 'plan' ? planRow(x) : x.isDoc ? inDoc(x) : inn ? inRow(x) : B.st === 'open' ? `<div class="bk"><div class="bh"><span>${bankDoc(x)}<small>${esc(x.drafted)} 기안, ${esc(x.completed)} 결재 완료, ${esc(x.drafter)}, ${esc(CO(x.company))}</small></span><b>${won(x.amount)}</b></div>${x.note ? `<p class="st">${esc(x.note)}</p>` : ''}${staff() ? `<div class="ba"><button data-bflow="in" data-no="${esc(x.doc_no)}">받을 돈으로 옮기기</button></div>` : ''}${docLog(x)}</div>` : bankRow(x)).join('') || '<p class="none">해당 건이 없습니다.</p>'}${l.length > B.n ? `<div class="act"><button data-bmore>${l.length - B.n}건 더 보기</button></div>` : ''}</section>`;
  },
  box() {
    const a = D.docs;
    return `<div class="top"><h2>결재함</h2><button class="go" data-tab="new">새로 기안하기</button></div>${findForm(false)}`
      + (just ? `<p class="note" id="just">방금 ${just.act}한 문서: ${esc(just.title)}${a.some(mine) ? ` <button data-open="${a.find(mine).id}">다음 문서 열기</button>` : ''}</p>` : '')
      + list('내가 처리할 문서', a.filter(mine), '현재 결재하거나 합의할 문서가 없습니다.')
      + [['내가 올린 문서', a.filter(d => d.drafter === D.me)], ['내가 결재한 문서', a.filter(d => did(d) && !mine(d))], ['참조된 문서', a.filter(d => ccs(d).includes(D.me) && !did(d))],
        ['그 밖에 볼 수 있는 문서', a.filter(d => d.drafter !== D.me && !mine(d) && !did(d) && !ccs(d).includes(D.me))]].filter(([, l]) => l.length).map(([t, l]) => list(t, l)).join('');
  },
  new() {
    const v = n => esc(F[n] ?? ''), i = (n, l, x = '') => `<label for="${n}">${l}<input id="${n}" value="${v(n)}" ${x}></label>`;
    const s = (n, l, o, cur) => `<label for="${n}">${l}<select id="${n}">${o.map(z => { const [a, b] = Array.isArray(z) ? z : [z, z]; return `<option value="${esc(a)}" ${cur === a ? 'selected' : ''}>${esc(b)}</option>`; }).join('')}</select></label>`;
    const pay = paying(), card = method() === '법인카드', fin = D.final[co()], src = F.amends && D.docs.find(d => d.id === F.amends), par = parentOf(), lat = later(), pj = D.projects.filter(x => x.active && x.company === co());
    const payees = [...new Set(D.docs.flatMap(d => d.payments.map(y => y.payee)))];
    return `<div class="top"><h2>${src ? '정정 기안' : par ? '지출 결의 만들기' : '새로 기안하기'}</h2></div>${par ? `<div class="note" id="parbox"><p>근거 품의 <b>${esc(par.doc_no)}</b> 「${esc(par.title)}」의 내용을 가져왔습니다. 실제로 지급할 금액과 날짜로 고치고 증빙을 붙여 주십시오.</p><p>품의 금액 ${won(total(par))}, 이미 올린 금액 ${won(usedOf(par))}, <b>${leftSay(par)}</b></p><button type="button" data-nopar>그만두기</button></div>` : ''}${src ? `<p class="note">${esc(src.doc_no)} 「${esc(src.title)}」을 정정합니다. 원문은 그대로 남고, 이 문서의 결재가 끝나면 원문에 정정되었다고 표시됩니다. 원문에서 아직 이체하지 않은 건은 이 문서가 올라가는 때부터 이체가 보류됩니다. <button type="button" data-noamend>정정 그만두기</button></p>` : ''}<div class="kinds">${Object.entries(PICK).map(([a, b]) => `<button data-kind="${a}" aria-pressed="${a === kind}" ${(src || par) && a !== kind ? 'disabled' : ''}>${b}</button>`).join('')}</div>
    <div class="err" id="errs" role="alert" ${errs.length ? '' : 'hidden'}>${errBox()}</div>
    ${kind === 'leave' ? leaveTop() : ''}<form class="form" id="form" novalidate>${kind === 'leave' ? '' : par ? `<label for="company">회사<input id="company" value="${esc(CO(co()))}" disabled></label>` : s('company', pay ? '비용이 발생하는 회사 (소속과 달라도 됩니다)' : '회사 (소속과 달라도 됩니다)', D.companies.map(c => [c.code, c.name]), co())}${kind === 'leave' ? '' : i('title', '제목')}
    ${kind === 'leave' ? `<div class="full"><b>휴가 날짜</b>${ldays().map((x, j) => `<div class="it"><label for="ld_${j}_day">첫날<input id="ld_${j}_day" type="date" value="${esc(x.day ?? '')}" aria-describedby="ldn_${j}"></label><label for="ld_${j}_to">마지막 날 (하루면 비워 둠)<input id="ld_${j}_to" type="date" value="${halfOf(x) ? '' : esc(x.to ?? '')}" min="${esc(x.day ?? '')}" ${halfOf(x) ? 'disabled' : ''} aria-describedby="ldn_${j}"></label><label for="ld_${j}_type">종류<select id="ld_${j}_type">${Object.keys(LEAVE).map(k => `<option ${x.type === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>${j ? `<button type="button" data-rmday="${j}">이 날짜 빼기</button>` : ''}<p class="ldn" id="ldn_${j}" role="status">${noteHtml(j)}</p></div>`).join('')}<small>기간으로 고르면 주말과 공휴일은 빼고 넣습니다.</small><button type="button" data-addday>다른 날짜 추가</button><p class="after" id="after" role="status">${esc(leaveAfter())}</p></div>` : ''}
    ${kind === 'leave' ? '' : s('project', `귀속 프로젝트·브랜드${pay ? '' : ' (선택)'}`, [['', '선택하세요'], ['none', '공통 (귀속 없음)'], ...pj.map(x => [String(x.id), x.kind + ' · ' + x.name])], F.project || '') + (!F.pnew ? '<div class="full"><button type="button" class="lk" data-pnew="1">목록에 없으면 새로 더하기</button></div>' : `<div class="full grp"><small>더한 이름은 ${esc(CO(co()))}의 모든 직원이 고를 수 있습니다.</small><div class="act"><select id="pkind" aria-label="귀속 종류"><option ${F.pkind === '브랜드' ? '' : 'selected'}>프로젝트</option><option ${F.pkind === '브랜드' ? 'selected' : ''}>브랜드</option></select><input id="pname" aria-label="새 프로젝트나 브랜드 이름" placeholder="새 프로젝트나 브랜드 이름" maxlength="60" value="${v('pname')}"><button type="button" data-addproject>목록에 더하기</button><button type="button" data-pnew="">닫기</button></div></div>`)}
    ${pay ? s('account', '계정과목', ['선택하세요', ...ACC], F.account).replace('</label>', `<small id="acch" role="status">${accHint(F.account)}</small></label>`) + s('how', '결제 방법', [...(par || F.amends && src?.pay_method === '계좌이체' ? ['계좌이체'] : []), kind === 'exp' ? '개인 선지출' : '계좌이체', '법인카드'].filter((x, j, l) => l.indexOf(x) === j), method()) + (lat ? '<p class="note full" style="margin:0">비용 품의는 승인을 받는 문서입니다. 승인된 뒤 세금계산서 등 증빙을 받으면 이 품의에서 「지출 결의 만들기」로 올려야 지급됩니다. 계약금과 잔금처럼 여러 번 나누어 올릴 수 있습니다.</p>' : '') + (lat ? '' : s('proof', '증빙 종류', [['', '선택하세요'], ...PROOF], F.proof || '')) + `<div class="full"><b>지급 내역</b>${items().map((x, j) => `<div class="it">${[['payee', '받는 곳'], ['amount', lat ? '예상 금액(원)' : '금액(원)'], ...(card ? [] : [['bank', `입금 계좌(은행, 번호, 예금주)${lat ? ' (선택)' : ''}`], ['due', lat ? '예상 지급일 (선택)' : '지급예정일']])].map(([n, l]) => `<label for="it_${j}_${n}">${l}<input id="it_${j}_${n}" type="${n === 'due' ? 'date' : 'text'}" ${n === 'amount' ? 'inputmode="numeric"' : n === 'payee' ? 'list="payees"' : ''} autocomplete="off" value="${esc(x[n] ?? '')}" ${n === 'amount' ? `placeholder="예: 3,000,000 또는 300만원" aria-describedby="hint_${j}"` : ''}>${n === 'amount' ? `<small id="hint_${j}" role="status">${hint(x.amount)}</small>` : ''}</label>`).join('')}${j ? `<button type="button" data-rmitem="${j}">이 줄 빼기</button>` : ''}</div>`).join('')}${salary() ? '<small>급여는 받는 곳에 「급여」라고 쓰고 회사 총액 한 줄만 적습니다. 개인별 명세는 첨부로 넣으십시오.</small>' : '<button type="button" data-additem>받는 곳 추가</button>'}<p class="tot" id="tot" role="status">${totSay()}</p><datalist id="payees">${payees.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>` : ''}
    ${kind === 'pay' || kind === 'gen' ? i('goal', '목적') : ''}<label class="full" for="body">${kind === 'leave' ? '사유' : '내용'}<textarea id="body" rows="4" ${kind === 'leave' ? '' : 'aria-describedby="tabhelp"'}>${v('body')}</textarea>${kind === 'leave' ? '' : '<small id="tabhelp">표가 필요하면 엑셀이나 구글 시트에서 복사해 위 칸에 붙여 넣으십시오.</small>'}</label>${kind === 'leave' ? '' : `<div class="full" id="tabprev">${tablePrev()}</div>`}${src ? i('note', '정정 사유') : par ? i('note', '특이사항 (품의 금액을 넘으면 사유를 적습니다)') : kind === 'pay' || kind === 'gen' ? i('note', '특이사항 (선택)') : ''}
    <label class="full" for="files">${lat ? '첨부 (견적서, 계약서)' : pay ? '증빙 (세금계산서, 영수증, 통장사본)' : '첨부 (선택)'}, 파일당 20MB까지<input id="files" type="file" multiple></label>${F.lost?.length ? `<p class="note full" style="margin:0">화면을 다시 열어 앞서 고른 첨부가 빠졌습니다. 다시 골라 주십시오: ${F.lost.map(esc).join(', ')}</p>` : ''}${F.files?.length ? `<div class="full up"><b>첨부 ${F.files.length}개</b>${F.files.map((f, j) => `<div><span>${esc(f.name)} <small>${f.size > 20971520 ? '<span class="err">20MB를 넘어 올릴 수 없습니다</span>' : size(f.size)}</small></span><button type="button" data-rmfile="${j}" aria-label="${esc(f.name)} 빼기">빼기</button></div>`).join('')}</div>` : ''}
    <label class="full ck" for="secret"><input id="secret" type="checkbox" ${F.secret || salary() ? 'checked' : ''} ${salary() || par?.secret ? 'disabled' : ''}>${salary() ? ' 급여는 항상' : ''} 비공개 (기안자, 결재선, 참조자만 봅니다${pay ? '. 지급 건은 경영지원도 봅니다' : ''})</label>
    ${lineForm(pay && !card ? `계좌이체 건은 ${esc(M(fin).name)}님이 마지막 결재자여야 합니다.` : '')}<button class="go full">결재 올리기</button><small class="full">쓰던 내용은 이 기기에 임시로 남습니다(첨부 제외). 올린 뒤에는 고칠 수 없으니 금액과 받는 곳을 한 번 더 확인하십시오. <button type="button" data-clear>쓰던 내용 비우기</button></small></form>${kind === 'leave' ? leaveBottom() : ''}`;
  },
  lv() {
    const y = F.gy || today().slice(0, 4), act = D.members.filter(hasLeave), opt = act.map(m => `<option value="${esc(m.email)}">${esc(m.name)}</option>`).join(''), hol = Object.entries(D.holidays).filter(([d]) => d >= today()).sort();
    return `${admTop()}
    ${autoBox()}${grantBox()}
    <section class="sec"><h3>직원 휴가 대신 넣기</h3><form class="form" id="recform" novalidate style="padding-top:14px"><label for="r_email">직원<select id="r_email">${opt}</select></label><label for="r_day">날짜<input id="r_day" type="date"></label><label for="r_type">종류<select id="r_type">${Object.keys(LEAVE).map(k => `<option>${k}</option>`).join('')}</select></label><label class="full" for="r_note">사유<input id="r_note" placeholder="예: 본인 요청, 구두 승인 받음"></label><button class="go full">넣기</button><small class="full">결재 없이 바로 확정되고 본인에게 알림이 갑니다. 고치려면 그 휴가 문서를 열어 회수한 뒤 다시 넣습니다.</small></form></section>
    <details class="sec fold" id="holbox" ${holOpen ? 'open' : ''}><summary>공휴일 ${hol.length}일${hol[0] ? `<small>다음 ${esc(hol[0][0])} ${esc(hol[0][1])}</small>` : ''}</summary>${hol.map(([d, n]) => `<div class="pay hol"><span><strong>${esc(d)} (${wd(d)})</strong></span><span>${esc(n)}</span><button data-rmhol="${esc(d)}">빼기</button></div>`).join('')}${W.hit ? `<div class="note err" id="holhit"><p>${esc(W.hit.day)}에 이미 휴가를 올린 사람이 있습니다: ${W.hit.l.map(x => `${esc(x.name)}(${esc(x.kind)} ${x.hours >= 8 ? '하루' : x.hours + '시간'}${x.status === '진행' ? ', 결재 중' : ''})`).join(', ')}</p><p>공휴일로 바뀌어도 쓴 휴가는 그대로 차감되어 있습니다. 본인이 휴가를 회수하거나, 이 화면의 「더하거나 빼기」로 돌려주십시오.</p></div>` : ''}<form class="form" id="holform" novalidate style="padding-top:14px"><label for="h_day">날짜<input id="h_day" type="date"></label><label for="h_name">이름<input id="h_name" placeholder="예: 창립기념일, 임시공휴일"></label><button class="go full">공휴일 더하기</button></form></details>
    <section class="sec"><h3>부여·조정 이력</h3>${D.ledger.filter(g => !M(g.email).no_leave).slice(0, 40).map(g => `<p style="padding:10px 4px;border-bottom:1px solid var(--line)">${kst(g.at)} ${esc(M(g.email).name)} ${g.year}년 ${g.kind} ${Number(g.days) > 0 ? '+' : ''}${Number(g.days)}일${g.note ? ', ' + esc(g.note) : ''}${g.by ? ` (${esc(M(g.by).name)})` : ''}</p>`).join('') || '<p class="none">아직 넣은 내용이 없습니다.</p>'}</section>
    <section class="sec"><h3>휴가 문서</h3>${D.cal.filter(l => l.doc).filter((l, i, a) => a.findIndex(x => x.doc === l.doc) === i).reverse().slice(0, 40).map(l => `<button class="doc" data-open="${l.doc}"><strong>${esc(M(l.email).name)}</strong><span class="r">${esc(l.day)}</span><small>${esc(l.kind)}</small><span class="st r">${esc(l.status)}</span></button>`).join('') || '<p class="none">휴가 문서가 없습니다.</p>'}</section>`;
  },
  send() {
    const all = D.docs.filter(d => d.status === '완료' && !isCard(d)).flatMap(d => d.payments.map(p => ({ d, p }))), sort = (a, b) => (dueOf(a.p) || '9') < (dueOf(b.p) || '9') ? -1 : 1, f = all.filter(inLW).sort(sort), un = f.filter(o => !o.p.paid_at && !byExp(o.d)), fix = un.filter(o => fixedBy(o.d)), go = un.filter(o => !fixedBy(o.d)), hold = go.filter(o => o.p.op.hold), ready = go.filter(o => !o.p.op.hold && o.p.op.ready_at), wait = go.filter(o => !o.p.op.hold && !o.p.op.ready_at);
    const plan = D.docs.filter(d => d.status === '완료' && d.byexp && !fixedBy(d) && leftOf(d) > 0 && (!LW.co || d.company === LW.co)), sum = l => l.reduce((t, o) => t + o.p.amount, 0), ys = [...new Set([today().slice(0, 4), ...D.docs.filter(d => d.completed_at).map(d => kst(d.completed_at).slice(0, 4))])].sort().reverse(), y = LW.y || ys[0];
    const PL = l => l.map(d => `<button class="doc" data-open="${d.id}"><strong>${esc(d.title)}</strong><span class="r">${won(leftOf(d))} 남음</span><small>${esc(CO(d.company))}, ${esc(M(d.drafter).name)}, 품의 금액 ${won(total(d))}</small><span class="st r">지출 결의 ${d.kids.length}건</span></button>`).join('');
    const L = (h, l, note = '') => `<section class="sec"><h3>${h} ${l.length}건${l.length ? `, ${won(sum(l))}` : ''}</h3>${note ? `<p class="sub" style="padding:12px 0 4px">${note}</p>` : ''}${l.slice(0, 100).map(({ d, p }) => `<button class="doc" data-open="${d.id}"><strong>${esc(p.payee)}</strong><span class="r">${won(p.amount)}</span><small>${esc(d.title)}, ${esc(CO(d.company))}${d.project ? ', ' + esc(d.project) : ''}${p.op.hold ? ', 보류: ' + esc(p.op.note) : ''}</small><span class="st r ${p.paid_at ? '' : 'on'}">${p.paid_at ? kst(p.paid_at) + ' 이체' : fixedBy(d) ? '정정 문서 확인' : esc(dueOf(p) || '') + '까지'}</span></button>`).join('') || '<p class="none">해당 건이 없습니다.</p>'}</section>`;
    return `${admTop('이체 예정')}<div class="act" id="lwbar"><select id="lw_co" aria-label="회사"><option value="">세 회사</option>${D.companies.map(c => `<option value="${c.code}" ${LW.co === c.code ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><label for="lw_from">지급예정일<input id="lw_from" type="date" value="${LW.from}"></label><label for="lw_to">부터 이날까지<input id="lw_to" type="date" value="${LW.to}"></label>${LW.co || LW.from || LW.to ? '<button data-lwclear>전체 보기</button>' : ''}</div>
    <div class="sum">${D.companies.filter(c => !LW.co || c.code === LW.co).map(c => `<div>${esc(c.name)}<b>${won(sum(go.filter(o => o.d.company === c.code)))}</b></div>`).join('')}</div>
    ${L('확인할 건', wait, staff() ? '문서를 열어 금액과 증빙을 확인하고 「송금 확정」을 누르면 아래 송금리스트로 옮겨집니다.' : '')}${L('송금리스트', ready)}${staff() && ready.length ? '<div class="act"><button class="go" data-sendx>송금리스트 엑셀 내려받기</button></div>' : ''}${hold.length ? L('송금 보류', hold) : ''}${fix.length ? L('정정 문서가 올라와 보류한 건', fix) : ''}
    ${plan.some(d => !d.kids.length) ? `<section class="sec" id="plan"><h3>지출 결의를 기다리는 품의 ${plan.filter(d => !d.kids.length).length}건</h3><p class="sub" style="padding:12px 0 4px">승인은 났으나 지출 결의가 아직 올라오지 않아 지급할 수 없는 품의입니다.</p>${PL(plan.filter(d => !d.kids.length))}</section>` : ''}${plan.some(d => d.kids.length) ? `<details class="sec" id="part"><summary>지출 결의가 품의 금액보다 적은 품의 ${plan.filter(d => d.kids.length).length}건</summary><p class="sub" style="padding:12px 0 4px">잔금이 남았거나, 품의보다 적게 쓰고 끝난 건입니다.</p>${PL(plan.filter(d => d.kids.length))}</details>` : ''}
    ${L('이체 완료', f.filter(o => o.p.paid_at).reverse())}
    ${staff() ? `<section class="sec" id="ledger"><h3>지출 원장</h3><p class="sub" style="padding:12px 0 4px">이체를 마친 건은 이체한 날, 법인카드 건은 결재가 끝난 날을 기준으로 회사별, 월별, 계정과목별로 모읍니다. WK Sign에 올린 문서만 들어갑니다.${me().role === 'admin' ? ' 비공개 문서는 볼 수 있는 것만 들어가므로 전체 원장은 경영지원이 내려받습니다.' : ''}</p><div class="act"><select id="lw_y" aria-label="원장 연도">${ys.map(x => `<option ${x === y ? 'selected' : ''}>${x}</option>`).join('')}</select><button data-ledgerx>지출 원장 엑셀 내려받기</button></div></section>` : ''}`;
  },
  old() {
    if (O.doc) { const d = O.doc, cut = (d.body || '').lastIndexOf('관련 문서: '), rel = cut >= 0 ? d.body.slice(cut + 7).split(/, (?=\S+-\d{8}-\d+ )/).map(x => /^(\S+-\d{8}-\d+) (.*)$/s.exec(x.trim())).filter(Boolean) : [];
      const act = a => a.decision === '반려' ? '반려' : a.name === d.drafter && a === d.line[0] ? '기안' : a.decision === '결재' ? (a.role === '처리' ? '처리' : '승인') : a.decision || '결재 전';
      return `<div class="bar1"><button data-oldback>목록으로</button><button data-print>인쇄·PDF 저장</button></div>${docHead([d.form, d.company && !/WK|PP|DX/.test(d.form || '') && CO(d.company)], d.title, [d.doc_no, d.drafted, [d.drafter, d.dept].filter(Boolean).join(' '), d.status], d.amount)}
      <article class="paper">${stamps(d.line.map(a => ({ act: act(a), name: a.name, at: (a.at || '').slice(0, 16), cls: act(a) === '반려' ? 'now' : a.decision ? 'did' : '' })))}<div class="body">${d.view ? Paper.draw(d.view) : `<p style="white-space:pre-wrap">${esc(d.body)}</p>`}</div></article>
      ${rel.length ? `<section class="sec"><h3>관련 문서</h3>${rel.map(x => `<button class="doc" data-rel="${esc(x[1])}"><strong>${esc(x[2])}</strong><span></span><small>${esc(x[1])}</small></button>`).join('')}</section>` : ''}
      ${d.files.length ? `<section class="sec"><h3>첨부 ${d.files.length}개</h3>${d.files.map((f, j) => fileRow(f.name, f.size, `data-oldfile="${j}"`)).join('')}</section>` : ''}
      ${d.refs.length ? `<section class="sec"><h3>참조·수신</h3><p style="padding-top:12px">${esc(d.refs.map(x => x.name).join(', '))}</p></section>` : ''}
      ${ccForm(true, d, [], false)}
      ${d.notes.length ? `<section class="sec"><h3>이력과 의견</h3>${d.notes.map(a => logRow((a.at || '').slice(0, 16), a.name, a.what || a.text, a.what ? a.text : '')).join('')}</section>` : ''}<p class="sub" style="padding-top:18px">하이웍스에서 옮겨 온 기록입니다. 고칠 수 없습니다.</p>`; }
    const t = O.data, last = Math.max(0, Math.ceil(t.total / 50) - 1);
    const say1 = askSay(O.f), own = d => d.src === 'new' && D.docs.find(x => +x.id === +d.id);
    return `<button data-tab="box">결재함으로</button><div class="top" style="margin-top:22px"><h2>문서 검색</h2></div>${findForm(true)}
    <section class="sec"><h3>${say1 ? '찾은 문서' : '볼 수 있는 문서'} ${t.total.toLocaleString('ko-KR')}건</h3>${say1 ? `<p class="sub" style="padding:12px 0">이렇게 찾았습니다: ${esc(say1)}${t.priced ? `<br>금액이 읽힌 ${t.priced.toLocaleString('ko-KR')}건의 합계 ${won(t.sum)}` : ''}${O.f.min || O.f.max ? '<br>하이웍스 문서는 본문에서 금액을 읽은 것만 금액 조건에 걸립니다.' : ''}</p>` : ''}${t.rows.map(d => `<button class="doc" ${d.src === 'new' ? 'data-askopen' : 'data-old'}="${d.id}"><strong>${esc(d.title)}</strong><span class="r">${d.amount ? won(d.amount) : ''}</span><small>${nd([d.src === 'old' ? '하이웍스' : '', d.form, d.drafter, d.drafted, d.doc_no].filter(Boolean).join(', '))}</small><span class="st r ${d.status === '진행' ? 'on' : ''}">${esc(own(d) ? state(own(d)) : d.status || '')}</span></button>`).join('') || '<p class="none">찾는 문서가 없습니다.</p>'}
    ${last ? `<div class="act"><button data-oldpage="${O.page - 1}" ${O.page ? '' : 'disabled'}>이전</button><span style="align-self:center">${O.page + 1} / ${last + 1}</span><button data-oldpage="${O.page + 1}" ${O.page < last ? '' : 'disabled'}>다음</button></div>` : ''}</section><p class="sub" style="padding-top:18px">${me().see_old || me().role !== 'staff' ? '하이웍스에서 옮겨 온 문서는 전부 보고 있습니다.' : '본인이 기안했거나 결재·참조한 문서와, 나중에 참조로 더해진 문서만 보입니다.'}</p>`;
  },
  mem() { return me().role !== 'admin' ? V.lv() : `${admTop()}<section class="sec"><h3>회사별 최종 결재자</h3><div class="form" style="padding-top:14px">${D.companies.map(c => `<label for="fin_${esc(c.code)}">${esc(c.name)}<select id="fin_${esc(c.code)}" data-fin="${esc(c.code)}">${D.members.filter(m => m.active).map(m => `<option value="${esc(m.email)}" ${D.final[c.code] === m.email ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>`).join('')}</div></section>
    <section class="sec"><h3>직원 ${D.members.length}명</h3>${D.members.map(m => { const u = leaveUse(m.email); return `<button class="doc" data-member="${esc(m.email)}"><strong>${esc(m.name)}</strong><span class="r">${m.no_leave ? '' : `연차 ${u.total ?? '미등록'}`}</span><small>${esc(CO(m.company))}, ${esc(m.dept)}, ${esc(m.email)}</small><span class="st r">${m.active ? { staff: '직원', support: '경영지원', admin: '관리자' }[m.role] : '사용 중지'}</span></button>`; }).join('')}<br><button data-member="">직원 추가</button></section>
    <section class="sec"><h3>전체 기안 열람</h3><p style="padding:14px 0 0">검은 단추로 표시된 사람은 전부 볼 수 있습니다. 누르면 켜고 끕니다. 그 밖의 직원은 본인이 기안했거나 결재·참조한 것만 봅니다.</p>
    <p class="sub" style="padding:16px 0 8px">새 기안 전체 (비공개 제외). 경영지원은 늘 봅니다.</p><div class="kinds">${D.members.filter(m => m.active && m.role !== 'support').map(m => `<button data-seeall="${esc(m.email)}" aria-pressed="${m.see_all}">${esc(m.name)}</button>`).join('')}</div>
    <p class="sub" style="padding:0 0 8px">하이웍스에서 옮겨 온 과거 기안 전체. 경영지원과 관리자는 늘 봅니다.</p><div class="kinds">${D.members.filter(m => m.active && m.role === 'staff').map(m => `<button data-seeold="${esc(m.email)}" aria-pressed="${m.see_old}">${esc(m.name)}</button>`).join('')}</div></section>
    ${[['bank', '품의·출금 대조 열람', '검은 단추로 표시된 사람은 위쪽 「관리」에서 품의·출금 대조를 보고 물어볼 수 있습니다. 고치는 일은 경영지원과 관리자만 합니다. 급여 이체는 나오지 않습니다.'], ['pj', '귀속 관리', '검은 단추로 표시된 사람은 위쪽 「관리」에서 귀속 프로젝트·브랜드 목록을 보고 사용을 중지하거나 다시 켤 수 있습니다.']].map(([k, h, t]) => `<section class="sec"><h3>${h}</h3><p style="padding:14px 0 8px">${t}</p><div class="kinds">${D.members.filter(m => m.active && m.role === 'staff').map(m => `<button data-perm="${k}" data-who="${esc(m.email)}" aria-pressed="${m[k]}">${esc(m.name)}</button>`).join('')}</div></section>`).join('')}
    <section class="sec"><h3>클로드 연결 (MCP)</h3><p style="padding:14px 0 8px">검은 단추로 표시된 사람은 클로드 대화창에서 WK Sign 문서를 검색하고 읽을 수 있습니다. 읽기만 되고, 본인이 볼 수 있는 문서만 나옵니다. 비공개 문서와 첨부 내용은 나오지 않고 계좌번호와 주민등록번호는 가립니다. 끄면 바로 막힙니다.</p><div class="kinds">${D.members.filter(m => m.active).map(m => `<button data-mcp="${esc(m.email)}" aria-pressed="${m.mcp}">${esc(m.name)}</button>`).join('')}</div>
    <div class="act"><input readonly aria-label="클로드에 등록할 주소" value="${esc(C.url)}/functions/v1/mcp"></div><p class="sub">클로드의 커넥터 설정에서 「커스텀 커넥터 추가」를 누르고 이 주소를 넣은 뒤 「연결」을 누릅니다.</p></section>
    <section class="sec"><h3>권한·직원 정보 변경 기록</h3><p class="sub" style="padding:12px 0">권한, 사용 중지, 최종 결재자를 누가 언제 바꿨는지 남습니다. 고치거나 지울 수 없습니다.</p><button data-mlog>${MLOG ? '새로 읽기' : '기록 보기'}</button>${MLOG ? `<div style="margin-top:14px">${MLOG.slice(0, 100).map(mlogRow).join('') || '<p class="none">아직 바꾼 것이 없습니다.</p>'}</div>` : ''}</section>`; },
  pj() { return `${admTop('귀속')}<section class="sec"><h3>귀속 프로젝트·브랜드 ${D.projects.length}개</h3>${D.projects.map(x => `<div class="pay"><span><strong>${esc(x.name)}</strong><small>${esc(CO(x.company))}, ${esc(x.kind)}</small></span><span class="st ${x.active ? 'on' : ''}">${x.active ? '사용' : '사용 중지'}</span><button data-pj="${x.id}" data-on="${x.active ? '' : '1'}">${x.active ? '사용 중지' : '다시 사용'}</button></div>`).join('') || '<p class="none">아직 없습니다. 기안할 때 더할 수 있습니다.</p>'}<p class="sub" style="padding-top:12px">사용을 중지해도 이미 올린 문서의 귀속은 그대로 남습니다. 이름은 바꿀 수 없으니, 잘못 만든 것은 중지하고 새로 만듭니다.</p></section>`; },
  set() {
    const adm = me().role === 'admin';
    return `${admTop()}<section class="sec"><h3>기록 점검</h3><p style="padding:14px 0">올린 문서의 내용과 이력이 올린 때와 같은지 전부 다시 계산해 봅니다.</p><button data-audit>지금 점검</button>${aud ? `<p style="padding-top:14px" class="${aud.bad_docs.length || aud.bad_rows || aud.gaps ? 'err' : ''}">${aud.bad_docs.length || aud.bad_rows || aud.gaps ? `이상이 있습니다. 내용이 달라진 문서 ${aud.bad_docs.length}건${aud.bad_docs.length ? ' (' + esc(aud.bad_docs.join(', ')) + ')' : ''}, 달라진 이력 ${aud.bad_rows}줄, 빠진 이력 ${aud.gaps}줄.` : `문서 ${aud.docs}건, 이력 ${aud.rows}줄이 모두 올린 때와 같습니다.`}${aud.head ? `<br><small>마지막 이력의 지문 ${esc(aud.head)}</small>` : ''}</p>` : ''}</section>
    ${adm ? `<section class="sec"><h3>문장 검색 (Claude API)</h3><p style="padding:14px 0">${C.ask ? '열쇠가 등록되어 있습니다. 결재함 검색창에서 「작년에 김봉수가 올린 300만원 넘는 인쇄비」처럼 찾을 수 있습니다.' : '열쇠를 넣으면 문서를 문장으로 찾을 수 있습니다. 지금은 금액, 기간, 회사, 기안자 조건과 낱말만 알아듣습니다.'} 모델은 Claude Haiku 5.5입니다. 문서를 찾을 때는 AI에 질문 문장과 오늘 날짜, 직원·회사 이름만 보냅니다. 품의·출금 대조에서 물어볼 때는 질문과 관련된 거래처, 금액, 품의 내용도 보냅니다.</p>
      <form class="act" id="askform" autocomplete="off"><input id="askkey" type="password" autocomplete="off" aria-label="Claude API 열쇠" placeholder="${C.ask ? '새 열쇠로 바꿀 때만 입력' : 'sk-ant-로 시작하는 열쇠'}"><button class="go">저장하고 시험</button></form>
      <p class="sub">열쇠는 암호화해 보관하며 화면에 다시 보이지 않습니다.${C.ask ? ' <button type="button" data-asktest>연결 시험</button> <button type="button" data-askoff>열쇠 지우기</button>' : ''}</p></section>
    <section class="sec"><h3>구글 챗 알림</h3><p style="padding:14px 0">${C.chat ? '켜져 있습니다. 결재 요청, 승인과 반려, 의견, 이체 완료를 받는 사람의 챗으로 보냅니다. 비공개 문서는 제목과 금액을 적지 않습니다.' : '구글에서 받은 JSON 열쇠 파일을 올리면 켜집니다. 켜기 전에 쌓인 알림은 보내지 않습니다.'}</p><div class="act"><input id="chatfile" type="file" accept=".json,application/json" aria-label="구글 챗 열쇠 파일"></div><p class="sub">열쇠는 암호화해 보관하며 화면에 다시 보이지 않습니다. 올린 뒤에는 내려받은 파일을 지우십시오.</p>${C.chat ? `<div class="act"><button data-chattest>나에게 시험 발송</button><button data-chatstate>못 보낸 알림 보기</button><button data-chatoff>끄기</button></div>${chatBad ? (chatBad.length ? chatBad.map(x => `<p class="sub">${esc(x.name)} ${x.n}건: ${esc(x.why)}</p>`).join('') : '<p class="sub">최근 사흘 동안 못 보낸 알림이 없습니다.</p>') : ''}` : ''}</section>
    <section class="sec"><h3>재무 시트 연결</h3><p style="padding:14px 0">재무 시트의 스크립트가 결재가 끝난 이체 건을 읽어 갈 때 쓰는 열쇠입니다. 새로 만들면 이전 열쇠는 쓸 수 없게 됩니다.</p><button data-feedkey>열쇠 새로 만들기</button>${feedKey ? `<div class="act"><input readonly aria-label="새 열쇠" value="${esc(feedKey)}"></div><p class="sub">이 화면을 벗어나면 다시 볼 수 없습니다. 재무 시트 스크립트 속성에만 넣고, 문서나 메일에는 적지 마십시오.</p>` : ''}</section>
    <section class="sec"><h3>드라이브 보관</h3><p style="padding:14px 0">매일 사본을 만들고 첨부를 드라이브로 옮기는 스크립트가 쓰는 열쇠입니다. 모든 결재 내용을 읽을 수 있으니 스크립트 속성에만 넣으십시오. 새로 만들면 이전 열쇠는 쓸 수 없게 됩니다.</p>${C.files ? `<div class="act" style="margin:0 0 14px"><button class="go" data-backlink>보관 스크립트에 연결</button><button data-backstate>보관 상태 보기</button></div>${C.back ? `<p class="note">앱에 기록된 마지막 사본: ${esc(kstm(C.back.at))}${C.back.bad ? `, 확인할 것 ${C.back.bad}건` : ''}${C.back.late ? ' (이틀 넘게 비었습니다)' : ''}</p>` : ''}${backState ? `<p class="note">${backState.key ? '연결되어 있습니다.' : '아직 연결되지 않았습니다.'} ${backState.last ? `마지막 사본 ${esc(kstm(backState.last))}${backState.bad ? `, 확인할 것 ${backState.bad}건(메일로 보냈습니다)` : ', 이상 없음'}` : '아직 만든 사본이 없습니다.'}</p>` : ''}<p class="sub" style="padding-bottom:10px">「연결」을 누르면 새 열쇠를 만들어 스크립트로 바로 넘깁니다. 열쇠가 화면에 보이지 않고, 이전 열쇠는 쓸 수 없게 됩니다.</p>` : ''}<button data-backkey>보관 열쇠 새로 만들기</button>${backKey ? `<div class="act"><input readonly aria-label="새 보관 열쇠" value="${esc(backKey)}"></div><p class="sub">이 화면을 벗어나면 다시 볼 수 없습니다.</p>` : ''}</section>
    <section class="sec"><h3>과거 기안 옮겨 넣기</h3><p style="padding:14px 0">하이웍스 백업을 변환한 파일(old_docs.json, 표 모양은 old_views.json)을 올립니다. 이미 있는 문서번호는 건너뛰고, 넣은 뒤에는 고치거나 지울 수 없습니다.</p><input id="oldfile" type="file" accept=".json,application/json" aria-label="과거 기안 파일"></section>` : ''}`;
  },
  member() {
    const m = D.members.find(x => x.email === sub) || { active: true, role: 'staff', company: 'WK' };
    const s = (n, l, o, c) => `<label for="${n}">${l}<select id="${n}">${o.map(([a, b]) => `<option value="${a}" ${a === c ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
    return `${admTop()}<button data-tab="mem">직원 목록으로</button><br><br><form class="form" id="memberform" novalidate><label for="m_name">이름<input id="m_name" value="${esc(m.name)}"></label><label for="m_email">WK 메일<input id="m_email" type="email" value="${esc(m.email)}" ${m.email ? 'readonly' : ''}></label>${s('m_company', '소속 회사', D.companies.map(c => [c.code, c.name]), m.company)}<label for="m_dept">부서<input id="m_dept" value="${esc(m.dept)}"></label><label for="m_joined">입사일<input id="m_joined" type="date" value="${esc(m.joined ?? '')}"></label>${s('m_role', '권한', [['staff', '직원'], ['support', '경영지원 (모든 지급 건과 공개 문서, 이체 처리)'], ['admin', '관리자 (설정 변경)']], m.role)}${s('m_active', '사용', [['true', '사용'], ['false', '사용 중지 (퇴사)']], String(m.active))}<button class="go full">저장</button></form><div id="holds">${holdBox()}</div>`;
  },
  doc() {
    const d = D.docs.find(x => x.id === open), agree = turn(d)?.role === '합의', fx = fixedBy(d), src = d.amends && D.docs.find(x => x.id === d.amends), r = [];
    if (d.entered_by) r.push(['대신 넣은 사람', M(d.entered_by).name]);
    const no = d.history.findLast(h => h.action === '반려'), halt = d.status === '진행' ? [...new Set([d.drafter, ...d.approvers.filter(a => a.seq >= d.step && !a.decision).map(a => a.email)])].filter(off) : [];
    const gone = d.kind === 'leave' && d.status === '완료' && d.leave_days.some(l => l.day <= today().slice(0, 10)); // 시작했거나 지난 휴가는 경영지원과 관리자만 사유를 적고 회수한다
    const canRecall = (d.drafter === D.me && (d.status === '진행' || (d.kind === 'leave' && d.status === '완료' && !gone))) || (d.kind === 'leave' && staff() && ['진행', '완료'].includes(d.status));
    if (d.project) r.push(['귀속', d.project]);
    if (ccs(d).length) r.push(['참조', ccs(d).map(e => M(e).name).join(', ')]);
    if (d.payments.length) r.push(...(d.account ? [['계정과목', d.acct && d.acct.account !== d.account ? `${d.acct.account} (${M(d.acct.by).name} 확정, 기안 때는 ${d.account})` : d.account + (d.acct ? ` (${M(d.acct.by).name} 확정)` : '')]] : []), ['결제 방법', d.pay_method], ...(d.byexp ? [['지급 방식', '승인 뒤 지출 결의로 지급']] : []), ...(d.proof ? [['증빙', d.proof]] : []));
    const par = d.parent && D.docs.find(x => x.id === d.parent);
    if (d.kind === 'leave') { r.push(['날짜', d.leave_days.map(l => `${l.day} (${wd(l.day)}) ${Number(l.hours) < 8 ? new RegExp(l.day + ' (오[전후] 반차)').exec(d.title)?.[1] || l.kind + ' ' + Number(l.hours) + '시간' : l.kind}`).join('\n')]); const u = leaveUse(d.drafter); if (u.total !== null && !M(d.drafter).no_leave) r.push(['남은 연차', (u.total - u.used) + '일' + (u.used > u.total ? ' (초과)' : '')]); }
    for (const [l, k] of [['목적', 'goal'], ['내용', 'body'], ['특이사항', 'note']]) if (d[k] && !(k === 'body' && d.view)) r.push([l, d[k]]);
    if (d.seal) r.push(['지문', d.seal.slice(0, 16)]);
    if (d.secret) r.push(['공개 범위', d.payments.length ? '비공개 (기안자, 결재선, 참조자, 경영지원)' : '비공개 (기안자, 결재선, 참조자)']);
    return `<div class="bar1"><button data-back>목록으로</button><button data-print>인쇄·PDF 저장</button></div>${docHead([KIND[kindOf(d)] + (d.amends ? ' 정정' : ''), CO(d.company)], titleOf(d), [d.doc_no, kst(d.created_at), [M(d.drafter).name, M(d.drafter).dept].filter(Boolean).join(' '), d.status], total(d))}${d.amends ? `<p class="note">이 문서는 ${src ? `<button data-open="${src.id}">${esc(src.doc_no)}</button>` : '앞선 문서'}를 정정하는 문서입니다.</p>` : ''}${d.parent ? `<p class="note" id="parent">근거 품의 ${par ? `<button data-open="${par.id}">${esc(par.doc_no)}</button> 품의 금액 ${won(total(par))}, 지금까지 올린 지출 결의 ${won(usedOf(par))}, ${leftSay(par)}${par.files.length ? `<br>품의 때의 첨부 ${par.files.map(f => `<button class="lk" data-file="${esc(f.path)}">${esc(f.name)}</button>`).join(', ')}` : ''}` : '를 바탕으로 올린 지출 결의입니다.'}</p>` : ''}${fx ? `<p class="note">이 문서는 <button data-open="${fx.id}">${esc(fx.doc_no)}</button>로 정정${fx.status === '완료' ? '되었습니다. 이 문서에서 아직 이체하지 않은 건은 이체하지 않습니다.' : ' 결재가 진행 중입니다. 끝날 때까지 남은 이체를 보류합니다.'}</p>` : ''}${halt.length ? `<p class="note" id="halt"><b>${halt.map(e => esc(M(e).name)).join(', ')}님이 사용 중지되어 이 문서는 더 진행되지 않습니다.</b> ${d.drafter === D.me ? '회수한 뒤 결재선을 바꿔 다시 올려 주십시오.' : '기안자가 회수해 다시 올리거나, 관리자가 「직원과 권한」의 그 직원 화면에서 회수할 수 있습니다.'}</p>` : ''}${d.status === '반려' && no ? `<div class="note" id="why"><b>${esc(M(no.actor).name)}님이 반려했습니다</b> <small>${esc(kstm(no.at))}</small><p style="white-space:pre-wrap">${esc(no.note || '적은 사유가 없습니다.')}</p></div>` : ''}<article class="paper">${stamps([{ act: '기안', name: M(d.drafter).name, at: kstm(d.created_at), cls: 'did' }, ...d.approvers.map(a => { const now = d.status === '진행' && a.seq === d.step; return { act: a.decision || (now ? a.role + ' 차례' : a.role + ' 예정'), name: M(a.email).name, at: a.decided_at ? kstm(a.decided_at) : '', cls: now || ['반려', '반대'].includes(a.decision) ? 'now' : a.decision ? 'did' : '' }; })])}
    ${d.payments.length ? `<section class="sec pays"><h3>지급 내역 ${d.payments.length}건</h3>${d.payments.map(p => payLine(d, p, fx)).join('')}${accForm(d)}</section>` : ''}
    <div class="body"><div class="fm">${r.map(([a, b]) => String(b).includes('\t') ? `<dl class="fr"><div style="grid-template-columns:minmax(0,1fr);gap:4px"><dt>${a}</dt><dd>${withTables(b)}</dd></div></dl>` : `<dl class="fr"><div><dt>${a}</dt><dd style="white-space:pre-wrap">${esc(b)}</dd></div></dl>`).join('')}</div>${d.view ? `<div style="margin-top:26px">${Paper.draw(d.view)}</div>` : ''}</div></article>
    ${kidsBox(d)}${d.files.length ? `<section class="sec"><h3>첨부 ${d.files.length}개</h3>${d.files.map(f => fileRow(f.name, f.size ? size(f.size) : '', `data-file="${esc(f.path)}"`)).join('')}</section>` : ''}
    ${mine(d) ? '' : `<div class="act"><textarea id="memo" rows="1" aria-label="의견" placeholder="의견">${esc(W[d.id] || '')}</textarea><button data-comment>의견 남기기</button></div>`}
    <div class="act">${canRecall ? `<button data-recall ${armed === 'recall' ? 'class="go"' : ''}>${armed === 'recall' ? '한 번 더 누르면 회수 (되돌릴 수 없음)' : d.kind === 'leave' ? '휴가 회수' : '기안 회수'}${armed === 'recall' || d.drafter === D.me && !gone ? '' : ' (위 칸에 사유)'}</button>` : ''}${d.drafter === D.me && d.kind !== 'leave' ? '<button data-copy>복사해서 새로 기안</button>' : ''}${d.drafter === D.me && d.kind !== 'leave' && d.status === '완료' && !fx && !d.kids.length ? '<button data-amend>정정 기안</button>' : ''}${d.seal ? '<button data-check>올린 때와 같은지 확인</button>' : ''}</div>
    ${ccForm(false, d, [d.drafter, ...d.approvers.map(a => a.email), ...d.ccs], d.drafter === D.me)}
    <section class="sec"><h3>이력과 의견</h3>${d.history.map(h => logRow(kstm(h.at), M(h.actor).name, h.action, h.note)).join('')}</section>${mine(d) ? decideBar(d) : ''}`;
  }
};
// 화면이 바뀔 때마다 브라우저에 이동 기록을 남겨 뒤로·앞으로 버튼이 앱 안에서 움직이게 한다. 쓰던 기안은 F에 그대로 있다.
let spot = '', moving = false;
const place = () => ({ tab, open, sub: tab === 'member' ? sub : '', old: tab === 'old' && !open && O.doc ? O.doc.id : null, from: tab === 'old' ? O.from || '' : '' });
function mark() {
  const p = place(), k = JSON.stringify(p); if (k === spot) return;
  if (!spot || moving) history.replaceState({ wk: p, y: history.state?.y || 0 }, ''); else { history.replaceState({ ...history.state, y: scrollY }, ''); history.pushState({ wk: p, y: 0 }, ''); }
  spot = k;
}
addEventListener('popstate', async e => {
  const p = e.state?.wk, y = e.state?.y || 0; if (!p || !D) return;
  while (busy) await new Promise(r => setTimeout(r, 60)); if (history.state?.wk && JSON.stringify(history.state.wk) !== JSON.stringify(p)) return;
  if (locked(p.tab)) return;
  moving = true; errs = []; feedKey = backKey = ''; armed = '';
  const need = p.tab === 'bank' && !B.r || p.tab === 'old' && (p.old ? O.doc?.id !== p.old : !O.data);
  const go = () => { tab = p.tab; open = p.open; sub = p.sub; O.from = p.from; if (p.tab === 'old' && !p.old) O.doc = null; };
  try { if (need) await run(async () => { if (p.tab === 'bank') await bankLoad(); else if (p.old) O.doc = await rpc('old_doc', { p_id: p.old }); else await easyLoad(); go(); }); else { go(); draw(); } } finally { moving = false; }
  scrollTo(0, y);
});
// 글 속의 주소를 누를 수 있게 한다. 보이는 글자가 곧 열리는 주소다
function links() {
  document.querySelectorAll('.paper, .lg em, #why').forEach(root => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), l = []; while (w.nextNode()) if (/https?:\/\//.test(w.currentNode.data) && !w.currentNode.parentElement.closest('a,button,textarea')) l.push(w.currentNode);
    l.forEach(n => n.replaceWith(...n.data.split(/(https?:\/\/[^\s<>"'「」]+[^\s<>"'「」.,;:!?)\]}가-힣])/).map((x, i) => { if (!(i % 2)) return x; const a = document.createElement('a'); a.href = x; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = x; return a; }))); });
}
const head = () => { const h = document.querySelector('#app h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }; // 화면이 바뀌면 키보드와 화면 읽기가 제목에서 이어지게 한다
const goField = q => { const t = document.querySelector(q); t?.focus(); t?.scrollIntoView({ block: 'center' }); };
function tabs() {
  if (open && !D.docs.some(d => d.id === open)) open = null;
  const n = D.docs.filter(mine).length, t = [['box', '결재함'], ['new', '기안하기'], ...(staff() ? [['lv', '관리자']] : more().length ? [[more()[0][0], '관리']] : [])], at = tab === 'new' ? 'new' : inAdm() && !open ? 'lv' : inMore() && !open ? more()[0][0] : 'box';
  $('who').innerHTML = esc(me().name) + ' <button data-out>로그아웃</button>';
  $('tabs').innerHTML = t.map(([k, l]) => `<button data-tab="${k}" ${k === at ? 'aria-current="page"' : ''}>${l}${k === 'box' && n || k === 'lv' && todoAdm() ? ` <b>${k === 'box' ? n : todoAdm()}</b>` : ''}</button>`).join('');
}
const backLate = () => C.back?.late ? `<div class="note err" id="backlate" role="alert"><p>드라이브 사본이 ${esc(kstm(C.back.at))} 이후로 만들어지지 않았습니다. 보관 스크립트가 멈췄을 수 있으니 관리자에게 알려 주십시오.</p></div>` : '';
function draw() {
  tabs(); if (tab === 'new') keep(); mark();
  $('app').innerHTML = backLate() + (open ? V.doc() : V[tab]()); if (tab === 'new' && !open) marks(); grow(); links(); pics();
  const mn = document.querySelector('#app [aria-label$="메뉴"]'), on = mn?.querySelector('[aria-pressed=true]'); if (on && mn.scrollWidth > mn.clientWidth) mn.scrollLeft = on.offsetLeft - mn.offsetLeft - 60;
}
const hint = v => !String(v ?? '').trim() ? '' : wonOf(v) ? won(wonOf(v)) : '<span class="err">금액을 읽지 못했습니다. 3,000,000이나 300만원처럼 적어 주십시오.</span>';
const totSay = () => { const a = items().map(x => wonOf(x.amount)), bad = items().filter((x, j) => !a[j]).length; return a.length < 2 ? '' : `<span>합계 ${a.length}건${bad ? ` <small>금액이 비었거나 읽지 못한 ${bad}건은 뺐습니다</small>` : ''}</span><b>${won(a.reduce((s, x) => s + (x || 0), 0))}</b>`; };
const sums = t => { const m = /^it_(\d+)_amount$/.exec(t.id); if (!m) return; $('hint_' + m[1]).innerHTML = hint(t.value); $('tot').innerHTML = totSay(); };
// 빠진 칸: errs의 s가 그 칸을 가리킨다. 칸을 채우면 표시와 목록에서 함께 빠진다.
const errBox = () => errs.length ? `<p>올리기 전에 채워야 합니다.</p><ul>${errs.map((e, j) => `<li><button type="button" class="lk" data-goto="${j}">${esc(e.m)}</button></li>`).join('')}</ul>` : '';
const marks = () => errs.forEach(e => e.s && document.querySelector(e.s)?.setAttribute('aria-invalid', 'true'));
const jump = e => { const t = e?.s && document.querySelector(e.s); if (!t) return scrollTo(0, 0); t.scrollIntoView({ block: 'center' }); t.focus({ preventScroll: true }); };
function mended(t) {
  if (!errs.length) return; const am = /^it_\d+_amount$/.test(t.id);
  if (am ? !wonOf(t.value) : t.type !== 'file' && !String(t.value).trim() || t.value === '선택하세요') return;
  const left = errs.filter(e => !(e.s && t.matches(e.s))); if (left.length === errs.length) return;
  errs = left; t.removeAttribute('aria-invalid'); if ($('errs')) { $('errs').innerHTML = errBox(); $('errs').hidden = !errs.length; }
}
// 확인 창의 휴가 줄. 지난 날짜와 연차 초과는 막지 않고 알린다(경영지원과 상의한 경우가 있다)
function leaveLine(p, line) {
  const s = me().no_leave ? [] : leaveSum(), old = p.leave_days.filter(l => l.day < today()), over = s.filter(x => x.left !== null && x.left < 0), n = p.leave_days.reduce((t, l) => t + l.hours / 8, 0);
  const warn = [old.length && `지난 날짜가 ${old.length}일 들어 있습니다: ${old.slice(0, 3).map(l => mdSay(l.day)).join(', ')}${old.length > 3 ? ' 등' : ''}`, ...over.map(x => `남은 연차보다 ${n1(-x.left)}일 많습니다.`)].filter(Boolean);
  if (!line) return warn.length ? `<div class="note err" id="lwarn">${warn.map(w => `<p>${esc(w)}</p>`).join('')}</div>` : '';
  return `${line('휴가', esc(leaveSay(p)))}${line('일수', `${n1(n)}일`)}${me().no_leave ? '' : line('연차', esc(leaveAfter()))}`;
}
// 올리기 전에 금액, 받는 곳, 결재선을 한 번 더 보여 준다
function sure(p, files, dup = []) {
  const box = document.createElement('dialog'), line = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`, steps = p.line.filter(x => x.role !== '참조'), cc = p.line.filter(x => x.role === '참조'), at = Date.now();
  box.className = 'sure'; box.setAttribute('aria-labelledby', 'sureh');
  box.innerHTML = `<h2 id="sureh">이대로 올릴까요?</h2><p class="sub">올린 뒤에는 고칠 수 없습니다.</p>${p.payments.length ? `<p class="amt"><small>${p.payments.length > 1 ? `합계 ${p.payments.length}건` : '금액'}</small>${won(p.payments.reduce((s, x) => s + x.amount, 0))}</p>` : ''}${p.kind === 'leave' ? leaveLine(p) : ''}${dup.length ? `<div class="note err" id="dupwarn"><p>같은 곳에 같은 금액을 올린 문서가 이미 있습니다. 두 번 지급되지 않는지 확인해 주십시오.</p>${dup.slice(0, 5).map(x => `<p>${esc(x.doc_no)} · ${esc(x.name)} · ${esc(x.day)} · ${esc(x.payee)} ${won(x.amount)} · ${x.paid ? '이체 완료' : x.status === '완료' ? '결재 완료' : '결재 중'}</p>`).join('')}${dup.length > 5 ? `<p>그 밖에 ${dup.length - 5}건</p>` : ''}</div>` : ''}<dl>
    ${p.kind === 'leave' ? leaveLine(p, line) : line('제목', esc(p.title))}${line('회사', esc(CO(p.company)) + (p.kind !== 'leave' && p.company !== me().company ? ' <small>(소속 회사와 다름)</small>' : ''))}${p.later ? line('지급 방식', '승인 뒤 지출 결의로 지급') : ''}${p.proof ? line('증빙', esc(p.proof)) : ''}${p.payments.length ? line('받는 곳', p.payments.map(x => `<span class="pp"><span>${esc(x.payee)}${x.bank && p.pay_method !== '법인카드' ? `<small>${esc(x.bank)}${x.due ? ', ' + nd(x.due) + '까지' : ''}</small>` : ''}</span>${p.payments.length > 1 ? `<b>${won(x.amount)}</b>` : ''}</span>`).join('')) : ''}
    ${line('결재선', steps.map(x => esc(M(x.email).name) + (x.role === '합의' ? '(합의)' : '')).join(' → ') || '없음')}${cc.length ? line('참조', cc.map(x => esc(M(x.email).name)).join(', ')) : ''}${line('첨부', files.length ? files.length + '개' : '없음')}${p.secret ? line('공개 범위', '비공개') : ''}</dl><div class="act"><button data-x>고치기</button><button class="go" data-y>결재 올리기</button></div>`;
  $('toast').textContent = ''; document.body.append(box); box.showModal(); box.querySelector('[data-y]').focus();
  return new Promise(res => {
    const back = () => box.close(); addEventListener('popstate', back);
    box.addEventListener('close', () => { removeEventListener('popstate', back); const ok = box.returnValue === 'y'; box.remove(); res(ok); });
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); if ('x' in b.dataset) box.close(); else if (Date.now() - at > 500) box.close('y'); }); // 잇달아 두 번 눌린 것은 확정으로 보지 않는다
  });
}
async function submit() {
  if (busy || document.querySelector('dialog.sure')) return;
  const pay = paying(), card = method() === '법인카드', slots = lineNow(), line = filled(slots), steps = line.filter(x => x.role !== '참조'), end = steps.at(-1), err = [], e = { push: (m, s) => err.push({ m, s }) }, files = F.files || [], fin = D.final[co()];
  const p = { kind: kind === 'gen' ? 'pay' : kind, company: co(), title: (F.title || '').trim(), goal: F.goal, body: F.body, note: F.note, secret: !!F.secret || salary() || !!parentOf()?.secret, line, payments: [], leave_days: [] };
  if (kind === 'leave') {
    p.leave_days = leaveList().map(x => ({ day: x.day, kind: LEAVE[x.type][0], hours: LEAVE[x.type][1] }));
    ldays().forEach((x, j) => { const n = leaveNote(j); if (!x.day) e.push(ldays().length > 1 ? `휴가 날짜 ${j + 1}번째` : '휴가 날짜', `#ld_${j}_day`); else if (n?.bad) e.push(n.m, `#ld_${j}_${/마지막/.test(n.m) ? 'to' : 'day'}`); });
    p.title = `휴가 신청 (${me().name}) ${ldays().map(x => { const l = leaveSpan(x); return (l.length > 1 ? l[0] + '~' + l.at(-1) : l[0] || '') + ' ' + (x.type || '연차'); }).join(', ')}`;
  } else if (!p.title) e.push('제목', '#title');
  if (kind !== 'leave') { if (F.project === 'none') p.no_project = true; else if (F.project) p.project_id = +F.project; if (pay && !F.project) e.push('귀속 프로젝트·브랜드 (해당이 없으면 공통)', '#project'); }
  if (F.parent) { p.parent = F.parent; const o = parentOf(), over = o ? items().reduce((t, x) => t + (wonOf(x.amount) || 0), 0) - leftOf(o) : 0; if (over > 0 && !p.note?.trim()) e.push(`품의 금액을 ${won(over)} 넘습니다. 특이사항에 사유`, '#note'); }
  if (F.amends) { p.amends = F.amends; if (!p.note?.trim()) e.push('정정 사유', '#note'); }
  if ((kind === 'pay' || kind === 'gen') && !p.body?.trim()) e.push('내용', '#body');
  if (pay && !files.length) e.push('첨부 1개 이상', '#files');
  if (files.some(f => f.size > 20971520)) e.push('20MB가 넘는 파일을 빼기', '#files');
  if (pay) {
    p.pay_method = method(); p.account = F.account === '선택하세요' ? '' : F.account || '';
    if (salary() && items().length > 1) e.push('급여는 총액 한 줄만 적고, 개인별 명세는 첨부로');
    p.later = later(); p.proof = p.later ? '' : F.proof || ''; if (!p.later && !p.proof) e.push('증빙 종류', '#proof');
    if (!p.account) e.push('계정과목', '#account'); if (p.account === '기타' && !p.body?.trim()) e.push('계정과목이 기타이면 내용에 사유', '#body');
    p.payments = items().map(x => ({ ...x, amount: wonOf(x.amount) }));
    p.payments.forEach((x, j) => [[!x.payee?.trim(), '받는 곳', 'payee'], [!x.amount, String(items()[j].amount || '').trim() ? '금액을 읽지 못했습니다' : '금액', 'amount'], [!card && !p.later && !x.bank?.trim(), '입금 계좌', 'bank'], [!card && !p.later && !x.due, '지급예정일', 'due']].forEach(([no, m, n]) => no && e.push(p.payments.length > 1 ? `지급 내역 ${j + 1}번째 줄: ${m}` : m, `#it_${j}_${n}`)));
    if (!card && D.me !== fin && (end?.email !== fin || end.role !== '결재')) e.push(`마지막 결재자는 ${M(fin).name}`, `[data-who="${slots.findLastIndex(x => x.role !== '참조')}"]`);
  }
  slots.forEach((x, j) => { if (!x.email && (slots.length > 1 || D.me !== fin)) e.push(x.role === '참조' ? '참조할 사람을 고르거나 칸을 빼기' : `${j + 1}차 결재자`, `[data-who="${j}"]`); });
  if (end && end.role !== '결재') e.push('결재선의 마지막은 합의가 아니라 결재');
  errs = err; if (err.length) { draw(); jump(err.find(x => x.s && document.querySelector(x.s))); return say(`${err.length}가지를 채워야 올릴 수 있습니다. 빨간 칸을 확인해 주십시오.`); }
  if (suring) return; suring = true; // 중복 지급을 묻는 사이에 한 번 더 눌러도 확인 창은 하나만 뜬다
  try { const dup = p.payments.length ? await rpc('dup_pay', { p: p.payments, p_skip: p.amends || p.parent || null }).catch(() => []) : []; if (!await sure(p, files, dup)) return; } finally { suring = false; }
  const ok = await run(async () => {
    const { data: { session } } = await db.auth.getSession(); if (!session) throw new Error('로그인을 확인하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 눌러 주십시오.'); p.files = [];
    for (const f of files) {
      const ext = (/\.[A-Za-z0-9]{1,8}$/.exec(f.name) || [''])[0], path = `${session.user.id}/${crypto.randomUUID()}${ext}`;
      const sha256 = await sha(await f.arrayBuffer()), { error } = await db.storage.from('files').upload(path, f); if (error) throw new Error(net(error.message || '') ? error.message : '첨부를 올리지 못했습니다: ' + f.name);
      p.files.push({ path, name: f.name, sha256, size: f.size });
    }
    await rpc('submit_document', { p }).catch(x => { throw net(x.message) ? new Error('인터넷이 끊겨 올라갔는지 확인하지 못했습니다. 적은 내용은 남아 있습니다. 연결된 뒤 결재함의 「내가 올린 문서」에 없으면 다시 올려 주십시오.') : x; }); F = {}; tab = 'box'; keep();
  }, '결재를 올렸습니다.');
  if (ok) scrollTo(0, 0);
}
function field(t) {
  if (t.id === 'lname' || t.dataset.role || t.dataset.who) return;
  if (t.id === 'company') delete F.project;
  const g = /^(it|ld)_(\d+)_(\w+)$/.exec(t.id);
  if (g) (g[1] === 'it' ? items() : ldays())[+g[2]][g[3]] = t.value;
  else if (t.type === 'checkbox') F[t.id] = t.checked;
  else if (t.type === 'file') return;
  else F[t.id] = t.value;
}
document.addEventListener('input', e => { const g = e.target.dataset, k = g.gd || g.gn, a = g.ad || g.an; if (a) { const v = G.a[a] = G.a[a] || {}; v[g.ad ? 'd' : 'n'] = e.target.value; return; } if (!k) return; const x = G.v[k] = G.v[k] || {}; x[g.gd ? 'd' : 'n'] = e.target.value; const u = leaveUse(k, F.gy || today().slice(0, 4)), n = numOf(x.d) || 0, c = document.querySelector(`[data-gleft="${CSS.escape(k)}"]`); if (c) c.textContent = n ? n1((u.total || 0) - u.used + n) : ''; });
document.addEventListener('input', e => { if (e.target.id === 'memo' && open) { memoKeep(open, e.target.value); grow(); if (e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); $('toast').textContent = ''; } } });
document.addEventListener('toggle', e => { if (e.target.id === 'holbox') holOpen = e.target.open; }, true);
document.addEventListener('focusout', e => { const k = e.target.dataset?.gj; if (!k || (M(k).joined || '') === e.target.value || !e.target.validity.valid) return; run(() => rpc('set_joined', { p_email: k, p_day: e.target.value || null }), `${M(k).name}님의 입사일을 저장했습니다.`); });
document.addEventListener('input', e => { if (e.target.closest('#form')) { field(e.target); mended(e.target); sums(e.target); keep(); if (e.target.id === 'body' && $('tabprev')) $('tabprev').innerHTML = tablePrev(); leaveLive(e.target); } });
function leaveLive(t) { if (!$('after')) return; $('after').textContent = leaveAfter(); ldays().forEach((x, j) => { const n = $('ldn_' + j), to = $(`ld_${j}_to`); if (n) n.innerHTML = noteHtml(j); if (to) { to.min = x.day || ''; to.disabled = halfOf(x); if (halfOf(x)) to.value = ''; else if (to !== t && to.value !== (x.to || '')) to.value = x.to || ''; } }); }
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'oldfile' && t.files[0]) return run(async () => { let a; try { a = JSON.parse(await t.files[0].text()); } catch { throw new Error('JSON 파일이 아닙니다.'); } if (!Array.isArray(a)) throw new Error('문서 목록이 아닙니다.'); let n = 0; for (let i = 0; i < a.length; i += 200) n += await rpc(a[0]?.view ? 'import_views' : 'import_old', { p: a.slice(i, i + 200) }); say(`${a.length}건 가운데 ${n}건을 넣었습니다. 나머지는 이미 있던 문서입니다.`); });
  if (t.id === 'chatfile' && t.files[0]) return run(async () => { await rpc('set_chat_key', { p_key: await t.files[0].text() }); C.chat = true; }, '열쇠를 저장했습니다. 시험 발송을 눌러 확인해 주십시오.');
  if (/^lw_/.test(t.id)) { LW[t.id.slice(3)] = t.value; draw(); return $(t.id)?.focus({ preventScroll: true }); }
  if (t.id === 'bm' || t.id === 'bc') { B[t.id === 'bm' ? 'm' : 'c'] = t.value; B.id = 0; B.n = 100; return draw(); }
  if (t.dataset.fin) return run(() => rpc('set_final_approver', { p_company: t.dataset.fin, p_email: t.value }), '최종 결재자를 바꿨습니다.');
  if (!t.closest('#form')) return;
  if (t.id === 'files') { const had = F.files || []; F.files = [...had, ...[...t.files].filter(f => !had.some(o => o.name === f.name && o.size === f.size && o.lastModified === f.lastModified))]; delete F.lost; mended(t); draw(); return $('files').focus({ preventScroll: true }); }
  const am = /^it_(\d+)_amount$/.exec(t.id); if (am) { const n = wonOf(t.value); if (n) t.value = n.toLocaleString('ko-KR'); }
  field(t); mended(t); sums(t); keep();
  if (t.dataset.role || t.dataset.who) { const w = t.dataset.who, j = +(w ?? t.dataset.role); F.line = lineNow().map((x, i) => i === j ? { ...x, [w ? 'email' : 'role']: t.value } : x); draw(); keep(); document.querySelector(`[data-${w ? 'who' : 'role'}="${j}"]`)?.focus(); }
  else if (t.id === 'account' && !(salary() || document.querySelector('#secret:disabled'))) { if ($('acch')) $('acch').innerHTML = accHint(t.value); }
  else if (['how', 'company', 'account'].includes(t.id)) { if (t.id === 'company') delete F.line; if (t.id !== 'account') errs = []; draw(); $(t.id)?.focus(); }
  else if (/^it_\d+_payee$/.test(t.id)) { const x = items()[+t.id.split('_')[1]], old = D.docs.flatMap(d => d.payments).find(y => y.payee === t.value.trim() && y.bank); if (old && !x.bank) { x.bank = old.bank; draw(); } }
});
document.addEventListener('paste', e => {
  const t = e.target, x = e.clipboardData?.getData('text/plain') || ''; if (t.id !== 'body' || kind === 'leave' || !x.includes('\t')) return;
  e.preventDefault(); const a = t.value.slice(0, t.selectionStart), z = t.value.slice(t.selectionEnd), put = (a && !a.endsWith('\n') ? '\n' : '') + sheetRows(x).map(r => r.join('\t')).join('\n') + (z.startsWith('\n') ? '' : '\n');
  if (!document.execCommand('insertText', false, put)) { t.setRangeText(put, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('#form input:not([type=file]):not([type=checkbox])')) e.preventDefault(); }); // 엔터로는 올라가지 않는다
document.addEventListener('submit', e => {
  const e2 = e.target; e.preventDefault(); if (e.target.id === 'form') submit();
  else if (e.target.id === 'askform') { const v = $('askkey').value.trim(); if (!v) return say('열쇠를 넣어 주십시오.'); $('askkey').value = ''; run(async () => { await rpc('set_ask_key', { p_key: v }); await askTest(); }, '열쇠를 저장했고 연결도 확인했습니다.').then(ok => ok || load().then(draw)); }
  else if (e.target.id === 'bqform') bankAsk($('bq').value);
  else if (e.target.id === 'oldfind') { O.q = $('oq').value; O.year = $('oy')?.value || ''; O.page = 0; run(async () => { await (C.ask && /\S\s+\S/.test(O.q) ? askLoad : easyLoad)(); O.doc = null; open = null; tab = 'old'; }).then(ok => ok && scrollTo(0, 0)); }
  else if (e.target.id === 'recform') { const [k, h] = LEAVE[$('r_type').value]; run(() => rpc('record_leave', { p: { email: $('r_email').value, note: $('r_note').value, leave_days: $('r_day').value ? [{ day: $('r_day').value, kind: k, hours: h }] : [] } }).then(calendar), '휴가를 넣었습니다.'); }
  else if (e.target.id === 'holform') run(() => { if (!$('h_day').value || !$('h_name').value.trim()) throw new Error('날짜와 이름을 적어 주십시오.'); const day = $('h_day').value; return rpc('set_holiday', { p_day: day, p_name: $('h_name').value }).then(async () => { const l = await rpc('holiday_hits', { p_day: day }).catch(() => []); W.hit = l.length ? { day, l } : null; holOpen = true; }); }, '공휴일을 더했습니다.');
  else { const e = $('m_email').value.trim().toLowerCase(), was = D.members.find(m => m.email === e), on = $('m_active').value === 'true', stop = was?.active && !on, back = was && !was.active && on, n = HOLD?.email === e ? HOLD.l.length : 0;
    if (stop && !twice(e2.querySelector('.go'), `${$('m_name').value}님 사용 중지 확정${n ? ` (걸린 문서 ${n}건)` : ''}`)) return;
    if (back && !twice(e2.querySelector('.go'), '다시 사용 확정 (이 메일의 예전 문서가 다시 보입니다)')) return;
    run(async () => { await rpc('save_member', { p: { email: $('m_email').value, name: $('m_name').value, company: $('m_company').value, dept: $('m_dept').value, joined: $('m_joined').value, role: $('m_role').value, active: on } }); MLOG = null; if (stop && n) { sub = e; await holdLoad(); } else tab = 'mem'; }, stop && n ? '사용을 중지했습니다. 아래 문서를 회수해 주십시오.' : '저장했습니다.'); }
});
// 끄거나 빼는 일은 두 번 눌러 확정한다. 다른 단추를 누르면 원래 글자로 돌아간다
// 사용 중지와 걸린 문서, 변경 기록
let HOLD = null, MLOG = null;
const off = e => D.members.find(m => m.email === e)?.active === false;
const holdLoad = async () => { HOLD = { email: sub, l: await rpc('member_holds', { p_email: sub }) }; };
function holdBox() {
  if (!sub || !HOLD || HOLD.email !== sub) return ''; const l = HOLD.l, gone = off(sub), why = x => ({ wait: '이 사람의 결재를 기다리는 문서', own: '이 사람이 올려 결재 중인 문서', leave: '앞으로 잡힌 휴가 ' + x.days })[x.why];
  if (!l.length) return `<section class="sec"><h3>걸려 있는 문서 0건</h3><p class="none">결재를 기다리는 문서, 올려 둔 문서, 앞으로 잡힌 휴가가 없습니다.</p></section>`;
  return `<section class="sec"><h3>걸려 있는 문서 ${l.length}건</h3><p class="sub" style="padding:12px 0 4px">${gone ? '사용이 중지되어 아래 문서가 멈춰 있습니다. 사유를 적고 회수하면 기안자에게 알림이 갑니다.' : '사용을 중지하면 아래 문서가 멈춥니다. 중지한 뒤 이 화면에서 사유를 적고 회수할 수 있습니다. 앞으로 잡힌 휴가는 지금도 회수할 수 있습니다.'}</p>
    ${l.map(x => `<div class="pay"><span><strong>${esc(x.title)}</strong><small>${esc(x.doc_no)}, 기안 ${esc(x.drafter || '')}, ${esc(why(x))}</small></span>${gone || x.why === 'leave' ? `<button data-hrecall="${x.id}">회수</button>` : ''}</div>`).join('')}
    ${gone || l.some(x => x.why === 'leave') ? '<div class="act"><input id="hnote" aria-label="회수 사유" placeholder="회수 사유 (예: 퇴사)"></div>' : ''}</section>`;
}
const LOGK = { role: '권한', active: '사용', see_all: '새 기안 전체 열람', see_old: '과거 기안 전체 열람', mcp: '클로드 연결', bank: '품의·출금 대조 열람', pj: '귀속 관리', no_leave: '휴가 관리 제외', name: '이름', company: '회사', dept: '부서', joined: '입사일' }, ROLEK = { staff: '직원', support: '경영지원', admin: '관리자' };
function mlogRow(x) {
  const v = (k, t) => t == null || t === '' ? '없음' : k === 'role' ? ROLEK[t] || t : k === 'active' ? (t === 'true' ? '사용' : '사용 중지') : t === 'true' ? '켬' : t === 'false' ? '끔' : k === 'company' ? CO(t) : t;
  const what = x.what.startsWith('final:') ? `${CO(x.what.slice(6))} 최종 결재자: ${x.was ? M(x.was).name + ' → ' : ''}${x.now ? M(x.now).name : '없음'}` : x.what === 'new' ? `${M(x.email).name} 등록 (${x.now})` : x.what === 'delete' ? `${x.was} 삭제` : `${M(x.email).name}, ${LOGK[x.what] || x.what}: ${v(x.what, x.was)} → ${v(x.what, x.now)}`;
  return logRow(kstm(x.at), x.by ? M(x.by).name : '직접 변경', what);
}
let hold = null; const letgo = () => { if (hold) { hold.b.innerHTML = hold.html; hold.b.classList.remove('sureb'); hold = null; } };
const twice = (b, text) => { if (hold?.b === b) { if (Date.now() - hold.at < 500) return false; letgo(); return true; } letgo(); hold = { b, html: b.innerHTML, at: Date.now() }; b.textContent = text; b.classList.add('sureb'); say('한 번 더 누르면 바뀝니다.'); return false; };
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || busy) return; if (hold && hold.b !== b) letgo(); const s = b.dataset, d = D?.docs.find(x => x.id === open), memo = () => $('memo').value;
  if ((s.open || s.old || s.bold || 'askopen' in s) && !open && !(tab === 'old' && O.doc)) ret = scrollY; // 목록으로 돌아올 때 보던 자리
  if (!('ok' in s || 'okno' in s || s.paid)) armed = armed === 'ok' || !('recall' in s) && armed === 'recall' ? '' : armed; if (s.tab || s.open || s.old || s.kind) just = null;
  if ('again' in s) return location.reload();
  if ('print' in s) { const t = document.title, x = open ? d : O.doc; document.title = [x?.doc_no, x && (open ? titleOf(x) : x.title)].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 120) || t; print(); document.title = t; return; }
  if ('out' in s) { await db.auth.signOut({ scope: 'local' }); return location.reload(); }
  const redo = () => { $('decide').outerHTML = decideBar(d); grow(); document.querySelector('[data-ok]').focus({ preventScroll: true }); };
  if ('okno' in s) { armed = ''; return redo(); }
  if ('ok' in s && armed !== 'ok') { armed = 'ok'; armedAt = Date.now(); $('toast').textContent = ''; return redo(); }
  if ('ok' in s || 'no' in s) {
    const yes = 'ok' in s, agree = turn(d).role === '합의'; if (yes && Date.now() - armedAt < 500) return; // 잇달아 두 번 눌린 것은 확정으로 보지 않는다
    if (!yes && !memo().trim()) { const m = $('memo'); m.setAttribute('aria-invalid', 'true'); m.focus(); return say(agree ? '반대하는 까닭을 의견 칸에 적어 주십시오.' : '반려 사유를 의견 칸에 적어 주십시오.'); }
    return run(async () => { await rpc('decide', { p_doc: open, p_ok: yes, p_note: memo() }); if (yes && d.kind === 'leave') calendar(); memoKeep(d.id, ''); just = { act: yes ? agree ? '동의' : '승인' : agree ? '반대' : '반려', title: titleOf(d) }; armed = ''; open = null; tab = 'box'; O.doc = null; O.from = ''; },
      yes ? agree ? '동의했습니다.' : '승인했습니다.' : agree ? '반대 의견을 남기고 다음 사람에게 넘겼습니다.' : '반려했습니다.').then(async ok => { if (ok) { scrollTo(0, 0); return head(); } try { await load(); armed = ''; draw(); } catch { redo(); } }); // 그사이 회수되거나 처리된 문서면 단추를 거둔다
  }
  if ('comment' in s) return run(async () => { await rpc('add_comment', { p_doc: open, p_note: memo() }); memoKeep(d.id, ''); }, '의견을 남겼습니다.');
  if ('recall' in s && armed !== 'recall') { armed = 'recall'; armedAt = Date.now(); draw(); return document.querySelector('[data-recall]')?.focus({ preventScroll: true }); }
  if ('recall' in s && Date.now() - armedAt < 500) return;
  if ('recall' in s) return run(async () => { armed = ''; await rpc('recall', { p_doc: open, p_note: memo() }); memoKeep(d.id, ''); if (d.kind === 'leave') calendar(); }, '회수했습니다.');
  if ('check' in s) return (async () => { try { const r = await rpc('check_doc', { p_doc: open }), bad = []; let far = 0;
    for (const f of d.files) { if (!f.sha256) continue; if ((await onDrive(f))?.moved_at) { far++; continue; } const { data, error } = await db.storage.from('files').download(f.path); if (error || await sha(await data.arrayBuffer()) !== f.sha256) bad.push(f.name); }
    say(r.ok && r.history && !bad.length ? `올린 때와 같습니다. 문서 내용, 이력, 첨부 ${d.files.length - far}개를 다시 계산해 확인했습니다.${far ? ` 드라이브로 옮긴 첨부 ${far}개는 매일 보관 작업이 확인합니다.` : ''}` : '올린 때와 다릅니다: ' + [!r.ok && '문서 내용', !r.history && '이력', ...bad].filter(Boolean).join(', ') + '. 관리자에게 알려 주십시오.'); } catch (x) { say(x.message); } })();
  if ('audit' in s) return run(async () => { aud = await rpc('audit', {}); });
  if ('chattest' in s) return run(async () => { await rpc('chat_test', {}); const { data, error } = await db.functions.invoke('notify', { body: {} }); if (error || data?.error) throw new Error('발송 서버가 답하지 않았습니다. 열쇠와 챗 설정을 확인해 주십시오.'); if (!data.sent) throw new Error('보내지 못했습니다. 「못 보낸 알림 보기」에서 까닭을 확인해 주십시오.'); }, '챗으로 시험 알림을 보냈습니다.');
  if ('chatstate' in s) return run(async () => { chatBad = (await rpc('chat_state', {})).bad; });
  if ('chatoff' in s) return run(async () => { await rpc('set_chat_key', { p_key: '' }); C.chat = false; }, '챗 알림을 껐습니다.');
  if ('asktest' in s) return run(askTest, '연결되어 있습니다.');
  if ('askoff' in s) return run(() => rpc('set_ask_key', { p_key: '' }), '열쇠를 지웠습니다.');
  if ('feedkey' in s) return run(async () => { feedKey = await rpc('new_feed_key', {}); }, '새 열쇠를 만들었습니다.');
  if ('addcc' in s || s.rmcc) {
    const old = tab === 'old' && !open, id = old ? O.doc.id : open, who = $('ccwho')?.value; if ('addcc' in s && !who) return say('참조할 사람을 골라 주십시오.');
    return run(async () => { await ('addcc' in s ? rpc('add_cc', { p_old: old, p_id: id, p_email: who }) : rpc('remove_cc', { p_cc: +s.rmcc })); if (old) O.doc = await rpc('old_doc', { p_id: id }); }, 'addcc' in s ? `${M(who).name}님이 이제 이 문서를 볼 수 있습니다.` : '참조를 뺐습니다.');
  }
  if (s.mcp) { const m = M(s.mcp); if (m.mcp && !twice(b, m.name + ' 끄기 확정')) return; return run(() => rpc('set_mcp', { p_email: s.mcp, p_on: !m.mcp }), `${m.name}: 클로드 연결을 ${m.mcp ? '껐습니다.' : '켰습니다.'}`); }
  if (s.seeall) { const m = M(s.seeall); return run(() => rpc('set_see_all', { p_email: s.seeall, p_on: !m.see_all }), `${m.name}: 새 기안 ${m.see_all ? '전체 열람을 껐습니다.' : '전체를 볼 수 있습니다.'}`); }
  if (s.seeold) { const m = M(s.seeold); if (m.see_old && !twice(b, m.name + ' 끄기 확정')) return; return run(() => rpc('set_see_old', { p_email: s.seeold, p_on: !m.see_old }), `${m.name}: 과거 품의 ${m.see_old ? '전체 열람을 껐습니다.' : '전체를 볼 수 있습니다.'}`); }
  if ('backstate' in s) return run(async () => { backState = await (await fetch(C.files + '?state=1')).json(); });
  if ('backlink' in s) { if (!twice(b, '연결 확정 (이전 열쇠는 쓸 수 없게 됩니다)')) return;
    return run(async () => { const t0 = Date.now() - 5000, key = await rpc('new_backup_key', {}); await fetch(C.files, { method: 'POST', mode: 'no-cors', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key }) });
      for (let i = 0; i < 8; i++) { await new Promise(r => setTimeout(r, i ? 2500 : 800)); backState = await (await fetch(C.files + '?state=1')).json(); if (backState.linked >= t0) return; }
      throw new Error('스크립트가 열쇠를 받지 못했습니다. 스크립트의 권한 허용이 끝났는지 확인해 주십시오.'); }, '보관 스크립트에 연결했습니다. 첫 사본을 만들기 시작합니다.'); }
  if ('backkey' in s) return run(async () => { backKey = await rpc('new_backup_key', {}); }, '새 열쇠를 만들었습니다.');
  if ('addproject' in s) return run(async () => { F.project = String(await rpc('add_project', { p_company: co(), p_kind: F.pkind || '프로젝트', p_name: F.pname || '' })); delete F.pname; delete F.pnew; }, '귀속 목록에 더했습니다.');
  if ('pnew' in s) { F.pnew = !!s.pnew; draw(); return $(s.pnew ? 'pname' : 'project')?.focus(); }
  if (s.pj && !s.on && !twice(b, '사용 중지 확정')) return;
  if (s.pj) return run(() => rpc('set_project_active', { p_id: +s.pj, p_active: !!s.on }), '바꿨습니다.');
  if (s.hrecall) { const t = $('hnote'), x = HOLD.l.find(y => y.id === +s.hrecall); if (!t.value.trim()) { t.setAttribute('aria-invalid', 'true'); t.focus(); return say('회수 사유를 적어 주십시오.'); } if (!twice(b, '회수 확정')) return; const note = t.value.trim();
    return run(async () => { await rpc('recall', { p_doc: x.id, p_note: note }); if (x.why === 'leave') calendar(); await holdLoad(); }, '회수했습니다.'); }
  if ('mlog' in s) return run(async () => { MLOG = await rpc('member_history', {}); });
  if (s.rmhol && !twice(b, '빼기 확정')) return;
  if (s.rmhol) return run(() => rpc('set_holiday', { p_day: s.rmhol, p_name: '' }), '공휴일에서 뺐습니다.');
  if (s.old) return run(async () => { O.doc = await rpc('old_doc', { p_id: +s.old }); }).then(() => scrollTo(0, 0));
  if ('oldback' in s) { O.doc = null; if (O.from) { tab = O.from; O.from = ''; } draw(); return scrollTo(0, ret); }
  if (s.bold) return run(async () => { O.doc = await rpc('old_doc', { p_id: +s.bold }); O.from = 'bank'; tab = 'old'; }).then(() => scrollTo(0, 0));
  if (s.bst) { B.st = s.bst; B.id = 0; B.n = 100; return draw(); }
  if (s.bdir) { B.dir = s.bdir; B.st = s.bdir === 'in' ? 'due' : 'check'; B.id = 0; B.n = 100; B.m = ''; B.fix = ''; B.memo = ''; return draw(); }
  if (s.bq) return bankAsk(s.bq); if ('bqclear' in s) { B.qa = []; return draw(); } if ('bfix' in s) { B.fix = s.bfix; return draw(); }
  if (s.bget) return run(async () => { await rpc('bank_link', { p_id: +s.bget, p_doc: s.no, p_note: '' }); await bankLoad(); }, '이 문서의 입금으로 정했습니다.');
  if (s.bflow) return run(async () => { await rpc('set_flow', { p_doc: s.no, p_dir: s.bflow, p_due: null }); await bankLoad(); }, s.bflow === 'in' ? '받을 돈으로 옮겼습니다.' : '나간 돈으로 옮겼습니다.');
  if (s.bduesave) { const v = +$('bdue').value.replace(/[^0-9]/g, ''); if (!v) return say('받을 금액을 적어 주십시오.'); return run(async () => { await rpc('set_flow', { p_doc: s.bduesave, p_dir: 'in', p_due: v }); B.fix = ''; await bankLoad(); }, '받을 금액을 고쳤습니다.'); }
  if (s.perm) { const m = M(s.who), on = !m[s.perm]; if (!on && !twice(b, m.name + ' 닫기 확정')) return; return run(() => rpc('set_perm', { p_email: s.who, p_key: s.perm, p_on: on }), `${m.name}: ${s.perm === 'bank' ? '품의·출금 대조를' : '귀속 관리를'} ${on ? '열었습니다.' : '닫았습니다.'}`); }
  if ('bmore' in s) { B.n += 100; return draw(); }
  if ('bsel' in s) { B.id = +s.bsel; return draw(); }
  if ('bmemo' in s) { B.memo = s.bmemo; draw(); return $('bmemo')?.focus(); }
  if (s.bmemosave) { const k = s.bmemosave, t = $('bmemo').value.trim(); if (!t) return say('메모를 적어 주십시오.'); return run(async () => { await rpc('bank_memo', { p_id: k[0] === 'b' ? +k.slice(1) : null, p_doc: k[0] === 'd' ? k.slice(1) : null, p_text: t }); B.memo = ''; B.hs = k; await bankLoad(); }, '메모를 남겼습니다.'); }
  if ('bload' in s) return run(bankSheet);
  if (s.bundo) return run(async () => { await rpc('bank_unlink', { p_id: +s.bundo }); await bankLoad(); }, '정한 것을 되돌렸습니다.');
  if (s.byes || s.bdoc || 'bno' in s || 'bwhy' in s) { const id = +(s.byes || B.id), x = B.r.rows.find(v => v.id === id), doc = s.byes ? x.doc.doc_no : s.bdoc || ('bno' in s ? $('bno').value.trim() : null), why = 'bwhy' in s ? $('bwhy').value.trim() : s.byes ? x.note : ''; if (doc === '') return say('문서번호를 적어 주십시오.');
    return run(async () => { await rpc('bank_link', { p_id: id, p_doc: doc, p_note: why }); B.id = 0; await bankLoad(); }, doc ? '품의와 연결했습니다.' : '품의 없는 건으로 정했습니다.'); }
  if (s.askopen) { open = +s.askopen; draw(); return scrollTo(0, 0); }
  if (s.oldpage) { O.page = +s.oldpage; return run(askPage).then(() => scrollTo(0, 0)); }
  if ('clear' in s) { F = {}; errs = []; return draw(); }
  if ('noamend' in s) { delete F.amends; return draw(); }
  if ('nopar' in s) { F = {}; errs = []; keep(); return draw(); }
  if ('saveline' in s) { const n = $('lname').value.trim(); return n ? run(() => rpc('save_line', { p_name: n, p_line: filled(lineNow()) }), `「${n}」 결재선을 저장했습니다.`) : say('결재선 이름을 적어 주십시오.'); }
  if (s.drop) { const n = D.lines[+s.drop].name; return run(() => rpc('delete_line', { p_name: n }), `「${n}」 결재선을 지웠습니다.`); }
  if (s.load) { const l = D.lines[+s.load], ok = usable(l.line); F.line = ok.length ? ok : undefined; say(ok.length < l.line.length ? '사용이 중지된 사람을 빼고 불러왔습니다.' : `「${l.name}」 결재선을 불러왔습니다.`); return draw(); }
  if (s.addstep) { F.line = order([...lineNow(), { email: '', role: s.addstep }]); draw(); return document.querySelector(`[data-who="${F.line.findLastIndex(x => !x.email && x.role === s.addstep)}"]`)?.focus({ preventScroll: true }); }
  if (s.unpaid) { if (armed !== 'un' + s.unpaid) { armed = 'un' + s.unpaid; draw(); $('unnote')?.focus(); return; } const t = $('unnote'); if (!t.value.trim()) { t.setAttribute('aria-invalid', 'true'); t.focus(); return say('되돌리는 사유를 적어 주십시오.'); } const note = t.value; armed = ''; return run(() => rpc('unmark_paid', { p_payment: +s.unpaid, p_note: note }), '이체 완료를 되돌렸습니다.'); }
  if (s.ready || s.unready) return run(() => rpc('ready_pay', { p_payment: +(s.ready || s.unready), p_on: !!s.ready }), s.ready ? '송금을 확정했습니다. 이체한 뒤 「이체 완료」를 눌러 주십시오.' : '송금 확정을 취소했습니다.');
  if (s.pw) { PW.id = PW.id === +s.pw ? 0 : +s.pw; draw(); return $('pw_due')?.focus({ preventScroll: true }); }
  if (s.pwsave) { const a = { p_payment: +s.pwsave, p_due: $('pw_due').value || null, p_hold: $('pw_hold').checked, p_note: $('pw_note').value }; if (!a.p_note.trim()) { $('pw_note').setAttribute('aria-invalid', 'true'); $('pw_note').focus(); return say('사유를 적어 주십시오.'); } return run(async () => { await rpc('set_pay', a); PW.id = 0; }, a.p_hold ? '송금을 보류했습니다. 기안자에게 알림이 갑니다.' : '저장했습니다. 기안자에게 알림이 갑니다.'); }
  if ('acfix' in s) { const a = $('acfix').value; return run(() => rpc('set_account', { p_doc: open, p_account: a }), '계정과목을 확정했습니다.'); }
  if ('lwclear' in s) { LW = { ...LW, co: '', from: '', to: '' }; return draw(); }
  if ('sendx' in s) { const l = D.docs.filter(d => d.status === '완료' && !isCard(d) && !fixedBy(d) && !byExp(d)).flatMap(d => d.payments.map(p => ({ d, p }))).filter(o => !o.p.paid_at && !o.p.op.hold && o.p.op.ready_at && inLW(o)).sort((a, b) => dueOf(a.p) < dueOf(b.p) ? -1 : 1); return down(sendXlsx(l), `송금리스트 ${today()}.xlsx`); }
  if ('ledgerx' in s) { const y = $('lw_y').value, l = ledger(y); return l.length ? down(ledgerXlsx(l), `지출 원장 ${y}.xlsx`) : say(`${y}년에 지급을 마친 건이 없습니다.`); }
  if (s.paid) { if (armed !== s.paid) { armed = s.paid; return draw(); } armed = ''; return run(() => rpc('mark_paid', { p_payment: +s.paid }), '이체 완료로 표시했습니다.'); }
  if (s.gy) { F.gy = s.gy; G.v = {}; G.bad = ''; return draw(); }
  if (s.gmode) { G.mode = s.gmode; G.v = {}; G.bad = ''; return draw(); }
  if (s.gwho) { G.who = G.who === s.gwho ? '' : s.gwho; return draw(); }
  if ('gback' in s) { G.check = ''; return draw(); }
  if ('ay' in s) { G.ay = s.ay; G.ed = 0; return draw(); }
  if ('aok' in s) { const x = [...D.auto.due, ...D.auto.next].find(x => dkey(x) === s.aok); return x && run(() => rpc('confirm_leave', { p: [{ email: x.email, kind: x.kind, day: x.day, days: Number(x.days) }] }), `${M(x.email).name}님의 연차 ${n1(x.days)}일을 확정했습니다.`); }
  if ('aed' in s) { G.ed = +s.aed; G.a = {}; G.bad = ''; draw(); return document.querySelector(`[data-ad="${G.ed}"]`)?.focus(); }
  if ('aca' in s) { G.ed = 0; G.bad = ''; return draw(); }
  if ('asv' in s) { const id = +s.asv, g = D.ledger.find(x => +x.id === id), v = G.a[id] || {}, cur = Number(g.days) + D.ledger.filter(x => +x.ref === id).reduce((t, x) => t + Number(x.days), 0), d = numOf(v.d ?? cur), note = (v.n || '').trim(); G.at = 'edit';
    G.bad = !String(v.d ?? cur).trim() || oddDay(d) || d < 0 ? '일수를 확인해 주십시오. 0에서 60일까지, 1시간(0.125일) 단위로 적습니다.' : d === cur ? '지금 일수와 같습니다. 바꿀 일수를 적어 주십시오.' : !note ? '수정 사유를 적어 주십시오.' : ''; if (G.bad) return draw();
    return run(async () => { await rpc('edit_leave', { p_id: id, p_days: d, p_note: note }); G.ed = 0; G.a = {}; }, `${M(g.email).name}님의 연차를 ${n1(d)}일로 수정했습니다.`); }
  if ('gcheck' in s) { const l = gList(), odd = l.find(x => !x.d || oddDay(x.d)), why = l.find(x => !x.note); G.at = 'adj';
    G.bad = !l.length ? '조정할 일수를 한 명 이상 적어 주십시오.' : odd ? `${M(odd.email).name}님의 일수를 확인해 주십시오. 0이 아닌 숫자로 60일까지, 1시간(0.125일) 단위로 적습니다.` : why ? `${M(why.email).name}님의 조정 사유를 적어 주십시오.` : ''; G.check = G.bad ? '' : 'adj'; return draw(); }
  if ('gsave' in s) { const y = +(F.gy || today().slice(0, 4)), l = gList(); G.check = ''; return run(async () => { for (const x of l) { await rpc('grant_leave', { p_email: x.email, p_year: y, p_days: x.d, p_kind: '조정', p_note: x.note }); delete G.v[x.email]; } }, `${l.length}명의 연차를 조정했습니다.`); }
  if (s.ly) { F.ly = s.ly; return draw(); }
  if (s.rel) return run(async () => { const h = (await rpc('old_search', { p_q: s.rel, p_year: null, p_page: 0 })).rows.find(x => x.doc_no === s.rel); if (!h) throw new Error('볼 수 없는 문서이거나 옮겨 오지 않은 문서입니다.'); O.doc = await rpc('old_doc', { p_id: h.id }); }).then(() => scrollTo(0, 0));
  if (s.oldpic) { const i = +s.oldpic, f = O.doc.images[i]; return fromDrive(f.name, { p_old: true, p_id: O.doc.id, p_idx: O.doc.files.length + i }); }
  if (s.oldfile) return fromDrive(O.doc.files[+s.oldfile].name, { p_old: true, p_id: O.doc.id, p_idx: +s.oldfile });
  if (s.file) { const g = await onDrive(d.files.find(f => f.path === s.file)); if (g?.moved_at) return fromDrive(d.files.find(f => f.path === s.file).name, { p_old: false, p_id: d.files.find(f => f.path === s.file).id }); const { data, error } = await db.storage.from('files').createSignedUrl(s.file, 120); return error ? say('파일을 열지 못했습니다.') : location.assign(data.signedUrl); }
  if (s.tab) { if (locked(s.tab)) return; tab = s.tab; open = null; errs = []; feedKey = backKey = ''; armed = ''; MLOG = null; if (tab === 'bank') { draw(); scrollTo(0, 0); return run(bankLoad); } if (tab === 'box') { try { await load(); } catch (x) { say(x.message); } } }
  else if (s.open) open = +s.open; else if ('back' in s) { const was = open; open = null; draw(); document.querySelector(`[data-open="${was}"]`)?.focus({ preventScroll: true }); return scrollTo(0, ret); }
  else if (s.kind) { kind = s.kind; errs = []; delete F.line; delete F.how; }
  else if ('member' in s) { sub = s.member; tab = 'member'; HOLD = null; if (sub) holdLoad().then(() => { if (tab === 'member' && $('holds')) $('holds').innerHTML = holdBox(); }).catch(x => say(x)); }
  else if ('mkexp' in s) { const left = leftOf(d), one = d.payments.length === 1; kind = 'exp'; errs = []; F = { parent: d.id, project: d.project_id ? String(d.project_id) : 'none', company: d.company, title: d.title, body: d.body, secret: d.secret, account: accOf(d), how: d.pay_method, items: d.payments.filter(p => !p.paid_at).map(p => ({ payee: p.payee, amount: one && left > 0 ? left.toLocaleString('ko-KR') : one ? '' : p.amount.toLocaleString('ko-KR'), bank: p.bank || '' })) }; tab = 'new'; open = null; keep(); }
  else if ('copy' in s || 'amend' in s) { kind = kindOf(d); F = { amends: 'amend' in s ? d.id : undefined, project: d.project_id ? String(d.project_id) : d.project === '공통' ? 'none' : undefined, company: d.company, title: d.title, goal: d.goal, body: d.body, note: d.note, secret: d.secret, account: ACC.includes(d.account) ? d.account : undefined, proof: d.proof || undefined, how: d.pay_method === '계좌이체' && d.kind === 'exp' && !('amend' in s) ? undefined : d.pay_method, lost: undefined, line: usable(docLine(d)), items: d.payments.length ? d.payments.map(p => ({ payee: p.payee, amount: p.amount.toLocaleString('ko-KR'), bank: p.bank, due: 'amend' in s ? p.due : undefined })) : undefined }; if ('amend' in s) F.note = ''; tab = 'new'; open = null; }
  else if ('additem' in s) { items().push({}); draw(); return goField(`#it_${items().length - 1}_payee`); } else if (s.rmitem) { items().splice(+s.rmitem, 1); errs = []; draw(); return document.querySelector('[data-additem]')?.focus({ preventScroll: true }); }
  else if (s.rmfile) { F.files = F.files.filter((f, j) => j !== +s.rmfile); draw(); return $('files').focus({ preventScroll: true }); } else if (s.goto) return jump(errs[+s.goto]);
  else if ('addday' in s) { ldays().push({ type: '연차' }); draw(); return goField(`#ld_${ldays().length - 1}_day`); } else if (s.rmday) { ldays().splice(+s.rmday, 1); errs = []; draw(); return document.querySelector('[data-addday]')?.focus({ preventScroll: true }); }
  else if (s.up) { const l = [...lineNow()], j = +s.up;[l[j - 1], l[j]] = [l[j], l[j - 1]]; F.line = l; errs = errs.filter(x => !/data-who/.test(x.s)); return draw(); }
  else if (s.del) { const l = [...lineNow()]; l.splice(+s.del, 1); F.line = l; errs = errs.filter(x => !/data-who/.test(x.s)); return draw(); }
  else return;
  draw(); scrollTo(0, 0); head();
});
// 챗 알림의 링크(#d문서번호)로 들어오면 로그인한 뒤에도 그 문서를 연다.
function fromLink() {
  let h = ''; try { h = sessionStorage.getItem('wk-open') || ''; sessionStorage.removeItem('wk-open'); } catch {}
  const id = +(/^#d(\d+)$/.exec(h)?.[1] || 0); if (!id) return;
  if (D.docs.some(d => d.id === id)) open = id; else say('볼 수 없거나 없는 문서입니다.');
  spot = ''; history.replaceState(null, '', location.pathname);
}
const keepLink = () => { if (/^#d\d+$/.test(location.hash)) try { sessionStorage.setItem('wk-open', location.hash); } catch {} };
addEventListener('hashchange', async () => { if (!D) return; keepLink(); try { await load(); } catch (e) { return say(e.message); } fromLink(); draw(); });
// 구글이 준 신원 확인서를 Supabase에 넘겨 로그인한다. 이미 쓰는 클라이언트의 공개 ID만 있으면 되고 비밀 키는 쓰지 않는다.
async function login(client_id) {
  const nonce = crypto.randomUUID(), hash = await sha(new TextEncoder().encode(nonce));
  const fail = () => { $('gbtn').innerHTML = '<p class="err">구글 로그인 버튼을 불러오지 못했습니다. 새로 고쳐 주십시오.</p>'; };
  const g = document.createElement('script'); g.src = 'https://accounts.google.com/gsi/client'; g.onerror = fail;
  g.onload = () => {
    google.accounts.id.initialize({ client_id, nonce: hash, hd: 'wkmg.co.kr', callback: async r => {
      const { error } = await db.auth.signInWithIdToken({ provider: 'google', token: r.credential, nonce });
      if (error) say('로그인하지 못했습니다: ' + error.message); else location.reload();
    } });
    google.accounts.id.renderButton($('gbtn'), { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'ko', width: 280 });
  };
  document.head.append(g);
}
(async () => {
  history.scrollRestoration = 'manual'; keepLink(); const c = window.WK_CONFIG;
  if (!c?.url) { $('app').innerHTML = '<p class="none">아직 연결 설정이 없습니다. config.js를 채워 주십시오.</p>'; return; }
  db = supabase.createClient(c.url, c.key);
  const { data: { session } } = await db.auth.getSession();
  if (!session) { $('app').innerHTML = '<div class="login"><h2 class="mark"><b>WK</b> Sign</h2><p>싸인은 약속입니다</p><div id="gbtn"></div><p class="sub">회사 메일(wkmg.co.kr) 계정으로만 들어올 수 있습니다.</p></div>'; document.querySelector('header').hidden = document.querySelector('nav').hidden = true; return login(c.google); }
  try { await load(); } catch (e) { $('app').innerHTML = `<p class="none">${esc(why(e))}</p><div class="act"><button class="go" data-again>다시 시도</button><button data-out>로그아웃</button></div>`; return; }
  if (!D.me) { $('app').innerHTML = '<p class="none">직원 명부에 없는 계정입니다. 관리자에게 등록을 요청하십시오.</p><button data-out>다른 계정으로 로그인</button>'; return; }
  unkeep(); fromLink(); draw();
})();
