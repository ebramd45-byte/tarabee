/* قراءة أسئلة من Excel (xlsx) أو CSV أو نص ملصوق، دون مكتبات خارجية */
const Importer = (() => {
  async function unzip(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf);
    let e = buf.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('الملف ليس بصيغة xlsx صحيحة');
    const files = {}; let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
      const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
      const off = v.getUint32(p + 42, true);
      files[new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl))] = { method, size, off };
      p += 46 + nl + xl + cl;
    }
    return async name => {
      const f = files[name]; if (!f) return null;
      const s = f.off + 30 + v.getUint16(f.off + 26, true) + v.getUint16(f.off + 28, true);
      const data = u8.slice(s, s + f.size);
      if (f.method === 0) return new TextDecoder().decode(data);
      const st = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Response(st).text();
    };
  }
  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const texts = el => [...el.getElementsByTagNameNS('*', 't')]
    .filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');

  async function xlsxRows(buf) {
    const get = await unzip(buf);
    const wb = xml(await get('xl/workbook.xml')), rels = xml(await get('xl/_rels/workbook.xml.rels'));
    const first = wb.getElementsByTagNameNS('*', 'sheet')[0];
    const rid = [...first.attributes].find(a => a.localName === 'id' && a.name !== 'id').value;
    const target = [...rels.getElementsByTagNameNS('*', 'Relationship')].find(r => r.getAttribute('Id') === rid).getAttribute('Target');
    const sheet = xml(await get(target[0] === '/' ? target.slice(1) : 'xl/' + target));
    const ss = await get('xl/sharedStrings.xml');
    const shared = ss ? [...xml(ss).getElementsByTagNameNS('*', 'si')].map(texts) : [];
    return [...sheet.getElementsByTagNameNS('*', 'row')].map(row => {
      const out = [];
      for (const c of row.getElementsByTagNameNS('*', 'c')) {
        const ref = (c.getAttribute('r') || '').replace(/\d/g, '');
        const col = ref ? [...ref].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1 : out.length;
        const val = c.getElementsByTagNameNS('*', 'v')[0], t = c.getAttribute('t');
        out[col] = t === 's' ? shared[+val.textContent] : t === 'inlineStr' ? texts(c) : val ? val.textContent : '';
      }
      return Array.from(out, x => x || '');
    });
  }
  function textRows(text) {
    text = text.replace(/^\uFEFF/, '');
    const head = text.split('\n')[0];
    const sep = head.includes('\t') ? '\t' : head.includes(';') ? ';' : head.includes('|') ? '|' : ',';
    const rows = [[]]; let cur = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else quoted = false; }
        else cur += ch;
      } else if (ch === '"' && cur === '') quoted = true;
      else if (ch === sep) { rows[rows.length - 1].push(cur); cur = ''; }
      else if (ch === '\n') { rows[rows.length - 1].push(cur); cur = ''; rows.push([]); }
      else if (ch !== '\r') cur += ch;
    }
    rows[rows.length - 1].push(cur);
    return rows;
  }
  function level(s) {
    s = String(s || '').trim();
    if (s === '1' || s.includes('سهل')) return 1;
    if (s === '3' || s.includes('صعب')) return 3;
    return 2;
  }
  // الأعمدة: السؤال، الإجابة، التصنيف، المستوى
  function toQuestions(rows) {
    const good = []; let skipped = 0;
    rows.forEach((r, i) => {
      const [q, a, cat, lv] = [0, 1, 2, 3].map(k => String(r[k] || '').trim());
      if (!q && !a) return;
      if (i === 0 && /^(ال)?سؤال$/.test(q)) return;
      if (!q || !a) { skipped++; return; }
      good.push({ q, a, cat: cat || 'أسئلتي', level: level(lv) });
    });
    return { good, skipped };
  }
  async function file(f) {
    if (/\.xls$/i.test(f.name)) throw new Error('احفظ الملف من Excel بصيغة ‎.xlsx ثم أعد المحاولة');
    return toQuestions(/\.xlsx$/i.test(f.name) ? await xlsxRows(await f.arrayBuffer()) : textRows(await f.text()));
  }
  return { file, text: t => toQuestions(textRows(t)) };
})();
