'use strict';
// 통장 출금과 품의를 짝짓는다. 자동으로 「일치」로 보는 것은 두 가지뿐이다.
// 1) 금액이 같고 거래처 이름이 문서에 있다. 2) 금액이 끝자리까지 같은 문서가 하나뿐이고 흔한 금액이 아니다. 나머지는 사람이 정한다.
const Match = (() => {
  const MOVE = /계좌간|게좌간|더블유케이|피플파이|디지털엑|외상매|단기차입/, ROUTINE = /급여|상여|퇴직|국세|지방세|세금|부가세|원천|사업소득|주민세|법인세|국고|연금|보험|카드|BC법인|환불|^LGU|이자|수수료|통신비/;
  const done = s => ['완료', '결재 완료'].includes(s), md = t => `${+t.slice(5, 7)}월 ${+t.slice(8, 10)}일`;
  return r => {
    const used = new Map(), key = (b, c) => [c.doc_no, b.amount, c.name || ''].join('|'), hit = new Set(r.rows.filter(b => b.link?.doc_no).map(b => b.link.doc_no));
    r.rows.forEach(b => { if (b.link?.doc_no) used.set(key(b, b.cands.find(c => c.doc_no === b.link.doc_no) || b.link), b); });
    const rows = r.rows.map(b => {
      const o = { ...b, note: '' }; if (b.link) return { ...o, state: b.link.doc_no ? 'ok' : 'skip', doc: b.link.doc_no ? b.link : null, fixed: true, note: b.link.note || '' };
      if (MOVE.test(b.memo)) return { ...o, state: 'skip', note: '회사 계좌 사이의 이동' };
      if (/^SMS/.test(b.memo)) return { ...o, state: 'skip', note: '은행 문자 알림 수수료' };
      const good = b.cands.filter(c => c.status !== '반려'), free = good.filter(c => !used.has(key(b, c))), rare = b.amount >= 10000 && b.amount % 1000 !== 0;
      const doc = free.find(c => c.name) || (rare && good.length === 1 && free[0]) || null;
      if (doc) { used.set(key(b, doc), b); hit.add(doc.doc_no); const early = done(doc.status) ? doc.completed && doc.completed > b.at.slice(0, 10) : true;
        return { ...o, state: early ? 'check' : 'ok', doc, early, note: early ? (done(doc.status) ? `결재가 끝나기 전에 출금 (결재 완료 ${md(doc.completed)})` : '결재가 끝나지 않은 문서') : doc.name ? '' : '금액이 같은 문서가 이것뿐' }; }
      const again = good.find(c => c.name && used.has(key(b, c))); if (again) return { ...o, state: 'check', note: `같은 품의, 같은 금액이 ${md(used.get(key(b, again)).at)}에도 출금됨` };
      if (free.length) return { ...o, state: 'check', note: '금액은 같으나 거래처 이름을 확인하지 못함' };
      if (b.cands.some(c => c.status === '반려' && c.name)) return { ...o, state: 'check', note: '반려된 문서와 금액이 같음' };
      return ROUTINE.test(b.memo) ? { ...o, state: 'skip', note: '급여, 세금, 보험, 카드, 이자처럼 정기로 나가는 출금' } : { ...o, state: 'none' };
    });
    // 여러 번에 나누어 보낸 문서는 한 번이라도 짝이 있으면 뺀다. 「확인 필요」의 후보로 남은 문서도 아직 없다고 하지 않는다.
    rows.forEach(b => { if (b.state === 'check') b.cands.filter(c => c.name).forEach(c => hit.add(c.doc_no)); });
    return { rows, open: r.docs.filter(d => !hit.has(d.doc_no)) };
  };
})();
if (typeof module !== 'undefined') module.exports = Match;
