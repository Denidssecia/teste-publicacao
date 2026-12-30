/* FalaGrana — app */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const P = window.FGParser;
  const VERSAO = '2.4.1';
  // página de uma versão com código de outra (publicação ainda se espalhando): espera e recarrega em vez de travar
  if (document.documentElement.dataset.versao !== VERSAO) {
    let n = 0; try { n = +sessionStorage.getItem('falagrana:recarga') || 0; sessionStorage.setItem('falagrana:recarga', n + 1); } catch (e) { n = 9; }
    const s = document.querySelector('#splash .slogan'); if (s) s.textContent = n < 8 ? 'Atualizando…' : 'Atualização em andamento. Feche e abra em alguns minutos.';
    if (n < 8) setTimeout(() => location.reload(), 1500 + n * 1000);
    return;
  }
  try { sessionStorage.removeItem('falagrana:recarga'); } catch (e) {}
  const CHAVE = 'falagrana:v1';
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const MESES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const PG = [
    { id: 'pix', nome: 'Pix', e: '⚡' }, { id: 'debito', nome: 'Débito', e: '💳' }, { id: 'credito', nome: 'Crédito', e: '💳' },
    { id: 'dinheiro', nome: 'Dinheiro', e: '💵' }, { id: 'boleto', nome: 'Boleto', e: '🧾' }, { id: 'transferencia', nome: 'Transferência', e: '🏦' },
  ];
  const pgNome = (id) => (PG.find((p) => p.id === id) || {}).nome || '';

  // ---------- dados ----------
  const CAT_TRANSF = { id: 'outros-t', nome: 'Transferência', emoji: '🔄', cor: '#64748B', tipo: 'transferencia', palavras: [] };
  // comissão sobre vendas: desligada de fábrica; liga em Ajustes ou na primeira venda falada
  const COMISSAO = () => ({ ativo: false, perguntado: false, fecha: 0, diaUtil: 5, sabado: true, regras: [
    { id: 'produtos', nome: 'Produtos', pct: 1, palavras: ['produto', 'produtos', 'pneu', 'pneus', 'pneu novo', 'pneus novos', 'bateria', 'baterias', 'óleo', 'lubrificante', 'filtro', 'câmara', 'protetor', 'peça', 'peças'] },
    { id: 'servicos', nome: 'Serviços', pct: 2, palavras: ['serviço', 'serviços', 'recapagem', 'recapagens', 'recape', 'recapar', 'recapado', 'recapados', 'alinhamento', 'balanceamento', 'conserto', 'vulcanização', 'ressulcagem', 'montagem', 'geometria'] },
  ] });
  const padrao = () => ({ versao: 3, nome: '', bvVisto: false, lancamentos: [], cartoes: [], vendas: [], comissao: COMISSAO(), categorias: JSON.parse(JSON.stringify(window.CATEGORIAS_PADRAO.concat(CAT_TRANSF))), cfg: { tema: 'auto', revisar: false, falar: true, privado: false, vozHumana: false } });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const conferir = window.FGDados(padrao, PG, uid);
  const COPIA = 'falagrana:copia';
  let db, avisoInicio = '', NV = null, gravado = '';
  const lerChave = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const bruto = lerChave(CHAVE);
  try { db = bruto ? conferir(JSON.parse(bruto)) : padrao(); } catch (e) {
    guardar('falagrana:danificado', bruto); // guarda o que sobrou, sem apagar nada
    try { db = conferir(JSON.parse(lerChave(COPIA)).db); avisoInicio = 'copia'; } catch (e2) { db = padrao(); avisoInicio = 'perda'; }
  }
  // cópia de segurança neste aparelho: ao abrir e sempre que o app sai da tela
  function copiar() { if (db.lancamentos.length) guardar(COPIA, JSON.stringify({ dia: P.iso(new Date()), db })); }
  window.addEventListener('pagehide', copiar);
  // migração: palavras-chave padrão com acento (versões antigas gravavam sem acento)
  (window.CATEGORIAS_PADRAO || []).forEach((p) => {
    const c = db.categorias.find((x) => x.id === p.id);
    if (c && (c.palavras || []).join('|') === p.palavras.map((w) => P.norm(w)).join('|')) c.palavras = p.palavras.slice();
  });
  copiar();
  const gravar = () => { try { gravado = JSON.stringify(db); localStorage.setItem(CHAVE, gravado); } catch (e) { toast('<b>Não consegui salvar</b>Memória do aparelho cheia?', [], 4000, true); } };
  const salvar = () => { gravar(); if (NV) NV.mudou(); };
  // o app aberto em duas janelas do mesmo aparelho: vale o que foi gravado por último
  function relerSeMudou() {
    const t = lerChave(CHAVE);
    if (!t || !gravado || t === gravado) return;
    try { db = conferir(JSON.parse(t)); gravado = t; } catch (e) { return; }
    if (NV) NV.recarregar();
    render();
  }
  window.addEventListener('storage', (e) => { if (e.key === CHAVE) relerSeMudou(); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const cat = (id) => db.categorias.find((c) => c.id === id) || db.categorias.find((c) => c.id === 'outros-d') || { nome: 'Outros', emoji: '📦', cor: '#94A3B8' };
  const brl = (v) => (v < 0 ? '− ' : '') + 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const brlCurto = (v) => Math.abs(v) >= 10000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : brl(v);
  const hojeISO = () => P.iso(new Date());
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const vibrar = (ms = 12) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
  const parseValor = (s) => {
    s = String(s || '').replace(/[^\d.,]/g, '');
    if (!s) return NaN;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return Math.round(parseFloat(s) * 100) / 100;
  };
  const fmtInput = (v) => v ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
  const dataBonita = (iso) => {
    const h = hojeISO();
    const d = new Date(iso + 'T12:00');
    const o = new Date(); o.setDate(o.getDate() - 1);
    if (iso === h) return 'Hoje';
    if (iso === P.iso(o)) return 'Ontem';
    return DIAS[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()];
  };
  const dataCurta = (iso) => {
    if (iso === hojeISO()) return 'hoje';
    const o = new Date(); o.setDate(o.getDate() - 1);
    if (iso === P.iso(o)) return 'ontem';
    const [y, m, d] = iso.split('-');
    return d + '/' + m;
  };

  // ---------- mês selecionado ----------
  let agora = new Date();
  let sel = { y: agora.getFullYear(), m: agora.getMonth() };
  const chaveMes = (y, m) => y + '-' + String(m + 1).padStart(2, '0');
  const doMes = (y, m) => db.lancamentos.filter((l) => l.data.slice(0, 7) === chaveMes(y, m));
  const somar = (arr, tipo) => arr.reduce((s, l) => s + (l.tipo === tipo ? l.valor : 0), 0);
  const mesAnterior = (y, m) => (m === 0 ? { y: y - 1, m: 11 } : { y, m: m - 1 });
  const ehMesAtual = () => sel.y === agora.getFullYear() && sel.m === agora.getMonth();

  // dá para avançar até o último mês com lançamento (parcelas e contas futuras)
  function podeAvancar() {
    let ult = chaveMes(agora.getFullYear(), agora.getMonth());
    db.lancamentos.forEach((l) => { const k = l.data.slice(0, 7); if (k > ult) ult = k; });
    return chaveMes(sel.y, sel.m) < ult;
  }
  // app que ficou aberto na virada do dia ou do mês
  function conferirDia() {
    const n = new Date();
    if (P.iso(n) === P.iso(agora)) { agora = n; return; }
    const noAtual = ehMesAtual();
    agora = n;
    if (noAtual) sel = { y: n.getFullYear(), m: n.getMonth() };
    render();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) copiar(); else { relerSeMudou(); conferirDia(); } });
  setInterval(conferirDia, 60000);

  // ---------- tema ----------
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  function aplicarTema() {
    const t = db.cfg.tema === 'auto' ? (mq.matches ? 'dark' : 'light') : db.cfg.tema;
    document.documentElement.dataset.theme = t;
    $$('meta[name=theme-color]').forEach((m) => m.setAttribute('content', t === 'dark' ? '#0B1220' : '#F4F6F8'));
  }
  mq.addEventListener && mq.addEventListener('change', aplicarTema);
  aplicarTema();

  // ---------- camadas (botão voltar do Android) ----------
  const camadas = [];
  function abrirCamada(fechar) { camadas.push(fechar); history.pushState({ fg: camadas.length }, ''); }
  function trocarCamada(fechar) { const f = camadas.pop(); if (f) f(); camadas.push(fechar); history.replaceState({ fg: camadas.length }, ''); }
  function fecharTudo() { const n = camadas.length; while (camadas.length) camadas.pop()(); if (n) history.go(-n); }
  function fecharCamada() { if (camadas.length) history.back(); }
  window.addEventListener('popstate', () => { const f = camadas.pop(); if (f) f(); });

  // ---------- navegação ----------
  const TITULOS = { inicio: 'Início', extrato: 'Extrato', relatorios: 'Relatórios', ajustes: 'Ajustes' };
  let viewAtual = 'inicio';
  function ir(v) {
    if (!TITULOS[v]) return;
    viewAtual = v;
    $$('.view').forEach((el) => el.classList.toggle('ativa', el.id === 'v-' + v));
    $$('.nav .tab').forEach((t) => t.classList.toggle('on', t.dataset.ir === v));
    $('#titulo').textContent = TITULOS[v];
    $('#titulo').classList.toggle('hidden', v !== 'ajustes');
    $('#mes-switch').classList.toggle('hidden', v === 'ajustes');
    window.scrollTo({ top: 0 });
    render();
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-ir]');
    if (a) { e.preventDefault(); vibrar(); ir(a.dataset.ir); }
  });

  $('#mes-ant').onclick = () => { sel = mesAnterior(sel.y, sel.m); vibrar(); render(); };
  $('#mes-prox').onclick = () => { if (!podeAvancar()) return; sel = sel.m === 11 ? { y: sel.y + 1, m: 0 } : { y: sel.y, m: sel.m + 1 }; vibrar(); render(); };

  // ---------- privacidade ----------
  function aplicarPrivado() {
    document.body.classList.toggle('privado', !!db.cfg.privado);
    $('#btn-privado use').setAttribute('href', db.cfg.privado ? '#i-eyeoff' : '#i-eye');
  }
  $('#btn-privado').onclick = () => { db.cfg.privado = !db.cfg.privado; salvar(); aplicarPrivado(); vibrar(); };

  // ---------- render ----------
  function htmlLanc(l, noCartao) {
    const c = cat(l.categoria);
    const sinal = l.tipo === 'receita' ? '+ ' : l.tipo === 'transferencia' ? '' : '− ';
    const sub = [l.parcela ? `<b>${l.parcela.n}/${l.parcela.de}</b>` : '', l.repete ? 'todo mês' : '', l.aberto ? (l.data < hojeISO() ? `<b class="ruim">${l.tipo === 'receita' ? 'não recebido' : 'vencida'}</b>` : l.tipo === 'receita' ? 'a receber' : 'a pagar') : '', noCartao ? dataCurta(l.data) : '', l.pagaFatura ? 'Pagamento de fatura' : esc(c.nome), noCartao || !l.pagamento ? '' : esc(CT.nome(l.cartao) || pgNome(l.pagamento))].filter(Boolean).join(' · ');
    return `<div class="lanc" data-id="${l.id}">
      <div class="cat-ico" style="background:${c.cor}22">${esc(c.emoji)}</div>
      <div class="meio"><div class="desc">${esc(l.descricao || c.nome)}</div><div class="sub">${sub}</div></div>
      <div class="val tnum valor-sens ${l.tipo === 'receita' ? 'r' : l.tipo === 'transferencia' ? 't' : 'd'}">${sinal}${brl(l.valor).replace('− ', '')}</div>
    </div>`;
  }
  const ordenar = (arr) => arr.slice().sort((a, b) => (b.data.localeCompare(a.data)) || ((b.criadoEm || 0) - (a.criadoEm || 0)));

  function vazioHTML(titulo, texto, comExemplos) {
    return `<div class="vazio"><div class="ilustra"><svg><use href="#i-mic"/></svg></div><h3>${titulo}</h3><div>${texto}</div>
      ${comExemplos ? '<div class="exemplos"><span>"Diesel 250 no pix"</span><span>"Almoço 32 reais"</span><span>"Recebi 2 mil de comissão"</span></div>' : ''}</div>`;
  }

  function porCategoria(arr, tipo) {
    const m = {};
    arr.filter((l) => l.tipo === tipo).forEach((l) => { m[l.categoria] = (m[l.categoria] || 0) + l.valor; });
    return Object.entries(m).map(([id, v]) => ({ c: cat(id), id, v })).sort((a, b) => b.v - a.v);
  }

  function donutHTML(lista, total) {
    let acc = 0;
    const arcos = lista.map((x) => {
      const p = total ? (x.v / total) * 100 : 0;
      const gap = lista.length > 1 ? 0.6 : 0;
      const s = `<circle r="15.9155" cx="18" cy="18" fill="none" stroke="${x.c.cor}" stroke-width="4.2" stroke-dasharray="${Math.max(p - gap, 0.01)} ${100 - Math.max(p - gap, 0.01)}" stroke-dashoffset="${-acc}" stroke-linecap="butt"/>`;
      acc += p; return s;
    }).join('');
    const top = lista.slice(0, 5);
    const resto = lista.slice(5).reduce((s, x) => s + x.v, 0);
    const leg = top.map((x) => `<div class="it"><span class="bolinha" style="background:${x.c.cor}"></span><span class="nome">${esc(x.c.nome)}</span><span class="pct tnum">${Math.round((x.v / total) * 100)}%</span></div>`).join('')
      + (resto ? `<div class="it"><span class="bolinha" style="background:var(--text-3)"></span><span class="nome">Outras</span><span class="pct tnum">${Math.round((resto / total) * 100)}%</span></div>` : '');
    return `<div class="donut"><svg viewBox="0 0 36 36"><circle r="15.9155" cx="18" cy="18" fill="none" stroke="var(--surface-2)" stroke-width="4.2"/>${arcos}</svg>
      <div class="centro"><div><div class="k">Despesas</div><div class="v tnum valor-sens">${brlCurto(total)}</div></div></div></div><div class="legenda">${leg}</div>`;
  }

  function catRowsHTML(lista, total, limite) {
    return lista.slice(0, limite || 99).map((x) => `<div class="cat-row">
      <div class="cat-ico" style="background:${x.c.cor}22">${esc(x.c.emoji)}</div>
      <div class="meio"><div class="nome">${esc(x.c.nome)}</div><div class="barra"><i style="width:${total ? (x.v / total) * 100 : 0}%;background:${x.c.cor}"></i></div></div>
      <div class="dir"><div class="v tnum valor-sens">${brl(x.v)}</div><div class="p tnum">${total ? Math.round((x.v / total) * 100) : 0}%</div></div></div>`).join('');
  }

  function renderTopo() {
    const nomeMes = MESES[sel.m] + (sel.y !== agora.getFullYear() ? ' ' + sel.y : '');
    $('#mes-nome').title = 'Toque nas setas para trocar o mês';
    $('#mes-nome').textContent = nomeMes;
    $('#mes-prox').disabled = !podeAvancar();
    const h = agora.getHours();
    const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    $('#ola').textContent = viewAtual === 'ajustes' ? 'Versão ' + VERSAO : saud + (db.nome ? ', ' + db.nome : '') + ' 👋';
    document.title = 'FalaGrana';
  }

  function renderInicio() {
    const arr = doMes(sel.y, sel.m);
    const r = somar(arr, 'receita'), d = somar(arr, 'despesa');
    $('#h-saldo').textContent = brl(r - d);
    $('#h-rec').textContent = brl(r);
    $('#h-desp').textContent = brl(d);
    const cats = porCategoria(arr, 'despesa');
    $('#inicio-cats').innerHTML = cats.length ? `<div class="donut-wrap">${donutHTML(cats, d)}</div>` : vazioHTML('Nenhuma despesa neste mês', 'Toque no microfone e fale o primeiro gasto.', true);
    $('#inicio-ultimos').classList.remove('hidden');
    const passados = arr.filter((l) => l.data <= hojeISO());
    const ult = ordenar(passados.length ? passados : arr).slice(0, 8);
    $('#inicio-ultimos').innerHTML = ult.length ? ult.map(htmlLanc).join('') : `<div class="vazio" style="padding:22px">Os lançamentos do mês aparecem aqui.</div>`;
    CT.pintarInicio();
    requestAnimationFrame(caberNaTela);
  }
  // remove lançamentos que não cabem, para a tela inicial ficar sem rolagem
  function caberNaTela() {
    if (viewAtual !== 'inicio') return;
    const lista = $('#inicio-ultimos');
    const itens = $$('.lanc', lista);
    const limite = window.innerHeight - $('.nav').offsetHeight - 2;
    $('.sec-ult').classList.remove('hidden');
    for (let i = itens.length - 1; i >= 0; i--) {
      if (lista.getBoundingClientRect().bottom + window.scrollY <= limite) break;
      itens[i].remove();
    }
    if (itens.length && !lista.querySelector('.lanc')) { $('.sec-ult').classList.add('hidden'); lista.classList.add('hidden'); }
  }
  window.addEventListener('resize', () => { if (viewAtual === 'inicio') renderInicio(); });

  let filtro = 'todos', busca = '';
  function renderExtrato() {
    const arr = doMes(sel.y, sel.m);
    const catsMes = [...new Set(arr.filter((l) => l.tipo !== 'transferencia').map((l) => l.categoria))].map(cat);
    const chips = [{ id: 'todos', n: 'Todos' }, { id: 'despesa', n: 'Despesas' }, { id: 'receita', n: 'Receitas' }].concat(arr.some((l) => l.tipo === 'transferencia') ? [{ id: 'transferencia', n: '🔄 Transferências' }] : [], catsMes.map((c) => ({ id: 'c:' + c.id, n: c.emoji + ' ' + c.nome })));
    if (!chips.find((c) => c.id === filtro)) filtro = 'todos';
    $('#chips-filtro').innerHTML = chips.map((c) => `<button class="chip ${c.id === filtro ? 'on' : ''}" data-f="${c.id}">${esc(c.n)}</button>`).join('');
    const b = P.norm(busca);
    let lista = arr.filter((l) => {
      if (filtro === 'despesa' && l.tipo !== 'despesa') return false;
      if (filtro === 'receita' && l.tipo !== 'receita') return false;
      if (filtro === 'transferencia' && l.tipo !== 'transferencia') return false;
      if (filtro.startsWith('c:') && l.categoria !== filtro.slice(2)) return false;
      if (b && !P.norm([l.descricao, cat(l.categoria).nome, l.fala, pgNome(l.pagamento), String(l.valor).replace('.', ',')].join(' ')).includes(b)) return false;
      return true;
    });
    $('#f-rec').textContent = brl(somar(lista, 'receita'));
    $('#f-desp').textContent = brl(somar(lista, 'despesa'));
    lista = ordenar(lista);
    if (!lista.length) { $('#extrato-lista').innerHTML = arr.length ? vazioHTML('Nada encontrado', 'Tente outra busca ou filtro.') : vazioHTML('Extrato vazio', 'Fale seu primeiro lançamento do mês.', true); return; }
    const grupos = {};
    lista.forEach((l) => { (grupos[l.data] = grupos[l.data] || []).push(l); });
    $('#extrato-lista').innerHTML = Object.keys(grupos).map((dt) => {
      const g = grupos[dt];
      const liq = somar(g, 'receita') - somar(g, 'despesa');
      return `<div class="dia-cab"><span>${dataBonita(dt)}</span><span class="tnum valor-sens">${brl(liq)}</span></div><div class="grupo card lista">${g.map(htmlLanc).join('')}</div>`;
    }).join('');
  }
  $('#chips-filtro').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) { filtro = c.dataset.f; vibrar(); renderExtrato(); } });
  $('#busca').addEventListener('input', (e) => { busca = e.target.value; renderExtrato(); });

  function renderRelatorios() {
    const arr = doMes(sel.y, sel.m);
    const ant = mesAnterior(sel.y, sel.m);
    const arrA = doMes(ant.y, ant.m);
    const r = somar(arr, 'receita'), d = somar(arr, 'despesa');
    const dA = somar(arrA, 'despesa'), rA = somar(arrA, 'receita');
    const diasMes = new Date(sel.y, sel.m + 1, 0).getDate();
    const diasCorridos = ehMesAtual() ? agora.getDate() : diasMes;
    // no mês atual a média usa só o que já aconteceu; previstos e parcelas entram na projeção pelo valor certo
    const feitos = ehMesAtual() ? arr.filter((l) => l.data <= hojeISO()) : arr;
    const media = somar(feitos, 'despesa') / diasCorridos;
    const projecao = d + (somar(feitos.filter((l) => !l.parcela), 'despesa') / diasCorridos) * (diasMes - diasCorridos);
    const variacao = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);
    const vD = variacao(d, dA), vR = variacao(r, rA);
    const despesas = arr.filter((l) => l.tipo === 'despesa');
    const maior = despesas.slice().sort((a, b) => b.valor - a.valor)[0];
    const sVar = (v, inverso) => v == null ? `<div class="s">sem mês anterior</div>` : `<div class="s ${(v > 0) !== !!inverso ? 'up' : 'down'}">${v > 0 ? '▲' : v < 0 ? '▼' : '='} ${Math.abs(v)}% vs ${MESES_C[ant.m]}</div>`;
    $('#kpis').innerHTML = `
      <div class="card kpi"><div class="k">💸 Despesas</div><div class="v tnum valor-sens">${brl(d)}</div>${sVar(vD)}</div>
      <div class="card kpi"><div class="k">💰 Receitas</div><div class="v tnum valor-sens" style="color:var(--green)">${brl(r)}</div>${sVar(vR, true)}</div>
      <div class="card kpi"><div class="k">📅 Média por dia</div><div class="v tnum valor-sens">${brl(media || 0)}</div><div class="s">${diasCorridos} dias ${ehMesAtual() ? 'até hoje' : 'no mês'}</div></div>
      ${ehMesAtual()
        ? `<div class="card kpi"><div class="k">🔮 Projeção do mês</div><div class="v tnum valor-sens">${brl(projecao || 0)}</div><div class="s">ritmo atual + previstos</div></div>`
        : `<div class="card kpi"><div class="k">🔝 Maior gasto</div><div class="v tnum valor-sens">${maior ? brl(maior.valor) : '—'}</div><div class="s">${maior ? esc(maior.descricao || cat(maior.categoria).nome) : '—'}</div></div>`}`;
    const cats = porCategoria(arr, 'despesa');
    const catsA = porCategoria(arrA, 'despesa');
    if (cats.length) {
      const top = cats[0];
      const topA = catsA.find((x) => x.id === top.id);
      const vv = topA ? variacao(top.v, topA.v) : null;
      $('#insight').innerHTML = `<div class="ico">${esc(top.c.emoji)}</div><div class="t"><b>${esc(top.c.nome)}</b> foi o maior gasto do mês: <b class="valor-sens">${brl(top.v)}</b>, ${Math.round((top.v / d) * 100)}% das despesas.${vv != null ? ` ${vv > 0 ? 'Subiu' : vv < 0 ? 'Caiu' : 'Ficou igual'}${vv ? ' ' + Math.abs(vv) + '%' : ''} em relação a ${MESES[ant.m]}.` : ''}${r ? ` Você gastou <b>${Math.round((d / r) * 100)}%</b> do que entrou.` : ''}</div>`;
      $('#insight-sec').classList.remove('hidden');
      $('#rel-donut').innerHTML = donutHTML(cats, d);
      $('#rel-cats').innerHTML = catRowsHTML(cats, d);
      $('#rel-cats').classList.remove('hidden');
    } else {
      $('#insight-sec').classList.add('hidden');
      $('#rel-donut').innerHTML = vazioHTML('Sem despesas no mês', 'Os gráficos aparecem assim que houver lançamentos.');
      $('#rel-cats').classList.add('hidden');
    }
    // 6 meses
    const meses = [];
    let p = { y: sel.y, m: sel.m };
    for (let i = 0; i < 6; i++) { meses.unshift(p); p = mesAnterior(p.y, p.m); }
    const dados = meses.map((x) => { const a = doMes(x.y, x.m); return { x, r: somar(a, 'receita'), d: somar(a, 'despesa') }; });
    const max = Math.max(1, ...dados.map((x) => Math.max(x.r, x.d)));
    $('#rel-6m').innerHTML = `<div class="grade">${dados.map((x, i) => `<div class="col ${i === 5 ? 'atual' : ''}"><div class="par"><div class="b r" style="height:${(x.r / max) * 100}%"></div><div class="b d" style="height:${(x.d / max) * 100}%"></div></div><div class="lbl">${MESES_C[x.x.m]}</div></div>`).join('')}</div>
      <div class="leg2"><span><i style="background:var(--brand-2)"></i>Receitas</span><span><i style="background:#FB7185"></i>Despesas</span></div>`;
    // pagamento
    const pg = {};
    despesas.forEach((l) => { const k = l.pagamento || 'nd'; pg[k] = (pg[k] || 0) + l.valor; });
    const pgl = Object.entries(pg).sort((a, b) => b[1] - a[1]);
    $('#rel-pg').innerHTML = pgl.length ? pgl.map(([k, v]) => {
      const p2 = PG.find((x) => x.id === k);
      return `<div class="pg-row"><div class="cat-ico" style="background:var(--surface-2)">${p2 ? p2.e : '❔'}</div><div class="nome">${p2 ? p2.nome : 'Não informado'}<div class="barra"><i style="width:${(v / d) * 100}%;background:var(--brand-2)"></i></div></div><div class="dir" style="text-align:right"><div class="tnum valor-sens" style="font-weight:700">${brl(v)}</div><div class="tnum" style="font-size:12px;color:var(--text-3)">${Math.round((v / d) * 100)}%</div></div></div>`;
    }).join('') : `<div class="vazio" style="padding:20px">Sem despesas no mês.</div>`;
    CM.pintarRelatorio(chaveMes(sel.y, sel.m));
  }

  function renderAjustes() {
    $('#aj-nome-v').textContent = db.nome || 'Toque para definir';
    $$('#seg-tema button').forEach((b) => b.classList.toggle('on', b.dataset.v === db.cfg.tema));
    $('#sw-revisar').classList.toggle('on', !!db.cfg.revisar);
    $('#sw-falar').classList.toggle('on', !!db.cfg.falar);
    $('#sw-ouvir').classList.toggle('on', pelaNuvem());
    $('#sw-vozh').classList.toggle('on', db.cfg.vozHumana === true);
    $('#aj-vozh').classList.toggle('hidden', NO_CLAUDE || !(window.FG_CONFIG || {}).vozHumanaUrl);
    CT.pintarAjustes();
    CM.pintarAjustes();
    $('#aj-backup-t2').textContent = db.ultimoBackup ? 'Último backup: ' + new Date(db.ultimoBackup).toLocaleDateString('pt-BR') : 'Nenhum backup feito ainda';
    const ord = db.categorias.filter((c) => c.tipo !== 'transferencia').sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'despesa' ? -1 : 1));
    $('#aj-cats').innerHTML = ord.map((c) => `<button class="aj" data-cat="${c.id}"><div class="ico" style="background:${c.cor}22">${esc(c.emoji)}</div><div class="meio"><div class="t1">${esc(c.nome)}</div><div class="t2">${c.tipo === 'receita' ? 'Receita' : 'Despesa'}${(c.palavras || []).length ? ' · ' + c.palavras.slice(0, 4).map(esc).join(', ') + (c.palavras.length > 4 ? '…' : '') : ''}</div></div><svg class="chev" width="18" height="18"><use href="#i-right"/></svg></button>`).join('');
  }

  function render() {
    renderTopo();
    if (viewAtual === 'inicio') renderInicio();
    if (viewAtual === 'extrato') renderExtrato();
    if (viewAtual === 'relatorios') renderRelatorios();
    if (viewAtual === 'ajustes') renderAjustes();
    CO.pintar();
  }

  // clicar num lançamento abre edição
  document.addEventListener('click', (e) => {
    const l = e.target.closest('.lanc');
    if (!l) return;
    const lanc = db.lancamentos.find((x) => x.id === l.dataset.id);
    if (lanc) { vibrar(); abrirSheet(lanc); }
  });

  // ---------- toast ----------
  let toastT;
  function toast(html, acoes = [], ms = 5000, erro) {
    const t = $('#toast');
    $('#toast-msg').innerHTML = html;
    t.querySelector('.ok').style.background = erro ? '#E11D48' : '';
    t.querySelector('.ok use').setAttribute('href', erro ? '#i-x' : '#i-check');
    $('#toast-acoes').innerHTML = '';
    acoes.forEach((a) => {
      const b = document.createElement('button');
      b.textContent = a.label;
      b.onclick = () => { esconderToast(); a.fn(); };
      $('#toast-acoes').appendChild(b);
    });
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(esconderToast, ms);
  }
  const esconderToast = () => $('#toast').classList.remove('on');

  // ---------- diálogo ----------
  function dialogo({ t, p, sim = 'Confirmar', nao = 'Cancelar', perigo, input }) {
    return new Promise((res) => {
      const d = $('#dialog');
      $('#dlg-t').textContent = t; $('#dlg-p').textContent = p || '';
      $('#dlg-sim').textContent = sim; $('#dlg-nao').textContent = nao;
      $('#dlg-sim').className = 'btn ' + (perigo ? 'perigo' : 'pri');
      $('#dlg-sim').style.width = '';
      $('#dlg-campo').classList.toggle('hidden', input == null);
      if (input != null) { $('#dlg-input').value = input; setTimeout(() => $('#dlg-input').focus(), 120); }
      d.classList.add('on');
      const fim = (v) => { d.classList.remove('on'); $('#dlg-sim').onclick = $('#dlg-nao').onclick = null; res(v); };
      $('#dlg-sim').onclick = () => fim(input != null ? $('#dlg-input').value.trim() : true);
      $('#dlg-nao').onclick = () => fim(input != null ? null : false);
    });
  }

  // ---------- recursos do Claude (só na prévia em artefato) ----------
  const NO_CLAUDE = !!(window.claude && typeof window.claude.use === 'function');
  let capDict = null, capTts = null, capDown = null;
  if (NO_CLAUDE) {
    window.claude.use('dictation').then((d) => { capDict = d; }).catch(() => {});
    window.claude.use('tts').then(async (t) => {
      capTts = t;
      if (!t || !t.soundButton) return;
      const slot = $('#som-claude');
      slot.classList.remove('hidden'); // precisa estar na tela para o Claude encaixar o botão
      const dele = await t.soundButton(slot, { tone: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light' }).catch(() => false);
      slot.classList.toggle('hidden', !dele);
      document.body.classList.toggle('com-som', !!dele);
    }).catch(() => {});
    window.claude.use('downloads').then((d) => { capDown = d; }).catch(() => {});
  }

  // ---------- falar (TTS) ----------
  function falar(txt) {
    if (!db.cfg.falar) return;
    if (capTts) { capTts.speak(txt, { language: 'pt-BR' }).catch(() => {}); return; }
    if (NO_CLAUDE) return;
    if (db.cfg.vozHumana === true && navigator.onLine && location.protocol === 'https:') { falarHumano(txt).catch(() => falarCelular(txt)); return; }
    falarCelular(txt);
  }
  const cacheVoz = new Map();
  let audioAtual = null;
  async function falarHumano(txt) {
    let url = cacheVoz.get(txt);
    if (!url) {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 7000);
      const r = await fetch(window.FG_CONFIG.vozHumanaUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto: txt }), signal: ctl.signal });
      clearTimeout(to);
      if (!r.ok) throw new Error('voz ' + r.status);
      url = URL.createObjectURL(await r.blob());
      if (cacheVoz.size > 40) cacheVoz.clear();
      cacheVoz.set(txt, url);
    }
    if (audioAtual) audioAtual.pause();
    audioAtual = new Audio(url);
    await audioAtual.play();
  }
  function falarCelular(txt) {
    if (!('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(txt);
      u.lang = 'pt-BR'; u.rate = 1.05;
      const v = speechSynthesis.getVoices().find((x) => /pt[-_]BR/i.test(x.lang));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  const valorFalado = (v) => {
    const r = Math.floor(v + 1e-9), c = Math.round((v - r) * 100);
    let s = r ? r + (r === 1 ? ' real' : ' reais') : '';
    if (c) s += (s ? ' e ' : '') + c + (c === 1 ? ' centavo' : ' centavos');
    return s || 'zero reais';
  };

  // ---------- lançar ----------
  let ultimoId = null;
  const doGrupo = (g) => db.lancamentos.filter((x) => x.parcela && x.parcela.grupo === g);
  const total = (f) => Math.round(f.reduce((a, x) => a + x.valor, 0) * 100) / 100;
  // cria um lançamento, ou um por mês quando é parcelado; devolve o que foi criado
  function criar(l) {
    const ms = Date.now(), n = Math.max(1, Math.min(72, l.parcelas || 1));
    const base = { tipo: l.tipo, categoria: l.categoria, pagamento: l.pagamento || null, descricao: l.descricao || '', origem: l.origem || 'manual' };
    if (l.fala) base.fala = l.fala;
    if (l.cartao && l.pagamento === 'credito' && l.tipo !== 'transferencia') base.cartao = l.cartao;
    if (l.pagaFatura) base.pagaFatura = l.pagaFatura;
    // em aberto: o que vence depois de hoje, ou o que a pessoa disse que ainda vai pagar
    const situacao = (x) => { if (x.cartao || x.tipo === 'transferencia') return x; if (l.pago) x.pagoEm = hojeISO(); else if (x.data > hojeISO() || l.aberto) x.aberto = true; return x; };
    if (l.repete === true) {
      const grupo = uid(), mod = Object.assign({ criadoEm: ms, atualizadoEm: ms, valor: l.valor, repete: { grupo, dia: +l.data.slice(8) } }, base);
      const novos = Array.from({ length: 12 }, (_, i) => CO.mesDoGrupo(mod, CO.somaMes(l.data.slice(0, 7), i)));
      novos.forEach((x, i) => { if (i && !x.cartao) x.aberto = true; else situacao(x); });
      db.lancamentos.push(...novos); return novos;
    }
    if (n === 1) {
      const novo = situacao(Object.assign({ id: uid(), criadoEm: ms, atualizadoEm: ms, data: l.data, valor: l.valor }, base));
      db.lancamentos.push(novo); return [novo];
    }
    const grupo = uid();
    const novos = P.dividirParcelas(l.valor, n, l.data, l.valorParcela).map((p) => Object.assign({ id: uid() + p.n, criadoEm: ms, atualizadoEm: ms, data: p.data, valor: p.valor, parcela: { grupo, n: p.n, de: n, compra: l.data } }, base)).map(situacao);
    db.lancamentos.push(...novos); return novos;
  }
  const resumo = (l) => `${esc(cat(l.categoria).nome)}${l.pagamento ? ' · ' + esc(CT.nome(l.cartao) || pgNome(l.pagamento)) : ''} · ${l.aberto ? (l.tipo === 'receita' ? 'a receber ' : 'a pagar ') : ''}${dataCurta(l.data)}`;

  async function salvarNovos(lista, msgVoz) {
    // mesmo dia, valor, categoria e descrição de um que já existe: pergunta antes de anotar outra vez
    const ja = lista.map((l) => db.lancamentos.find((o) => !o.venda && o.tipo === l.tipo && o.categoria === l.categoria && P.norm(o.descricao) === P.norm(l.descricao)
      && (o.parcela ? o.parcela.compra === l.data && o.parcela.de === l.parcelas && Math.abs(total(doGrupo(o.parcela.grupo)) - l.valor) < 0.01 : !(l.parcelas > 1) && o.data === l.data && o.valor === l.valor))).find(Boolean);
    if (ja) {
      if (msgVoz) falar('Atenção. Esse lançamento parece repetido. Quer anotar de novo?');
      vibrar(40);
      const sim = await dialogo({ t: 'Parece repetido', p: `Já existe ${brl(ja.valor)} · ${ja.descricao || cat(ja.categoria).nome} · ${dataCurta(ja.data)}. Quer anotar ${lista.length > 1 ? 'todos assim mesmo' : 'de novo'}?`, sim: 'Anotar de novo', nao: 'Não anotar' });
      if (!sim) { toast('<b>Não anotei de novo</b>O lançamento que já existia continua igual.', [], 5000); return; }
    }
    const feitos = lista.map(criar);
    const prim = feitos[0][0];
    ultimoId = prim.id;
    salvar();
    const [y, m] = prim.data.split('-').map(Number);
    sel = { y, m: m - 1 };
    render(); vibrar([10, 40, 18]);
    const desfazer = { label: 'Desfazer', fn: () => remover(feitos.flat(), 'Lançamento desfeito') };
    const c = cat(prim.categoria);
    if (feitos.length > 1) {
      toast(`<b>${feitos.length} lançamentos anotados</b>` + feitos.map((f) => brl(total(f)) + ' ' + esc(cat(f[0].categoria).nome)).join(' · '), [desfazer], 8000);
      if (msgVoz) falar(`Anotei ${feitos.length} lançamentos. ` + feitos.map((f) => `${valorFalado(total(f))}, ${cat(f[0].categoria).nome}`).join('. ') + '.');
    } else if (prim.repete) {
      toast(`<b>${brl(prim.valor)} todo mês, dia ${prim.repete.dia}</b>${esc(prim.descricao || c.nome)} · a partir de ${dataCurta(prim.data)}`, [desfazer], 8000);
      if (msgVoz) falar(`Anotado. ${prim.descricao || c.nome}, ${valorFalado(prim.valor)}, todo mês no dia ${prim.repete.dia}.`);
    } else if (feitos[0].length > 1) {
      const f = feitos[0], ult = f[f.length - 1];
      toast(`<b>${f.length}x de ${brl(ult.valor)}</b>Total ${brl(total(f))} · ${esc(CT.nome(f[0].cartao) || c.nome)} · até ${MESES_C[+ult.data.slice(5, 7) - 1]}/${ult.data.slice(2, 4)}`, [desfazer], 8000);
      if (msgVoz) falar(`Anotado. ${f.length} parcelas de ${valorFalado(ult.valor)}. Total de ${valorFalado(total(f))}${f[0].cartao ? ', no ' + CT.nome(f[0].cartao) : ''}.`);
    } else if (prim.tipo === 'transferencia') {
      toast(`<b>${brl(prim.valor)} anotado</b>Não conta como gasto novo.`, [{ label: 'É gasto', fn: () => {
        const x = db.lancamentos.find((k) => k.id === prim.id); if (!x) return;
        x.tipo = 'despesa'; x.categoria = 'outros-d'; x.atualizadoEm = Date.now(); salvar(); render(); toast('<b>Agora conta como gasto</b>');
      } }, desfazer], 9000);
      if (msgVoz) falar(`Anotado. ${valorFalado(prim.valor)}, sem contar como gasto novo.`);
    } else {
      toast(`<b>${brl(prim.valor)} anotado</b>${resumo(prim)}`, [{ label: 'Editar', fn: () => abrirSheet(db.lancamentos.find((x) => x.id === prim.id)) }, desfazer], 6000);
      if (msgVoz) falar(`Anotado. ${valorFalado(prim.valor)}, ${c.nome}${prim.tipo === 'receita' ? ', receita' : ''}${prim.cartao ? ', no ' + CT.nome(prim.cartao) : ''}${prim.aberto ? `, para ${prim.tipo === 'receita' ? 'receber' : 'pagar'} no dia ${+prim.data.slice(8)} de ${MESES[+prim.data.slice(5, 7) - 1]}` : ''}.`);
    }
  }
  async function atualizarLanc(l) {
    const i = db.lancamentos.findIndex((x) => x.id === l.id);
    if (i < 0) return;
    const v = db.lancamentos[i], CP = ['tipo', 'valor', 'categoria', 'descricao', 'pagamento', 'cartao'];
    if (l.repete && (l.data !== v.data || CP.some((k) => (l[k] || '') !== (v[k] || '')))) {
      const prox = db.lancamentos.filter((x) => x.repete && x.repete.grupo === l.repete.grupo && x.data > v.data && !x.pagoEm);
      if (prox.length && await dialogo({ t: 'Mudar as próximas também?', p: 'Esta conta se repete todo mês.', sim: 'Esta e as próximas', nao: 'Só esta' })) {
        const dia = l.data === v.data ? l.repete.dia : +l.data.slice(8);
        l.repete.dia = dia;
        prox.forEach((x) => { const novo = CO.mesDoGrupo(Object.assign({}, x, { repete: Object.assign({}, x.repete, { dia }) }), x.data.slice(0, 7)); CP.forEach((k) => { if (l[k] == null) delete x[k]; else x[k] = l[k]; }); if (x.cartao || x.tipo === 'transferencia') delete x.aberto; else x.aberto = true; x.pagamento = l.pagamento || null; x.data = novo.data; x.repete = novo.repete; x.atualizadoEm = Date.now(); });
      }
    }
    l.atualizadoEm = Date.now(); db.lancamentos[i] = l; ultimoId = l.id;
    salvar(); render(); vibrar();
    toast(`<b>${brl(l.valor)} atualizado</b>${resumo(l)}`, [], 5000);
  }
  function remover(lista, msg) {
    const ids = new Set(lista.map((x) => x.id));
    const fora = db.lancamentos.filter((x) => ids.has(x.id));
    if (!fora.length) return;
    db.lancamentos = db.lancamentos.filter((x) => !ids.has(x.id));
    salvar(); render();
    toast(`<b>${msg}</b>`, [{ label: 'Desfazer', fn: () => { db.lancamentos.push(...fora); fora.forEach((x) => { if (x.repete) db.lancamentos.forEach((y) => { if (y.repete && y.repete.grupo === x.repete.grupo) delete y.repete.fim; }); }); salvar(); render(); } }], 6000);
  }
  async function excluir(id) {
    const l = db.lancamentos.find((x) => x.id === id);
    if (!l) return;
    if (l.repete) {
      const g = db.lancamentos.filter((x) => x.repete && x.repete.grupo === l.repete.grupo), prox = g.filter((x) => x.data >= l.data);
      const todas = await dialogo({ t: 'Excluir conta que se repete?', p: 'O que já passou continua no extrato. Dá para desfazer depois.', sim: 'Esta e as próximas', nao: 'Só esta', perigo: true });
      if (todas) g.forEach((x) => { x.repete.fim = true; }); // sem isso o app criaria os meses de novo
      return remover(todas ? prox : [l], todas ? 'Conta encerrada' : 'Lançamento excluído');
    }
    const g = l.parcela ? doGrupo(l.parcela.grupo) : [l];
    if (g.length > 1) {
      const todas = await dialogo({ t: 'Excluir parcelas?', p: `Esta é a parcela ${l.parcela.n} de ${l.parcela.de}. Dá para desfazer depois.`, sim: `Todas (${g.length})`, nao: 'Só esta', perigo: true });
      remover(todas ? g : [l], todas ? 'Parcelas excluídas' : 'Parcela excluída');
      return;
    }
    remover([l], 'Lançamento excluído');
  }

  // ---------- sheet de lançamento ----------
  let sh = null;
  function abrirSheet(l, opts = {}) {
    esconderToast();
    sh = Object.assign({ tipo: 'despesa', valor: null, categoria: null, pagamento: null, data: hojeISO(), descricao: '', origem: 'manual' }, JSON.parse(JSON.stringify(l || {})));
    if (!sh.categoria) sh.categoria = sh.tipo === 'receita' ? 'outros-r' : 'outros-d';
    $('#sh-titulo').textContent = sh.id ? 'Editar lançamento' : (opts.titulo || 'Novo lançamento');
    $('#sh-fala').classList.toggle('hidden', !sh.fala);
    $('#sh-fala span').textContent = sh.fala ? '"' + sh.fala + '"' : '';
    $('#sh-venda').classList.toggle('hidden', !!sh.id || !!sh.valor || !db.comissao.ativo);
    $('#sh-valor').value = fmtInput(sh.valor);
    $('#sh-desc').value = sh.descricao || '';
    $('#sh-data').value = sh.data;
    $('#sh-excluir').classList.toggle('hidden', !sh.id);
    $('#sh-parc').value = sh.parcelas || 1;
    $('#sh-parc-info').classList.toggle('hidden', !sh.parcela);
    if (sh.repete && sh.id) { $('#sh-parc-info').classList.remove('hidden'); $('#sh-parc-info').textContent = 'Esta conta se repete todo mês.'; }
    sh.auto = !sh.id && !sh.aberto; $('#sh-aberto').checked = !!sh.aberto || (!sh.id && sh.data > hojeISO()); $('#sh-repete').checked = sh.repete === true;
    if (sh.parcela) $('#sh-parc-info').textContent = `Parcela ${sh.parcela.n} de ${sh.parcela.de}. A mudança vale só para esta.`;
    pintarSheet(); ajustarValor();
    const fechar = () => { $('#sheet').classList.remove('on'); $('#scrim').classList.remove('on'); document.activeElement && document.activeElement.blur(); };
    if (opts.trocar) trocarCamada(fechar); else abrirCamada(fechar);
    $('#scrim').classList.add('on'); $('#sheet').classList.add('on');
    $('#sheet').scrollTop = 0;
    if (!sh.valor) setTimeout(() => $('#sh-valor').focus(), 350);
  }
  function pintarSheet() {
    $$('#sh-tipo button').forEach((b) => { b.classList.toggle('on', b.dataset.v === sh.tipo); b.setAttribute('aria-pressed', b.dataset.v === sh.tipo); });
    $('#sh-campo-cat').classList.toggle('hidden', sh.tipo === 'transferencia');
    $('#sh-transf').classList.toggle('hidden', sh.tipo !== 'transferencia');
    $('#sh-campo-parc').classList.toggle('hidden', !!sh.id || sh.tipo !== 'despesa');
    pintarParc();
    const cats = db.categorias.filter((c) => c.tipo === sh.tipo);
    if (!cats.find((c) => c.id === sh.categoria)) sh.categoria = (cats.find((c) => c.id.startsWith('outros')) || cats[0]).id;
    $('#sh-cats').innerHTML = cats.map((c) => `<button class="gc ${c.id === sh.categoria ? 'on' : ''}" data-c="${c.id}"><span class="e">${esc(c.emoji)}</span>${esc(c.nome)}</button>`).join('');
    CT.pintarFicha(sh);
    $('#sh-pg').innerHTML = PG.map((p) => `<button class="chip ${p.id === sh.pagamento ? 'on' : ''}" data-p="${p.id}">${p.e} ${p.nome}</button>`).join('');
  }
  $('#sh-cartoes').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) { sh.cartao = sh.cartao === b.dataset.c ? null : b.dataset.c; sh.semCartao = !sh.cartao; vibrar(); pintarSheet(); } };
  const podeAbrir = () => sh.tipo !== 'transferencia' && !(sh.cartao && sh.pagamento === 'credito');
  $('#sh-aberto').onchange = () => { sh.auto = false; };
  $('#sh-data').addEventListener('input', () => { if (sh && sh.auto) $('#sh-aberto').checked = $('#sh-data').value > hojeISO(); });
  const nParc = () => Math.max(1, Math.min(72, parseInt($('#sh-parc').value, 10) || 1));
  function pintarParc() {
    $('#sh-c-aberto').classList.toggle('hidden', !podeAbrir());
    $('#sh-c-aberto span').textContent = sh.tipo === 'receita' ? 'Ainda não recebi' : 'Ainda não paguei';
    $('#sh-c-repete').classList.toggle('hidden', !!sh.id || sh.tipo === 'transferencia' || (sh.tipo === 'despesa' && nParc() > 1));
    const n = nParc(), v = parseValor($('#sh-valor').value), dica = $('#sh-parc-dica');
    if (n < 2) dica.textContent = 'À vista. Se for parcelado, o valor acima é o total.';
    else if (!v) dica.textContent = 'Coloque o total da compra no valor.';
    else dica.textContent = `${n}x de ${brl(P.dividirParcelas(v, n, sh.data)[n - 1].valor)}, uma por mês`;
  }
  const mudarParc = (d) => { $('#sh-parc').value = Math.max(1, Math.min(72, nParc() + d)); vibrar(); pintarParc(); };
  $('#sh-parc-menos').onclick = () => mudarParc(-1);
  $('#sh-parc-mais').onclick = () => mudarParc(1);
  $('#sh-parc').addEventListener('input', pintarParc);
  $('#sh-valor').addEventListener('input', pintarParc);
  $('#sh-tipo').onclick = (e) => { const b = e.target.closest('button'); if (b) { sh.tipo = b.dataset.v; vibrar(); pintarSheet(); } };
  $('#sh-cats').onclick = (e) => { const b = e.target.closest('.gc'); if (b) { sh.categoria = b.dataset.c; vibrar(); pintarSheet(); } };
  $('#sh-pg').onclick = (e) => { const b = e.target.closest('.chip'); if (b) { sh.pagamento = sh.pagamento === b.dataset.p ? null : b.dataset.p; vibrar(); pintarSheet(); } };
  const ajustarValor = () => { const el = $('#sh-valor'); el.style.width = Math.max(3, (el.value || el.placeholder).length + 0.5) + 'ch'; };
  $('#sh-valor').addEventListener('input', ajustarValor);
  $('#sh-valor').addEventListener('blur', () => { const v = parseValor($('#sh-valor').value); if (v) $('#sh-valor').value = fmtInput(v); ajustarValor(); });
  $('#sh-salvar').onclick = () => {
    const v = parseValor($('#sh-valor').value);
    if (!v || v <= 0) { $('#sh-valor').focus(); toast('<b>Informe o valor</b>Ex.: 80,00', [], 2500, true); vibrar(40); return; }
    const np = sh.tipo === 'despesa' ? nParc() : 1;
    if (v !== sh.valor || np !== sh.parcelas) sh.valorParcela = null;
    sh.valor = v; sh.parcelas = np;
    sh.descricao = $('#sh-desc').value.trim();
    sh.data = $('#sh-data').value || hojeISO();
    const emAberto = podeAbrir() && $('#sh-aberto').checked, antes = sh.aberto;
    if (!sh.id) { sh.aberto = emAberto; sh.pago = podeAbrir() && !emAberto && sh.data > hojeISO(); sh.repete = $('#sh-repete').checked && !$('#sh-c-repete').classList.contains('hidden'); }
    else if (emAberto) { sh.aberto = true; delete sh.pagoEm; }
    else { delete sh.aberto; if (podeAbrir() && !sh.pagoEm && (antes || sh.data > hojeISO())) sh.pagoEm = hojeISO(); }
    const l = Object.assign({}, sh);
    fecharCamada();
    if (!l.cartao || l.pagamento !== 'credito') delete l.cartao;
    if (l.id) { ['parcelas', 'valorParcela', 'duvida', 'semCartao', 'fatura', 'auto', 'pago'].forEach((k) => delete l[k]); atualizarLanc(l); } else salvarNovos([l]);
  };
  $('#sh-excluir').onclick = async () => {
    const id = sh.id;
    fecharCamada();
    excluir(id);
  };
  $('#scrim').onclick = () => fecharCamada();

  // ---------- voz ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, ouvindo = false, vozAberta = false;
  // ouvir pela nuvem: para celular em que o serviço de voz do Android não responde. Vale só para este aparelho
  const K_OUVIR = 'falagrana:ouvir', pelaNuvem = () => !SR || lerChave(K_OUVIR) === 'nuvem';
  let grav = null, vezVoz = 0, semFala = 0, vigiaVoz = 0;
  const elVoz = $('#voz');
  function estadoVoz(t) { $('#voz-estado').textContent = t; }
  function falaVoz(t, dica) { const f = $('#voz-fala'); f.textContent = t; f.classList.toggle('dica', !!dica); }

  function abrirVoz(pergunta) {
    vibrar(15);
    if (vozAberta) return;
    vozAberta = true; esconderToast();
    $('#voz-resposta').innerHTML = '';
    $('#voz-exemplos').classList.remove('hidden');
    $('#voz-texto').value = '';
    falaVoz('Fale o gasto, a receita ou uma pergunta', true);
    elVoz.classList.add('on');
    abrirCamada(fecharVozUI);
    if (typeof pergunta === 'string') { falaVoz(pergunta); processar(pergunta, 'texto'); } else ouvir();
  }
  function ajudaMic() {
    estadoVoz('Microfone bloqueado'); falaVoz('', true);
    $('#voz-exemplos').classList.add('hidden');
    window.FGMic.mostrar({ el: $('#voz-resposta'), ios: ehIOS, dentroDeApp: ehWebViewApp, ok: () => { if (!vozAberta) return; $('#voz-resposta').innerHTML = ''; falaVoz('Pode falar…', true); ouvir(); } });
  }
  function fecharVozUI() {
    window.FGMic.esquecer();
    vozAberta = false;
    pararOuvir();
    elVoz.classList.remove('on', 'ouvindo');
    try { speechSynthesis.cancel(); } catch (e) {}
    document.activeElement && document.activeElement.blur();
  }
  let dictLigado = false, dictFinal = '';
  function ligarDict() {
    if (dictLigado || !capDict) return;
    dictLigado = true;
    capDict.onPartial(({ text }) => { if (vozAberta) { falaVoz((dictFinal + ' ' + text).trim() || '…'); $('#voz-exemplos').classList.add('hidden'); } });
    capDict.onFinal(({ text }) => { dictFinal = (dictFinal + ' ' + text).trim(); if (vozAberta) falaVoz(dictFinal); });
    capDict.onState(({ state }) => {
      if (state === 'listening') { ouvindo = true; elVoz.classList.add('ouvindo'); estadoVoz('Ouvindo…'); return; }
      ouvindo = false; elVoz.classList.remove('ouvindo');
      const t = dictFinal.trim(); dictFinal = '';
      if (t && vozAberta) processar(t, 'voz');
      else if (vozAberta) estadoVoz('Toque para falar');
    });
  }
  function ouvir() {
    if (capDict) {
      ligarDict();
      dictFinal = '';
      try { speechSynthesis.cancel(); } catch (e) {}
      try { if (capTts) capTts.stop(); } catch (e) {}
      try { if (audioAtual) audioAtual.pause(); } catch (e) {}
      capDict.start().catch((e) => {
        const c = (e && (e.code || e.message)) || '';
        estadoVoz(c === 'not_granted' ? 'Microfone bloqueado' : 'Toque para falar');
        if (c === 'not_granted') falaVoz('Sem permissão de microfone. Digite abaixo que eu anoto.', true);
      });
      return;
    }
    pararOuvir();
    if (pelaNuvem()) { ouvirNuvem(); return; }
    try { speechSynthesis.cancel(); } catch (e) {}
    try { if (audioAtual) audioAtual.pause(); } catch (e) {}
    rec = new SR();
    rec.lang = 'pt-BR'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    let final = '', comecou = 0, erro = '';
    clearTimeout(vigiaVoz); vigiaVoz = setTimeout(() => { if (!comecou) falhouVoz('sem resposta'); }, 5000);
    rec.onstart = () => { comecou = Date.now(); clearTimeout(vigiaVoz); vigiaVoz = setTimeout(() => falhouVoz('sem retorno'), 12000); ouvindo = true; elVoz.classList.add('ouvindo'); estadoVoz('Ouvindo…'); };
    rec.onresult = (ev) => {
      clearTimeout(vigiaVoz); semFala = 0;
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) final += t; else interim += t;
      }
      falaVoz((final + ' ' + interim).trim() || '…');
      $('#voz-exemplos').classList.add('hidden');
    };
    rec.onerror = (ev) => {
      erro = ev.error; clearTimeout(vigiaVoz);
      if (erro === 'not-allowed') window.FGMic.permissao().then((p) => { if (!vozAberta) return; if (p === 'granted') falhouVoz(erro); else ajudaMic(); });
      else if (erro === 'no-speech' && ++semFala < 2) { estadoVoz('Não ouvi nada'); falaVoz('Toque no microfone e fale de novo', true); }
      else if (erro === 'network' && !navigator.onLine) { estadoVoz('Sem internet'); falaVoz('O reconhecimento de voz precisa de internet. Digite abaixo que eu anoto.', true); }
      else if (erro !== 'aborted') falhouVoz(erro);
    };
    rec.onend = () => {
      clearTimeout(vigiaVoz); ouvindo = false; elVoz.classList.remove('ouvindo');
      if (final.trim() && vozAberta) processar(final.trim(), 'voz');
      else if (vozAberta && !erro && Date.now() - comecou < 1500) falhouVoz('parou sozinho');
      else if (vozAberta && $('#voz-estado').textContent === 'Ouvindo…') estadoVoz('Toque para falar');
    };
    try { rec.start(); } catch (e) { estadoVoz('Toque para falar'); }
  }
  // o celular não ouviu: tenta pela nuvem e, se der certo, passa a usar sempre neste aparelho
  function falhouVoz(motivo) {
    if (!vozAberta || grav) return;
    pararOuvir(); semFala = 0;
    $('#voz-exemplos').classList.add('hidden');
    ouvirNuvem(motivo);
  }
  function avisoVoz(titulo, texto) { ouvindo = false; elVoz.classList.remove('ouvindo'); estadoVoz(titulo); falaVoz(texto, true); }
  async function ouvirNuvem(motivo) {
    const vez = ++vezVoz, vale = () => vez === vezVoz && vozAberta;
    if (!navigator.onLine) return avisoVoz('Sem internet', 'Para entender a voz é preciso internet. Digite abaixo que eu anoto.');
    if (!NV.logado()) {
      avisoVoz(motivo ? 'A voz deste celular falhou' : 'Entre na conta para falar', 'Entrando na sua conta, o FalaGrana ouve sem depender do celular.' + (motivo ? ` (motivo: ${motivo})` : ''));
      $('#voz-resposta').innerHTML = '<button class="btn pri" id="voz-entrar">Entrar na conta</button>';
      $('#voz-entrar').onclick = () => { fecharCamada(); setTimeout(() => NV.abrir('entrar'), 300); };
      return;
    }
    estadoVoz('Abrindo o microfone…'); falaVoz(motivo ? 'A voz deste celular não respondeu. Vou ouvir de outro jeito…' : 'Só um instante…', true);
    try {
      const g = await window.FGMic.gravar();
      if (!vale()) return g.cancelar();
      grav = g; ouvindo = true; elVoz.classList.add('ouvindo'); estadoVoz('Ouvindo…'); falaVoz('Pode falar. Quando terminar, eu anoto.', true); vibrar();
      const audio = await g.audio;
      if (!vale()) return;
      grav = null; ouvindo = false; elVoz.classList.remove('ouvindo'); estadoVoz('Entendendo…'); falaVoz('…', true);
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 25000);
      let r, j;
      try { r = await fetch('api/ouvir', { method: 'POST', headers: { Authorization: 'Bearer ' + await NV.token(), 'Content-Type': 'text/plain' }, body: audio, signal: ctl.signal }); j = await r.json(); } finally { clearTimeout(to); }
      if (!vale()) return;
      if (!r.ok) throw new Error(j.codigo || 'falha');
      if (!j.texto) return avisoVoz('Não ouvi nada', 'Toque no microfone e fale de novo');
      if (motivo) guardar(K_OUVIR, 'nuvem');
      $('#voz-exemplos').classList.add('hidden'); falaVoz(j.texto); processar(j.texto, 'voz');
    } catch (e) {
      grav = null;
      if (!vale()) return;
      const c = e.sessao ? 'sem_login' : e.name === 'Error' ? e.message : e.name;
      if (c === 'NotAllowedError') { ouvindo = false; elVoz.classList.remove('ouvindo'); return ajudaMic(); }
      const T = { NotFoundError: ['Sem microfone', 'Não achei microfone neste aparelho.'], NotReadableError: ['Microfone ocupado', 'Outro app está usando o microfone. Feche-o, ou desligue o "Ok Google", e tente de novo.'], mudo: ['Não entrou som', 'O microfone abriu, mas veio mudo. Confira em Configurações › Privacidade se o acesso ao microfone está ligado.'], limite: ['Limite de hoje', 'O limite diário de voz acabou. Digite abaixo que eu anoto.'], sem_login: ['Entre de novo', 'Sua entrada venceu. Toque na nuvem, entre e tente outra vez.'] }[c];
      avisoVoz(T ? T[0] : 'Não deu certo', T ? T[1] : `Tente de novo ou digite abaixo. (motivo: ${c})`);
    }
  }
  function pararOuvir() { clearTimeout(vigiaVoz); vezVoz++; if (grav) { grav.cancelar(); grav = null; } if (capDict && ouvindo) { dictFinal = ''; capDict.stop().catch(() => {}); } if (rec) { try { rec.onend = null; rec.abort(); } catch (e) {} rec = null; } ouvindo = false; elVoz.classList.remove('ouvindo'); }

  $('#fab').onclick = abrirVoz;
  document.addEventListener('click', (e) => { if (e.target.closest('[data-lancar]')) { vibrar(); abrirSheet(null); } });
  $('#sh-venda').onclick = () => { fecharCamada(); setTimeout(() => CM.abrirVenda(null), 150); };
    $('#voz-fechar').onclick = () => fecharCamada();
  $('#voz-orb').onclick = () => { vibrar(); if (ouvindo) { if (grav) grav.terminar(); else if (capDict) capDict.stop().catch(() => {}); else try { rec.stop(); } catch (e) {} } else { $('#voz-resposta').innerHTML = ''; falaVoz('Pode falar…', true); ouvir(); } };
  $('#voz-manual').onclick = () => { pararOuvir(); abrirSheet(null, { trocar: true }); vozAberta = false; elVoz.classList.remove('on'); };
  $('#voz-form').onsubmit = (e) => {
    e.preventDefault();
    const t = $('#voz-texto').value.trim();
    if (!t) return;
    pararOuvir();
    $('#voz-texto').value = '';
    $('#voz-texto').blur();
    falaVoz(t);
    processar(t, 'texto');
  };

  // ---------- interpretar e agir ----------
  function processar(texto, origem, semContas) {
    if (!semContas && CO.tratar(texto, origem)) return;
    if (CM.tratar(texto, origem)) return;
    const r = P.interpretar(texto, db.categorias, new Date(), db.cartoes);
    if (CT.tratar(r, texto, origem)) return;
    if (r.tipo === 'consulta') return responderConsulta(r.consulta);
    // pergunta que o app não conhece nunca vira lançamento
    const nt = P.norm(texto).trim();
    if (/^(quant[oa]s?|qual|quais|quem|quando|como|onde|por ?que)\b/.test(nt) || (/\?$/.test(nt) && !P.extrairValor(P.norm(P.extensoParaDigitos(texto))))) {
      estadoVoz('Não entendi a pergunta'); falaVoz('Tente: "quanto gastei este mês?", "quanto vendi hoje?" ou "quais vendas da empresa X?"', true);
      return falar('Não entendi a pergunta. Nada foi anotado.');
    }
    if (r.tipo === 'correcao') return corrigirUltimo(r);
    const lista = (r.tipo === 'varios' ? r.lancamentos : [r.lancamento]).map((l) => Object.assign(l, { origem, fala: texto }));
    if (lista.length === 1) {
      const l = lista[0];
      const conferirNaTela = (titulo, fala) => { vozAberta = false; elVoz.classList.remove('on'); abrirSheet(l, { trocar: true, titulo }); if (fala) falar(fala); };
      if (!l.valor) return conferirNaTela('Qual foi o valor?', 'Não entendi o valor. Pode digitar?');
      if (l.duvida) return conferirNaTela('Confira o valor', `Fiquei em dúvida. Entendi ${valorFalado(l.valor)}. Confira e salve.`);
      if (db.cfg.revisar) return conferirNaTela('Confira e salve');
      fecharCamada();
      setTimeout(() => salvarNovos([l], true), 120);
      return;
    }
    fecharCamada();
    setTimeout(async () => {
      if (db.cfg.revisar || lista.some((l) => l.duvida)) {
        const ok = await dialogo({ t: `Anotar ${lista.length} lançamentos?`, p: lista.map((l) => `${brl(l.valor)} em ${cat(l.categoria).nome}`).join('; ') + '.', sim: 'Anotar' });
        if (!ok) return;
      }
      salvarNovos(lista, true);
    }, 150);
  }

  function corrigirUltimo(r) {
    const alvo = db.lancamentos.find((x) => x.id === ultimoId) || db.lancamentos.slice().sort((a, b) => (b.criadoEm || 0) - (a.criadoEm || 0))[0];
    if (!alvo) { estadoVoz('Nada para corrigir'); falaVoz('Ainda não há lançamento para corrigir.', true); return; }
    const alvos = alvo.parcela ? doGrupo(alvo.parcela.grupo) : [alvo];
    if (r.valor && alvos.length > 1) {
      fecharCamada();
      setTimeout(() => toast('<b>Essa compra é parcelada</b>Para mudar o valor, exclua as parcelas e fale de novo.', [], 6000, true), 150);
      falar('Essa compra é parcelada. Para mudar o valor, exclua e fale de novo.');
      return;
    }
    const antes = JSON.parse(JSON.stringify(alvos));
    alvos.forEach((x) => {
      if (r.categoria) { x.categoria = r.categoria.id; x.tipo = r.categoria.tipo; }
      if (r.pagamento) { x.pagamento = r.pagamento; delete x.cartao; }
      if (r.cartao || (r.pagamento === 'credito' && CT.sugerido())) x.cartao = r.cartao || CT.sugerido().id;
      if (r.valor) x.valor = r.valor;
      x.atualizadoEm = Date.now();
    });
    salvar();
    fecharCamada();
    setTimeout(() => {
      render();
      const c = cat(alvo.categoria);
      toast(`<b>${brl(alvo.valor)} corrigido</b>${esc(c.nome)}${alvo.pagamento ? ' · ' + esc(CT.nome(alvo.cartao) || pgNome(alvo.pagamento)) : ''} · ${dataCurta(alvo.data)}`,
        [{ label: 'Desfazer', fn: () => { alvos.forEach((x, i) => { delete x.cartao; Object.assign(x, antes[i]); }); salvar(); render(); } }], 6000);
      falar(`Corrigido. ${c.nome}.`);
    }, 120);
  }

  function intervalo(periodo) {
    const h = new Date(); h.setHours(0, 0, 0, 0);
    const d = (x) => P.iso(x);
    if (periodo === 'hoje') return { de: d(h), ate: d(h), nome: 'hoje' };
    if (periodo === 'ontem') { const o = new Date(h); o.setDate(o.getDate() - 1); return { de: d(o), ate: d(o), nome: 'ontem' }; }
    if (periodo === 'semana') { const o = new Date(h); o.setDate(o.getDate() - 6); return { de: d(o), ate: d(h), nome: 'nos últimos 7 dias' }; }
    if (periodo === 'mespassado') { const a = mesAnterior(h.getFullYear(), h.getMonth()); return { de: chaveMes(a.y, a.m) + '-01', ate: chaveMes(a.y, a.m) + '-31', nome: 'em ' + MESES[a.m] }; }
    if (periodo === 'ano') return { de: h.getFullYear() + '-01-01', ate: h.getFullYear() + '-12-31', nome: 'este ano' };
    return { de: chaveMes(h.getFullYear(), h.getMonth()) + '-01', ate: chaveMes(h.getFullYear(), h.getMonth()) + '-31', nome: 'este mês' };
  }

  function responderConsulta(q) {
    const iv = CO.periodo(q.texto) || intervalo(q.periodo), jaFoi = /\b(gastei|recebi|ganhei|entrou)\b/.test(q.texto); // "gastei" não conta o que ainda está em aberto
    let arr = db.lancamentos.filter((l) => l.data >= iv.de && l.data <= iv.ate && !(jaFoi && l.aberto));
    let k, v, s, fala;
    if (q.alvo === 'saldo') {
      const r = somar(arr, 'receita'), d = somar(arr, 'despesa');
      v = r - d; k = 'Saldo ' + iv.nome;
      s = `Entrou ${brl(r)} · Saiu ${brl(d)}`;
      fala = `Seu saldo ${iv.nome} é ${v < 0 ? 'negativo em ' : ''}${valorFalado(Math.abs(v))}. Entraram ${valorFalado(r)} e saíram ${valorFalado(d)}.`;
    } else if (q.alvo === 'maior') {
      const m = arr.filter((l) => l.tipo === 'despesa').sort((a, b) => b.valor - a.valor)[0];
      k = 'Maior gasto ' + iv.nome;
      if (!m) { v = 0; s = 'Nenhuma despesa no período'; fala = 'Não encontrei despesas ' + iv.nome + '.'; }
      else { v = m.valor; s = `${esc(cat(m.categoria).emoji)} ${esc(m.descricao || cat(m.categoria).nome)} · ${dataCurta(m.data)}`; fala = `Seu maior gasto ${iv.nome} foi ${valorFalado(m.valor)}, ${m.descricao || cat(m.categoria).nome}.`; }
    } else {
      const tipo = q.alvo;
      arr = arr.filter((l) => l.tipo === tipo && (!q.categoria || l.categoria === q.categoria.id) && (q.cartao ? l.cartao === q.cartao : !q.pagamento || l.pagamento === q.pagamento));
      const onde = q.cartao ? CT.nome(q.cartao) : q.pagamento ? pgNome(q.pagamento) : '';
      v = arr.reduce((a, l) => a + l.valor, 0);
      const verbo = tipo === 'receita' ? 'recebeu' : 'gastou';
      k = (q.categoria ? q.categoria.emoji + ' ' + q.categoria.nome : (tipo === 'receita' ? 'Receitas' : 'Despesas')) + (onde ? ' no ' + onde : '') + ' · ' + iv.nome;
      if (!arr.length) s = 'Nenhum lançamento no período';
      else {
        s = `${arr.length} lançamento${arr.length > 1 ? 's' : ''}`;
        if (!q.categoria && tipo === 'despesa') {
          const top = porCategoria(arr, 'despesa')[0];
          if (top) s += ` · mais em ${esc(top.c.emoji)} ${esc(top.c.nome)} (${brl(top.v)})`;
        } else if (arr.length > 1) s += ` · média ${brl(v / arr.length)}`;
      }
      fala = `Você ${verbo} ${valorFalado(v)}${q.categoria ? ' com ' + q.categoria.nome : ''}${onde ? ' no ' + onde : ''} ${iv.nome}.`;
    }
    mostrarResposta(k, v, s, fala);
  }
  function mostrarResposta(k, v, s, fala) {
    estadoVoz('Resposta');
    $('#voz-exemplos').classList.add('hidden');
    $('#voz-resposta').innerHTML = `<div class="resposta"><div class="k">${esc(k)}</div><div class="v tnum">${typeof v === 'string' ? esc(v) : brl(v)}</div><div class="s">${s}</div></div>`;
    falar(fala);
  }

  // ---------- ajustes ----------
  $('#aj-nome').onclick = async () => { const n = await dialogo({ t: 'Seu nome', p: 'Como o app deve te chamar?', input: db.nome || '', sim: 'Salvar' }); if (n != null) { db.nome = n; db.perfilEm = Date.now(); salvar(); render(); } };
  $('#seg-tema').onclick = (e) => { const b = e.target.closest('button'); if (b) { db.cfg.tema = b.dataset.v; salvar(); aplicarTema(); renderAjustes(); vibrar(); } };
  $('#aj-revisar').onclick = () => { db.cfg.revisar = !db.cfg.revisar; salvar(); renderAjustes(); vibrar(); };
  $('#aj-vozh').onclick = async () => {
    if (db.cfg.vozHumana !== true) {
      const ok = await dialogo({ t: 'Ligar a voz natural?', p: 'O app vai enviar pela internet o texto da resposta, com valores e categorias, para a ElevenLabs. Desligada, o celular lê com a voz dele e nada é enviado para ela.', sim: 'Concordo', nao: 'Deixar desligada' });
      if (!ok) return;
    }
    db.cfg.vozHumana = db.cfg.vozHumana !== true; salvar(); renderAjustes(); vibrar();
    if (db.cfg.vozHumana && db.cfg.falar) falar('Pronto. Esta é a voz natural do FalaGrana.');
  };
  $('#aj-priv').onclick = () => {
    abrirCamada(() => { $('#sheet-priv').classList.remove('on'); $('#scrim').classList.remove('on'); });
    $('#scrim').classList.add('on'); $('#sheet-priv').classList.add('on');
  };
  $('#aj-ouvir').onclick = () => { guardar(K_OUVIR, pelaNuvem() ? '' : 'nuvem'); renderAjustes(); vibrar(); };
  $('#aj-falar').onclick = () => { db.cfg.falar = !db.cfg.falar; salvar(); renderAjustes(); vibrar(); if (db.cfg.falar) falar('Pronto, vou responder em voz alta.'); };

  // categorias
  let sc = null;
  function abrirCat(c) {
    sc = c ? JSON.parse(JSON.stringify(c)) : { tipo: 'despesa', nome: '', emoji: '', palavras: [] };
    $('#sc-titulo').textContent = c ? 'Editar categoria' : 'Nova categoria';
    $('#sc-nome').value = sc.nome; $('#sc-emoji').value = sc.emoji; $('#sc-palavras').value = (sc.palavras || []).join(', ');
    $$('#sc-tipo button').forEach((b) => b.classList.toggle('on', b.dataset.v === sc.tipo));
    $('#sc-excluir').classList.toggle('hidden', !c || /^outros/.test(c.id));
    abrirCamada(() => { $('#sheet-cat').classList.remove('on'); $('#scrim').classList.remove('on'); });
    $('#scrim').classList.add('on'); $('#sheet-cat').classList.add('on');
  }
  $('#sc-tipo').onclick = (e) => { const b = e.target.closest('button'); if (b) { sc.tipo = b.dataset.v; $$('#sc-tipo button').forEach((x) => x.classList.toggle('on', x === b)); } };
  $('#aj-cats').onclick = (e) => { const b = e.target.closest('[data-cat]'); if (b) abrirCat(db.categorias.find((c) => c.id === b.dataset.cat)); };
  $('#nova-cat').onclick = (e) => { e.preventDefault(); abrirCat(null); };
  const CORES = ['#F59E0B', '#EF4444', '#10B981', '#6366F1', '#0EA5E9', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316', '#A855F7', '#3B82F6', '#84CC16'];
  $('#sc-salvar').onclick = () => {
    const nome = $('#sc-nome').value.trim();
    if (!nome) { $('#sc-nome').focus(); return; }
    sc.nome = nome;
    sc.emoji = $('#sc-emoji').value.trim().replace(/[<>&"'`]/g, '') || (sc.tipo === 'receita' ? '💰' : '🏷️');
    sc.palavras = $('#sc-palavras').value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (sc.id) { const i = db.categorias.findIndex((c) => c.id === sc.id); db.categorias[i] = sc; }
    else { sc.id = 'c-' + uid(); sc.cor = CORES[db.categorias.length % CORES.length]; db.categorias.splice(db.categorias.findIndex((c) => c.tipo === sc.tipo && /^outros/.test(c.id)), 0, sc); }
    db.perfilEm = Date.now(); salvar(); fecharCamada(); render(); toast('<b>Categoria salva</b>' + esc(sc.nome));
  };
  $('#sc-excluir').onclick = async () => {
    const id = sc.id, tipo = sc.tipo;
    fecharCamada();
    const n = db.lancamentos.filter((l) => l.categoria === id).length;
    const ok = await dialogo({ t: 'Excluir categoria?', p: n ? `${n} lançamento(s) vão para "Outros".` : 'Essa ação não pode ser desfeita.', sim: 'Excluir', perigo: true });
    if (!ok) return;
    db.lancamentos.forEach((l) => { if (l.categoria === id) l.categoria = tipo === 'receita' ? 'outros-r' : 'outros-d'; });
    db.categorias = db.categorias.filter((c) => c.id !== id);
    db.perfilEm = Date.now();
    salvar(); render(); toast('<b>Categoria excluída</b>');
  };

  // exportar / backup
  async function entregarArquivo(nome, conteudo, mime) {
    if (capDown) {
      try { await capDown.save({ filename: nome, data: conteudo }); toast('<b>Arquivo salvo</b>' + esc(nome)); return true; }
      catch (e) { return false; }
    }
    const blob = new Blob([conteudo], { type: mime });
    try {
      const file = new File([blob], nome, { type: mime });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: nome }); return true; }
    } catch (e) { if (e && e.name === 'AbortError') return false; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('<b>Arquivo salvo</b>' + esc(nome));
    return true;
  }
  const carimbo = () => hojeISO();
  $('#aj-csv').onclick = () => {
    if (!db.lancamentos.length) { toast('<b>Nada para exportar</b>Faça seu primeiro lançamento.', [], 3000, true); return; }
    const linhas = [['Data', 'Tipo', 'Categoria', 'Valor', 'Pagamento', 'Cartão', 'Parcela', 'Descrição', 'Situação', 'Origem', 'Fala original']];
    ordenar(db.lancamentos).reverse().forEach((l) => {
      const [y, m, d] = l.data.split('-');
      linhas.push([`${d}/${m}/${y}`, l.tipo === 'receita' ? 'Receita' : l.tipo === 'transferencia' ? 'Transferência' : 'Despesa', cat(l.categoria).nome, (l.tipo === 'despesa' ? -1 : 1) * l.valor, pgNome(l.pagamento), CT.nome(l.cartao || (l.pagaFatura || {}).cartao), l.parcela ? l.parcela.n + ' de ' + l.parcela.de : '', l.descricao || '', l.aberto ? 'Em aberto' : l.pagoEm ? 'Confirmado em ' + l.pagoEm.split('-').reverse().join('/') : '', l.origem || '', l.fala || '']);
    });
    const csv = '﻿' + linhas.map((r) => r.map((x) => typeof x === 'number' ? x.toFixed(2).replace('.', ',') : '"' + String(x).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"').join(';')).join('\r\n');
    entregarArquivo(`falagrana-${carimbo()}.csv`, csv, 'text/csv');
  };
  $('#aj-backup').onclick = async () => {
    const ok = await entregarArquivo(`falagrana-backup-${carimbo()}.json`, JSON.stringify(db, null, 1), 'application/json');
    if (ok) { db.ultimoBackup = Date.now(); salvar(); renderAjustes(); }
  };
  $('#aj-restaurar').onclick = () => $('#file-restaurar').click();
  $('#file-restaurar').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      if (f.size > 15e6) throw new Error('tamanho');
      const cru = JSON.parse(await f.text());
      const novo = conferir(cru);
      const fora = cru.lancamentos.length - novo.lancamentos.length;
      const ok = await dialogo({ t: 'Restaurar backup?', p: `${novo.lancamentos.length} lançamentos.${fora ? ` ${fora} com defeito ficam de fora.` : ''} Os dados atuais serão substituídos${NV.logado() ? ' em todos os seus aparelhos' : ''}.`, sim: 'Restaurar' });
      if (!ok) return;
      const antes = db;
      const trocar = (d) => { db = d; salvar(); aplicarTema(); aplicarPrivado(); render(); };
      trocar(novo);
      toast('<b>Backup restaurado</b>', [{ label: 'Desfazer', fn: () => trocar(antes) }], 9000);
    } catch (err) { toast('<b>Arquivo inválido</b>Escolha um backup do FalaGrana.', [], 3500, true); }
  };
  $('#aj-apagar').onclick = async () => {
    const ok = await dialogo({ t: 'Apagar tudo?', p: `Todos os lançamentos serão apagados ${NV.logado() ? 'da sua conta, em todos os aparelhos' : 'deste aparelho'}. Faça um backup antes, se quiser guardar.`, sim: 'Apagar', perigo: true });
    if (!ok) return;
    const antes = db.lancamentos;
    db.lancamentos = []; salvar(); render();
    toast('<b>Lançamentos apagados</b>', [{ label: 'Desfazer', fn: () => { db.lancamentos = antes.concat(db.lancamentos); salvar(); render(); } }], 9000);
  };
  $('#aj-exemplo').onclick = async () => {
    const ok = await dialogo({ t: 'Carregar exemplos?', p: 'Adiciona lançamentos fictícios dos últimos 6 meses. Depois você apaga em "Apagar todos os lançamentos".', sim: 'Carregar' });
    if (!ok) return;
    window.FGExemplos(db, agora, uid, P); salvar(); sel = { y: agora.getFullYear(), m: agora.getMonth() }; ir('inicio'); toast('<b>Exemplos carregados</b>');
  };
  const { ehIOS, ehWebViewApp } = window.FGInstalar({ $, esc, toast, vibrar, abrirCamada, fecharCamada, NO_CLAUDE, noInicio: () => viewAtual === 'inicio' && renderInicio() });

  try { if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const tinha = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha) toast('<b>Versão nova pronta</b>', [{ label: 'Atualizar', fn: () => location.reload() }], 15000); });
  } } catch (e) {}

  // ---------- ajuda ----------
  $('#btn-ajuda').onclick = () => { vibrar(); IM.abrirAjuda(); };
  $('#voz-ajuda').onclick = () => { fecharCamada(); setTimeout(() => IM.abrirAjuda('perguntas'), 300); };
  $('#sheet-ajuda').addEventListener('click', (e) => { const b = e.target.closest('[data-perg]'); if (b) { vibrar(); fecharCamada(); setTimeout(() => abrirVoz(b.textContent.trim()), 350); } });
  $('#ajuda-contas').onclick = () => { fecharCamada(); setTimeout(() => $('#inicio-cartoes [data-contas]').click(), 350); };
  $('#ajuda-busca').addEventListener('input', (e) => {
    const b = P.norm(e.target.value).trim(); let n = 0;
    $$('#sheet-ajuda details').forEach((d) => { const ok = !b || P.norm(d.textContent).includes(b); d.classList.toggle('hidden', !ok); if (ok) n++; });
    $('#ajuda-nada').classList.toggle('hidden', !!n);
  });

  // ---------- boas-vindas e início ----------
  $('#bv-ok').onclick = () => { db.nome = $('#bv-nome').value.trim(); db.perfilEm = Date.now(); db.bvVisto = true; salvar(); $('#boasvindas').classList.add('hidden'); render(); vibrar(); if (!NV.logado()) NV.abrir('criar'); };
  if (!db.bvVisto) $('#boasvindas').classList.remove('hidden');

  let CT = null;
  const CO = window.FGContas({ $, esc, brl, toast, dialogo, vibrar, falar, valorFalado, cat, porCategoria, salvar, abrirCamada, fecharCamada, mostrarResposta, processar, abrirSheet, lerChave, guardar,
    db: () => db, hoje: hojeISO, render: () => render(), faturas: () => CT.emAberto(), ajuda: (t) => IM.abrirAjuda(t) });
  CO.estender();
  CT = window.FGCartoes({ miniContas: CO.mini, $, esc, brl, toast, dialogo, vibrar, falar, valorFalado, fmtInput, parseValor, uid, criar, salvar, remover, ordenar, htmlLanc, abrirCamada, fecharCamada, fecharTudo, estadoVoz, falaVoz, mostrarResposta, lerChave, guardar,
    db: () => db, hoje: hojeISO, norm: P.norm, render: () => render(), fichaAberta: () => $('#sheet').classList.contains('on'), escolherNaFicha: (id) => { sh.cartao = id; pintarSheet(); } });
  const IM = window.FGImportar({ $, esc, brl, toast, vibrar, criar, salvar, remover, abrirCamada, fecharCamada, cat, db: () => db, render: () => render() });
  const CM = window.FGComissoes({ $, esc, brl, toast, dialogo, vibrar, falar, valorFalado, fmtInput, parseValor, uid, criar, salvar, abrirCamada, fecharCamada, estadoVoz, falaVoz, mostrarResposta, processar,
    db: () => db, hoje: hojeISO, render: () => render() });
  CM.limpar();
  aplicarPrivado();
  $('#versao').textContent = VERSAO;
  gravar();
  const mostrarTudo = () => { aplicarTema(); aplicarPrivado(); render(); };
  NV = window.FGNuvem({ $, esc, toast, dialogo, conferir, lerChave, guardar, abrirCamada, fecharCamada, semDados: !!avisoInicio || !bruto,
    db: () => db, trocar: (d) => { db = d; CO.estender(); CM.limpar(); gravar(); render(); },
    ocupado: () => camadas.length > 0 || $('#dialog').classList.contains('on') || ($('#toast').classList.contains('on') && !!$('#toast-acoes').children.length),
    aoEntrar: () => { db.bvVisto = true; gravar(); $('#boasvindas').classList.add('hidden'); render(); },
    esvaziar: () => { const cfg = db.cfg; db = padrao(); db.cfg = cfg; db.bvVisto = true; gravar(); try { localStorage.removeItem(COPIA); } catch (e) {} mostrarTudo(); } });
  if (NV.logado() && !db.bvVisto) { db.bvVisto = true; gravar(); $('#boasvindas').classList.add('hidden'); }
  $('#priv-vozh').classList.toggle('hidden', !(window.FG_CONFIG || {}).vozHumanaUrl);
  $('#aj-exemplo').classList.toggle('hidden', !NO_CLAUDE); // dados de exemplo só na prévia
  render();
  if (avisoInicio) setTimeout(() => toast(avisoInicio === 'copia' ? '<b>Recuperei a cópia de segurança</b>Os dados estavam danificados. Confira os últimos lançamentos.' : '<b>Os dados salvos estavam danificados</b>Se você tem um backup, restaure em Ajustes.', [{ label: 'Ajustes', fn: () => ir('ajustes') }], 15000, avisoInicio === 'perda'), 2200);
  // lembrete de backup (no máximo 1 vez por dia)
  setTimeout(() => {
    const dias = db.ultimoBackup ? (Date.now() - db.ultimoBackup) / 864e5 : 999;
    let avisado = ''; try { avisado = localStorage.getItem('falagrana:lembrete') || ''; } catch (e) {}
    if (!avisoInicio && (CO.avisar() || CT.avisarVencimento())) return;
    if (!NV.logado() && db.bvVisto && db.lancamentos.length >= 15 && dias > 15 && avisado !== hojeISO()) {
      try { localStorage.setItem('falagrana:lembrete', hojeISO()); } catch (e) {}
      toast('<b>Hora do backup</b>' + (db.ultimoBackup ? 'O último foi há ' + Math.floor(dias) + ' dias.' : 'Você ainda não fez nenhum.'), [{ label: 'Fazer agora', fn: () => $('#aj-backup').click() }], 8000);
    }
  }, 2600);
  setTimeout(() => {
    $('#splash').classList.add('out');
    if (db.bvVisto && new URLSearchParams(location.search).get('acao') === 'voz') setTimeout(abrirVoz, 300);
  }, 1700);
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
})();
