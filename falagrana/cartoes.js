/* FalaGrana — telas e voz dos cartões de crédito. A conta das faturas fica em faturas.js */
window.FGCartoes = function (A) {
  'use strict';
  const { $, esc, brl, toast, dialogo, vibrar, falar, valorFalado } = A;
  const F = window.FGFaturas;
  const CORES = ['#7C3AED', '#EA580C', '#0369A1', '#BE123C', '#047857', '#334155', '#A16207', '#BE185D'];
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const lista = () => A.db().cartoes;
  const achar = (id) => lista().find((c) => c.id === id);
  const conta = (c) => F.calcular(c, A.db().lancamentos, A.hoje());
  const nomeMes = (k) => MES[+k.slice(5) - 1] + (k.slice(0, 4) !== A.hoje().slice(0, 4) ? ' ' + k.slice(0, 4) : '');
  const ddmm = (iso) => iso.slice(8) + '/' + iso.slice(5, 7);
  const faltam = (iso) => Math.round((new Date(iso + 'T12:00') - new Date(A.hoje() + 'T12:00')) / 864e5);
  const quando = (iso) => { const n = faltam(iso); return n < 0 ? `venceu ${ddmm(iso)}` : n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : `vence ${ddmm(iso)}`; };
  const alerta = (x) => x.resta > 0 && x.estado !== 'aberta' && faltam(x.vence) <= 3;

  // cartão mais usado por último: vale quando a pessoa diz só "no crédito"
  function sugerido() {
    const cs = lista();
    if (cs.length < 2) return cs[0] || null;
    let u = null;
    A.db().lancamentos.forEach((l) => { if (l.cartao && achar(l.cartao) && (!u || (l.criadoEm || 0) >= (u.criadoEm || 0))) u = l; });
    return u ? achar(u.cartao) : cs[0];
  }

  // ---------- início e ajustes ----------
  function pintarInicio() {
    const el = $('#inicio-cartoes');
    el.innerHTML = lista().map((c) => {
      const x = conta(c).pagar;
      return `<button class="ct-mini ${alerta(x) ? 'alerta' : ''}" data-cartao="${c.id}"><i style="background:${c.cor}"></i><span><b>${esc(c.nome)}</b><small>${x.resta ? quando(x.vence) : 'nada a pagar'}</small></span><strong class="tnum valor-sens">${brl(x.resta)}</strong></button>`;
    }).join('') + `<button class="ct-mini novo" data-cartao-novo>${lista().length ? '+' : '💳&nbsp; Cadastrar cartão de crédito'}</button>`;
    if ($('#tela-cartao').classList.contains('on')) pintarTela();
  }
  function pintarAjustes() {
    $('#aj-cartoes').innerHTML = lista().map((c) => `<button class="aj" data-cartao="${c.id}"><div class="ico" style="background:${c.cor};color:#fff">💳</div><div class="meio"><div class="t1">${esc(c.nome)}</div><div class="t2">Fecha dia ${c.fecha} · vence dia ${c.vence}${c.limite ? ` · limite <span class="valor-sens">${brl(c.limite)}</span>` : ''}</div></div><svg class="chev" width="18" height="18"><use href="#i-right"/></svg></button>`).join('')
      || '<button class="aj" data-cartao-novo><div class="ico" style="background:#EDE9FE">💳</div><div class="meio"><div class="t1">Cadastrar cartão</div><div class="t2">Limite, fechamento e vencimento</div></div></button>';
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cartao]'), n = e.target.closest('[data-cartao-novo]');
    if (b) { vibrar(); abrirTela(b.dataset.cartao); } else if (n) { e.preventDefault(); vibrar(); abrirForm(null); }
  });

  // ---------- tela do cartão ----------
  let vendo = null, mes = null;
  function abrirTela(id, k) {
    vendo = id; mes = k || conta(achar(id)).pagar.mes;
    pintarTela();
    const t = $('#tela-cartao');
    if (t.classList.contains('on')) return;
    t.classList.add('on'); t.scrollTop = 0;
    A.abrirCamada(() => { t.classList.remove('on'); vendo = null; });
  }
  function pintarTela() {
    const c = achar(vendo);
    if (!c) return;
    const R = conta(c);
    let i = R.lista.findIndex((x) => x.mes === mes);
    if (i < 0) { mes = R.atual.mes; i = R.lista.findIndex((x) => x.mes === mes); }
    const x = R.lista[i];
    const ROT = { aberta: 'Aberta', futura: 'Próxima', fechada: 'Fechada', vencida: 'Vencida', paga: 'Paga', vazia: 'Sem compras' };
    const pct = c.limite ? Math.min(100, (R.usado / c.limite) * 100) : 0;
    $('#ct-titulo').textContent = c.nome;
    $('#ct-corpo').innerHTML = `
      <div class="ct-card" style="background:${c.cor}">
        <div class="ct-l1"><span>Limite disponível</span><b>${esc(c.nome)}</b></div>
        <div class="ct-livre tnum valor-sens">${c.limite ? brl(R.livre) : 'Não informado'}</div>
        ${c.limite ? `<div class="ct-barra"><i style="width:${pct}%"></i></div><div class="ct-l1"><span>Usado <span class="valor-sens">${brl(R.usado)}</span></span><span>de <span class="valor-sens">${brl(c.limite)}</span></span></div>` : ''}
        ${c.limite && R.livre < 0 ? '<div class="ct-estouro">As compras anotadas passaram do limite.</div>' : ''}
      </div>
      <div class="card ct-fat">
        <div class="ct-nav"><button id="ct-ant" aria-label="Fatura anterior" ${i ? '' : 'disabled'}><svg width="20" height="20"><use href="#i-left"/></svg></button><div><small>Fatura de</small><h2>${nomeMes(x.mes)}</h2></div><button id="ct-prox" aria-label="Próxima fatura" ${i < R.lista.length - 1 ? '' : 'disabled'}><svg width="20" height="20"><use href="#i-right"/></svg></button></div>
        <div class="ct-total tnum valor-sens">${brl(x.total)}</div>
        <div class="ct-info"><span class="ct-selo ${x.estado}">${ROT[x.estado]}</span><span>fecha ${ddmm(x.fecha)}</span><span>${x.estado === 'paga' ? 'vencimento ' + ddmm(x.vence) : quando(x.vence)}</span></div>
        ${x.pago ? `<div class="ct-pago">Pago <span class="valor-sens">${brl(x.pago)}</span>${x.resta ? ` · falta <b class="valor-sens">${brl(x.resta)}</b>` : ''} <button class="link" id="ct-estornar">Desfazer</button></div>` : ''}
        ${x.resta ? `<button class="btn pri" id="ct-pagar">${x.estado === 'aberta' || x.estado === 'futura' ? 'Pagar adiantado' : 'Já paguei esta fatura'}</button>` : ''}
      </div>
      <div class="sec-titulo ct-h"><h2>Compras desta fatura</h2></div>
      <div class="grupo card lista">${A.ordenar(x.itens).map((l) => A.htmlLanc(l, true)).join('')}${x.inicial ? `<div class="lanc semtoque"><div class="cat-ico" style="background:var(--surface-2)">🧾</div><div class="meio"><div class="desc">Compras antes do app</div><div class="sub">valor informado no cadastro</div></div><div class="val tnum valor-sens d">${brl(x.inicial)}</div></div>` : ''}${x.itens.length || x.inicial ? '' : `<div class="vazio" style="padding:22px">Nada nesta fatura. Diga, por exemplo: "Mercado 80 no ${esc(c.nome)}".</div>`}</div>`;
    const ir = (d) => { vibrar(); mes = F.soma(mes, d); pintarTela(); };
    $('#ct-ant').onclick = () => ir(-1); $('#ct-prox').onclick = () => ir(1);
    if ($('#ct-pagar')) $('#ct-pagar').onclick = async () => {
      const v = await dialogo({ t: `Fatura de ${nomeMes(x.mes)}`, p: 'Quanto você pagou? Não conta como gasto novo, porque as compras já estão anotadas.', input: A.fmtInput(x.resta), sim: 'Dar baixa' });
      if (v == null) return;
      const n = A.parseValor(v);
      if (!n) { toast('<b>Informe o valor</b>Ex.: 350,00', [], 2500, true); return; }
      pagar(c, x.mes, n);
    };
    if ($('#ct-estornar')) $('#ct-estornar').onclick = async () => { if (await dialogo({ t: 'Desfazer o pagamento?', p: `A fatura de ${nomeMes(x.mes)} volta a ficar em aberto.`, sim: 'Desfazer' })) A.remover(x.pagamentos, 'Pagamento desfeito'); };
  }
  $('#ct-voltar').onclick = () => A.fecharCamada();
  $('#ct-editar').onclick = () => abrirForm(achar(vendo));

  function pagar(c, k, valor, dados) {
    const l = A.criar(Object.assign({ tipo: 'transferencia', categoria: 'outros-t', data: A.hoje(), descricao: 'Fatura ' + c.nome, origem: 'manual' }, dados, { valor, parcelas: 1, pagaFatura: { cartao: c.id, mes: k } }))[0];
    A.salvar(); A.render(); vibrar([10, 40, 18]);
    const x = conta(c).mes(k);
    toast(`<b>${x.resta ? brl(valor) + ' na fatura' : 'Fatura paga'}</b>${esc(c.nome)} · ${nomeMes(k)}${x.resta ? ` · falta ${brl(x.resta)}` : ''}`, [{ label: 'Desfazer', fn: () => A.remover([l], 'Pagamento desfeito') }], 7000);
    return x;
  }

  // ---------- cadastro ----------
  let fc = null;
  function abrirForm(c) {
    fc = c ? Object.assign({}, c) : { nome: '', limite: 0, fecha: '', vence: '', cor: CORES[lista().length % CORES.length] };
    $('#fc-titulo').textContent = c ? 'Editar cartão' : 'Novo cartão';
    $('#fc-nome').value = fc.nome; $('#fc-limite').value = A.fmtInput(fc.limite); $('#fc-fecha').value = fc.fecha; $('#fc-vence').value = fc.vence; $('#fc-inicial').value = '';
    $('#fc-erro').classList.add('hidden');
    $('#fc-campo-inicial').classList.toggle('hidden', !!c);
    $('#fc-excluir').classList.toggle('hidden', !c);
    const soltas = c ? 0 : A.db().lancamentos.filter((l) => l.pagamento === 'credito' && !l.cartao).length;
    $('#fc-campo-soltas').classList.toggle('hidden', !soltas); $('#fc-soltas').checked = !lista().length;
    $('#fc-soltas-t').textContent = soltas === 1 ? 'Colocar neste cartão a compra no crédito que já anotei' : `Colocar neste cartão as ${soltas} compras no crédito que já anotei`;
    cores(); exemplo();
    A.abrirCamada(() => { $('#sheet-cartao').classList.remove('on'); if (!$('.sheet.on')) $('#scrim').classList.remove('on'); });
    $('#scrim').classList.add('on'); $('#sheet-cartao').classList.add('on'); $('#sheet-cartao').scrollTop = 0;
  }
  const cores = () => { $('#fc-cores').innerHTML = CORES.map((k, i) => `<button type="button" data-cor="${k}" aria-label="Cor ${i + 1}" aria-pressed="${k === fc.cor}" style="background:${k}"></button>`).join(''); };
  $('#fc-cores').onclick = (e) => { const b = e.target.closest('[data-cor]'); if (b) { fc.cor = b.dataset.cor; vibrar(); cores(); } };
  const dia = (id) => { const n = parseInt($(id).value, 10); return n >= 1 && n <= 31 ? n : 0; };
  function exemplo() {
    const c = { fecha: dia('#fc-fecha'), vence: dia('#fc-vence') };
    $('#fc-erro').classList.add('hidden');
    if (!c.fecha || !c.vence) { $('#fc-exemplo').textContent = 'Os dois dias aparecem na fatura ou no aplicativo do banco.'; return; }
    const k = F.mesDaCompra(c, A.hoje());
    $('#fc-exemplo').textContent = `Uma compra feita hoje entra na fatura que vence em ${ddmm(F.datas(c, k).vence)}.`;
  }
  ['#fc-fecha', '#fc-vence'].forEach((i) => $(i).addEventListener('input', exemplo));
  $('#fc-salvar').onclick = () => {
    const erro = (m, el) => { $('#fc-erro').textContent = m; $('#fc-erro').classList.remove('hidden'); $(el).focus(); vibrar(40); };
    const nome = $('#fc-nome').value.trim();
    if (!nome) return erro('Dê um apelido ao cartão, como "Inter".', '#fc-nome');
    if (/\d{6,}/.test(nome.replace(/[\s.-]/g, ''))) return erro('Não coloque o número do cartão. Use só um apelido.', '#fc-nome');
    if (lista().some((c) => c.id !== fc.id && A.norm(c.nome) === A.norm(nome))) return erro('Já existe um cartão com esse apelido.', '#fc-nome');
    if (!dia('#fc-fecha')) return erro('Informe o dia do fechamento, de 1 a 31.', '#fc-fecha');
    if (!dia('#fc-vence')) return erro('Informe o dia do vencimento, de 1 a 31.', '#fc-vence');
    const novo = !fc.id;
    Object.assign(fc, { nome, limite: A.parseValor($('#fc-limite').value) || 0, fecha: dia('#fc-fecha'), vence: dia('#fc-vence') });
    if (novo) {
      fc.id = 'ct-' + A.uid(); fc.desde = A.hoje();
      const v = A.parseValor($('#fc-inicial').value);
      if (v) fc.inicial = { mes: F.mesDaCompra(fc, A.hoje()), valor: v };
      lista().push(fc);
      if (!$('#fc-campo-soltas').classList.contains('hidden') && $('#fc-soltas').checked) A.db().lancamentos.forEach((l) => { if (l.pagamento === 'credito' && !l.cartao) l.cartao = fc.id; });
    } else lista()[lista().findIndex((c) => c.id === fc.id)] = fc;
    const id = fc.id;
    A.salvar(); A.fecharCamada(); A.render();
    if (novo && A.fichaAberta()) A.escolherNaFicha(id);
    toast('<b>Cartão salvo</b>' + esc(nome));
  };
  $('#fc-excluir').onclick = async () => {
    const c = achar(fc.id), db = A.db();
    const n = db.lancamentos.filter((l) => l.cartao === c.id).length;
    if (!(await dialogo({ t: `Excluir ${c.nome}?`, p: n ? `As ${n} compras continuam no extrato, sem cartão. Dá para desfazer.` : 'Dá para desfazer.', sim: 'Excluir', perigo: true }))) return;
    const antes = JSON.stringify({ l: db.lancamentos, c: db.cartoes });
    db.cartoes = db.cartoes.filter((x) => x.id !== c.id);
    db.lancamentos.forEach((l) => { if (l.cartao === c.id) delete l.cartao; if (l.pagaFatura && l.pagaFatura.cartao === c.id) delete l.pagaFatura; });
    A.salvar(); A.fecharTudo(); A.render();
    toast('<b>Cartão excluído</b>', [{ label: 'Desfazer', fn: () => { const a = JSON.parse(antes); A.db().lancamentos = a.l; A.db().cartoes = a.c; A.salvar(); A.render(); } }], 8000);
  };

  // ---------- ficha de lançamento ----------
  function pintarFicha(sh) {
    const el = $('#sh-campo-cartao'), mostra = sh.tipo !== 'transferencia' && sh.pagamento === 'credito';
    el.classList.toggle('hidden', !mostra);
    if (!mostra) { delete sh.cartao; return; }
    if (sh.cartao && !achar(sh.cartao)) delete sh.cartao;
    if (!sh.cartao && !sh.id && !sh.semCartao && sugerido()) sh.cartao = sugerido().id;
    $('#sh-cartoes').innerHTML = lista().map((c) => `<button type="button" class="chip ${c.id === sh.cartao ? 'on' : ''}" data-c="${c.id}"><i style="background:${c.cor}"></i>${esc(c.nome)}</button>`).join('') + `<button type="button" class="chip" data-cartao-novo>+ ${lista().length ? 'Outro' : 'Cadastrar cartão'}</button>`;
  }

  // ---------- voz ----------
  function escolher(fala, depois) {
    A.estadoVoz('Escolha o cartão'); A.falaVoz('De qual cartão?', false); falar('De qual cartão?');
    $('#voz-exemplos').classList.add('hidden');
    $('#voz-resposta').innerHTML = `<div class="ct-escolha">${lista().map((c) => `<button data-esc="${c.id}"><i style="background:${c.cor}"></i>${esc(c.nome)}</button>`).join('')}</div>`;
    $('#voz-resposta').querySelectorAll('[data-esc]').forEach((b) => { b.onclick = () => { vibrar(); A.falaVoz(fala, false); $('#voz-resposta').innerHTML = ''; depois(achar(b.dataset.esc)); }; });
  }
  function responder(q, c) {
    const R = conta(c), x = R.pagar, d = +x.vence.slice(8);
    const dataFala = `${d === 1 ? 'primeiro' : d} de ${MES[+x.vence.slice(5, 7) - 1]}`;
    if (q === 'limite') {
      if (!c.limite) return A.mostrarResposta(`${c.nome} · limite`, R.usado, 'Já usado. Cadastre o limite do cartão para ver quanto sobra.', `Você já usou ${valorFalado(R.usado)} do ${c.nome}. O limite não está cadastrado.`);
      return A.mostrarResposta(`${c.nome} · disponível`, R.livre, `Usado ${brl(R.usado)} de ${brl(c.limite)}`, R.livre < 0 ? `O ${c.nome} passou do limite em ${valorFalado(-R.livre)}.` : `Você tem ${valorFalado(R.livre)} de limite no ${c.nome}.`);
    }
    if (!x.resta) return A.mostrarResposta(`Fatura ${c.nome}`, 0, 'Nada a pagar', `Não há nada a pagar no ${c.nome}.`);
    const st = { aberta: 'ainda aberta', fechada: 'fechada', vencida: 'vencida' }[x.estado] || '';
    A.mostrarResposta(`Fatura ${c.nome} · ${nomeMes(x.mes)}`, x.resta, `${st} · ${quando(x.vence)}`, `A fatura do ${c.nome} está em ${valorFalado(x.resta)} e ${x.estado === 'vencida' ? 'venceu' : 'vence'} dia ${dataFala}.`);
  }
  // devolve true quando a frase era assunto de cartão e já foi resolvida
  function tratar(r, texto, origem) {
    const cs = lista();
    if (r.tipo === 'cartao') {
      if (!cs.length) { A.estadoVoz('Sem cartão cadastrado'); A.falaVoz('Cadastre um cartão em Ajustes para eu responder isso.', true); falar('Você ainda não cadastrou um cartão.'); return true; }
      const c = achar(r.cartao) || (cs.length === 1 ? cs[0] : null);
      if (c) responder(r.pergunta, c); else escolher(texto, (k) => responder(r.pergunta, k));
      return true;
    }
    const ls = r.tipo === 'varios' ? r.lancamentos : r.tipo === 'lancamento' ? [r.lancamento] : [];
    ls.forEach((l) => { if (l.pagamento === 'credito' && !l.cartao && l.tipo === 'despesa' && sugerido()) l.cartao = sugerido().id; });
    if (r.tipo !== 'lancamento' || !r.lancamento.fatura || !cs.length) return false;
    const l = r.lancamento;
    const baixa = (c) => {
      const x = conta(c).pagar;
      if (!l.valor && !x.resta) { A.mostrarResposta(`Fatura ${c.nome}`, 0, 'Nada a pagar', `Não há nada a pagar no ${c.nome}.`); return; }
      const v = l.valor || x.resta;
      A.fecharCamada();
      setTimeout(() => { const y = pagar(c, x.mes, v, { data: l.data, pagamento: l.pagamento, fala: texto, origem }); falar(y.resta ? `Anotado. Faltam ${valorFalado(y.resta)} da fatura do ${c.nome}.` : `Fatura do ${c.nome} paga. ${valorFalado(v)}.`); }, 150);
    };
    const c = achar(l.cartao) || (cs.length === 1 ? cs[0] : null);
    if (c) baixa(c); else escolher(texto, baixa);
    return true;
  }

  // quanto falta pagar: faturas em aberto + contas futuras fora do cartão
  function dividas() {
    const h = A.hoje(), fim = h.slice(0, 7) + '-31';
    let tudo = 0, noMes = 0, n = 0;
    lista().forEach((c) => conta(c).lista.forEach((x) => { if (x.resta) { tudo += x.resta; n++; if (x.vence <= fim) noMes += x.resta; } }));
    A.db().lancamentos.forEach((l) => { if (l.tipo === 'despesa' && !l.cartao && l.data > h) { tudo += l.valor; n++; if (l.data <= fim) noMes += l.valor; } });
    return { tudo: Math.round(tudo * 100) / 100, noMes: Math.round(noMes * 100) / 100, n, cartoes: lista().length > 0 };
  }
  // aviso ao abrir, no máximo uma vez por dia
  function avisarVencimento() {
    const v = lista().map((c) => ({ c, x: conta(c).pagar })).filter((k) => alerta(k.x));
    if (!v.length || A.lerChave('falagrana:aviso-fatura') === A.hoje()) return false;
    A.guardar('falagrana:aviso-fatura', A.hoje());
    const k = v.sort((a, b) => a.x.vence.localeCompare(b.x.vence))[0];
    toast(`<b>Fatura ${esc(k.c.nome)} ${quando(k.x.vence)}</b>${brl(k.x.resta)}${v.length > 1 ? ` · e mais ${v.length - 1}` : ''}`, [{ label: 'Ver', fn: () => abrirTela(k.c.id, k.x.mes) }], 10000);
    return true;
  }
  return { achar, sugerido, pintarInicio, pintarAjustes, pintarFicha, tratar, dividas, avisarVencimento, nome: (id) => (achar(id) || {}).nome || '' };
};
