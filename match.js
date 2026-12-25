'use strict';
// 통장 출금과 품의를 짝짓는다. 자동으로 「일치」로 보는 것은 두 가지뿐이다.
// 1) 금액이 같고 거래처 이름이 문서에 있다. 2) 금액이 끝자리까지 같은 문서가 하나뿐이고 흔한 금액이 아니다. 나머지는 사람이 정한다.
// 자금 시트의 RawData를 통장 줄에 붙인다. 같은 날·계좌·금액이 먼저이고, 없으면 같은 회사에서 사흘 안의 같은 금액을 쓴다.
const Sheet = (() => {
  const T = { PP: '피플파이', WK: '컨설팅본부', DX: '디지털엑스' };
  const nos = t => { let k = ''; return [...String(t || '').matchAll(/(?:([가-힣]{3,8}|PP|WK|DX)\s*-\s*)?(?<!\d)(20\d{6})\s*-\s*(\d{3})(?!\d)/g)].map(m => { k = T[m[1]] || m[1] || k; return k && `${k}-${m[2]}-${m[3]}`; }).filter((x, i, a) => x && a.indexOf(x) === i); };
  const gap = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  return {
    nos,
    join(rows, dir, sheet) {
      const free = new Map(); sheet.filter(s => s.dir === dir).forEach(s => { const k = `${s.company}|${s.amount}`; free.set(k, [...(free.get(k) || []), s]); }); const got = new Map();
      for (const f of [(b, s) => s.day === b.at.slice(0, 10) && s.account === b.account, (b, s) => s.day === b.at.slice(0, 10), (b, s) => gap(s.day, b.at.slice(0, 10)) <= 3]) for (const b of rows) { if (got.has(b.id)) continue; const l = free.get(`${b.company}|${b.amount}`) || [], i = l.findIndex(s => f(b, s)); if (i >= 0) got.set(b.id, l.splice(i, 1)[0]); }
      return rows.map(b => { const s = got.get(b.id); return s ? { ...b, who: s.payee, detail: s.detail === s.payee || s.detail === '-' ? '' : s.detail, dept: s.dept, nos: nos(`${s.payee} ${s.detail}`) } : { ...b, nos: [] }; });
    },
    // 통장 탭의 기간 안인데 통장 줄이 없는 시트 줄. 통장 탭에 빠진 날이 있을 때 생긴다.
    only(rows, dir, sheet, last) {
      const pool = new Map(); rows.forEach(b => { const k = `${b.company}|${b.amount}`; pool.set(k, [...(pool.get(k) || []), b.at.slice(0, 10)]); });
      return sheet.filter(s => s.dir === dir && last && s.day <= last.slice(0, 10) && /^신한 \d/.test(s.account)).filter(s => { const l = pool.get(`${s.company}|${s.amount}`) || [], i = l.findIndex(d => gap(d, s.day) <= 3); if (i >= 0) l.splice(i, 1); return i < 0; })
        .map(s => ({ id: 's' + s.n, only: true, account: s.account, company: s.company, at: s.day, amount: s.amount, memo: '', who: s.payee, detail: s.detail === s.payee || s.detail === '-' ? '' : s.detail, dept: s.dept, nos: nos(`${s.payee} ${s.detail}`), cands: [], link: null }));
    },
    // 통장 내역이 끝난 날 뒤의 줄은 예정이다
    plan: (sheet, last) => sheet.filter(s => last && s.day > last.slice(0, 10)).map(s => ({ ...s, who: s.payee, at: s.day, state: 'plan', nos: nos(`${s.payee} ${s.detail}`) })),
  };
})();
const Match = (() => {
  const MOVE = /계좌간|게좌간|더블유케이|피플파이|디지털엑|외상매|단기차입/, ROUTINE = /급여|상여|퇴직|국세|지방세|세금|부가세|원천|사업소득|주민세|법인세|국고|연금|보험|카드|BC법인|환불|^LGU|이자|수수료|통신비/;
  const done = s => ['완료', '결재 완료'].includes(s), md = t => `${+t.slice(5, 7)}월 ${+t.slice(8, 10)}일`;
  const core = w => (/[가-힣A-Za-z]{2,}/.exec(String(w || '').replace(/\(주\)|㈜|주식회사|\(.*$/g, ''))?.[0] || '').slice(0, 3).toLowerCase();
  return (r, sheet = [], tagged = []) => {
    const tag = new Map(tagged.map(d => [d.doc_no, d])); r = { ...r, rows: Sheet.join(r.rows, 'out', sheet).map(b => { const w = core(b.who); return w ? { ...b, cands: b.cands.map(c => c.name || !c.title.toLowerCase().replace(/\s/g, '').includes(w) ? c : { ...c, name: w }) } : b; }) };
    const used = new Map(), key = (b, c) => [c.doc_no, b.amount, c.name || ''].join('|'), hit = new Set(r.rows.filter(b => b.link?.doc_no).map(b => b.link.doc_no));
    r.rows.forEach(b => { if (b.link?.doc_no) used.set(key(b, b.cands.find(c => c.doc_no === b.link.doc_no) || b.link), b); });
    const rows = r.rows.map(b => {
      const o = { ...b, note: '' }; if (b.link) return { ...o, state: b.link.doc_no ? 'ok' : 'skip', doc: b.link.doc_no ? b.link : null, fixed: true, note: b.link.note || '' };
      const tg = b.nos.map(k => tag.get(k)).filter(Boolean);
      if (tg.length) { const doc = tg[0], k = key(b, doc), again = used.get(k); used.set(k, b); tg.forEach(d => hit.add(d.doc_no)); const early = !done(doc.status) || doc.completed && doc.completed > b.at.slice(0, 10);
        return { ...o, state: early || again ? 'check' : 'ok', doc, docs: tg, early, note: again ? `같은 품의, 같은 금액이 ${md(again.at)}에도 출금됨` : early ? (done(doc.status) ? `결재가 끝나기 전에 출금 (결재 완료 ${md(doc.completed)})` : '결재가 끝나지 않은 문서') : '자금 시트에 적힌 품의번호' }; }
      if (MOVE.test(b.memo) || /계좌간 ?이동/.test(b.detail)) return { ...o, state: 'skip', note: '회사 계좌 사이의 이동' };
      if (/^SMS/.test(b.memo)) return { ...o, state: 'skip', note: '은행 문자 알림 수수료' };
      const good = b.cands.filter(c => c.status !== '반려'), free = good.filter(c => !used.has(key(b, c))), rare = b.amount >= 10000 && b.amount % 1000 !== 0;
      const doc = free.find(c => c.name) || (rare && good.length === 1 && free[0]) || null;
      if (doc) { used.set(key(b, doc), b); hit.add(doc.doc_no); const early = done(doc.status) ? doc.completed && doc.completed > b.at.slice(0, 10) : true;
        return { ...o, state: early ? 'check' : 'ok', doc, early, note: early ? (done(doc.status) ? `결재가 끝나기 전에 출금 (결재 완료 ${md(doc.completed)})` : '결재가 끝나지 않은 문서') : doc.name ? '' : '금액이 같은 문서가 이것뿐' }; }
      const again = good.find(c => c.name && used.has(key(b, c))); if (again) return { ...o, state: 'check', note: `같은 품의, 같은 금액이 ${md(used.get(key(b, again)).at)}에도 출금됨` };
      if (free.length) return { ...o, state: 'check', note: '금액은 같으나 거래처 이름을 확인하지 못함' };
      if (b.cands.some(c => c.status === '반려' && c.name)) return { ...o, state: 'check', note: '반려된 문서와 금액이 같음' };
      return ROUTINE.test(b.memo) || /대출이자|급여|보험|국세|지방세|부가세|원천|통신비|임차료 자동/.test(b.detail) ? { ...o, state: 'skip', note: '급여, 세금, 보험, 카드, 이자처럼 정기로 나가는 출금' } : { ...o, state: 'none' };
    });
    // 여러 번에 나누어 보낸 문서는 한 번이라도 짝이 있으면 뺀다. 「확인 필요」의 후보로 남은 문서도 아직 없다고 하지 않는다.
    rows.forEach(b => { if (b.state === 'check') b.cands.filter(c => c.name).forEach(c => hit.add(c.doc_no)); });
    const left = r.docs.filter(d => !hit.has(d.doc_no));
    Sheet.only(r.rows, 'out', sheet, r.last).forEach(b => {
      const tg = b.nos.map(k => tag.get(k)).filter(Boolean), w = core(b.who), same = left.filter(d => +d.amount === b.amount && d.company === b.company && !hit.has(d.doc_no)), d = tg[0] || same.find(x => w && x.title.replace(/\s/g, '').toLowerCase().includes(w)) || (same.length === 1 && b.amount % 1000 ? same[0] : null);
      (tg.length ? tg : d ? [d] : []).forEach(x => hit.add(x.doc_no)); const own = MOVE.test(b.who) || /계좌간 ?이동/.test(b.detail);
      rows.push({ ...b, state: own ? 'skip' : 'only', doc: d, docs: tg.length ? tg : undefined, note: own ? '회사 계좌 사이의 이동 (통장 탭에는 없음)' : '' });
    });
    const plan = Sheet.plan(sheet, r.last), when = d => plan.find(s => s.dir === 'out' && s.nos.includes(d.doc_no));
    return { rows, plan: plan.map(s => ({ ...s, doc: s.nos.map(k => tag.get(k)).find(Boolean) })), open: r.docs.filter(d => !hit.has(d.doc_no)).map(d => { const s = when(d); return s ? { ...d, note: `${md(s.day)}에 ${s.amount.toLocaleString('ko-KR')}원 지급 예정으로 시트에 적혀 있음` } : d; }) };
  };
})();
// 받을 돈. 수금 문서마다 받을 금액을 읽고, 거래처 이름이 문서에 있는 입금을 붙인다. 부가세를 따로 보내는 일이 많아 두세 건의 합도 맞춰 본다.
const MatchIn = (() => {
  const OWN = /계좌간|게좌간|더블유케이|피플파이|디지털엑|외상매|단기차입/, SHOP = /정산|페이|카카오|카페24|쿠팡|스마트스토어|스트림|이자|캐시백|신한카드|다날|컬리|GS리테일|직원구매/;
  const norm = s => String(s || '').toLowerCase().replace(/[^0-9a-z가-힣]/g, ''), nums = l => [...l.matchAll(/(?<![0-9,.])([0-9]{1,3}(?:,[0-9]{3}){1,4})(?![0-9,])/g)].map(m => +m[1].replace(/,/g, '')).filter(n => n >= 1000);
  const items = d => { if (d.due) return [+d.due]; const L = String(d.body || '').split(/\n/); let a = L.filter(l => /수령|수금|입금|지급 ?받/.test(l)).flatMap(nums); a = a.filter((x, i) => a.indexOf(x) === i || L.filter(l => /수령|수금|입금|지급 ?받/.test(l) && nums(l).includes(x)).length > 1);
    const top = Math.max(...a), rest = a.reduce((t, x) => t + x, 0) - top; if (a.length > 2 && top === rest) a.splice(a.indexOf(top), 1);
    if (a.length) return a; const t = L.filter(l => /합계|총액|계약 ?금액/.test(l)).flatMap(nums); return t.length ? [t[0]] : d.amount ? [+d.amount] : []; };
  const name = memo => { const k = String(memo).replace(/\(주\)|^주\)|주식회사|유한회사|재단법인|사단법인|\(.*$/g, '').trim(), m = /[가-힣A-Za-z]{2,}/.exec(k)?.[0] || ''; return m.slice(0, 3).toLowerCase(); };
  // 합이 want가 되는 가장 작은 묶음(세 건까지)
  const pick = (l, want) => { for (const a of l) if (+a.amount === want) return [a]; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const s = +l[i].amount + +l[j].amount; if (s === want) return [l[i], l[j]]; for (let k = j + 1; k < l.length; k++) if (s + +l[k].amount === want) return [l[i], l[j], l[k]]; } return null; };
  return (r, sheet = []) => {
    r = { ...r, rows: [...Sheet.join(r.rows, 'in', sheet), ...Sheet.only(r.rows, 'in', sheet, r.rows.reduce((t, b) => b.at > t ? b.at : t, ''))] };
    const day = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10), owner = new Map();
    const rows = r.rows.map(b => ({ ...b, state: b.link ? (b.link.doc_no ? 'in' : 'iskip') : OWN.test(b.memo || b.who) || SHOP.test(b.memo || b.who) ? 'iskip' : 'free', fixed: !!b.link, note: b.link?.note || (b.link ? '' : OWN.test(b.memo || b.who) ? '회사 계좌 사이의 이동' : SHOP.test(b.memo || b.who) ? '쇼핑몰·결제사 정산, 이자' : '') + (b.only ? ' (통장 탭에는 없음)' : '') }));
    const docs = r.docs.map(d => {
      const txt = norm(d.body), it = items(d), got = rows.filter(b => b.link?.doc_no === d.doc_no); let left = [...it];
      got.forEach(b => { const i = left.indexOf(+b.amount); if (i >= 0) left.splice(i, 1); });
      const free = () => rows.filter(b => b.state === 'free' && !owner.has(b.id) && b.company === d.company && b.at.slice(0, 10) >= day(d.drafted, -7) && [name(b.memo), name(b.who)].some(w => w && txt.includes(w)));
      const sum = a => a.reduce((t, b) => t + +b.amount, 0), total = it.reduce((t, x) => t + x, 0);
      for (const w of [...left].sort((a, b) => a - b)) { if (sum(got) >= total) break; const h = pick(free(), w); if (h) h.forEach(b => { owner.set(b.id, d); got.push(b); }); }
      return { ...d, items: it, total, got: got.sort((a, b) => a.at < b.at ? -1 : 1), paid: sum(got), state: total && sum(got) >= total ? 'got' : 'due', near: free() };
    });
    rows.forEach(b => { const d = owner.get(b.id) || (b.link?.doc_no && docs.find(x => x.doc_no === b.link.doc_no)); if (d) { b.state = 'in'; b.doc = { src: d.src, id: d.id, doc_no: d.doc_no, title: d.title }; } });
    return { rows, docs };
  };
})();
Object.assign(Match, { MatchIn, Sheet }); globalThis.WKMatch = Match; if (typeof module !== 'undefined') module.exports = Match;
