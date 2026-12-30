/* FalaGrana — contas a pagar e a receber, contas que se repetem e perguntas sobre o dinheiro.
   "aberto" = ainda não confirmado; só sai daqui quando a pessoa confirma. "pagoEm" = dia da confirmação. */
window.FGContas = function (A) {
  'use strict';
  const { $, esc, brl, toast, dialogo, vibrar, falar, valorFalado } = A;
  const P = window.FGParser;
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], NM = MES.map(P.norm);
  const lanc = () => A.db().lancamentos;
  const r2 = (v) => Math.round(v * 100) / 100, soma = (ls) => r2(ls.reduce((a, x) => a + x.valor, 0));
  const ddmm = (d) => d.slice(8) + '/' + d.slice(5, 7), falado = (d) => (+d.slice(8) === 1 ? 'primeiro' : +d.slice(8)) + ' de ' + MES[+d.slice(5, 7) - 1];
  const maisDias = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return P.iso(d); };
  const nomeDe = (l) => l.descricao || A.cat(l.categoria).nome;

  // ---------- o que está em aberto ----------
  // comissões do mesmo dia viram uma linha só, porque caem juntas
  function abertas(tipo) {
    const out = [], com = {};
    lanc().forEach((l) => {
      if (!l.aberto || l.tipo !== tipo) return;
      if (l.venda) { const g = com[l.data] = com[l.data] || { data: l.data, valor: 0, ls: [], emoji: '🏆', comissao: true }; g.ls.push(l); g.valor = r2(g.valor + l.valor); return; }
      out.push({ data: l.data, valor: l.valor, nome: nomeDe(l), ls: [l], emoji: A.cat(l.categoria).emoji, rep: !!l.repete });
    });
    Object.values(com).forEach((g) => { g.nome = g.ls.length > 1 ? `Comissão de ${g.ls.length} vendas` : nomeDe(g.ls[0]); out.push(g); });
    if (tipo === 'despesa') A.faturas().forEach((f) => out.push({ data: f.vence, valor: f.resta, nome: 'Fatura ' + f.nome, emoji: '💳', cartao: f.id, ls: [] }));
    return out.sort((a, b) => a.data.localeCompare(b.data));
  }
  function separar(tipo) {
    const h = A.hoje(), lim = maisDias(30), ls = abertas(tipo);
    return { venc: ls.filter((x) => x.data < h), perto: ls.filter((x) => x.data >= h && x.data <= lim), longe: ls.filter((x) => x.data > lim && !x.rep) }; // a que se repete só conta quando chega perto
  }
  function darBaixa(ls, quando, valor) {
    const antes = ls.map((l) => Object.assign({}, l)), dia = quando || A.hoje(), rec = ls[0].tipo === 'receita';
    ls.forEach((l) => { delete l.aberto; l.pagoEm = dia; if (valor && ls.length === 1) l.valor = valor; l.atualizadoEm = Date.now(); });
    A.salvar(); A.render(); vibrar([10, 40, 18]);
    const nome = ls.length > 1 ? 'Comissões' : nomeDe(ls[0]);
    toast(`<b>${rec ? 'Recebido' : 'Pago'}: ${brl(soma(ls))}</b>${esc(nome)}`, [{ label: 'Desfazer', fn: () => {
      antes.forEach((a) => { const l = lanc().find((x) => x.id === a.id); if (l) { delete l.pagoEm; Object.assign(l, a, { atualizadoEm: Date.now() }); } }); A.salvar(); A.render();
    } }], 7000);
    return nome;
  }

  // ---------- contas que se repetem: sempre 12 meses prontos ----------
  // o id sai do grupo e do mês, então dois celulares criam a mesma conta, e não duas
  function mesDoGrupo(l, k) {
    const [y, m] = k.split('-').map(Number);
    return Object.assign({}, l, { id: l.repete.grupo + '-' + k.replace('-', ''), data: k + '-' + String(Math.min(l.repete.dia, new Date(y, m, 0).getDate())).padStart(2, '0') });
  }
  const somaMes = (k, n) => { const [y, m] = k.split('-').map(Number); return P.iso(new Date(y, m - 1 + n, 1)).slice(0, 7); };
  function estender() {
    const ult = {}, ate = somaMes(A.hoje().slice(0, 7), 11);
    lanc().forEach((l) => { if (l.repete && (!ult[l.repete.grupo] || l.data > ult[l.repete.grupo].data)) ult[l.repete.grupo] = l; });
    let n = 0;
    Object.values(ult).forEach((l) => {
      if (l.repete.fim) return;
      for (let k = somaMes(l.data.slice(0, 7), 1); k <= ate; k = somaMes(k, 1)) { const x = mesDoGrupo(l, k); delete x.pagoEm; delete x.imp; if (!x.cartao && x.tipo !== 'transferencia') x.aberto = true; lanc().push(x); n++; }
    });
    return n;
  }

  // ---------- tela ----------
  let aba = 'despesa';
  function mini() {
    const s = separar('despesa'), v = s.venc.length, tot = soma(s.venc.concat(s.perto)), h = A.hoje(), px = s.perto[0];
    const t = v ? `${v} vencida${v > 1 ? 's' : ''}` : px ? (px.data === h ? 'vence hoje' : 'próxima ' + ddmm(px.data)) : 'nada em 30 dias';
    return `<button class="ct-mini ${v || (px && px.data === h) ? 'alerta' : ''}" data-contas="despesa"><i style="background:#E11D48"></i><span><b>Contas a pagar</b><small>${t}</small></span><strong class="tnum valor-sens">${brl(tot)}</strong></button>`;
  }
  function pintar() {
    const rec = aba === 'receita', s = separar(aba), h = A.hoje();
    const linha = (x) => `<div class="cta"><button class="cta-t" ${x.cartao ? `data-cartao="${x.cartao}"` : x.ls.length === 1 ? `data-cta-ver="${x.ls[0].id}"` : 'disabled'}><span class="cat-ico" style="background:var(--surface-2)">${esc(x.emoji)}</span><span class="cta-m"><b>${esc(x.nome)}</b><small class="${x.data < h ? 'ruim' : ''}">${x.data < h ? (rec ? 'era para ' : 'venceu ') : x.data === h ? 'hoje, ' : (rec ? 'previsto ' : 'vence ')}${ddmm(x.data)}${x.rep ? ' · todo mês' : ''}</small><span class="tnum valor-sens">${brl(x.valor)}</span></span></button>${x.cartao ? `<button class="btn sec" data-cartao="${x.cartao}">Ver</button>` : `<button class="btn pri" data-cta-ok="${x.ls.map((l) => l.id).join(',')}">${rec ? 'Recebi' : 'Paguei'}</button>`}</div>`;
    const bloco = (t, ls) => (ls.length ? `<div class="sec-titulo ct-h"><h2>${t}</h2><span class="tnum valor-sens">${brl(soma(ls))}</span></div><div class="card cta-l">${ls.map(linha).join('')}</div>` : '');
    $('#cta-aba').querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b.dataset.v === aba); b.setAttribute('aria-pressed', b.dataset.v === aba); });
    $('#cta-corpo').innerHTML = `<div class="card ct-fat"><div class="ct-info">${rec ? 'A receber' : 'A pagar'}: atrasado e próximos 30 dias</div><div class="ct-total tnum valor-sens">${brl(soma(s.venc.concat(s.perto)))}</div></div>`
      + (bloco(rec ? 'Atrasado' : 'Vencidas', s.venc) + bloco('Próximos 30 dias', s.perto) + bloco('Mais para frente', s.longe) || `<div class="vazio">${rec ? 'Nada a receber anotado.<br>Fale: "vou receber 3 mil de salário no dia 7 de janeiro".' : 'Nenhuma conta em aberto.<br>Fale: "vou pagar 350 de internet no dia 5 de janeiro".'}</div>`)
      + '<p class="cta-pe">A conta só sai daqui quando você confirma. Toque nela para corrigir ou excluir.</p>';
  }
  const aberta = () => $('#tela-contas').classList.contains('on');
  function abrir(tipo) {
    aba = tipo || 'despesa'; pintar();
    if (aberta()) return;
    const t = $('#tela-contas'); t.classList.add('on'); t.scrollTop = 0;
    A.abrirCamada(() => t.classList.remove('on'));
  }
  document.addEventListener('click', (e) => {
    const q = (s) => e.target.closest(s), c = q('[data-contas]'), ok = q('[data-cta-ok]'), ver = q('[data-cta-ver]');
    if (c) { vibrar(); if (q('#voz')) { A.fecharCamada(); setTimeout(() => abrir(c.dataset.contas), 250); } else abrir(c.dataset.contas); }
    if (ok) { const ids = ok.dataset.ctaOk.split(','); darBaixa(lanc().filter((l) => ids.includes(l.id))); }
    if (ver) { vibrar(); A.abrirSheet(lanc().find((l) => l.id === ver.dataset.ctaVer)); }
  });
  $('#cta-voltar').onclick = () => A.fecharCamada();
  $('#cta-nova').onclick = () => { vibrar(); A.abrirSheet({ tipo: aba, aberto: true }, { titulo: aba === 'receita' ? 'Novo valor a receber' : 'Nova conta a pagar' }); };
  $('#cta-aba').onclick = (e) => { const b = e.target.closest('button'); if (b) { aba = b.dataset.v; vibrar(); pintar(); } };

  // aviso ao abrir, no máximo uma vez por dia
  function avisar() {
    const h = A.hoje(), am = maisDias(1), ls = abertas('despesa').filter((x) => !x.cartao && x.data <= am);
    if (!ls.length || A.lerChave('falagrana:aviso-contas') === h) return false;
    A.guardar('falagrana:aviso-contas', h);
    const v = ls.filter((x) => x.data < h).length, n = ls.length;
    toast(`<b>${v ? `${v} conta${v > 1 ? 's' : ''} vencida${v > 1 ? 's' : ''}` : n > 1 ? `${n} contas vencem até amanhã` : esc(ls[0].nome) + (ls[0].data === h ? ' vence hoje' : ' vence amanhã')}</b>${brl(soma(v ? ls.filter((x) => x.data < h) : ls))}`, [{ label: 'Ver', fn: () => abrir('despesa') }], 10000);
    return true;
  }

  // ---------- período dito na frase ----------
  function periodo(t, futuro) {
    const h = A.hoje(), atual = h.slice(0, 7);
    const mes = (k) => ({ de: k + '-01', ate: k + '-31', nome: k === atual ? 'este mês' : 'em ' + MES[+k.slice(5) - 1] + (k.slice(0, 4) !== h.slice(0, 4) && Math.abs(k.slice(0, 4) - h.slice(0, 4)) > 1 ? ' de ' + k.slice(0, 4) : ''), mes: k });
    const dia = (d, nome) => ({ de: d, ate: d, nome: nome || 'em ' + ddmm(d), fala: nome || 'no dia ' + falado(d) });
    let m;
    if (/\bhoje\b/.test(t)) return dia(h, 'hoje');
    if (/\bamanha\b/.test(t)) return dia(maisDias(1), 'amanhã');
    if (/\b(ante)?ontem\b|\bdia \d|\b\d{1,2}\/\d/.test(t)) return dia(P.extrairData(futuro ? t + ' vou pagar' : t, new Date()));
    if ((m = /\bproximos (\d{1,3}) dias\b/.exec(t))) return { de: h, ate: maisDias(+m[1]), nome: `nos próximos ${m[1]} dias` };
    if (/\bsemana\b/.test(t)) return futuro ? { de: h, ate: maisDias(/\bque vem|proxima\b/.test(t) ? 14 : 7), nome: `nos próximos ${/\bque vem|proxima\b/.test(t) ? 14 : 7} dias` } : null;
    if (/\bmes que vem\b|\bproximo mes\b/.test(t)) return mes(somaMes(atual, 1));
    if (/\bmes passado\b|\bultimo mes\b/.test(t)) return mes(somaMes(atual, -1));
    const i = NM.findIndex((x) => new RegExp('\\b' + x + '\\b').test(t));
    if (i >= 0) {
      const a = /\b(20\d\d)\b/.exec(t), mm = String(i + 1).padStart(2, '0'), y = +h.slice(0, 4), k = y + '-' + mm;
      return mes(a ? a[1] + '-' + mm : futuro && k < atual ? (y + 1) + '-' + mm : !futuro && k > atual ? (y - 1) + '-' + mm : k);
    }
    if (/\bmes\b/.test(t)) return mes(atual);
    if (/\bano\b/.test(t)) return { de: h.slice(0, 4) + '-01-01', ate: h.slice(0, 4) + '-12-31', nome: 'este ano' };
    return null;
  }

  // ---------- respostas ----------
  const lista = (ls, n = 5) => ls.slice(0, n).map((x) => `<br>${ddmm(x.data)} · ${esc(x.nome)} · ${brl(x.valor)}`).join('') + (ls.length > n ? `<br>e mais ${ls.length - n}` : '');
  function responderContas(tipo, t) {
    const rec = tipo === 'receita', h = A.hoje(), so = /\b(vencid[ao]s?|atrasad[ao]s?)\b/.test(t), iv = periodo(t, true), com = /\bcomiss/.test(t);
    const ls0 = abertas(tipo).filter((x) => !com || x.comissao || /comiss/.test(P.norm(x.nome))), lim = maisDias(30);
    const ls = ls0.filter((x) => (so ? x.data < h : iv ? x.data >= iv.de && x.data <= iv.ate : com || x.data <= lim));
    const nome = so ? (rec ? 'atrasado' : 'contas vencidas') : iv ? iv.nome : com ? 'total' : 'até ' + ddmm(lim), nf = iv ? iv.fala || iv.nome : com ? '' : 'até o dia ' + falado(lim), oque = com ? 'comissão a receber' : rec ? 'a receber' : 'a pagar', tot = soma(ls);
    const venc = ls.filter((x) => x.data < h), depois = so || iv || com ? 0 : soma(ls0.filter((x) => x.data > lim && !x.rep)), antes = iv && !so ? soma(ls0.filter((x) => x.data < h && x.data < iv.de)) : 0;
    const extra = (venc.length && !so ? `<br><b>${brl(soma(venc))} já ${rec ? 'atrasado' : 'vencido'}</b>` : '') + (antes ? `<br><b>Mais ${brl(antes)} ${rec ? 'atrasado' : 'vencido'} de antes</b>` : '') + (depois ? `<br>Mais para frente: ${brl(depois)}` : '');
    const ver = `<br><button class="btn sec cta-abre" data-contas="${tipo}">Ver ${rec ? 'o que falta receber' : 'contas a pagar'}</button>`;
    const fala = !ls.length ? `${com ? 'Não há' : 'Não há nada'} ${oque} ${so ? 'atrasado' : nf}`.trim() + '.' : `Você tem ${valorFalado(tot)} ${so ? (rec ? 'atrasados para receber' : 'em contas vencidas') : ((com ? 'de ' : '') + oque + ' ' + nf).trim()}.${ls.length <= 3 ? ' ' + ls.map((x) => `${x.nome.split(' (')[0]}, ${valorFalado(x.valor)}, dia ${falado(x.data)}`).join('. ') + '.' : ` São ${ls.length} contas. A primeira é ${ls[0].nome.split(' (')[0]}, dia ${falado(ls[0].data)}.`}${venc.length && !so ? ` Atenção: ${valorFalado(soma(venc))} já ${rec ? 'passaram do dia' : 'venceram'}.` : ''}`;
    A.mostrarResposta((com ? 'Comissão a receber' : rec ? 'A receber' : 'A pagar') + ' · ' + nome, tot, (ls.length ? `${ls.length} ${rec ? (ls.length > 1 ? 'valores' : 'valor') : ls.length > 1 ? 'contas' : 'conta'}` : 'Nada em aberto') + lista(ls) + extra + ver, fala + (antes ? ` Há mais ${valorFalado(antes)} ${rec ? 'atrasados' : 'vencidos'} de antes.` : '') + (depois ? ` Mais para frente, há ${valorFalado(depois)}.` : ''));
  }
  function responderSobra(t) {
    const iv = periodo(t, true) || periodo('mes'), ls = lanc().filter((l) => l.data >= iv.de && l.data <= iv.ate);
    const r = soma(ls.filter((l) => l.tipo === 'receita')), d = soma(ls.filter((l) => l.tipo === 'despesa')), s = r2(r - d);
    A.mostrarResposta('Previsão · ' + iv.nome, s, `Entra ${brl(r)} · Sai ${brl(d)}<br>Conta o que já está anotado, pago ou não`, `Pelo que está anotado, ${iv.nome} ${s < 0 ? 'faltam' : 'sobram'} ${valorFalado(Math.abs(s))}. Entram ${valorFalado(r)} e saem ${valorFalado(d)}.`);
  }
  function responderOnde(t) {
    const iv = periodo(t) || periodo('mes'), cats = A.porCategoria(lanc().filter((l) => !l.aberto && l.data >= iv.de && l.data <= iv.ate), 'despesa'), tot = r2(cats.reduce((a, c) => a + c.v, 0));
    if (!cats.length) return A.mostrarResposta('Para onde foi o dinheiro · ' + iv.nome, 0, 'Nenhum gasto pago no período', `Não há gastos pagos ${iv.nome}.`);
    const pc = (v) => Math.round((v / tot) * 100) + '%';
    A.mostrarResposta('Para onde foi o dinheiro · ' + iv.nome, tot, 'Total gasto' + cats.slice(0, 5).map((c) => `<br>${esc(c.c.emoji)} ${esc(c.c.nome)} · ${brl(c.v)} · ${pc(c.v)}`).join(''),
      `Você gastou ${valorFalado(tot)} ${iv.nome}. ` + cats.slice(0, 3).map((c, i) => `${i ? '' : 'O maior gasto foi '}${c.c.nome}, ${valorFalado(r2(c.v))}`).join('. ') + '.');
  }
  // compara até o mesmo dia do mês, senão o mês pela metade sempre parece melhor
  function responderComparar() {
    const h = A.hoje(), a = h.slice(0, 7), b = somaMes(a, -1), g = (k) => soma(lanc().filter((l) => l.tipo === 'despesa' && !l.aberto && l.data >= k + '-01' && l.data <= k + h.slice(7)));
    const x = g(a), y = g(b), dif = r2(Math.abs(x - y)), nb = MES[+b.slice(5) - 1];
    A.mostrarResposta(`Gastos até o dia ${+h.slice(8)}`, x, `Em ${nb}, até o mesmo dia: ${brl(y)}<br>${x === y ? 'Igual' : `${brl(dif)} ${x > y ? 'a mais' : 'a menos'}`}`,
      `Você gastou ${valorFalado(x)} este mês. Em ${nb}, até o mesmo dia, foram ${valorFalado(y)}. ${x === y ? 'Está igual.' : `São ${valorFalado(dif)} ${x > y ? 'a mais' : 'a menos'}.`}`);
  }

  // ---------- reconhecer a conta pelo nome ----------
  const COMUNS = new Set(['conta', 'contas', 'pagamento', 'pagar', 'parcela', 'divida', 'para', 'com', 'dos', 'das', 'mes', 'dia', 'boleto', 'pix', 'valor', 'reais', 'receber', 'cliente']);
  const pesa = (l, t) => P.norm(l.descricao).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !COMUNS.has(w) && !/^\d+$/.test(w) && new RegExp('\\b' + w + '\\b').test(t)).length;
  const melhor = (ls, t) => ls.map((l) => ({ l, n: pesa(l, t) })).filter((x) => x.n).sort((a, b) => b.n - a.n || a.l.data.localeCompare(b.l.data)).map((x) => x.l)[0];
  // "paguei a internet" confirma a conta que estava em aberto; devolve false quando não há conta com esse nome
  function baixaFalada(t, texto, origem) {
    const m = /^(?:(?:eu|ja|hoje|ontem|acabei de|a gente) )*(paguei|pagamos|quitei|quitamos|dei baixa|recebi|recebemos|caiu|entrou)\b/.exec(t);
    if (!m || /\bnao\b|\bfatura\b|\d\s*(?:x|vezes|parcelas)\b|\d.*\s(?:e|mais)\s.*\d.*\s/.test(t.replace(/\d+ e \d{2}\b/, '1'))) return false;
    const tipo = /^(receb|caiu|entrou)/.test(m[1]) ? 'receita' : 'despesa', lim = maisDias(35), ls = lanc().filter((l) => l.aberto && l.tipo === tipo && (!l.repete || l.data <= lim)), v = P.extrairValor(t);
    let alvo = [];
    if (tipo === 'receita' && /\bcomiss/.test(t)) { const c = ls.filter((l) => l.venda).sort((a, b) => a.data.localeCompare(b.data)); alvo = c.filter((l) => l.data === c[0].data); }
    if (!alvo.length) { const l = melhor(ls.filter((x) => !x.venda), t); if (l) alvo = [l]; }
    if (!alvo.length) return false;
    const tot = soma(alvo), rec = tipo === 'receita', quando = P.extrairData(t, new Date()), dia = quando <= A.hoje() ? quando : A.hoje();
    const fim = (val) => { const n = darBaixa(alvo, dia, val); falar(`${n}: ${valorFalado(val || tot)}, ${rec ? 'recebido' : 'pago'}.`); };
    A.fecharCamada();
    setTimeout(async () => {
      if (!v || Math.abs(v - tot) < 0.01) return fim();
      falar(`${rec ? 'O previsto era' : 'A conta anotada é de'} ${valorFalado(tot)}. É a mesma?`);
      const n = alvo.length > 1 ? `Comissão de ${alvo.length} vendas` : nomeDe(alvo[0]);
      const sim = await dialogo({ t: 'É esta conta?', p: `${n}, ${brl(tot)}, ${ddmm(alvo[0].data)}. Você falou ${brl(v)}.${alvo.length > 1 ? ' Se confirmar, fica o valor previsto de cada venda.' : ''}`, sim: 'Sim, é esta', nao: 'É outra' });
      if (sim) fim(alvo.length > 1 ? 0 : v); else A.processar(texto, origem, true);
    }, 180);
    return true;
  }
  function responderPaga(t) {
    const todas = lanc().filter((l) => (l.aberto || l.pagoEm) && !l.venda), h = maisDias(35), ab = melhor(todas.filter((l) => l.aberto && (!l.repete || l.data <= h)), t), pg = melhor(todas.filter((l) => l.pagoEm).sort((a, b) => b.data.localeCompare(a.data)), t);
    if (!ab && !pg) return false;
    if (pg) { const u = todas.filter((l) => l.pagoEm && pesa(l, t)).sort((a, b) => b.pagoEm.localeCompare(a.pagoEm))[0]; if (!ab || ab.data > maisDias(20)) { A.mostrarResposta(nomeDe(u), u.valor, `Confirmado em ${ddmm(u.pagoEm)}`, `Sim. ${nomeDe(u)}, ${valorFalado(u.valor)}, confirmado no dia ${falado(u.pagoEm)}.`); return true; } }
    A.mostrarResposta(nomeDe(ab), ab.valor, `Ainda em aberto · ${ab.data < A.hoje() ? 'venceu' : 'vence'} ${ddmm(ab.data)}<br><button class="btn sec cta-abre" data-contas="${ab.tipo}">Ver contas</button>`, `Ainda não. ${nomeDe(ab)}, ${valorFalado(ab.valor)}, ${ab.data < A.hoje() ? 'venceu' : 'vence'} no dia ${falado(ab.data)}.`);
    return true;
  }

  // devolve true quando a frase era sobre contas e já foi resolvida
  function tratar(texto, origem) {
    const t = P.norm(P.juntarCentavos(P.extensoParaDigitos(String(texto)))).replace(/[!.;]+(?=\s|$)|,(?!\d)/g, ' ').replace(/\s+/g, ' ').trim(), interroga = /\?$/.test(t);
    if (/^(?:me )?ajud[ae]\b|^como (?:funciona|usa|usar)\b|^o que (?:eu |voce )?(?:posso|sabe|entende|da para)\b/.test(t)) { A.fecharCamada(); setTimeout(() => A.ajuda('perguntas'), 300); return true; }
    if (/\b(fatura|limite)\b/.test(t)) return false;
    const com = /\bcomiss/.test(t);
    if (/\b(vendi|vendemos|vendas?|faturei|faturamento|clientes?|comprou|compraram)\b/.test(t) && !com) return false;
    if (/\b(?:foi|foram|esta|ta) (?:pag[ao]s?|quitad[ao]s?)\b/.test(t) && !/\bnao\b/.test(t) && !P.extrairValor(t) && responderPaga(t)) return true;
    const pede = interroga || /^(?:e )?(?:quant[oa]s?|qual|quais|quando|o que|que contas?|para onde|pra onde|onde|como|com o que|em que|no que|mostr[ae]|list[ae]|ver|me (?:diz|fala|mostra)|gast\w+ (?:mais|menos)|compar\w*)\b/.test(t) || /\b(?:quanto|quais|o que|tem|tenho) (?:\w+ ){0,3}?(?:contas?|dividas?|algo|alguma coisa|falta)\b/.test(t) || /^(?:as |minhas )?(?:contas?|dividas?|boletos?) (?:a pagar|vencid|atrasad|em aberto|pendente)/.test(t);
    if (!pede || (P.extrairValor(t.replace(/\b(?:proximos \d+ dias|20\d\d)\b/g, ' ')) && !/^(?:quant|qual|quais|o que)/.test(t))) return !interroga && baixaFalada(t, texto, origem);
    if (/\b(?:vou|falta|tenho (?:a|para|pra|de)|ainda) (?:\w+ )?(?:receber|entrar)\b|\ba receber\b|\bnao (?:recebi|foi recebid[ao]|entrou|caiu)\b/.test(t) || (com && /\b(tenho|falta|previst[ao]s?|em aberto|receber)\b/.test(t))) return responderContas('receita', t), true;
    if (/\b(?:vai|vou|deve) (?:me )?(?:sobrar|faltar|ficar)\b|\b(?:sobra|previsao)\b/.test(t)) return responderSobra(t), true;
    if (/\bdevo\b|\bdividas?\b|\ba pagar\b|\b(?:falta|tenho (?:que|para|pra|de)|vou|preciso) pagar\b|\bvence(?:m|ndo|r)?\b|\bvencid[ao]s?\b|\batrasad[ao]s?\b|\bem aberto\b|\bpendentes?\b|\bnao (?:foi|foram|esta|estao|paguei|pagamos)\b.*|\bpor pagar\b/.test(t)) return responderContas('despesa', t), true;
    if (/\bgast(?:ei|ando|o)\b.*\b(?:mais|menos) (?:do )?que\b|\bcompar\w*\b/.test(t)) return responderComparar(), true;
    if (/\bonde\b.*\b(?:dinheiro|gast\w+|indo|foi)\b|\b(?:com o que|em que|no que|o que)\b.*\b(?:gast\w+|pes[ao]\w*)\b|\bgast\w+ mais\b|\bmais gast\w+\b|\bmaiores gastos\b/.test(t)) return responderOnde(t), true;
    return false;
  }

  return { tratar, mini, avisar, estender, mesDoGrupo, somaMes, periodo, darBaixa, pintar: () => { if (aberta()) pintar(); } };
};
