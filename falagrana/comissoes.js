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
  const RE_QUANTO = /\b(quant[oa]s?|qual|quais|quem|mostr[ae]|list[ae]|(?:tem|teve|existe) (?:alguma |uma )?vendas?|ranking|melhor(?:es)? clientes?|compar\w*|(?:mais|menos) (?:do )?que|ja (?:\w+ )?(?:lancei|lancad[ao]s?|anotei|anotad[ao]s?|registrei|registrad[ao]s?))\b/;
  // pergunta nunca vira venda: "a venda da empresa X já foi lançada?"; "total" só é pergunta quando não há valor na frase
  const ehPergunta = (t, texto) => RE_QUANTO.test(t) || /\?\s*$/.test(texto) || (/\btotal\b/.test(t) && !P.extrairValor(t));
  const soma = (v) => r2(v.itens.reduce((a, i) => a + i.valor, 0));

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
  function regraDe(t) { const r = regraDita(t); return Object.assign({ dita: !!r }, r || cfg().regras[0]); }
  // jeitos de dizer serviço, inclusive como o microfone costuma escrever errado ("recapágio", "recapeamento")
  const RE_SERVICO = /\b(?:servic\w*|servisso\w*|re ?cap\w*|recalp\w*|recauch\w*|ressol\w*|vulcaniz\w*|cambagem|mao de obra)\b/;
  function regraDita(t) {
    t = t.replace(/\bnao (?:e|eh|foi|era|sao) (?:(?:um|uma|venda|de|do) )*[a-z]+/g, ' '); // "serviço, não é produto"
    const ach = [], rs = cfg().regras;
    rs.forEach((r) => {
      let i = Infinity;
      [r.nome].concat(r.palavras).forEach((w) => { const k = P.norm(w).trim(), m = k && new RegExp('\\b' + escRe(k) + '\\b').exec(t); if (m) i = Math.min(i, m.index); });
      const s = r.id === 'servicos' && RE_SERVICO.exec(t); if (s) i = Math.min(i, s.index);
      if (i < Infinity) ach.push({ r, i });
    });
    if (!ach.length) return null;
    ach.sort((a, b) => a.i - b.i);
    // "pneu recapado" é serviço; "pneus e serviços" num valor só fica com o que foi dito primeiro
    const outra = ach.find((x) => x.r !== rs[0]);
    return outra && !/\b(?:pneus?|produtos?)(?: novos?)? e \w/.test(t) ? outra.r : ach[0].r;
  }
  const RE_DIA = /(?:\b(?:n?o|do|at[eé](?: o)?|em)\s+)?\bdia\s+\d{1,2}(?:\/\d{1,2}(?:\/\d{2,4})?)?(?:\s+de\s+(?:janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))?(?:\s+de\s+(?:20)?\d\d\b(?![.,]\d))?/gi;
  function cliente(f) {
    f = f.replace(RE_DIA, ' , '); // "25 de dezembro" não é nome de empresa
    const tipos = cfg().regras.flatMap((r) => [r.nome].concat(r.palavras)).filter(Boolean).map(escRe).join('|');
    const fim = '(?=\\s+(?:no valor|valor|de\\s+r?\\$?\\s*\\d|r\\$|\\d|hoje|ontem|anteontem|na data|dia\\s+\\d|em\\s+\\d|sendo|com\\s+\\d|(?:de|em)\\s+(?:' + tipos + ')\\b)|[,;.]|$)';
    const m = new RegExp('\\b(?:para|pra|pro|ao)\\s+(?:a\\s+|o\\s+)?(?:empresa\\s+|cliente\\s+|firma\\s+)?(.+?)' + fim, 'i').exec(f)
      || new RegExp('\\b(?:empresa|cliente)\\s+(.+?)' + fim, 'i').exec(f)
      || new RegExp('\\d(?:\\s*(?:reais|real))?\\s+d[aoe]\\s+(?!(?:dia|m[eê]s|semana|valor|ano|' + tipos + ')\\b)(?=\\p{L})(.+?)' + fim, 'iu').exec(f); // "84.095 da empresa X"
    if (!m || /^(?:[aeo]|de|da|do)?$/i.test(m[1].trim())) return '';
    return m[1].replace(/\s+(?:de|do|da|no|na|e)$/i, '').trim().replace(/(^|\s)(\p{L})/gu, (x, s, l) => s + l.toUpperCase()).slice(0, 60);
  }
  // "80 mil de pneu e 35 mil de recapagem" vira dois itens; o tipo é procurado no trecho de cada valor
  function itens(f, nome) {
    const out = [], semNome = nome ? P.norm(f).replace(P.norm(nome), ' ') : P.norm(f); // "Rio Pneus" não faz a venda virar produto
    let temp = '';
    semNome.split(/\s+(?:e|mais)\s+|;|,(?!\d)/).filter(Boolean).forEach((p) => {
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
    const pergunta = ehPergunta(t, texto);
    if (c.ativo && pergunta) {
      if (RE_VENDA.test(t) || (/\b(compr(?:ou|aram|ando|ar|am)|clientes?)\b/.test(t) && !/\b(gastei|paguei|recebi|eu compr\w+)\b/.test(t))) return responderVendas(t, f), true;
      return false;
    }
    if (c.ativo && !pergunta && corrigirTipo(t)) return true;
    if (!RE_VENDA.test(t) || pergunta) return false;
    const nome = cliente(f), its = itens(f, nome);
    if (!its.length) { if (!c.ativo) return false; A.estadoVoz('Faltou o valor'); A.falaVoz('Não entendi o valor da venda. Fale de novo com o valor.', true); falar('Não entendi o valor da venda.'); return true; }
    const venda = { data: P.extrairData(t + ' vendi', new Date()), cliente: nome, itens: its }; // venda já aconteceu: a data nunca vai para a frente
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

  // "era serviço" troca o tipo da última venda anotada
  function corrigirTipo(t) {
    if (P.extrairValor(t) || t.split(' ').length > 9 || !/^(?:nao\b|era\b|e\b|foi\b|isso e\b|corrig\w+)/.test(t)) return false;
    const r = regraDita(t), v = vendas()[vendas().length - 1];
    if (!r || !v) return false;
    A.fecharCamada(); setTimeout(() => { mudarTipo(v, r); falar(`Corrigido. Venda de ${r.nome.toLowerCase()}, comissão de ${valorFalado(calcular(v).com)}.`); }, 200);
    return true;
  }
  function mudarTipo(v, r) { corrigir(v, { data: v.data, cliente: v.cliente, itens: [{ regra: r.id, nome: r.nome, pct: r.pct, valor: soma(v) }] }); }
  function corrigir(antiga, v) {
    const x = calcular(v), l = A.db().lancamentos.find((k) => k.id === antiga.comissao);
    Object.assign(antiga, { data: v.data, cliente: v.cliente, itens: x.itens });
    if (l) Object.assign(l, { valor: x.com, data: x.paga, descricao: descricao(v, x.itens), atualizadoEm: Date.now() });
    A.salvar(); A.render(); vibrar();
    toast(`<b>Venda corrigida: ${brl(x.total)}</b>${tipos(x.itens)} · comissão ${brl(x.com)} em ${ddmm(x.paga)}`, [], 5000);
  }
  const tipos = (its) => its.map((i) => `${i.nome} ${pct(i.pct)}`).join(' + ');

  // conta única da comissão: a ficha, o aviso, a voz e o que fica gravado usam sempre este resultado
  function calcular(v) {
    const its = v.itens.map((i) => ({ regra: i.regra, nome: i.nome, pct: i.pct, valor: r2(i.valor) }));
    return { itens: its, total: r2(its.reduce((a, i) => a + i.valor, 0)), com: r2(its.reduce((a, i) => a + (i.valor * i.pct) / 100, 0)), paga: diaPagamento(v.data) };
  }
  const descricao = (v, its) => 'Comissão' + (v.cliente ? ' · ' + v.cliente : '') + ' (' + its.map((i) => pct(i.pct) + ' de ' + brl(i.valor)).join(' + ') + ')';
  // mesma empresa e mesmo valor em até 31 dias; sem o nome da empresa, só no mesmo dia
  function repetida(v, total) {
    const n = P.norm(v.cliente).trim(), dias = (a, b) => Math.abs(new Date(a) - new Date(b)) / 864e5;
    return vendas().filter((o) => { const k = P.norm(o.cliente).trim(); return soma(o) === total && (o.data === v.data ? !n || !k || n === k : n && n === k && dias(o.data, v.data) <= 31); })
      .sort((a, b) => dias(a.data, v.data) - dias(b.data, v.data))[0];
  }
  async function gravar(v, origem, fala) {
    const x = calcular(v), ja = repetida(v, x.total), porVoz = origem === 'voz' || origem === 'texto';
    if (ja) {
      if (porVoz) falar(`Atenção. Já existe uma venda de ${valorFalado(x.total)}${ja.cliente ? ' para ' + ja.cliente : ''}, do dia ${+ja.data.slice(8)} de ${MES[+ja.data.slice(5, 7) - 1]}. Quer anotar de novo?`);
      vibrar(40);
      const sim = await dialogo({ t: 'Essa venda já está anotada', p: `${brl(x.total)}${ja.cliente ? ' · ' + ja.cliente : ''}, venda de ${ddmm(ja.data)}. Se for outra venda igual, anote de novo.`, sim: 'Anotar de novo', nao: 'Não anotar' });
      if (!sim) { toast('<b>Não anotei de novo</b>A venda que já existia continua igual.', [{ label: 'Ver venda', fn: () => abrirVenda(ja) }], 6000); return; }
    }
    const venda = { id: A.uid(), data: v.data, cliente: v.cliente, itens: x.itens };
    if (x.com > 0) {
      const [l] = A.criar({ tipo: 'receita', categoria: 'comissao', valor: x.com, data: x.paga, descricao: descricao(v, x.itens), origem, fala });
      l.venda = venda.id; venda.comissao = l.id;
    }
    vendas().push(venda); A.salvar(); A.render(); vibrar([10, 40, 18]);
    // sem dizer o tipo, vale a primeira regra: oferece a troca com um toque
    const outra = v.semTipo && x.itens.length === 1 && cfg().regras[1];
    toast(`<b>Venda de ${brl(x.total)} anotada</b>${v.cliente ? esc(v.cliente) + ' · ' : ''}${tipos(x.itens)} · comissão ${brl(x.com)} em ${ddmm(x.paga)}`, [outra ? { label: 'É ' + outra.nome.toLowerCase().replace(/s$/, ''), fn: () => mudarTipo(venda, outra) } : { label: 'Corrigir', fn: () => abrirVenda(venda) }, { label: 'Desfazer', fn: () => apagar(venda.id, 'Venda desfeita') }], 9000);
    if (porVoz) falar(`Venda de ${x.itens.map((i) => i.nome.toLowerCase()).join(' e ')}, ${valorFalado(x.total)}, anotada${v.cliente ? ' para ' + v.cliente : ''}. Comissão de ${valorFalado(x.com)}, prevista para ${+x.paga.slice(8)} de ${MES[+x.paga.slice(5, 7) - 1]}.`);
  }
  function registrar(v, origem, fala) {
    const venda = { data: v.data, cliente: v.cliente, semTipo: v.itens.some((i) => !i.regra.dita), itens: v.itens.map((i) => ({ regra: i.regra.id, nome: i.regra.nome, pct: i.regra.pct, valor: i.valor })) };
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
    corrigir(antiga, v);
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

  // comissão cuja venda já foi excluída em outro aparelho não pode continuar somando
  function limpar() {
    const db = A.db(), ids = new Set(db.vendas.map((v) => v.id)), n = db.lancamentos.length;
    db.lancamentos = db.lancamentos.filter((l) => !l.venda || ids.has(l.venda) || Date.now() - (l.atualizadoEm || 0) < 6e5);
    return n - db.lancamentos.length;
  }

  // ---------- consultas ----------
  const SOLTAS = new Set(['para', 'pra', 'com', 'das', 'dos', 'empresa', 'cliente', 'venda', 'vendas', 'transportes', 'transporte', 'transportadora', 'ltda', 'mes', 'hoje', 'ontem', 'semana', 'ano', 'dia']);
  // empresa citada na pergunta: a que tiver mais palavras do nome na frase
  function clienteDito(t) {
    let best = null, pts = 0;
    [...new Set(vendas().map((v) => v.cliente).filter(Boolean))].forEach((c) => {
      const n = P.norm(c).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !SOLTAS.has(w) && new RegExp('\\b' + w + '\\b').test(t)).length;
      if (n > pts) { best = c; pts = n; }
    });
    return best;
  }
  // mês de vendas atual contra o anterior, até o mesmo número de dias
  function compararVendas() {
    const h = A.hoje(), fch = cfg().fecha, [y, m] = mesFat(h).split('-').map(Number), ini = (n) => (fch ? new Date(y, m - 2 + n, fch + 1) : new Date(y, m - 1 + n, 1));
    const dias = Math.round((new Date(h + 'T00:00') - ini(0)) / 864e5), g = (n) => { const a = ini(n), b = ini(n); b.setDate(b.getDate() + dias); const de = P.iso(a), ate = P.iso(b), fim = P.iso(ini(n + 1)); return { ate, v: r2(vendas().filter((v) => v.data >= de && v.data <= ate && v.data < fim).reduce((s, v) => s + soma(v), 0)) }; };
    const x = g(0), a = g(-1), dif = r2(Math.abs(x.v - a.v)), na = MES[+P.iso(new Date(y, m - 2, 1)).slice(5, 7) - 1];
    A.mostrarResposta(`Vendas · ${dias + 1}º dia do mês de ${MES[m - 1]} (${periodo(mesFat(h)) || 'mês do calendário'})`, x.v, `Em ${na}, até ${ddmm(a.ate)}: ${brl(a.v)}<br>${dif ? `${brl(dif)} ${x.v > a.v ? 'a mais' : 'a menos'}` : 'Igual'}`,
      `Você vendeu ${valorFalado(x.v)} no mês de ${MES[m - 1]} até agora. Em ${na}, no mesmo ponto do mês, eram ${valorFalado(a.v)}. ${dif ? `São ${valorFalado(dif)} ${x.v > a.v ? 'a mais' : 'a menos'}.` : 'Está igual.'}`);
  }
  function responderVendas(t, f) {
    const h = A.hoje(), mesAtual = mesFat(h), [y, m] = mesAtual.split('-').map(Number), valor = P.extrairValor(t.replace(/\b(?:de |em )?20\d\d\b/g, ' '));
    const NM = MES.map(P.norm), nm = NM.findIndex((x) => new RegExp('\\b' + x + '\\b').test(t)), temDia = /\bdia \d|\d\/\d/.test(t);
    const conhecido = clienteDito(t), dito = conhecido || cliente(f), empresa = dito && !NM.concat('hoje', 'ontem').some((x) => new RegExp('\\b' + x + '\\b').test(P.norm(dito))) && !/\b(mes|semana|ano)\b/.test(P.norm(dito)) ? dito : '';
    const alvo = valor >= 100 ? valor : 0;
    const parado = /\bsem comprar\b|\bpar(?:ou|aram|ad[oa]s?) (?:de comprar)?|\bnao (?:compr\w+)\b|\bsumi\w+/.test(t), rank = !empresa && (/\bmais compr\w+\b|\bcompr\w+ mais\b|\branking\b|\bmelhor(?:es)? clientes?\b|\bmaior(?:es)? (?:clientes?|comprador\w*)\b/.test(t));
    if (!parado && !rank && /\bcompar\w*|\b(?:mais|menos) (?:do )?que\b/.test(t)) return compararVendas();
    const regra = P.norm(empresa) && regraDita(P.norm(empresa)) ? null : regraDita(t); // "quanto vendi de recapagem"
    let cabe, nome, faixa = '';
    const doMes = (k) => { cabe = (v) => mesFat(v.data) === k; nome = 'no mês de ' + MES[+k.slice(5) - 1]; faixa = periodo(k); };
    const noDia = (d, n) => { cabe = (v) => v.data === d; nome = n; };
    if (/\bhoje\b/.test(t)) noDia(h, 'hoje');
    else if (/\bontem\b|\banteontem\b/.test(t) || temDia) { const d = P.extrairData(t, new Date()); noDia(d, 'em ' + ddmm(d)); }
    else if (/\bsemana\b/.test(t)) { const d = new Date(); d.setDate(d.getDate() - 6); const de = P.iso(d); cabe = (v) => v.data >= de && v.data <= h; nome = 'nos últimos 7 dias'; }
    else if (/\bmes passado\b|\bultimo mes\b/.test(t)) doMes(P.iso(new Date(y, m - 2, 1)).slice(0, 7));
    else if (nm >= 0) doMes((nm + 1 > m ? y - 1 : y) + '-' + String(nm + 1).padStart(2, '0')); // "dezembro", perguntado em janeiro, é o que passou
    else if (/\bano\b/.test(t)) { cabe = (v) => v.data.slice(0, 4) === h.slice(0, 4); nome = 'este ano'; }
    else if ((empresa || alvo || rank || parado) && !/\bmes\b/.test(t)) { cabe = () => true; nome = 'até hoje'; }
    else doMes(mesAtual);
    let vs = vendas().map((v) => (regra ? Object.assign({}, v, { itens: v.itens.filter((i) => i.regra === regra.id) }) : v)).filter((v) => v.itens.length && cabe(v) && (!empresa || v.cliente === empresa) && (!alvo || Math.abs(soma(v) - alvo) < 0.01)).sort((a, b) => b.data.localeCompare(a.data));
    let titulo = 'Vendas' + (regra ? ' de ' + regra.nome.toLowerCase() : '') + (empresa ? ' · ' + empresa : '') + ' · ' + nome;
    if (!vs.length) return A.mostrarResposta(titulo + (faixa ? ' (' + faixa + ')' : ''), 0, 'Nenhuma venda anotada', `Não há venda anotada${alvo ? ' de ' + valorFalado(alvo) : ''}${empresa ? ' para ' + empresa : ''} ${nome}.`);
    let abre = '';
    if (rank || parado) {
      const por = {}, dias = (d) => Math.round((new Date(h) - new Date(d)) / 864e5), faz = (n) => (n < 1 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`);
      vs.forEach((v) => { if (!v.cliente) return; const k = P.norm(v.cliente), c = por[k] = por[k] || { nome: v.cliente, v: 0, n: 0, ult: '' }; c.v += soma(v); c.n++; if (v.data > c.ult) c.ult = v.data; });
      const cs = Object.values(por).sort(parado ? (a, b) => a.ult.localeCompare(b.ult) : (a, b) => b.v - a.v);
      if (cs.length) {
        const tit = (parado ? 'Há mais tempo sem comprar' : 'Quem mais comprou · ' + nome) + (faixa ? ' (' + faixa + ')' : '');
        return A.mostrarResposta(tit, cs[0].nome, cs.slice(0, 5).map((c, i) => `${i ? '<br>' : ''}${i + 1}. ${esc(c.nome)} · ${parado ? faz(dias(c.ult)) + ' (' + ddmm(c.ult) + ')' : brl(r2(c.v)) + ` · ${c.n} venda${c.n > 1 ? 's' : ''}`}`).join(''),
          cs.slice(0, 3).map((c, i) => `${i ? ['', 'Depois', 'Em terceiro'][i] + ', ' : parado ? 'Quem está há mais tempo sem comprar é ' : 'Quem mais comprou foi '}${c.nome}, ${parado ? 'última compra ' + faz(dias(c.ult)) : valorFalado(r2(c.v))}`).join('. ') + '.');
      }
    } else if (/\bmaior\b/.test(t)) { vs = [vs.slice().sort((a, b) => soma(b) - soma(a))[0]]; titulo = 'Maior venda · ' + nome; abre = 'A maior foi esta. '; }
    const total = r2(vs.reduce((a, v) => a + soma(v), 0)), com = r2(vs.reduce((a, v) => a + v.itens.reduce((b, i) => b + (i.valor * i.pct) / 100, 0), 0)), n = vs.length;
    const lista = vs.slice(0, 4).map((v) => `<br>${ddmm(v.data)} · ${esc(v.cliente || 'Sem empresa')} · ${brl(soma(v))}`).join('') + (n > 4 ? `<br>e mais ${n - 4} em Relatórios` : '');
    const quando = (v) => `${+v.data.slice(8)} de ${MES[+v.data.slice(5, 7) - 1]}`;
    A.mostrarResposta(titulo + (faixa ? ' (' + faixa + ')' : ''), total, `${n} venda${n > 1 ? 's' : ''} · comissão ${brl(com)}${lista}`,
      n === 1 ? `${abre}Há uma venda de ${valorFalado(total)}${vs[0].cliente ? ' para ' + vs[0].cliente : ''}, do dia ${quando(vs[0])}. A comissão é de ${valorFalado(com)}.`
        : `${abre}São ${n} vendas${empresa ? ' para ' + empresa : ''} ${nome}, no total de ${valorFalado(total)}. A comissão é de ${valorFalado(com)}.`);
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

  return { abrirVenda, limpar, tratar, pintarRelatorio, pintarAjustes, diaPagamento, itens, cliente, preparar };
};
