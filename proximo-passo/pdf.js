/* Folha de acompanhamento em PDF, para imprimir. Tudo é montado no aparelho: nada sai daqui e funciona sem internet. */
const PDF_F = {T:{w:[250,353,436,633,578,1012,838,236,368,370,630,530,252,360,236,523,644,470,580,550,622,520,590,526,580,590,234,252,560,560,560,570,1010,774,678,701,742,618,596,746,778,402,495,738,606,876,756,754,657,754,731,586,671,722,772,1058,776,730,594,342,522,342,544,560,500,557,620,518,620,530,400,614,607,308,317,623,342,872,607,560,620,620,466,448,356,608,564,802,574,582,476,308,233,308,688,0,708,0,338,0,478,708,0,0,500,0,0,432,980,0,0,0,0,250,250,478,478,200,540,784,500,636,0,432,876,0,0,0,250,354,518,644,570,730,220,464,500,870,337,712,486,0,870,500,320,530,470,450,500,608,626,234,500,530,560,716,658,688,718,570,774,774,774,774,774,774,1030,701,618,618,618,618,402,402,402,402,742,756,754,754,754,754,754,452,754,722,722,722,722,730,644,734,557,557,557,557,557,557,836,518,530,530,530,530,309,309,309,309,590,607,560,560,560,560,560,560,560,608,608,608,608,582,609,582],a:1125,d:-400,b:[-175,-314,1435,1048]},R:{w:[200,329,417,924,602,901,657,229,435,435,446,575,278,420,270,402,626,406,578,562,596,580,621,512,591,621,314,318,622,750,622,534,907,646,619,723,681,575,510,714,697,249,476,612,518,846,696,732,616,732,640,630,600,708,616,949,622,574,630,412,402,412,673,660,506,562,600,561,600,590,362,600,604,249,263,510,249,865,604,600,600,600,374,530,412,604,523,779,536,538,531,430,269,430,680,0,660,0,278,0,398,658,0,0,543,0,0,622,1118,0,0,0,0,242,242,398,398,670,540,780,552,903,0,622,1017,0,0,0,200,329,561,571,651,574,269,530,526,831,316,552,600,420,635,496,450,600,404,394,506,614,662,240,402,329,347,552,994,961,996,534,646,646,646,646,646,646,925,723,575,575,575,575,249,249,249,249,678,696,732,732,732,732,732,494,732,708,708,708,708,574,606,610,562,562,562,562,562,562,940,561,590,590,590,590,249,249,249,249,587,604,600,600,600,600,600,540,600,604,604,604,604,538,600,538],a:1066,d:-300,b:[-200,-255,1262,1066]},B:{w:[200,368,480,933,634,900,671,268,458,458,470,571,310,420,312,440,666,446,600,586,612,588,622,539,618,622,350,350,641,750,641,558,916,677,634,742,705,588,526,736,728,288,507,656,537,858,724,754,644,754,665,664,608,723,647,982,664,621,672,426,440,426,682,660,547,580,620,580,621,605,382,620,631,288,294,545,288,908,631,622,620,621,406,544,438,631,560,808,558,564,534,454,308,454,725,0,688,0,310,0,464,723,0,0,590,0,0,641,1112,0,0,0,0,294,294,464,464,712,540,780,584,924,0,641,1012,0,0,0,200,368,580,571,675,621,308,544,564,900,320,594,600,420,660,510,450,600,414,406,547,640,728,274,416,348,352,594,1046,1027,1036,558,677,677,677,677,677,677,942,742,588,588,588,588,288,288,288,288,708,724,754,754,754,754,754,510,754,723,723,723,723,621,636,640,580,580,580,580,580,580,935,580,605,605,605,605,288,288,288,288,598,631,622,622,622,622,622,540,622,631,631,631,631,564,620,564],a:1066,d:-300,b:[-200,-255,1262,1066]}};
const PDF_ARQ = { T: 'fontes/pdf-titulo.ttf', R: 'fontes/pdf-texto.ttf', B: 'fontes/pdf-forte.ttf' };
/* letras aceitas pelo PDF: o alfabeto latino completo. Emoji e outros símbolos saem do papel. */
const PDF_X = '\u20ac\0\u201a\0\u201e\u2026\0\0\u02c6\0\0\u2039\u0152\0\0\0\0\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\0\u203a\u0153\0\0\0';
const pdfTxt = s => [...String(s ?? '').normalize('NFC')].map(c => { const n = c.codePointAt(0); if (n === 9 || n === 0x202f) return ' '; if (n >= 32 && n < 127 || n > 159 && n < 256 && n !== 173) return c; const i = n ? PDF_X.indexOf(c) : -1; return i < 0 ? '' : String.fromCharCode(128 + i); }).join('');
const pdfLarg = (s, f, t) => { let n = 0; for (let i = 0; i < s.length; i++) n += PDF_F[f].w[s.charCodeAt(i) - 32] || 0; return n * t / 1000; };
function pdfQuebra(txt, f, t, larg) {
  const out = [];
  for (const par of String(txt ?? '').split(/\r?\n/)) {
    let l = '';
    for (let p of pdfTxt(par).split(/ +/)) {
      if (!p) continue;
      if (l && pdfLarg(l + ' ' + p, f, t) <= larg) { l += ' ' + p; continue; }
      if (l) out.push(l);
      while (pdfLarg(p, f, t) > larg) { let n = p.length - 1; while (n > 1 && pdfLarg(p.slice(0, n), f, t) > larg) n--; out.push(p.slice(0, n)); p = p.slice(n); }
      l = p;
    }
    if (l) out.push(l);
  }
  return out;
}
/* escritor mínimo de PDF: páginas A4, três letras embutidas, texto, linhas e quadros */
function novoPdf(fontes, titulo) {
  const pgs = []; let c;
  const n = v => +v.toFixed(2), y = v => n(842 - v), cor = h => [1, 3, 5].map(i => n(parseInt(h.slice(i, i + 2), 16) / 255)).join(' ');
  return {
    get pag() { return pgs.length; },
    pagina() { pgs.push(c = []); }, naPagina(i) { c = pgs[i]; },
    txt(x, yy, s, f = 'R', t = 10.5, h = '#0F1726') { if (s) c.push(`BT /${f} ${t} Tf ${cor(h)} rg ${n(x)} ${y(yy)} Td (${s.replace(/[\\()]/g, '\\$&')}) Tj ET`); },
    linha(x1, y1, x2, y2, h = '#8A94A6', e = .6) { c.push(`${cor(h)} RG ${e} w ${n(x1)} ${y(y1)} m ${n(x2)} ${y(y2)} l S`); },
    quadro(x, yy, l, a, h = '#5C6779', e = .8, fundo) { c.push(`${fundo ? cor(fundo) + ' rg ' : ''}${cor(h)} RG ${e} w ${n(x)} ${y(yy + a)} ${n(l)} ${n(a)} re ${fundo ? 'B' : 'S'}`); },
    bola(x, yy, r, h, fundo) { const k = r * .5523, Y = 842 - yy, p = (...v) => v.map(n).join(' '); c.push(`${cor(fundo)} rg ${cor(h)} RG 1.4 w ${p(x + r, Y)} m ${p(x + r, Y + k, x + k, Y + r, x, Y + r)} c ${p(x - k, Y + r, x - r, Y + k, x - r, Y)} c ${p(x - r, Y - k, x - k, Y - r, x, Y - r)} c ${p(x + k, Y - r, x + r, Y - k, x + r, Y)} c b`); },
    fecha() {
      const obs = [], ob = (...p) => obs.push(p), bin = s => Uint8Array.from(s, x => x.charCodeAt(0)), F = Object.keys(fontes), P0 = 3 + F.length * 3, hex = s => '<FEFF' + [...s].map(x => x.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>';
      ob('<</Type/Catalog/Pages 2 0 R/Lang(pt-BR)/ViewerPreferences<</DisplayDocTitle true>>>>');
      ob(`<</Type/Pages/Count ${pgs.length}/Kids[${pgs.map((_, i) => P0 + i * 2 + ' 0 R').join(' ')}]>>`);
      F.forEach((f, i) => { const o = 3 + i * 3, m = PDF_F[f], b = fontes[f], nome = 'PPASSO+' + PDF_ARQ[f].slice(7, -4);
        ob(`<</Type/Font/Subtype/TrueType/BaseFont/${nome}/Encoding/WinAnsiEncoding/FirstChar 32/LastChar 255/Widths[${m.w.join(' ')}]/FontDescriptor ${o + 1} 0 R>>`);
        ob(`<</Type/FontDescriptor/FontName/${nome}/Flags 32/FontBBox[${m.b.join(' ')}]/ItalicAngle 0/Ascent ${m.a}/Descent ${m.d}/CapHeight 700/StemV 80/FontFile2 ${o + 2} 0 R>>`);
        ob(`<</Length ${b.length}/Length1 ${b.length}>>\nstream\n`, b, '\nendstream'); });
      const rec = `/Resources<</Font<<${F.map((f, i) => `/${f} ${3 + i * 3} 0 R`).join('')}>>>>`;
      pgs.forEach((p, i) => { const s = p.join('\n'); ob(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]${rec}/Contents ${P0 + i * 2 + 1} 0 R>>`); ob(`<</Length ${s.length}>>\nstream\n${s}\nendstream`); });
      ob(`<</Title${hex(titulo)}/Producer${hex('Próximo Passo')}>>`);
      const partes = [], pos = []; let tam = 0; const poe = x => { const b = typeof x === 'string' ? bin(x) : x; partes.push(b); tam += b.length; };
      poe('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); obs.forEach((o, i) => { pos.push(tam); poe(`${i + 1} 0 obj\n`); o.forEach(poe); poe('\nendobj\n'); });
      const x = tam; poe(`xref\n0 ${obs.length + 1}\n0000000000 65535 f \n${pos.map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${obs.length + 1}/Root 1 0 R/Info ${obs.length} 0 R>>\nstartxref\n${x}\n%%EOF\n`);
      return new Blob(partes, { type: 'application/pdf' });
    }
  };
}
/* a folha: respostas, caminho e quadros para escrever à mão. Preto no branco, com o dourado só na linha A, B e C. */
/* parte 'respostas': o Ponto de Partida. parte 'plano': da mensagem de abertura aos quadros de acompanhamento */
async function folhaPdf(parte, m, p, cam, situacao) {
  const fontes = Object.fromEntries(await Promise.all(Object.entries(PDF_ARQ).map(async ([k, u]) => { const r = await fetch(u); if (!r.ok) throw new Error('faltou ' + u); return [k, new Uint8Array(await r.arrayBuffer())]; })));
  const X = 48, L = 499, FIM = 782, MUT = '#5C6779', nome = m.nome, d = novoPdf(fontes, (parte === 'plano' ? 'Planejamento de ' : 'Respostas de ') + nome); let y;
  const nova = () => { d.pagina(); y = 56; };
  /* um grupo não se parte entre páginas, a não ser que não caiba em uma inteira */
  const poe = g => { const h = g.reduce((s, o) => s + o[0], 0); if (y + h > FIM && y > 60 && h < 700) nova(); for (const [a, f] of g) { if (y + a > FIM) nova(); f?.(y); y += a; } };
  const esp = a => { y += a; };
  const par = (t, o = {}) => { const { f = 'R', s = 10.5, h, x = X, l = L - (x - X), e = s * 1.45 } = o; return pdfQuebra(t, f, s, l).map(v => [e, Y => d.txt(x, Y + s, v, f, s, h)]); };
  const pauta = (n, a = 23) => Array.from({ length: n }, () => [a, Y => d.linha(X, Y + a - 2, X + L, Y + a - 2, '#B4BCC9', .5)]);
  const secao = (t, sub) => { nova(); poe([[30, Y => d.txt(X, Y + 20, pdfTxt(t), 'T', 21)], ...(sub ? par(sub, { s: 9.5, h: MUT }) : []), [14]]); };
  const sub = t => [[8], [20, Y => { d.txt(X, Y + 12, pdfTxt(t), 'B', 12.5); d.linha(X, Y + 17, X + L, Y + 17, '#0F1726', .7); }], [6]];
  const caixa = (x, Y, ok) => { d.quadro(x, Y + 2.5, 9, 9, '#0F1726', .8); if (ok) { d.linha(x + 1.8, Y + 7.2, x + 3.9, Y + 9.6, '#0F1726', 1.6); d.linha(x + 3.9, Y + 9.6, x + 7.6, Y + 4.4, '#0F1726', 1.6); } };
  const opcoes = its => { const meia = L / 2 - 26, duas = its.every(([t]) => pdfLarg(pdfTxt(t), 'B', 10.5) < meia), out = [];
    if (duas) for (let i = 0; i < its.length; i += 2) out.push([17, Y => its.slice(i, i + 2).forEach(([t, ok], j) => { const x = X + 6 + j * L / 2; caixa(x, Y, ok); d.txt(x + 16, Y + 10.8, pdfTxt(t), ok ? 'B' : 'R', 10.5, ok ? undefined : MUT); })]);
    else for (const [t, ok] of its) pdfQuebra(t, ok ? 'B' : 'R', 10.5, L - 22).forEach((v, k) => out.push([k ? 15 : 17, Y => { if (!k) caixa(X + 6, Y, ok); d.txt(X + 22, Y + 10.8, v, ok ? 'B' : 'R', 10.5, ok ? undefined : MUT); }]));
    return out; };
  /* quadro com cabeçalho repetido em cada página */
  const tabela = (cols, linhas, alt) => { const ls = cols.map(c => c[1]), topo = () => { d.quadro(X, y, L, 20, '#0F1726', .7, '#E9ECF1'); let x = X; cols.forEach(([t, l]) => { d.txt(x + 5, y + 13.5, pdfTxt(t), 'B', 9); x += l; }); y += 20; };
    if (y + 20 + alt * 2 > FIM) nova(); topo();
    for (const r of linhas) { const q = ls.map((l, i) => pdfQuebra(r[i] || '', 'R', 9.5, l - 10)), a = Math.max(alt, Math.max(...q.map(v => v.length)) * 13 + 10); if (y + a > FIM) { nova(); topo(); } let x = X; ls.forEach((l, i) => { d.quadro(x, y, l, a, '#5C6779', .5); q[i].forEach((v, k) => d.txt(x + 5, y + 14 + k * 13, v, 'R', 9.5)); x += l; }); y += a; } };
  const reserva = h => { if (y + h > FIM) nova(); };
  const completa = (r, n) => [...r, ...Array.from({ length: Math.max(n - r.length, r.length ? 3 : 0) }, () => [])];

  /* capa curta */
  nova(); y = 48; poe([...par('Próximo Passo', { f: 'B', s: 10, h: MUT }), [6], ...par(nome, { f: 'T', s: 28, e: 34 }), ...par(`${parte === 'plano' ? 'Planejamento da mentoria' : 'Respostas do Ponto de Partida'}. Gerado em ${brA(hoje())}`, { s: 10.5, h: MUT }), [16]]);
  poe([[30, Y => { const xs = [X + 8, X + L / 2, X + L - 8]; d.linha(xs[0], Y + 10, xs[2], Y + 10, '#B08A3E', 1.6); ['A', 'B', 'C'].forEach((k, i) => { d.bola(xs[i], Y + 10, 9, '#B08A3E', '#FFFFFF'); d.txt(xs[i] - pdfLarg(k, 'B', 10) / 2, Y + 13.6, k, 'B', 10); }); }], [8]]);
  if (parte === 'respostas') {
  poe([...par('Ponto de Partida', { f: 'T', s: 21, e: 28 }), ...par(p?.concluido_em ? `Concluído em ${brA(p.concluido_em)}. Os quadros marcados são as escolhas de ${nomeDe(m)}.` : p ? 'Ainda em andamento. Estas são as respostas até agora.' : 'Ainda não começou. As perguntas estão aqui para você conduzir a conversa.', { s: 9.5, h: MUT }), [6]]);
  const r = p?.respostas || {}, au = p?.audios || {};
  const livre = k => [...(r[k] ? par(r[k], { x: X + 6 }) : []), ...(au[k] ? par(`Respondeu em áudio, ${seg(au[k].dur)}. Ouça no aplicativo.`, { f: 'B', s: 9.5, x: X + 6 }) : [])];
  const branco = p ? par(p.concluido_em ? 'Deixou em branco' : 'Ainda não respondeu', { s: 9.5, h: MUT, x: X + 6 }) : pauta(2);
  const perg = (n, t, corpo) => [...par(`${n}. ${t}`, { f: 'B', s: 11 }), [2], ...(corpo.length ? corpo : branco), [11]];
  window.PPQ.forEach((B, k) => {
    const qs = B.mapa ? [perg(numP(k, 0), 'Em cada área, isso hoje te dá força ou te trava?', p && !AREAS_M.some(a => r.mapa?.[a]) ? [] : AREAS_M.map(a => [17, Y => { d.txt(X + 6, Y + 10.8, pdfTxt(a), 'R', 10.5); [['força', 'Dá força', 170], ['trava', 'Trava', 270]].forEach(([v, t, x]) => { const ok = r.mapa?.[a] === v; caixa(X + x, Y, ok); d.txt(X + x + 16, Y + 10.8, pdfTxt(t), ok ? 'B' : 'R', 10.5, ok ? undefined : MUT); }); }])), perg(numP(k, 1), 'Se alguma área trava, o que está acontecendo?', livre('mapa_t'))]
      : B.items.map((it, i) => { const key = k + '_' + i, v = r[key] || [], t = it.open ? [] : livre(key + '_t'); return perg(numP(k, i), it.p.replace(' (opcional)', ''), it.open ? livre(key) : !p || v.length || t.length ? [...opcoes(it.o.map(o => [o, v.includes(o)])), ...t] : []); });
    poe([...sub(B.t), ...qs[0]]); qs.slice(1).forEach(poe); if (p) poe([...par('Minhas anotações', { s: 9, h: MUT }), ...pauta(2)]); esp(8);
  });

  } else {
  /* planejamento, na ordem em que o mentorado lê */
  const c = cam || {}, prazo = k => c[k]?.data ? brA(c[k].data) : '____ /____ /______', lista = its => (its?.length ? its : ['', '', '']).flatMap(t => t ? pdfQuebra(t, 'R', 10.5, L - 22).map((v, i) => [i ? 15 : 18, Y => { if (!i) caixa(X + 6, Y, 0); d.txt(X + 22, Y + 10.8, v); }]) : [[23, Y => { caixa(X + 6, Y + 6, 0); d.linha(X + 22, Y + 19, X + L, Y + 19, '#B4BCC9', .5); }]]);
  const campoP = (t, v, n = 2) => poe([...par(t, { f: 'B', s: 11 }), [2], ...(v ? par(v, { x: X + 6 }) : pauta(n)), [10]]);
  poe([...par('O caminho', { f: 'T', s: 21, e: 28 }), ...par(situacao, { s: 9.5, h: MUT }), [6]]);
  if (c.msg?.length) { const [a, ...z] = c.msg; poe([...sub('Mensagem de abertura'), ...par(a), [6]]); z.forEach(t => poe([...par(t), [6]])); esp(8); }
  const foco = c.v || m; campoP('De', foco.foco_de); campoP('Para', foco.foco_para);
  poe([...sub('A · Onde está hoje'), ...(c.A ? par(c.A) : pauta(3)), [8]]);
  for (const [k, t] of [['B', 'B · Primeiro marco'], ['C', 'C · Onde quer chegar']]) { poe([...sub(t), ...(c[k]?.t ? par(c[k].t, { f: 'B', s: 11 }) : pauta(1)), [4], ...par('Prazo: ' + prazo(k)), [6], ...par('O que marca a chegada', { s: 9.5, h: MUT }), ...lista(c[k]?.itens)]); esp(8); }
  if (c.etapas?.length) { poe([...sub('Etapas'), ...c.etapas.slice(0, 1).flatMap(e => [...par('1. ' + e[0], { f: 'B' }), ...par(e[1] || '', { x: X + 12 }), [5]])]); c.etapas.slice(1).forEach((e, i) => poe([...par(`${i + 2}. ${e[0]}`, { f: 'B' }), ...par(e[1] || '', { x: X + 12 }), [5]])); }
  if (c.comp?.length) poe([...sub('Competências em desenvolvimento'), ...lista(c.comp)]);
  if (c.ind?.length) { esp(8); poe([...sub('Indicadores'), ...lista(c.ind)]); }

  /* acompanhamento à mão */
  secao('Acompanhamento', 'O que já está no aplicativo vem preenchido. O resto é para escrever à mão.');
  poe([...sub('Encontros'), ...par('Um por semana, de 60 a 90 minutos, conforme a agenda dos dois.', { s: 9.5, h: MUT }), [6]]);
  tabela([['Nº', 30], ['Data', 66], ['O que tratamos', 215], ['O que combinamos', 188]], completa(T('encontros', m.id).filter(e => e.status !== 'cancelado').map(e => [String(e.numero), brA(e.quando), e.titulo, e.registro?.prox || '']), 6), 58);
  esp(14); reserva(142); poe(sub('Exercícios e desafios'));
  const sit = { enviada: 'Enviado', entregue: 'Entregue', avaliada: 'Feito', refazer: 'Refazer' };
  tabela([['Exercício', 190], ['Prazo', 66], ['Situação', 62], ['Retorno: como foi na prática', 181]], completa(T('atividades', m.id).map(a => [a.titulo, brA(a.prazo), sit[a.status] || '', '']), 8), 44);
  esp(14); reserva(190); poe([...sub('Indicadores ao longo do tempo'), ...par('Anote a data no alto de cada coluna e o número ou a situação na linha.', { s: 9.5, h: MUT }), [6]]);
  tabela([['Indicador', 199], ['Hoje', 60], ...Array.from({ length: 4 }, () => ['__ /__', 60])], completa((c.ind || []).map(t => [t]), 6), 32);
  esp(14); poe([...sub('Anotações'), ...pauta(4)]); while (y + 23 < FIM) poe(pauta(1));
  }
  for (let i = 0, n = d.pag; i < n; i++) { d.naPagina(i); d.txt(X, 812, pdfQuebra(`Mentoria de ${nome}. Uso pessoal do mentor${parte === 'plano' ? '' : ': contém respostas particulares'}.`, 'R', 8, L - 60)[0], 'R', 8, MUT); const t = pdfTxt(`${i + 1} de ${n}`); d.txt(X + L - pdfLarg(t, 'R', 8), 812, t, 'R', 8, MUT); }
  return d.fecha();
}
