'use strict';
// AI 없이 읽는 검색 조건: 금액(천만원 이상), 기간(작년, 2025년 3월), 회사, 기안자. 나머지는 낱말로 찾는다.
// 조건을 하나도 읽지 못하면 null을 돌려주고, 화면은 낱말 검색을 한다.
const Find = (() => {
  const U = { 십: 10, 백: 100, 천: 1000 }, B = { 만: 1e4, 억: 1e8 }, K = '일이삼사오육칠팔구';
  const num = s => { let t = 0, sec = 0, n = ''; for (const c of s.replace(/[,\s원]/g, '')) { if (/[\d.]/.test(c)) n += c; else if (K.includes(c)) n = String(K.indexOf(c) + 1); else if (U[c]) { sec += (+n || 1) * U[c]; n = ''; } else if (B[c]) { t += (sec + (+n || 0) || 1) * B[c]; sec = 0; n = ''; } } return Math.round(t + sec + (+n || 0)); };
  const pad = n => String(n).padStart(2, '0'), last = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(), span = (y, a, b) => [`${y}-${pad(a)}-01`, `${y}-${pad(b)}-${last(y, b)}`];
  const AMT = /(?<![가-힣\d])((?:\d[\d,.]*|[일이삼사오육칠팔구십백천만억])(?:\s*(?:\d[\d,.]*|[일이삼사오육칠팔구십백천만억]))*)\s*(원)?(?:\s*(?:이|을|를|은|정도))?\s*(이상|넘는|넘은|초과|보다\s*큰|부터|에서|~|-|이하|미만|까지|안\s*되는|아래|사이)?(?:의|인)?(?![가-힣])/g;
  const STOP = /^(결재|문서|기안|기안서|기안한|기안자|품의|품의서|서류|건|건들|내역|자료|목록|전부|모두|모든|전체|관련|관련된|찾아줘|찾아|보여줘|알려줘|검색|조회|올린|작성한|쓴|한|중|중에|중에서|금액|금액이|비용이|있는|것|거|사이|사이의|난|된)$/;
  return (q, { today, me, people, companies }) => {
    let s = ' ' + q.replace(/\s+/g, ' ').trim() + ' ', hit = false; const f = { words: [], people: [], from: null, to: null, min: null, max: null, company: null, kinds: [], status: null, sort: 'date' };
    const [Y, M] = today.split('-').map(Number), eat = (re, fn) => { s = s.replace(re, (...a) => { const r = fn(...a); if (r === false) return a[0]; hit = true; return ' '; }); }, set = r => { [f.from, f.to] = r; };
    // 기간
    eat(/(?:최근|지난)\s*(\d{1,2})\s*(개월|달|년)(?:간|동안)?(?:의|에)?(?=\s)/, (_, n, u) => { const d = new Date(Date.UTC(Y, M - 1 - n * (u === '년' ? 12 : 1), 1)); f.from = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-01`; f.to = today; });
    eat(/(지난\s*달|저번\s*달|이번\s*달)(?:의|에)?(?=\s)/, (_, w) => { const d = w.startsWith('이번') ? [Y, M] : M === 1 ? [Y - 1, 12] : [Y, M - 1]; set(span(d[0], d[1], d[1])); });
    let y = null; eat(/(?<![\d가-힣])(재작년|작년|지난\s*해|올해|금년|((?:20)\d\d)\s*년도?)(?:의|에)?(?=[\s\d상하])/, (_, w, n) => { y = n ? +n : w === '재작년' ? Y - 2 : /작년|지난/.test(w) ? Y - 1 : Y; set([`${y}-01-01`, `${y}-12-31`]); });
    eat(/(?<![\d가-힣])(?:(\d{1,2})\s*월|([1-4])\s*분기|(상반기|하반기))(?:의|에)?(?=\s)/, (_, m, r, h) => { if (m && (m < 1 || m > 12)) return false; const a = m ? +m : r ? r * 3 - 2 : h === '상반기' ? 1 : 7, b = m ? +m : r ? r * 3 : h === '상반기' ? 6 : 12; set(span(y ?? (a > M ? Y - 1 : Y), a, b)); });
    // 금액: 만·억·원이 붙은 수만 금액으로 본다
    eat(AMT, (all, n, won, how) => { if (!(won || /[만억]/.test(n) && how) || !/[\d십백천만억]/.test(n)) return false; const v = num(n); if (!v) return false; how = (how || '').replace(/\s/g, '');
      if (/이상|넘|초과|큰|부터|에서|~|-/.test(how)) f.min = v; else if (/이하|미만|까지|안되는|아래|사이/.test(how)) f.max = v; else if (f.min !== null && f.max === null) f.max = v; else f.min = f.max = v; });
    if (/금액이?\s*(?:큰|높은|많은)\s*(?:순|순서|것|거)/.test(s) || /(?:비싼|큰\s*금액)/.test(s)) { hit = true; f.sort = 'amount'; s = s.replace(/금액이?\s*(?:큰|높은|많은)\s*(?:순서대로|순서|순으로|순|것부터|것|거)|비싼|큰\s*금액/g, ' '); }
    // 회사와 기안자
    for (const c of companies) if (s.includes(c)) { hit = true; f.company = c; s = s.replace(c, ' '); }
    eat(/(?:반려된|반려한|반려)(?=\s)/, () => { f.status = '반려'; });
    eat(/\s(?:내가|제가)(?=\s)/, () => { f.people.push(me); });
    for (const p of people) eat(new RegExp(`(?<=\\s)${p}(?:\\s*(?:대표|전무|이사|차장|과장|대리|사원|님))*(?:이|가|의)?(?=\\s)`), () => { f.people.push(p); });
    eat(/(?<=\s)([가-힣]{2,4}?)(?:님)?(?:이|가)?\s+(?:올린|기안한|작성한|쓴)(?=\s)/, (_, p) => { if (STOP.test(p)) return false; f.people.push(p); });
    if (!hit) return null;
    f.words = s.split(/[\s,]+/).filter(Boolean).filter(w => !STOP.test(w)).map(w => w.length > 2 ? w.replace(/(?:에서|의|을|를|은|는|에)$/, '') : w).filter(w => w && !STOP.test(w)).map(w => [w]);
    return f;
  };
})();
if (typeof module !== 'undefined') module.exports = Find;
