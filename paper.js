'use strict';
// 품의서 본문을 종이 문서처럼 그린다. 하이웍스에서 옮겨 온 표 구조(16_view.sql)를 받는다.
// 글자는 바꾸지 않는다. 다만 「작 성 일」처럼 벌려 쓴 이름표의 빈칸과, 아무것도 적히지 않은 줄은 보기 좋게 정리한다.
const Paper = (() => {
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const flat = v => typeof v === 'string' ? v : Array.isArray(v) ? v.map(flat).join('') : v && typeof v === 'object' && !('z' in v) ? Object.values(v).map(flat).join('') : '';
  const tight = s => { const t = s.trim(), m = /^(\d+\s*\.\s*)?((?:[가-힣]\s+)+[가-힣])$/.exec(t); return m ? (m[1] || '') + m[2].replace(/\s+/g, '') : t; };
  const inner = r => r.map(x => typeof x === 'string' ? e(x).replace(/\n/g, '<br>') : x.b ? `<b>${inner(x.b)}</b>` : '').join('');
  const MONEY = /^(?:총\s*)?[₩\\]?\s*-?\d{1,3}(?:,\d{3})+(?:\.\d+)?\s*원?$|^-?\d{4,}\s*원$|^0$/, TOTAL = /^(?:합계|총계|소계|총합계|계|총액|총금액)$/;
  const has = (l, k) => l.some(x => k in x || (x.t || []).some(r => r.some(c => has(c.c, k))));
  const empty = c => !flat(c.c).trim() && !has(c.c, 'i');
  const label = c => !has(c.c, 't') && !has(c.c, 'i') && flat(c.c).replace(/\s/g, '').length <= 16;

  function form(t) { // 이름표와 내용이 짝을 이루는 표인지
    if (t.d) return false;
    const rows = t.t.filter(r => !r.every(empty)); if (!rows.length) return false;
    const width = Math.max(...rows.map(r => r.reduce((s, c) => s + (c.s || 1), 0))), two = rows.filter(r => r.length === 2);
    if (!rows.every(r => [1, 2, 4, 6].includes(r.length) && r.every(c => !c.v) && (r.length < 2 || r.every((c, i) => i % 2 || label(c))))) return false;
    if (width === 2) return two.length > 0 && two.filter(r => MONEY.test(flat(r[1].c).trim())).length * 2 < two.length;
    return two.some(r => (r[1].s || 1) > 1) || rows.some(r => r.length === 1 && has(r[0].c, 't'));
  }
  function drawForm(t) {
    return `<div class="fm">${t.t.filter(r => !r.every(empty)).map(r => {
      if (r.length === 1) return label(r[0]) && r[0].k ? `<p class="fh">${e(tight(flat(r[0].c)))}</p>` : `<div class="fw">${blocks(r[0].c)}</div>`;
      let p = []; for (let i = 0; i < r.length; i += 2) p.push([r[i], r[i + 1]]);
      if (p.length > 1) p = p.filter(([a, b]) => !empty(b)); // 나란한 칸 가운데 비어 있는 칸
      return p.length ? `<dl class="fr">${p.map(([a, b]) => `<div><dt>${e(tight(flat(a.c)))}</dt><dd>${empty(b) ? '<span class="sub">-</span>' : blocks(b.c)}</dd></div>`).join('')}</dl>` : '';
    }).join('')}</div>`;
  }
  function grid(t) {
    const spans = t.t.some(r => r.some(c => c.v)), rows = t.t.filter(r => spans || !(r.every(empty) || (r.length > 2 && r.slice(1).every(empty) && /^\d{0,3}$/.test(flat(r[0].c).trim()))));
    const cols = Math.max(1, ...rows.map(r => r.reduce((s, c) => s + (c.s || 1), 0)));
    if (cols === 1) return rows.map(r => `<div class="fw box">${r.map(c => blocks(c.c)).join('')}</div>`).join('');
    const head = t.d || (rows.length > 1 && cols > 1 && rows[0].every(c => label(c) && !MONEY.test(flat(c.c).trim()) && !/\d{4}/.test(flat(c.c))) && rows[0].filter(empty).length <= 1 && rows.slice(1).some(r => r.some(c => !label(c) || /\d/.test(flat(c.c)))) ? 1 : 0);
    const money = {}; rows.forEach((r, y) => { let x = 0; r.forEach(c => { if (y >= head && MONEY.test(flat(c.c).trim())) money[x] = 1; x += c.s || 1; }); });
    const w = t.w && t.w.length === cols && t.w.every(Boolean) ? t.w : null, sum = w && w.reduce((a, b) => a + b, 0);
    return `<div class="tw" tabindex="0" role="region" aria-label="표"><table style="min-width:${cols > 3 ? cols * 96 : 0}px">${w ? `<colgroup>${w.map(x => `<col style="width:${(x / sum * 100).toFixed(1)}%">`).join('')}</colgroup>` : ''}<tbody>${rows.map((r, y) => {
      let x = 0; const words = r.filter(c => !empty(c)).slice(0, 2).map(c => flat(c.c).replace(/\s/g, '')), tot = y >= head && (words.some(s => TOTAL.test(s)) || (words.length === 1 && /^총[\d,]+원?$/.test(words[0])));
      return `<tr${tot ? ' class="tot"' : ''}>${r.map(c => { const g = y < head ? 'th' : 'td', at = x; x += c.s || 1; const n = !spans && money[at] && !(c.s > 1) && (y < head || MONEY.test(flat(c.c).trim()) || /^-?[\d.,]+\s*[%건개명원]?$/.test(flat(c.c).trim()));
        return `<${g}${c.s ? ` colspan="${+c.s}"` : ''}${c.v ? ` rowspan="${+c.v}"` : ''}${n ? ' class="n"' : c.k && !at && y >= head && label(c) ? ' class="k"' : ''}>${/^\d{4}-\d\d-\d\d$/.test(flat(c.c).trim()) ? `<span class="nb">${e(flat(c.c))}</span>` : label(c) ? e(tight(flat(c.c))).replace(/\n/g, '<br>') : blocks(c.c)}</${g}>`; }).join('')}</tr>`;
    }).join('')}</tbody></table></div>`;
  }
  const blocks = (l, top) => l.map((b, i) => {
    if (b.t) return form(b) ? drawForm(b) : grid(b);
    if ('i' in b) return `<div class="pic" data-pic="${+b.i}"><button type="button" data-oldpic="${+b.i}">본문 그림 ${+b.i + 1} 보기</button></div>`;
    const r = b.p || b.h || b.l || [], s = flat(r).trim(); if (!s) return b.p && !r.length && i && i < l.length - 1 ? '<p class="gap"></p>' : '';
    if (top && i < 2 && /^[가-힣()\s]{2,24}$/.test(s) && /(서|결의|품의|보고|청구)\)?$/.test(s.replace(/\s/g, ''))) return `<p class="dt">${e(tight(s))}</p>`;
    if (b.h) return `<h4>${inner(r)}</h4>`;
    return b.l ? `<p class="li">${inner(r)}</p>` : `<p${top && b.a ? ` style="text-align:${b.a === 1 ? 'center' : 'right'}"` : ''}>${inner(r)}</p>`;
  }).join('');
  return { draw: v => blocks(v, true) };
})();
