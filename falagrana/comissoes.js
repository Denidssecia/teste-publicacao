/* FalaGrana — vendas e comissões.
   "Venda de 115 mil para a empresa X" anota a venda (não entra no saldo) e cria a comissão prevista
   para o dia em que ela é paga: o N-ésimo dia útil do mês seguinte, como cada pessoa configurar. */
window.FGComissoes = function (A) {
  'use strict';
  const { $, esc, brl, toast, dialogo, vibrar, falar, valorFalado } = A;
  const P = window.FGParser;
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const cfg = () => A.db().comissao;
  const vendas = () => A.db().vendas;
  const ddmm = (iso) => iso.slice(8) + '/' + iso.slice(5, 7);
  const pct = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
  const r2 = (v) => Math.round(v * 100) / 100;
  const RE_VENDA = /\b(vendi|vendemos|venda|vendas|faturei|faturamos|faturamento)\b/;
  const RE_QUANTO = /\b(quanto|qual|total)\b/;

  // ---------- dia do pagamento ----------
  function pascoa(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
  }
  // feriados nacionais (fixos e Sexta-feira Santa); feriado municipal ou estadual não entra
  function feriado(d) {
    const md = P.iso(d).slice(5);
    if (['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].includes(md)) return true;
    const s = pascoa(d.getFullYear()); s.setDate(s.getDate() - 2);
    return P.iso(s) === P.iso(d);
  }
  // mês de faturamento: com fechamento no dia 25, a venda do dia 26 em diante já conta para o mês seguinte
  function mesFat(dataVenda) {
    const [y, m, d] = dataVenda.split('-').map(Number), f = cfg().fecha;
    return P.iso(new Date(y, m - 1 + (f && d > f ? 1 : 0), 1)).slice(0, 7);
  }
  function periodo(mes) { // texto "26/11 a 25/12" do mês de faturamento
    const f = cfg().fecha, [y, m] = mes.split('-').map(Number);
    if (!f) return '';
    const ini = new Date(y, m - 2, f + 1), fim = new Date(y, m - 1, Math.min(f, new Date(y, m, 0).getDate()));
    return ddmm(P.iso(ini)) + ' a ' + ddmm(P.iso(fim));
  }
  function diaPagamento(dataVenda) {
    const c = cfg(), [y, m] = mesFat(dataVenda).split('-').map(Number), d = new Date(y, m, 1); // mês seguinte ao do faturamento
    for (let n = 0, i = 0; i < 45; i++, d.setDate(d.getDate() + 1)) {
      const w = d.getDay();
      if (w !== 0 && (w !== 6 || c.sabado) && !feriado(d) && ++n >= c.diaUtil) break;
    }
    return P.iso(d);
  }

  // ---------- entender a frase ----------
  function preparar(texto) {
    const f = P.juntarData(P.extensoParaDigitos(String(texto || '').replace(/[!?]/g, ' ').replace(/\s+/g, ' ').trim()));
    const m = f.replace(/(\d+(?:[.,]\d+)?)\s*mil\b(?:\s*e\s*(\d{1,3})\b)?/gi, (m, x, y) => String(Math.round(parseFloat(x.replace(',', '.')) * 1000) + (y ? +y : 0)));
    // centavos ficam colados no valor: "897 reais e 12 centavos" é uma venda de 897,12, não duas
    return P.juntarCentavos(m).replace(/(\d{1,3}(?:\.\d{3})+|\d+) e (\d{2})(?=\s*(?:reais|real|para|pra|pro|no dia|em \d|hoje|ontem|anteontem)\b|\s*[,;.]?\s*$)/gi, '$1,$2');
  }
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // regra pela palavra dita; sem palavra, vale a primeira (Produtos)
  function regraDe(t) {
    let best = null;
    cfg().regras.forEach((r) => [r.nome].concat(r.palavras).forEach((w) => {
      const k = P.norm(w).trim();
      const m = k && new RegExp('\\b' + escRe(k) + '\\b').exec(t);
      if (m && (!best || m.index < best.i)) best = { r, i: m.index };
    }));
    return best ? best.r : cfg().regras[0];
  }
  function cliente(f) {
    const tipos = cfg().regras.flatMap((r) => [r.nome].concat(r.palavras)).filter(Boolean).map(escRe).join('|');
    const fim = '(?=\\s+(?:no valor|valor|de\\s+r?\\$?\\s*\\d|r\\$|\\d|hoje|ontem|anteontem|na data|dia\\s+\\d|em\\s+\\d|sendo|com\\s+\\d|(?:de|em)\\s+(?:' + tipos + ')\\b)|[,;.]|$)';
    const m = new RegExp('\\b(?:para|pra|pro|ao)\\s+(?:a\\s+|o\\s+)?(?:empresa\\s+|cliente\\s+|firma\\s+)?(.+?)' + fim, 'i').exec(f)
      || new RegExp('\\b(?:empresa|cliente)\\s+(.+?)' + fim, 'i').exec(f);
    if (!m) return '';
    return m[1].replace(/\s+(?:de|do|da|no|na|e)$/i, '').trim().replace(/(^|\s)(\p{L})/gu, (x, s, l) => s + l.toUpperCase()).slice(0, 60);
  }
  // "80 mil de pneu e 35 mil de recapagem" vira dois itens; o tipo é procurado no trecho de cada valor
  function itens(f) {
    const out = [];
    let temp = '';
    P.norm(f).split(/\s+(?:e|mais)\s+|;|,(?!\d)/).filter(Boolean).forEach((p) => {
      temp = temp ? temp + ' e ' + p : p;
      const v = P.extrairValor(temp);
      if (v) { out.push({ valor: v, t: temp }); temp = ''; }
    });
    if (temp && out.length) out[out.length - 1].t += ' e ' + temp;
    return out.map((x) => ({ valor: x.valor, regra: regraDe(x.t) }));
  }

  // ---------- voz ----------
  function tratar(texto, origem) {
    const c = cfg(), f = preparar(texto), t = P.norm(f);
    if (c.ativo && RE_QUANTO.test(t)) {
      if (/\b(vendi|vendemos|vendas?|faturei|faturamos|faturamento)\b/.test(t)) return responderVendas(t), true;
      if (/\bcomiss/.test(t) && /\b(receber|vou|prevista|previsto|previstas|tenho|falta)\b/.test(t)) return responderComissao(), true;
      return false;
    }
    if (!RE_VENDA.test(t) || RE_QUANTO.test(t)) return false;
    const its = itens(f);
    if (!its.length) { if (!c.ativo) return false; A.estadoVoz('Faltou o valor'); A.falaVoz('Não entendi o valor da venda. Fale de novo com o valor.', true); falar('Não entendi o valor da venda.'); return true; }
    const venda = { data: P.extrairData(t, new Date()), cliente: cliente(f), itens: its };
    if (c.ativo) { registrar(venda, origem, texto); return true; }
    if (c.perguntado) return false;
    A.fecharCamada();
    setTimeout(async () => {
      c.perguntado = true;
      const ok = await dialogo({ t: 'Prever a comissão desta venda?', p: 'O FalaGrana anota a venda sem somar no seu saldo e cria a comissão prevista para o dia do pagamento. Os percentuais ficam em Ajustes.', sim: 'Ligar', nao: 'Agora não' });
      if (ok) { c.ativo = true; registrar(venda, origem, texto); } else { A.salvar(); A.processar(texto, origem); }
    }, 150);
    return true;
  }

  // conta única da comissão: a ficha, o aviso, a voz e o que fica gravado usam sempre este resultado
  function calcular(v) {
    const its = v.itens.map((i) => ({ regra: i.regra, nome: i.nome, pct: i.pct, valor: r2(i.valor) }));
    return { itens: its, total: r2(its.reduce((a, i) => a + i.valor, 0)), com: r2(its.reduce((a, i) => a + (i.valor * i.pct) / 100, 0)), paga: diaPagamento(v.data) };
  }
  const descricao = (v, its) => 'Comissão' + (v.cliente ? ' · ' + v.cliente : '') + ' (' + its.map((i) => pct(i.pct) + ' de ' + brl(i.valor)).join(' + ') + ')';
  function gravar(v, origem, fala) {
    const x = calcular(v), venda = { id: A.uid(), data: v.data, cliente: v.cliente, itens: x.itens };
    if (x.com > 0) {
      const [l] = A.criar({ tipo: 'receita', categoria: 'comissao', valor: x.com, data: x.paga, descricao: descricao(v, x.itens), origem, fala });
      l.venda = venda.id; venda.comissao = l.id;
    }
    vendas().push(venda); A.salvar(); A.render(); vibrar([10, 40, 18]);
    toast(`<b>Venda de ${brl(x.total)} anotada</b>${v.cliente ? esc(v.cliente) + ' · ' : ''}comissão ${brl(x.com)} em ${ddmm(x.paga)}`, [{ label: 'Corrigir', fn: () => abrirVenda(venda) }, { label: 'Desfazer', fn: () => apagar(venda.id, 'Venda desfeita') }], 9000);
    if (origem === 'voz' || origem === 'texto') falar(`Venda de ${valorFalado(x.total)} anotada${v.cliente ? ' para ' + v.cliente : ''}. Comissão de ${valorFalado(x.com)}, prevista para ${+x.paga.slice(8)} de ${MES[+x.paga.slice(5, 7) - 1]}.`);
  }
  function registrar(v, origem, fala) {
    const venda = { data: v.data, cliente: v.cliente, itens: v.itens.map((i) => ({ regra: i.regra.id, nome: i.regra.nome, pct: i.regra.pct, valor: i.valor })) };
    A.fecharCamada();
    setTimeout(() => { if (A.db().cfg.revisar) abrirVenda(venda, { origem, fala }); else gravar(venda, origem, fala); }, 200);
  }

  // ---------- ficha da venda: digitar, conferir a que foi falada ou corrigir a que já existe ----------
  let fv = null;
  function abrirVenda(v, o = {}) {
    const id = v && v.id;
    fv = { id, origem: o.origem || 'manual', fala: o.fala || '', linhas: cfg().regras.map((r) => ({ regra: r.id, nome: r.nome, pct: r.pct, valor: 0 })) };
    (v ? v.itens : []).forEach((i) => { const l = fv.linhas.find((x) => x.regra === i.regra); if (l) { l.valor = r2(l.valor + i.valor); l.pct = i.pct; } else fv.linhas.push(Object.assign({}, i)); });
    $('#fv-titulo').textContent = id ? 'Corrigir venda' : v ? 'Confira a venda' : 'Nova venda';
    $('#fv-fala').classList.toggle('hidden', !fv.fala); $('#fv-fala span').textContent = '"' + fv.fala + '"';
    $('#fv-cliente').value = v ? v.cliente || '' : ''; $('#fv-data').value = v ? v.data : A.hoje();
    $('#fv-linhas').innerHTML = fv.linhas.map((l, i) => `<div class="campo"><label for="fv-v${i}">${esc(l.nome)} · ${pct(l.pct)} (R$)</label><input type="text" id="fv-v${i}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${A.fmtInput(l.valor)}"></div>`).join('');
    $('#fv-excluir').classList.toggle('hidden', !id); $('#fv-erro').classList.add('hidden');
    contaVenda();
    A.abrirCamada(() => { $('#sheet-venda').classList.remove('on'); $('#scrim').classList.remove('on'); document.activeElement && document.activeElement.blur(); });
    $('#scrim').classList.add('on'); $('#sheet-venda').classList.add('on'); $('#sheet-venda').scrollTop = 0;
  }
  function lerVenda() {
    const its = fv.linhas.map((l, i) => Object.assign({}, l, { valor: A.parseValor($('#fv-v' + i).value) || 0 })).filter((l) => l.valor > 0);
    return { data: $('#fv-data').value || A.hoje(), cliente: $('#fv-cliente').value.trim().slice(0, 60), itens: its };
  }
  function contaVenda() {
    const x = calcular(lerVenda());
    $('#fv-conta').innerHTML = x.total ? `Venda de <b>${brl(x.total)}</b><br>Comissão de <b>${brl(x.com)}</b>, prevista para ${ddmm(x.paga)}` : 'Coloque o valor vendido para ver a comissão.';
  }
  $('#sheet-venda').addEventListener('input', contaVenda);
  $('#fv-salvar').addEventListener('click', () => {
    const v = lerVenda(), id = fv.id, o = fv;
    if (!v.itens.length) { $('#fv-erro').classList.remove('hidden'); $('#fv-v0').focus(); return; }
    A.fecharCamada();
    if (!id) return gravar(v, o.origem, o.fala || undefined);
    const antiga = vendas().find((x) => x.id === id); if (!antiga) return;
    const x = calcular(v), l = A.db().lancamentos.find((k) => k.id === antiga.comissao);
    Object.assign(antiga, { data: v.data, cliente: v.cliente, itens: x.itens });
    if (l) Object.assign(l, { valor: x.com, data: x.paga, descricao: descricao(v, x.itens), atualizadoEm: Date.now() });
    A.salvar(); A.render(); vibrar();
    toast(`<b>Venda corrigida: ${brl(x.total)}</b>comissão de ${brl(x.com)} em ${ddmm(x.paga)}`, [], 5000);
  });
  $('#fv-excluir').addEventListener('click', () => { const id = fv.id; A.fecharCamada(); apagar(id, 'Venda excluída'); });

  function apagar(id, msg) {
    const db = A.db(), v = db.vendas.find((x) => x.id === id);
    if (!v) return;
    const l = db.lancamentos.find((x) => x.id === v.comissao);
    db.vendas = db.vendas.filter((x) => x.id !== id);
    if (l) db.lancamentos = db.lancamentos.filter((x) => x.id !== l.id);
    A.salvar(); A.render();
    toast(`<b>${msg}</b>`, [{ label: 'Desfazer', fn: () => { const d = A.db(); d.vendas.push(v); if (l) d.lancamentos.push(l); A.salvar(); A.render(); } }], 6000);
  }

  // ---------- consultas ----------
  function responderVendas(t) {
    const passado = /\bmes passado\b|\bultimo mes\b/.test(t), [y, m] = mesFat(A.hoje()).split('-').map(Number);
    const d = new Date(y, m - 1 - (passado ? 1 : 0), 1), mes = P.iso(d).slice(0, 7);
    const vs = vendas().filter((v) => mesFat(v.data) === mes);
    const total = r2(vs.reduce((a, v) => a + v.itens.reduce((b, i) => b + i.valor, 0), 0));
    const com = r2(vs.reduce((a, v) => a + v.itens.reduce((b, i) => b + (i.valor * i.pct) / 100, 0), 0));
    const nome = (passado ? 'em ' : 'no mês de ') + MES[d.getMonth()];
    A.mostrarResposta('Vendas · ' + nome, total, vs.length ? `${vs.length} venda${vs.length > 1 ? 's' : ''} · comissão ${brl(com)}` : 'Nenhuma venda anotada',
      vs.length ? `Você vendeu ${valorFalado(total)} ${nome}. A comissão é de ${valorFalado(com)}.` : `Não há vendas anotadas ${nome}.`);
  }
  function responderComissao() {
    const h = A.hoje(), ls = A.db().lancamentos.filter((l) => l.venda && l.data > h).sort((a, b) => a.data.localeCompare(b.data));
    const tudo = r2(ls.reduce((a, l) => a + l.valor, 0));
    if (!ls.length) return A.mostrarResposta('Comissões a receber', 0, 'Nenhuma comissão prevista', 'Não há comissão prevista.');
    const prox = ls[0].data, noDia = r2(ls.filter((l) => l.data === prox).reduce((a, l) => a + l.valor, 0));
    A.mostrarResposta('Comissões a receber', tudo, `Próximo pagamento ${ddmm(prox)}: ${brl(noDia)}`,
      `Você tem ${valorFalado(tudo)} de comissão a receber. No dia ${+prox.slice(8)} de ${MES[+prox.slice(5, 7) - 1]}, ${valorFalado(noDia)}.`);
  }

  // ---------- relatório ----------
  function pintarRelatorio(mes) {
    const vs = vendas().filter((v) => mesFat(v.data) === mes).sort((a, b) => b.data.localeCompare(a.data));
    $('#rel-vendas-per').textContent = periodo(mes);
    $('#rel-vendas-sec').classList.toggle('hidden', !cfg().ativo && !vs.length);
    // depois do fechamento, a venda de hoje já é do mês seguinte: avisa para ninguém achar que ela sumiu
    const prox = mesFat(A.hoje()), virou = mes === A.hoje().slice(0, 7) && prox > mes ? `<div class="nota vd-virou">As vendas de hoje já contam para <b>${MES[+prox.slice(5) - 1]}</b> (${periodo(prox)}). Toque na seta ao lado do mês para ver.</div>` : '';
    if (!vs.length) { $('#rel-vendas').innerHTML = virou + '<div class="vazio" style="padding:20px">Nenhuma venda anotada neste período.<br>Fale: "venda de 50 mil para a empresa X".</div>'; return; }
    const por = {};
    vs.forEach((v) => v.itens.forEach((i) => { const k = i.nome + '|' + i.pct; por[k] = por[k] || { nome: i.nome, pct: i.pct, v: 0 }; por[k].v += i.valor; }));
    const total = Object.values(por).reduce((a, x) => a + x.v, 0), com = Object.values(por).reduce((a, x) => a + (x.v * x.pct) / 100, 0);
    const linha = (ico, nome, sub, v, s, attr = '') => `<div class="pg-row"${attr}><div class="cat-ico" style="background:var(--surface-2)">${ico}</div><div class="nome">${nome}<div class="vd-sub">${sub}</div></div><div class="dir" style="text-align:right"><div class="tnum valor-sens" style="font-weight:700">${v}</div><div class="tnum vd-sub">${s}</div></div></div>`;
    $('#rel-vendas').innerHTML = virou +
      linha('📈', '<b>Faturamento</b>', `${vs.length} venda${vs.length > 1 ? 's' : ''}`, brl(total), 'comissão ' + brl(r2(com))) +
      Object.values(por).map((x) => linha('🏷️', esc(x.nome), pct(x.pct), brl(x.v), brl(r2((x.v * x.pct) / 100)))).join('') +
      vs.map((v) => {
        const l = A.db().lancamentos.find((x) => x.id === v.comissao);
        return linha('🤝', esc(v.cliente || 'Venda'), ddmm(v.data), brl(v.itens.reduce((a, i) => a + i.valor, 0)), l ? 'comissão ' + ddmm(l.data) : 'sem comissão', ` data-venda="${esc(v.id)}" role="button" tabindex="0"`);
      }).join('');
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-venda]'), v = b && vendas().find((x) => x.id === b.dataset.venda);
    if (v) { vibrar(); abrirVenda(v); }
  });

  // ---------- ajustes ----------
  // regra mudou: as comissões que ainda não caíram passam para a data nova
  // aceita "26 a 25", "do dia 26 ao dia 25" ou só o último dia, "25"; 0 é o mês do calendário e -1 não deu para entender
  function lerFechamento(t) {
    const n = (t.match(/\d+/g) || []).map(Number);
    if (!n.length) return t.trim() ? -1 : 0;
    const [ini, fim] = n.length === 1 ? [n[0] + 1, n[0]] : n;
    if (n.length > 2) return -1;
    if (fim >= 30 && fim <= 31 && (n.length === 1 || ini === 1)) return 0;
    return ini === fim + 1 && fim >= 1 && fim <= 28 ? fim : -1;
  }
  function recalcular() {
    const h = A.hoje(), db = A.db();
    let n = 0;
    db.vendas.forEach((v) => {
      const l = db.lancamentos.find((x) => x.id === v.comissao);
      if (!l || l.data <= h) return;
      const nova = diaPagamento(v.data);
      if (nova !== l.data) { l.data = nova; l.atualizadoEm = Date.now(); n++; }
    });
    A.salvar(); pintarAjustes(); A.render();
    if (n) toast(`<b>${n} ${n > 1 ? 'comissões remarcadas' : 'comissão remarcada'}</b>As previstas seguem a regra nova.`, [], 5000);
    return n;
  }
  function pintarAjustes() {
    const c = cfg();
    $('#aj-comissoes').innerHTML =
      `<button class="aj" id="com-ativo"><div class="ico" style="background:#DCFCE7">📈</div><div class="meio"><div class="t1">Prever comissão das vendas</div><div class="t2">Fale: "venda de 115 mil para a empresa X"</div></div><div class="switch ${c.ativo ? 'on' : ''}"></div></button>` +
      c.regras.map((r) => `<button class="aj" data-regra="${esc(r.id)}"><div class="ico" style="background:var(--surface-2)">🏷️</div><div class="meio"><div class="t1">${esc(r.nome)} · ${pct(r.pct)}</div><div class="t2">${r.palavras.slice(0, 5).map(esc).join(', ')}${r.palavras.length > 5 ? '…' : ''}</div></div><svg class="chev" width="18" height="18"><use href="#i-right"/></svg></button>`).join('') +
      `<button class="aj" id="com-fecha"><div class="ico" style="background:#EDE9FE">🗂️</div><div class="meio"><div class="t1">${c.fecha ? `Mês de vendas: do dia ${c.fecha + 1} ao dia ${c.fecha}` : 'Mês de vendas: do dia 1º ao último dia'}</div><div class="t2">${c.fecha ? `Vendas do dia ${c.fecha + 1} em diante contam para o mês seguinte` : 'Toque para mudar o dia de fechamento'}</div></div><svg class="chev" width="18" height="18"><use href="#i-right"/></svg></button>` +
      `<button class="aj" id="com-dia"><div class="ico" style="background:#E0F2FE">📅</div><div class="meio"><div class="t1">Pagamento no ${c.diaUtil}º dia útil</div><div class="t2">Do mês seguinte ao fechamento · feriados nacionais não contam</div></div><svg class="chev" width="18" height="18"><use href="#i-right"/></svg></button>` +
      `<button class="aj" id="com-sab"><div class="ico" style="background:#FEF3C7">🗓️</div><div class="meio"><div class="t1">Sábado conta como dia útil</div></div><div class="switch ${c.sabado ? 'on' : ''}"></div></button>`;
  }
  async function editarRegra(r) {
    const c = cfg(), nova = !r;
    const nome = await dialogo({ t: nova ? 'Nova regra de comissão' : 'Nome da regra', p: nova ? 'Ex.: Serviços, Peças, Frete.' : (c.regras.length > 1 ? 'Apague o nome para excluir esta regra.' : ''), input: r ? r.nome : '', sim: 'Próximo' });
    if (nome == null) return;
    if (!nome) {
      if (nova || c.regras.length < 2) return;
      if (await dialogo({ t: 'Excluir a regra ' + r.nome + '?', p: 'As vendas já anotadas não mudam.', sim: 'Excluir', perigo: true })) { c.regras = c.regras.filter((x) => x !== r); A.salvar(); pintarAjustes(); }
      return;
    }
    const pv = await dialogo({ t: 'Comissão de ' + nome, p: 'Percentual sobre o valor vendido. Ex.: 1 ou 2,5.', input: r ? String(r.pct).replace('.', ',') : '', sim: 'Próximo' });
    if (pv == null) return;
    const p = parseFloat(pv.replace(',', '.'));
    if (!(p > 0 && p <= 100)) { toast('<b>Percentual inválido</b>Use um número entre 0 e 100.', [], 3500, true); return; }
    const pal = await dialogo({ t: 'Palavras de ' + nome, p: 'O que você costuma falar para esse tipo de venda, separado por vírgula.', input: r ? r.palavras.join(', ') : '', sim: 'Salvar' });
    if (pal == null) return;
    const dados = { nome: nome.slice(0, 30), pct: Math.round(p * 100) / 100, palavras: pal.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean).slice(0, 60) };
    if (nova) c.regras.push(Object.assign({ id: 'r-' + A.uid() }, dados)); else Object.assign(r, dados);
    A.salvar(); pintarAjustes(); vibrar();
  }
  $('#aj-comissoes').addEventListener('click', async (e) => {
    const c = cfg(), b = e.target.closest('button');
    if (!b) return;
    vibrar();
    if (b.id === 'com-ativo') { c.ativo = !c.ativo; c.perguntado = true; A.salvar(); pintarAjustes(); return; }
    if (b.id === 'com-sab') { c.sabado = !c.sabado; recalcular(); return; }
    if (b.id === 'com-fecha') {
      const v = await dialogo({ t: 'Mês de vendas', p: 'De que dia a que dia? Ex.: 26 a 25. Deixe vazio para usar do dia 1º ao último dia do mês.', input: c.fecha ? `${c.fecha + 1} a ${c.fecha}` : '', sim: 'Salvar' });
      if (v == null) return;
      const n = lerFechamento(v);
      if (n < 0) { toast('<b>Não entendi o período</b>Ele precisa fechar um mês inteiro. Ex.: 26 a 25.', [], 5000, true); return; }
      c.fecha = n;
      if (!recalcular()) toast('<b>Mês de vendas salvo</b>' + (n ? `Do dia ${n + 1} ao dia ${n} do mês seguinte` : 'Do dia 1º ao último dia do mês'), [], 5000);
      return;
    }
    if (b.id === 'com-dia') {
      const v = await dialogo({ t: 'Dia útil do pagamento', p: 'Em qual dia útil do mês seguinte a comissão cai? As vendas já anotadas não mudam.', input: String(c.diaUtil), sim: 'Salvar' });
      const n = parseInt(v, 10);
      if (v != null && n >= 1 && n <= 22) { c.diaUtil = n; recalcular(); }
      return;
    }
    if (b.dataset.regra) editarRegra(c.regras.find((x) => x.id === b.dataset.regra));
  });
  $('#com-nova').addEventListener('click', (e) => { e.preventDefault(); editarRegra(null); });

  return { abrirVenda, tratar, pintarRelatorio, pintarAjustes, diaPagamento, itens, cliente, preparar };
};
