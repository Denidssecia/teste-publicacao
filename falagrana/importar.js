/* FalaGrana — importa o extrato do banco (OFX ou CSV) e a fatura do cartão em CSV/OFX */
window.FGImportar = function (A) {
  'use strict';
  const { $, esc, brl, toast } = A;
  const P = window.FGParser;
  const BANCOS = { '077': 'Banco Inter', '0077': 'Banco Inter', '237': 'Bradesco', '0237': 'Bradesco', '341': 'Itaú', '0341': 'Itaú' };
  // nomes que aparecem no extrato e não estão nas palavras das categorias
  const EXTRA = [
    ['combustivel', /\b(auto ?posto|posto|shell|ipiranga|petrobras|br mania|raizen|ale combust)/],
    ['mercado', /\b(supermerc|mercado|assai|atacad|guanabara|prezunic|mundial|carrefour|extra hiper|hortifruti|zona sul)/],
    ['saude', /\b(drogaria|droga|raia|pacheco|venancio|farmac|unimed|amil|hapvida|laborat)/],
    ['alimentacao', /\b(ifood|restaur|lanchon|padaria|burger|mc ?donald|bobs|subway|pizzar|churrasc|bar e rest)/],
    ['transporte', /\b(uber|99 ?app|99pop|pedagio|sem parar|veloe|conectcar|estacion|riocard|supervia|metrorio)/],
    ['casa', /\b(light|enel|cedae|aguas do rio|naturgy|ceg|claro|vivo|tim celular|oi fibra|netflix|spotify|disney|globoplay|amazon prime|condominio|aluguel)/],
    ['veiculo', /\b(oficina|auto pecas|autopecas|borrachar|lava ?jato|detran|ipva)/],
    ['compras', /\b(mercado ?livre|mercadolivre|shopee|amazon|magalu|magazine|americanas|renner|riachuelo|c&a|centauro|aliexpress|shein)/],
    ['salario', /\b(salario|pagamento de salario|credito salario|folha)/],
  ];
  const TRANSF = /\b(pagamento (de )?fatura|pag(to)? fatura|fatura cartao|pagto cartao|pagamento cartao|aplicacao|resgate|poupanca|cdb|lci|lca|tesouro|investiment|mesma titularidade|entre contas|saque)/;
  const ESTORNO = /\b(pagamento|pagto|estorno|credito de|desconto|reembolso|ajuste)/;

  let atual = null; // { nome, banco, cartaoNoArquivo, linhas: [{data, valor, desc, fitid}] }, destino, itens
  const cats = () => A.db().categorias;

  // ---------- leitura do arquivo ----------
  function decodificar(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('windows-1252').decode(buf); }
  }
  const tag = (bloco, t) => { const m = new RegExp('<' + t + '>([^<\\r\\n]*)', 'i').exec(bloco); return m ? m[1].trim() : ''; };
  function lerOFX(txt) {
    const linhas = [];
    const re = /<STMTTRN>([\s\S]*?)(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi;
    let m;
    while ((m = re.exec(txt))) {
      const b = m[1], d = tag(b, 'DTPOSTED').slice(0, 8), v = parseFloat(tag(b, 'TRNAMT').replace(',', '.'));
      if (!/^\d{8}$/.test(d) || !Number.isFinite(v) || !v) continue;
      linhas.push({ data: d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8), valor: v, desc: tag(b, 'MEMO') || tag(b, 'NAME'), fitid: tag(b, 'FITID') });
    }
    const id = tag(txt, 'BANKID') || tag(txt, 'FID');
    return { linhas, banco: BANCOS[id] || tag(txt, 'ORG') || '', cartao: /<CCSTMTRS>|CREDITCARDMSGSRSV1/i.test(txt) };
  }
  function celulas(linha, sep) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < linha.length; i++) {
      const ch = linha[i];
      if (ch === '"') { if (q && linha[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (ch === sep && !q) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }
  function numero(s) {
    if (s == null) return NaN;
    let t = String(s).replace(/R\$|\s/g, ''), neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    if (/[dD]$/.test(t)) { neg = true; t = t.slice(0, -1); } else if (/[cC]$/.test(t)) t = t.slice(0, -1);
    if (t.startsWith('-')) { neg = !neg; t = t.slice(1); }
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    const v = parseFloat(t);
    return Number.isFinite(v) ? (neg ? -v : v) : NaN;
  }
  function dataBR(s) {
    let m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s || '');
    if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '');
    return m ? m[0] : '';
  }
  function lerCSV(txt) {
    const ls = txt.split(/\r?\n/).filter((l) => l.trim());
    const sep = (ls.slice(0, 15).join('').match(/;/g) || []).length >= (ls.slice(0, 15).join('').match(/,/g) || []).length / 2 ? ';' : ',';
    let h = -1, cab = [];
    for (let i = 0; i < Math.min(ls.length, 30); i++) {
      const c = celulas(ls[i], sep).map((x) => P.norm(x));
      if (c.some((x) => /^data/.test(x)) && c.some((x) => /valor|debito|credito/.test(x))) { h = i; cab = c; break; }
    }
    if (h < 0) return null;
    const ach = (re, nao) => cab.findIndex((x) => re.test(x) && !(nao && nao.test(x)));
    const iData = ach(/^data/), iValor = ach(/^valor|^vlr/, /saldo|dolar|us\$/), iCred = ach(/credito/), iDeb = ach(/debito/);
    const iDescs = cab.map((x, i) => (!/^data|valor|saldo/.test(x) && /descri|hist|lancamento|estabelec|titulo|favorecido/.test(x) ? i : -1)).filter((i) => i >= 0);
    const iParc = ach(/parcela/);
    const linhas = [];
    for (const l of ls.slice(h + 1, h + 2001)) {
      const c = celulas(l, sep), data = dataBR(c[iData]);
      let v = iValor >= 0 ? numero(c[iValor]) : (numero(c[iCred]) || 0) - Math.abs(numero(c[iDeb]) || 0);
      if (!data || !Number.isFinite(v) || !v) continue;
      let desc = [...new Set(iDescs.map((i) => c[i]).filter(Boolean))].join(' · ');
      if (iParc >= 0 && c[iParc] && /\d/.test(c[iParc])) desc += ' (' + c[iParc] + ')';
      linhas.push({ data, valor: v, desc, fitid: '' });
    }
    return { linhas, banco: '', cartao: iParc >= 0 };
  }

  // ---------- classificar ----------
  function classificar(l, destino, sinalGasto) {
    const t = P.norm(l.desc || '');
    const r = { data: l.data, valor: Math.round(Math.abs(l.valor) * 100) / 100, desc: (l.desc || '').replace(/\s+/g, ' ').slice(0, 120), marcado: true, nota: '' };
    if (destino) { // fatura do cartão
      if (Math.sign(l.valor) !== sinalGasto) { Object.assign(r, { tipo: 'transferencia', categoria: 'outros-t', pagamento: null, marcado: false, nota: ESTORNO.test(t) ? 'pagamento ou estorno' : 'crédito na fatura' }); return r; }
      r.tipo = 'despesa'; r.pagamento = 'credito'; r.cartao = destino;
    } else {
      r.tipo = l.valor < 0 ? 'despesa' : 'receita';
      r.pagamento = /\bpix\b/.test(t) ? 'pix' : /debito|compra (com )?cartao|cartao deb|elo deb|visa electron|maestro/.test(t) ? 'debito' : /boleto|titulo|convenio|pagamento de conta/.test(t) ? 'boleto' : /\b(ted|doc|transf)/.test(t) ? 'transferencia' : null;
      if (TRANSF.test(t)) { r.tipo = 'transferencia'; r.categoria = 'outros-t'; r.nota = 'não conta como gasto'; return r; }
    }
    const c = P.acharCategoria(t, cats(), r.tipo) || cats().find((x) => x.tipo === r.tipo && EXTRA.some(([id, re]) => id === x.id && re.test(t)));
    r.categoria = c ? c.id : r.tipo === 'receita' ? 'outros-r' : 'outros-d';
    return r;
  }
  const chave = (l) => (atual.banco || 'arq') + ':' + (l.fitid || l.data + '|' + l.valor + '|' + P.norm(l.desc || '').slice(0, 40));
  function montar() {
    const { linhas, destino } = atual;
    const pos = linhas.filter((l) => l.valor > 0).length, sinalGasto = pos >= linhas.length - pos ? 1 : -1; // na fatura, o sinal da maioria é gasto
    const lanc = A.db().lancamentos, usados = new Set();
    const dias = (a, b) => Math.abs(new Date(a + 'T12:00') - new Date(b + 'T12:00')) / 864e5;
    atual.itens = linhas.map((l) => {
      const r = classificar(l, destino, sinalGasto);
      r.imp = chave(l);
      if (lanc.some((x) => x.imp === r.imp)) { r.marcado = false; r.nota = 'já importado'; r.repetido = true; return r; }
      if (r.tipo !== 'transferencia') {
        const igual = lanc.find((x) => !x.imp && !usados.has(x.id) && x.tipo === r.tipo && Math.abs(x.valor - r.valor) < 0.01 && dias(x.data, r.data) <= 3);
        if (igual) { usados.add(igual.id); r.marcado = false; r.nota = 'parece o que você já lançou'; }
      }
      return r;
    }).sort((a, b) => b.data.localeCompare(a.data));
  }

  // ---------- tela ----------
  const ddmm = (iso) => iso.slice(8) + '/' + iso.slice(5, 7);
  function pintar() {
    const it = atual.itens, cs = A.db().cartoes, sel = it.filter((x) => x.marcado);
    const datas = it.map((x) => x.data).sort();
    $('#imp-info').innerHTML = `<b>${esc(atual.banco || atual.nome)}</b> · ${it.length} movimentaç${it.length === 1 ? 'ão' : 'ões'}${datas.length ? ` · ${ddmm(datas[0])} a ${ddmm(datas[datas.length - 1])}` : ''}`;
    $('#imp-destino').innerHTML = `<button data-imp-dest="" class="chip ${atual.destino ? '' : 'on'}">🏦 Conta do banco</button>` +
      cs.map((c) => `<button data-imp-dest="${c.id}" class="chip ${atual.destino === c.id ? 'on' : ''}">💳 ${esc(c.nome)}</button>`).join('');
    const rep = it.filter((x) => x.repetido).length, ja = it.filter((x) => !x.repetido && /lançou/.test(x.nota)).length;
    $('#imp-resumo').textContent = [`${sel.length} para importar`, ja && `${ja} parece${ja > 1 ? 'm' : ''} já lançado${ja > 1 ? 's' : ''} por você`, rep && `${rep} já importado${rep > 1 ? 's' : ''} antes`].filter(Boolean).join(' · ');
    $('#imp-lista').innerHTML = it.map((x, i) => {
      const c = A.cat(x.categoria), cor = x.tipo === 'receita' ? 'var(--green)' : x.tipo === 'transferencia' ? 'var(--text-2)' : 'var(--text)';
      return `<label class="imp-row ${x.marcado ? '' : 'off'}"><input type="checkbox" data-imp-i="${i}" ${x.marcado ? 'checked' : ''} ${x.repetido ? 'disabled' : ''}><span class="imp-emo">${c.emoji || '📦'}</span><span class="imp-meio"><b>${esc(x.desc || c.nome)}</b><small>${ddmm(x.data)} · ${esc(c.nome)}${x.nota ? ' · <i>' + esc(x.nota) + '</i>' : ''}</small></span><strong class="tnum" style="color:${cor}">${x.tipo === 'receita' ? '+' : ''}${brl(x.valor)}</strong></label>`;
    }).join('') || '<p class="imp-vazio">Nenhuma movimentação encontrada neste arquivo.</p>';
    const b = $('#imp-ok');
    b.disabled = !sel.length;
    b.textContent = sel.length ? `Importar ${sel.length} lançamento${sel.length > 1 ? 's' : ''}` : 'Nada marcado';
  }
  function abrir() {
    A.abrirCamada(() => { $('#sheet-imp').classList.remove('on'); $('#scrim').classList.remove('on'); });
    $('#scrim').classList.add('on'); $('#sheet-imp').classList.add('on');
    $('#sheet-imp').scrollTop = 0;
  }
  async function arquivo(f) {
    if (!f) return;
    if (f.size > 3e6) { toast('<b>Arquivo grande demais</b>Baixe um período menor, de até 3 meses.', [], 5000, true); return; }
    const txt = decodificar(await f.arrayBuffer());
    const nome = f.name || 'extrato';
    let r = /<OFX>|OFXHEADER|<STMTTRN>/i.test(txt) ? lerOFX(txt) : lerCSV(txt);
    if (!r || !r.linhas.length) {
      const pdf = /^%PDF/.test(txt) || /\.pdf$/i.test(nome);
      toast(pdf ? '<b>PDF ainda não dá</b>Baixe o extrato em OFX ou CSV. Veja como na Ajuda.' : '<b>Não entendi este arquivo</b>Use o extrato em OFX ou CSV do banco.', [{ label: 'Ver ajuda', fn: () => abrirAjuda('importar') }], 8000, true);
      return;
    }
    if (!r.banco) r.banco = /inter/i.test(nome) ? 'Banco Inter' : /bradesco/i.test(nome) ? 'Bradesco' : /ita[uú]/i.test(nome) ? 'Itaú' : '';
    const cs = A.db().cartoes;
    const pareceCartao = r.cartao || /fatura|cartao|cartão/i.test(nome);
    let destino = '';
    if (pareceCartao && cs.length) destino = (cs.find((c) => r.banco && P.norm(c.nome).includes(P.norm(r.banco).replace('banco ', ''))) || cs[0]).id;
    atual = { nome, banco: r.banco, linhas: r.linhas, destino };
    montar(); pintar(); abrir();
  }
  function importar() {
    const sel = atual.itens.filter((x) => x.marcado);
    if (!sel.length) return;
    const feitos = sel.map((x) => {
      const [n] = A.criar({ tipo: x.tipo, categoria: x.categoria, pagamento: x.pagamento, cartao: x.cartao, descricao: x.desc, data: x.data, valor: x.valor, origem: 'extrato' });
      n.imp = x.imp; return n;
    });
    A.salvar(); A.fecharCamada(); A.render(); A.vibrar([10, 40, 18]);
    const g = feitos.filter((x) => x.tipo === 'despesa').reduce((a, x) => a + x.valor, 0);
    toast(`<b>${feitos.length} lançamento${feitos.length > 1 ? 's' : ''} importado${feitos.length > 1 ? 's' : ''}</b>${g ? 'Gastos: ' + brl(g) + '. ' : ''}Confira as categorias no Extrato.`, [{ label: 'Desfazer', fn: () => A.remover(feitos, 'Importação desfeita') }], 9000);
  }

  // ---------- ajuda ----------
  function abrirAjuda(topico) {
    if ($('#ajuda-busca').value) { $('#ajuda-busca').value = ''; $('#ajuda-busca').dispatchEvent(new Event('input')); }
    A.abrirCamada(() => { $('#sheet-ajuda').classList.remove('on'); $('#scrim').classList.remove('on'); });
    $('#scrim').classList.add('on'); $('#sheet-ajuda').classList.add('on');
    document.querySelectorAll('#sheet-ajuda details').forEach((d) => { d.open = d.dataset.topico === topico; });
    const d = topico && document.querySelector(`#sheet-ajuda details[data-topico="${topico}"]`);
    $('#sheet-ajuda').scrollTop = d ? d.offsetTop - 60 : 0;
  }

  // ---------- eventos ----------
  $('#aj-importar').onclick = () => $('#file-importar').click();
  $('#file-importar').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; arquivo(f).catch(() => toast('<b>Não consegui ler o arquivo</b>Tente baixar de novo no banco.', [], 5000, true)); };
  $('#aj-ajuda').onclick = () => abrirAjuda();
  $('#imp-como').onclick = (e) => { e.preventDefault(); A.fecharCamada(); setTimeout(() => abrirAjuda('importar'), 350); };
  $('#imp-ok').onclick = importar;
  $('#imp-destino').onclick = (e) => { const b = e.target.closest('[data-imp-dest]'); if (!b) return; atual.destino = b.dataset.impDest; montar(); pintar(); };
  $('#imp-lista').onchange = (e) => { const i = e.target.dataset.impI; if (i == null) return; atual.itens[+i].marcado = e.target.checked; pintar(); };
  $('#ajuda-importar').onclick = () => { A.fecharCamada(); setTimeout(() => $('#file-importar').click(), 350); };

  return { arquivo, abrirAjuda, numero, dataBR, lerCSV, lerOFX };
};
