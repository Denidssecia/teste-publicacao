// App Pedido de Coleta — Recapagem Alta Performance
(function () {
  "use strict";
  const R = window.Regras;
  const API = window.API;
  const $app = document.getElementById("app");
  const $modal = document.getElementById("modal");
  const MARCA = "Recapagem - Alta Performance";
  // Tipos de banda que o cliente escolhe (provisório). A banda exata é da equipe.
  const TIPOS = ["Direcional", "Tração", "Mista", "Arrasto", "Definir pela Alta Performance"];
  const TIPOS_BANDA = ["Direcional", "Tração", "Mista", "Arrasto"];
  const ATIVOS = ["Solicitado", "Confirmado", "Coletado", "Em rota de devolução"];

  const st = { perfil: null, cfg: { corte: 17, dias_devolucao: 2, min_pneus: 2, ultimo_backup: "" }, feriados: [], empresa: null,
    pedidos: [], pendentes: [], pendEquipe: [], empresas: [], vendedores: [], usuarios: null, cat: { medidas: [], bandas: [], mb: [] }, aba: null, sub: null, filtro: "andamento", busca: "", canais: false, timer: null, ajuda: false,
    tarefas: [], empresasLog: null, ordem: (() => { try { return localStorage.getItem("ap-ordem") || "perto"; } catch (e) { return "perto"; } })(),
    per: "30", agenda: "coleta", aberto: {}, cliFiltro: "todos", dia: null, cliPer: "ano", cartFiltro: "todos",
    acc: (() => { try { return JSON.parse(localStorage.getItem("ap-acc")) || { att: true }; } catch (e) { return { att: true }; } })() };

  // ------------------------------------------------------------ utilidades
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => String(n || 0).padStart(4, "0");
  const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const fD = (iso) => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "—";
  const fDS = (iso) => iso ? `${SEM[R.diaSemana(iso)]} ${fD(iso)}` : "—";
  const fDA = (iso) => iso ? `${fD(iso)}/${iso.slice(0, 4)}` : "—";
  const fDH = (ts) => { if (!ts) return "—"; const a = R.agoraSP(new Date(ts)); return `${fD(a.data)} às ${a.ts.slice(11)}`; };
  const fTS = (t) => `${fD(t.slice(0, 10))} às ${t.slice(11, 16)}`;
  const totalPneus = (p) => (p.itens || []).reduce((s, i) => s + (+i.qtd || 0), 0);
  const curto = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + "…" : s || "");
  const hoje = () => R.agoraSP().data;
  const ehEquipe = () => st.perfil && ["logistica", "gestor"].includes(st.perfil.papel);
  const ehGestor = () => st.perfil && st.perfil.papel === "gestor";
  // cadastro da equipe Alta Performance (mesma regra da função eh_cadastro_equipe do banco)
  const ehCadEquipe = (u) => !!u && (((u.cadastro || {}).tipo === "equipe") || /@altaperformancerj\.com\.br$/i.test(u.email || ""));
  const proximo = (s) => R.STATUS[R.STATUS.indexOf(s) + 1];
  // Nome do status na tela ("Devolvido" vira "Entregue": devolvido pode ser pneu sem recapagem)
  const rotSt = (s) => (s === "Devolvido" ? "Entregue" : s === "Em rota de devolução" ? "Em rota de entrega" : s);
  const rotAv = (s) => (s === "Em rota de devolução" ? "Em rota" : rotSt(s));
  const plural = (n, s, p) => `${fmt(n)} ${n === 1 ? s : p}`;
  const fmt = (n) => Number(n || 0).toLocaleString("pt-BR");
  const pneusDe = (ps) => ps.reduce((s, p) => s + totalPneus(p), 0);
  const pedPneus = (ps) => `${plural(ps.length, "pedido", "pedidos")} · ${plural(pneusDe(ps), "pneu", "pneus")}`;
  // ---- cadastro de medidas e bandas
  const medidasCliente = () => { const out = []; st.cat.medidas.filter((m) => m.ativo).forEach((m) => { if (!out.includes(m.cliente)) out.push(m.cliente); }); return out; };
  const bandasDaMedida = (me) => st.cat.mb.filter((x) => x.medida === me).map((x) => st.cat.bandas.find((b) => b.codigo === x.banda)).filter((b) => b && b.ativo);
  const faltaDefinir = (p) => (p.itens || []).filter((i) => !i.medida_exata || !i.banda_exata).reduce((s, i) => s + (+i.qtd || 0), 0);
  const podeDefinir = (p) => ["Solicitado", "Confirmado", "Coletado"].includes(p.status) && st.perfil && ["logistica", "gestor", "vendedor"].includes(st.perfil.papel);
  const descItem = (i, equipe) => equipe && i.banda_exata ? `${i.qtd}× ${i.medida_exata || i.medida} ${i.banda_exata}` : `${i.qtd}× ${(equipe && i.medida_exata) || i.medida} ${i.banda === "Definir pela Alta Performance" ? "banda a definir" : i.banda}${equipe ? " (a definir)" : ""}`;
  const ICO = {
    sair: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
    eng: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    volta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>',
    mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    pneu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/></svg>',
    att: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5"/></svg>',
    painel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
    lista: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/></svg>',
    agenda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    clientes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    alerta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/></svg>',
    nuvem: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 16.6A5 5 0 0 0 18 7h-1.3A8 8 0 1 0 4 15.3"/><path d="M12 12v9M8 17l4 4 4-4"/></svg>',
    baixar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 12l3 3 5-6"/></svg>',
    pessoa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/></svg>',
    lupa: '<svg class="lupa" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
    seta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    relogio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    lapis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    caminhao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4h13v12H1zM14 8h4l4 4v4h-8z"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/></svg>',
    pino: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    subir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    descer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>'
  };

  function toast(msg, ruim) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.className = "toast" + (ruim ? " ruim" : ""); t.hidden = false;
    clearTimeout(t._h); t._h = setTimeout(() => (t.hidden = true), ruim ? 5000 : 3000);
  }
  function abrirModal(html) { $modal.innerHTML = `<div class="folha" role="dialog" aria-modal="true">${html}</div>`; $modal.hidden = false; }
  function fecharModal() { $modal.hidden = true; $modal.innerHTML = ""; }
  $modal.addEventListener("click", (e) => { if (e.target === $modal) fecharModal(); });
  function confirmar(titulo, texto, rotulo, perigo) {
    return new Promise((res) => {
      abrirModal(`<h2>${esc(titulo)}</h2><div>${texto}</div><div class="acoes"><button class="btn sec" id="m-nao">Voltar</button><button class="btn ${perigo ? "perigo" : ""}" id="m-sim">${esc(rotulo)}</button></div>`);
      document.getElementById("m-nao").onclick = () => { fecharModal(); res(false); };
      document.getElementById("m-sim").onclick = () => { fecharModal(); res(true); };
    });
  }
  async function ocupado(btn, fn) {
    const txt = btn ? btn.innerHTML : ""; if (btn) { btn.disabled = true; btn.innerHTML = "Aguarde…"; }
    try { return await fn(); } catch (e) { toast(window.erroAmigavel(e), true); return undefined; }
    finally { if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = txt; } }
  }

  // Som curto (equipe: pedido novo; cliente: devolução a caminho)
  let audio = null;
  document.addEventListener("pointerdown", () => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume(); } catch (e) {} }, { passive: true });
  function bip() {
    try {
      if (!audio) return;
      [0, 0.18].forEach((d, i) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = i ? 1046 : 784; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.0001, audio.currentTime + d);
        g.gain.exponentialRampToValueAtTime(0.3, audio.currentTime + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + d + 0.16);
        o.start(audio.currentTime + d); o.stop(audio.currentTime + d + 0.18);
      });
      if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
    } catch (e) {}
  }

  // ------------------------------------------------------------ abertura
  const barra = document.getElementById("splash-barra");
  const t0 = Date.now();
  const prog = (p) => { barra.style.width = p + "%"; };
  let splashFora = false;
  function tirarSplash() {
    if (splashFora) return; splashFora = true; prog(100);
    const s = document.getElementById("splash");
    setTimeout(() => { s.classList.add("sai"); setTimeout(() => s.remove(), 260); }, Math.max(0, 450 - (Date.now() - t0)));
  }
  setTimeout(tirarSplash, 1500); // nunca passa de 1,5 s

  async function iniciar() {
    prog(25);
    if (!API) {
      tirarSplash();
      $app.innerHTML = `<div class="login"><div class="caixa"><h2>Sem conexão</h2><p class="sub">Na primeira vez o app precisa de internet para carregar. Conecte-se e toque em tentar de novo.</p><button class="btn cheio" onclick="location.reload()">Tentar de novo</button></div></div>`;
      return;
    }
    try {
      const u = await API.sessao(); prog(60);
      if (u) await entrarNoApp(); else telaLogin();
    } catch (e) { telaLogin(); }
    tirarSplash();
  }

  async function entrarNoApp() {
    $app.innerHTML = `<div class="carregando"><div class="gira"></div>Carregando…</div>`;
    st.perfil = await API.meuPerfil(); prog(75);
    if (!st.perfil) { await API.sair(); return telaLogin("Seu cadastro não foi encontrado. Fale com a equipe."); }
    if (!st.perfil.ativo) return telaPendente();
    st.adm = st.perfil.papel === "adm"; if (st.adm) st.perfil.papel = "gestor"; // ADM vê tudo o que o gestor vê
    const [cfg, fer] = await Promise.all([API.config(), API.feriados()]);
    st.cfg = cfg; st.feriados = fer; st.cat = await API.catalogo(); prog(90);
    if (st.perfil.papel === "cliente") st.empresa = await API.empresa(st.perfil.empresa_id);
    await carregarPedidos();
    if (ehGestor()) await carregarGestor();
    if (st.perfil.papel === "vendedor") st.empresas = await API.empresas();
    if (st.perfil.papel === "logistica") { try { st.empresasLog = await API.empresas(); } catch (e) { st.empresasLog = []; } }
    st.aba = st.perfil.papel === "recebimento" ? "receber" : st.perfil.papel === "cliente" ? "andamento" : st.perfil.papel === "vendedor" ? "carteira" : st.perfil.papel === "gestor" ? "painel" : "hoje";
    ligarTempoReal();
    render();
  }

  async function carregarPedidos() {
    const eqp = st.perfil && ["logistica", "gestor", "motorista", "recebimento"].includes(st.perfil.papel);
    const [ps, ts] = await Promise.all([API.pedidos(), eqp && API.tarefas ? API.tarefas().catch(() => []) : []]);
    st.pedidos = ps; st.tarefas = ts || [];
  }
  async function carregarGestor() {
    const [p, v, e] = await Promise.all([API.cadastrosPendentes(), API.vendedores(), API.empresas()]);
    st.pendentes = p.filter((x) => !ehCadEquipe(x)); st.pendEquipe = p.filter(ehCadEquipe); st.vendedores = v; st.empresas = e;
  }
  async function recarregar() {
    try { await carregarPedidos(); st.cat = await API.catalogo(); if (ehGestor()) await carregarGestor(); if (st.adm && st.sub === "usuarios") st.usuarios = await API.usuarios(); if (st.perfil.papel === "vendedor") st.empresas = await API.empresas(); render(); } catch (e) { toast(window.erroAmigavel(e), true); }
  }
  function ligarTempoReal() {
    if (st.canais) return; st.canais = true;
    const ant = {}; st.pedidos.forEach((p) => (ant[p.id] = p.status));
    API.ouvir((ev) => {
      const n = ev.new || {};
      if (ev.eventType === "INSERT" && ev.table !== "tarefas" && ehEquipe()) { bip(); toast("Novo pedido de coleta recebido"); }
      if (ev.table !== "tarefas" && ev.eventType === "UPDATE" && st.perfil.papel === "cliente" && n.status === "Em rota de devolução" && ant[n.id] !== n.status) { bip(); toast(`Seus pneus estão a caminho (Ped. nº ${num(n.num)})`); }
      if (n.id && ev.table !== "tarefas") ant[n.id] = n.status;
      clearTimeout(st.timer); st.timer = setTimeout(recarregar, 400);
    });
    if (ehGestor()) API.ouvirPerfis((ev) => {
      if (ev.eventType === "INSERT") { const eqp = ehCadEquipe(ev.new); if (!eqp || st.adm) { bip(); toast(eqp ? "Novo cadastro da equipe aguardando liberação" : "Novo cadastro aguardando aprovação"); } }
      clearTimeout(st.timer); st.timer = setTimeout(recarregar, 400);
    });
  }

  // ------------------------------------------------------------ login e cadastro
  function cabLogin() {
    return `<div class="cab"><img src="icons/logo-cor.svg" alt="Alta Performance"><div>Recapagem · Pedido de Coleta</div></div>`;
  }
  function telaLogin(erro, email) {
    $app.innerHTML = `${API.demo ? '<div class="faixa-demo">MODO DEMONSTRAÇÃO — dados de exemplo</div>' : ""}
    <div class="login">${cabLogin()}
      <form class="caixa" id="f-login" autocomplete="on">
        <h2>Entrar</h2><div class="sub">Pedido de coleta e acompanhamento dos seus pneus</div>
        <label for="l-email">E-mail</label><input id="l-email" type="email" inputmode="email" autocomplete="username" required value="${esc(email || "")}">
        <label for="l-senha">Senha</label><input id="l-senha" type="password" autocomplete="current-password" required>
        ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}
        <button class="btn cheio" style="margin-top:16px" type="submit">Entrar</button>
        <button type="button" class="btn sec cheio" style="margin-top:10px" data-acao="cadastro">Cadastrar minha empresa</button>
        <div class="sub mini" style="text-align:center;margin-top:12px">Esqueceu a senha? Fale com a equipe da Alta Performance.</div>
        ${API.demo ? `<div class="demo-box"><div class="sub mini">Entrar como (demonstração):</div><div class="grade-demo">${API.usuariosDemo.map(([n, e]) => `<button type="button" class="btn sec" data-acao="demo" data-email="${e}">${n}</button>`).join("")}</div></div>` : ""}
      </form></div>`;
    document.getElementById("f-login").onsubmit = async (ev) => {
      ev.preventDefault();
      const em = document.getElementById("l-email").value.trim(), se = document.getElementById("l-senha").value;
      const b = ev.target.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Entrando…";
      try { await API.entrar(em, se); await entrarNoApp(); } catch (e) { telaLogin(window.erroAmigavel(e), em); }
    };
  }

  function telaCadastro(erro, d, tipo) {
    d = d || {};
    if (!tipo) {
      $app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa">
        <h2>Criar cadastro</h2><div class="sub">Quem é você?</div>
        <button class="opc-cad" data-acao="cad-tipo" data-t="cliente">${ICO.caminhao}<div><b>Sou cliente</b><span>Minha empresa vai pedir coleta de pneus</span></div>${ICO.chev}</button>
        <button class="opc-cad" data-acao="cad-tipo" data-t="equipe">${ICO.pessoa}<div><b>Sou da equipe Alta Performance</b><span>Vendedor, logística, gestão</span></div>${ICO.chev}</button>
        <div style="text-align:center"><button type="button" class="link" data-acao="login">Já tenho cadastro — Entrar</button></div></div></div>`;
      return;
    }
    const eq = tipo === "equipe";
    const campo = (id, rot, tp, extra) => `<label for="c-${id}">${rot}</label><input id="c-${id}" type="${tp || "text"}" value="${esc(d[id] || "")}" ${extra || ""}>`;
    $app.innerHTML = `<div class="login">${cabLogin()}
      <form class="caixa" id="f-cad">
        <h2>${eq ? "Cadastro da equipe" : "Cadastro da empresa"}</h2><div class="sub">${eq ? "Depois de enviar, o ADM escolhe o seu cargo e libera o acesso." : "Depois de enviar, a equipe da Alta Performance libera o seu acesso."}</div>
        ${campo("nome", "Seu nome *", "text", 'autocomplete="name" required maxlength="80"')}
        ${campo("telefone", "Telefone / WhatsApp", "tel", 'inputmode="tel" maxlength="20"')}
        ${campo("email", "E-mail *", "email", 'autocomplete="username" required')}
        ${campo("senha", "Crie uma senha (mínimo 8, com letras e números) *", "password", 'autocomplete="new-password" minlength="8" required')}
        ${eq ? "" : `<div class="sep"></div>
        ${campo("empresa", "Nome da empresa *", "text", 'required maxlength="120"')}
        ${campo("cnpj", "CNPJ", "text", 'inputmode="numeric" maxlength="20"')}
        ${campo("endereco", "Endereço completo da coleta *", "text", 'required maxlength="160"')}
        ${campo("local", "Nome do local de coleta *", "text", 'required maxlength="120" placeholder="Ex.: Garagem Centro"')}
        <div class="dupla"><div>${campo("bairro", "Bairro", "text", 'maxlength="80"')}</div><div>${campo("cidade", "Cidade *", "text", 'required maxlength="80"')}</div></div>`}
        ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}
        <button class="btn cheio" style="margin-top:16px" type="submit">Enviar cadastro</button>
        <div style="text-align:center"><button type="button" class="link" data-acao="cadastro">Voltar</button></div>
      </form></div>`;
    document.getElementById("f-cad").onsubmit = async (ev) => {
      ev.preventDefault();
      const campos = eq ? ["nome", "telefone", "email", "senha"] : ["nome", "telefone", "email", "senha", "empresa", "cnpj", "endereco", "local", "bairro", "cidade"];
      const v = {}; campos.forEach((k) => (v[k] = document.getElementById("c-" + k).value.trim()));
      const { email, senha } = v; delete v.senha; delete v.email; v.tipo = eq ? "equipe" : "cliente";
      const b = ev.target.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Enviando…";
      try {
        const r = await API.cadastrar(email, senha, v);
        if (r.confirmar) { $app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa"><h2>Confirme seu e-mail</h2><p class="sub">Enviamos um link para ${esc(email)}. Depois de confirmar, volte e entre com sua senha.</p><button class="btn cheio" data-acao="login">Ir para Entrar</button></div></div>`; return; }
        await entrarNoApp();
      } catch (e) { telaCadastro(window.erroAmigavel(e), Object.assign(v, { email }), tipo); }
    };
  }

  function telaPendente() {
    const c = st.perfil.cadastro || {};
    const bloq = st.perfil.papel !== "cliente" || !!st.perfil.empresa_id;
    $app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa">
      ${bloq ? `<h2>Acesso bloqueado</h2>
      <p class="sub">A conta <b>${esc(st.perfil.email)}</b> está bloqueada. Fale com a Alta Performance para liberar.</p>` : `<h2>Cadastro em análise</h2>
      <p class="sub">${ehCadEquipe(st.perfil) ? `Recebemos o seu cadastro da equipe. Assim que o ADM escolher o seu cargo e liberar, esta tela abre sozinha.` : `Recebemos o cadastro de <b>${esc(c.empresa || st.perfil.email)}</b>. Assim que a equipe da Alta Performance liberar, esta tela abre sozinha.`}</p>`}
      <div class="info">Pode fechar o app. Quando voltar, o acesso já estará liberado.</div>
      <button class="btn sec cheio" data-acao="verificar">Verificar agora</button>
      <div style="text-align:center"><button class="link" data-acao="sair">Sair</button></div></div></div>`;
    tirarSplash();
    API.ouvirPerfis(() => verificarLiberacao());
    clearInterval(st.poll); st.poll = setInterval(verificarLiberacao, 30000);
  }
  async function verificarLiberacao(manual) {
    try {
      const p = await API.meuPerfil();
      if (p && p.ativo) { clearInterval(st.poll); toast("Acesso liberado!"); await entrarNoApp(); }
      else if (manual) toast("Ainda em análise pela equipe.");
    } catch (e) {}
  }

  // ------------------------------------------------------------ estrutura das telas
  const NOME_PAPEL = { cliente: "Cliente", logistica: "Logística", gestor: "Gestor", vendedor: "Vendedor", recebimento: "Recebimento", motorista: "Motorista", adm: "ADM" };
  const meuCargo = () => (st.adm ? "ADM" : NOME_PAPEL[st.perfil.papel] || st.perfil.papel);
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
  const fPct = (v) => (v == null ? "—" : `${String(v).replace(".", ",")}%`);
  const iniciais = () => {
    const n = ((st.perfil.cadastro && st.perfil.cadastro.nome) || st.perfil.email || "?").trim();
    const p = n.split(/\s+/); return ((p[0] || "")[0] + ((p[1] || "")[0] || "")).toUpperCase();
  };
  const faixaDemo = () => (API.demo ? '<div class="faixa-demo">MODO DEMONSTRAÇÃO — dados de exemplo</div>' : "");

  function topo(titulo, voltar) {
    return `${faixaDemo()}<header class="topo">
      ${voltar ? `<button class="ico-btn" data-acao="ir" data-aba="${voltar}" aria-label="Voltar">${ICO.volta}</button>` : ""}
      <div class="marca">${MARCA}<small>${esc(titulo)}</small></div>
      <button class="ico-btn" data-acao="ajuda" aria-label="Ajuda">${ICO.info}</button>
      <button class="ico-btn" data-acao="atualizar" aria-label="Atualizar">${ICO.att}</button>
      <button class="avatar" data-acao="conta" aria-label="Minha conta">${esc(iniciais())}</button></header>`;
  }
  function navItens() {
    const p = st.perfil.papel;
    if (p === "gestor") return [["painel", "Painel", ICO.painel], ["hoje", "Hoje", ICO.caminhao], ["pedidos", "Pedidos", ICO.lista, st.pedidos.filter((x) => x.status === "Solicitado").length],
      ["clientes", "Clientes", ICO.clientes], ["mais", "Mais", ICO.menu, st.pendentes.length + (st.adm ? st.pendEquipe.length : 0)]];
    if (p === "logistica") return [["hoje", "Hoje", ICO.caminhao], ["pedidos", "Pedidos", ICO.lista, st.pedidos.filter((x) => x.status === "Solicitado").length]];
    if (p === "vendedor") return [["carteira", "Carteira", ICO.clientes], ["pedidos", "Pedidos", ICO.lista]];
    return [];
  }
  function nav() {
    const it = navItens(); if (!it.length) return "";
    return `<nav class="nav" style="grid-template-columns:repeat(${it.length},1fr)">${it.map(([id, rot, ico, n]) =>
      `<button class="${st.aba === id ? "on" : ""}" data-acao="ir" data-aba="${id}">${ico}<span>${rot}</span>${n ? `<i class="bolinha">${n}</i>` : ""}</button>`).join("")}</nav>`;
  }
  function render() {
    if (!st.perfil) return;
    const sy = window.scrollY;
    const p = st.perfil.papel;
    if (st.ajuda) { $app.innerHTML = telaAjuda(); window.scrollTo(0, 0); return; }
    if (p === "cliente") $app.innerHTML = telaCliente();
    else if (p === "motorista") $app.innerHTML = telaMotorista();
    else if (p === "recebimento") $app.innerHTML = telaRecebimento();
    else if (["logistica", "gestor", "vendedor"].includes(p)) $app.innerHTML = telaEquipe();
    else $app.innerHTML = topo(NOME_PAPEL[p] || p) + `<main><div class="card">Este perfil ainda não tem tela nesta etapa.</div></main>`;
    window.scrollTo(0, sy);
  }
  function abrirConta() {
    const c = st.perfil.cadastro || {};
    abrirModal(`<div class="conta-cab"><div class="avatar g">${esc(iniciais())}</div><div><h2 style="margin:0">${esc(c.nome || "Minha conta")}</h2>
      <div class="sub" style="word-break:break-all">${esc(st.perfil.email || "")}</div></div></div>
      <div class="info">${st.perfil.papel === "cliente" && st.empresa ? `Empresa: <b>${esc(st.empresa.nome)}</b>` : `Perfil: <b>${esc(meuCargo())}</b>`}</div>
      <button class="btn sec cheio" data-acao="atualizar">${ICO.att} Atualizar dados</button>
      <button class="btn perigo cheio" style="margin-top:10px" data-acao="sair-ja">${ICO.sair} Sair da conta</button>
      <div class="acoes"><button class="btn sec" data-acao="fechar">Fechar</button></div>`);
  }

  // ------------------------------------------------------------ cartão do pedido
  function passos(p) {
    if (p.status === "Cancelado") return "";
    const i = R.STATUS.indexOf(p.status);
    const nomes = ["Solicitado", "Confirmado", "Coletado", "Em rota", "Entregue"];
    return `<div class="passos">${nomes.map((n, k) => `<div class="${k <= i ? "feito" : ""} ${k === i ? "atual" : ""}">${n}</div>`).join("")}</div>`;
  }
  function tabelaItens(p) {
    const eq = st.perfil.papel !== "cliente";
    const its = (p.itens || []).slice().sort((a, b) => ((eq && a.medida_exata) || a.medida).localeCompare((eq && b.medida_exata) || b.medida) || (a.banda_exata || "").localeCompare(b.banda_exata || ""));
    const banda = (i) => {
      if (!eq) return i.banda === "Definir pela Alta Performance" ? "A definir (Alta Performance)" : esc(i.banda);
      if (i.banda_exata) return `<b>${esc(i.banda_exata)}</b> <small class="sub">${esc(i.banda)}</small>`;
      return `${esc(i.banda === "Definir pela Alta Performance" ? "Definir pela AP" : i.banda)} <span class="falta">a definir</span>`;
    };
    return `<table class="itens"><thead><tr><th class="q">Qtd</th><th>Medida</th><th>Banda</th></tr></thead><tbody>
      ${its.map((i) => `<tr><td class="q">${i.qtd}</td><td>${esc((eq && i.medida_exata) || i.medida)}</td><td>${banda(i)}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td class="q">${totalPneus(p)}</td><td colspan="2">pneus no total</td></tr></tfoot></table>`;
  }
  function tagStatus(p) {
    const cls = p.status.startsWith("Em rota") ? "st-Em" : "st-" + p.status;
    return `<span class="tag ${cls}">${esc(rotSt(p.status))}</span>${p.pendente && p.status === "Solicitado" ? ' <span class="tag pend">Pendente</span>' : ""}${p.alterado ? ' <span class="tag alt">Alterado</span>' : ""}${p.lancado_por ? ' <span class="tag vend">Pelo vendedor</span>' : ""}`;
  }
  const atrasado = (p, h) => (["Solicitado", "Confirmado"].includes(p.status) && p.coleta_prevista < h) || (["Coletado", "Em rota de devolução"].includes(p.status) && p.devolucao_prevista < h);
  function blocoDatas(p) {
    return `<div class="datas">
        <div><span>Coleta prevista</span><b>${fDS(p.coleta_prevista)}</b></div>
        <div><span>Coletado em</span><b>${fD(p.coletado_em)}</b></div>
        <div><span>Entrega prevista</span><b>${p.status === "Cancelado" ? "—" : fDS(p.devolucao_prevista)}</b></div>
        <div><span>Entregue em</span><b>${fD(p.devolvido_em)}</b></div>
        ${p.status === "Devolvido" ? `<div><span>Recapados</span><b>${totalPneus(p) - (p.reprovados || 0)}</b></div><div><span>Devolvidos sem recapagem</span><b>${p.reprovados || 0}</b></div>` : ""}
      </div>`;
  }
  // Cartão completo (cliente)
  function cartaoCliente(p) {
    const local = p.locais || {};
    const multi = st.empresa && (st.empresa.locais || []).length > 1;
    let acoes = "";
    if (R.podeAlterar(p, st.cfg, st.feriados)) {
      acoes = `<div class="prazo">${ICO.relogio} Pode alterar ou cancelar até <b>${fTS(R.limiteAlteracao(p, st.cfg, st.feriados))}</b></div>
        <div class="linha" style="margin-top:8px;flex-wrap:nowrap"><button class="btn sec" style="flex:1" data-acao="editar" data-id="${p.id}">${ICO.lapis} Editar</button>
        <button class="btn perigo" style="flex:1" data-acao="cancelar" data-id="${p.id}">Cancelar pedido</button></div>`;
    }
    const aviso = p.pendente && p.status === "Solicitado" ? `<div class="aviso">Abaixo do mínimo de pneus: aguardando a equipe confirmar a coleta.</div>` : "";
    return `<div class="card">
      <div class="linha entre"><h3>Ped. Coleta nº ${num(p.num)}</h3><div>${tagStatus(p)}</div></div>
      <div class="sub">Enviado em ${fDH(p.criado_em)}${multi ? ` · ${esc(local.nome)}` : ""}</div>
      ${passos(p)}${blocoDatas(p)}${aviso}${tabelaItens(p)}${acoes}</div>`;
  }
  // Cartão compacto (equipe e vendedor): resumo + "Detalhes" abre o resto
  function cartaoEquipe(p, modo) {
    const h = hoje(); const local = p.locais || {}; const ab = !!st.aberto[p.id];
    const atr = atrasado(p, h);
    let quando;
    if (["Solicitado", "Confirmado"].includes(p.status)) quando = [`Coleta ${fDS(p.coleta_prevista)}`, p.coleta_prevista === h];
    else if (["Coletado", "Em rota de devolução"].includes(p.status)) quando = [`Entrega ${fDS(p.devolucao_prevista)}`, p.devolucao_prevista === h];
    else if (p.status === "Devolvido") quando = [`Entregue ${fD(p.devolvido_em)}${p.reprovados ? ` · ${p.reprovados} sem recap.` : ""}`, false];
    else quando = [`Coleta era ${fDS(p.coleta_prevista)}`, false];
    const nx = proximo(p.status);
    const btnAv = modo === "equipe" && nx && p.status !== "Cancelado"
      ? `<button class="btn ${nx === "Devolvido" ? "ok" : ""}" style="flex:1.6" data-acao="avancar" data-id="${p.id}">${ICO.seta} Avançar: ${esc(rotAv(nx))}</button>` : "";
    const falta = faltaDefinir(p);
    const btnDef = podeDefinir(p) && falta ? `<button class="btn sec" style="flex:1" data-acao="definir" data-id="${p.id}">${ICO.pneu} Bandas</button>` : "";
    return `<div class="card ped ${atr ? "atr" : ""}">
      <div class="linha entre" style="flex-wrap:nowrap"><div class="ped-n">nº ${num(p.num)}</div><div style="text-align:right">${tagStatus(p)}</div></div>
      <div class="ped-emp">${esc(p.empresas && p.empresas.nome)}</div>
      <div class="sub">${esc(local.nome)}${local.endereco ? " · " + esc(local.endereco) : ""}${local.cidade ? " · " + esc(local.cidade) : ""}</div>
      <div class="ped-meta"><span class="pill ${atr ? "ruim" : quando[1] ? "hoje" : ""}">${ICO.agenda}${esc(quando[0])}${atr ? " · atrasado" : quando[1] ? " · hoje" : ""}</span><span class="pill">${ICO.pneu}${totalPneus(p)} pneus</span></div>
      ${p.pendente && p.status === "Solicitado" ? `<div class="aviso">Abaixo do mínimo de pneus: confirme se a coleta vale a viagem.</div>` : ""}
      ${p.ocorrencia || (p.qtd_coletada != null && p.qtd_coletada !== totalPneus(p)) ? `<div class="aviso">${ICO.alerta} Motorista: ${p.qtd_coletada != null ? `coletou ${p.qtd_coletada} de ${totalPneus(p)} pneus` : "não conseguiu coletar"}${p.ocorrencia ? ` · ${esc(p.ocorrencia)}` : ""}</div>` : ""}
      ${p.qtd_recebida != null ? `<div class="${p.qtd_recebida !== (p.qtd_coletada != null ? p.qtd_coletada : totalPneus(p)) ? "aviso" : "sub mini"}">${ICO.ok} Recebimento conferiu ${plural(p.qtd_recebida, "pneu", "pneus")}${p.obs_recebimento ? ` · ${esc(p.obs_recebimento)}` : ""}</div>` : p.status === "Coletado" ? `<div class="sub mini">Aguardando conferência do recebimento${ehEquipe() ? ` · <button class="link mini-link" data-acao="receber" data-id="${p.id}">Conferir</button>` : ""}</div>` : ""}
      ${falta && ["Solicitado", "Confirmado", "Coletado"].includes(p.status) ? `<div class="falta-linha">${ICO.alerta} Banda exata a definir em ${plural(falta, "pneu", "pneus")}</div>` : ""}
      ${ab ? `${passos(p)}<div class="sub mini">Enviado em ${fDH(p.criado_em)}</div>${blocoDatas(p)}${tabelaItens(p)}${podeDefinir(p) && !falta ? `<button class="link mini-link" data-acao="definir" data-id="${p.id}">${ICO.lapis} Alterar medida ou banda exata</button>` : ""}` : ""}
      <div class="linha" style="margin-top:10px;flex-wrap:nowrap"><button class="btn sec" style="flex:1" data-acao="abrir" data-id="${p.id}">${ab ? "Fechar" : "Detalhes"}</button>${btnDef}${btnAv}</div></div>`;
  }
  const vazio = (txt, extra) => `<div class="vazio">${ICO.pneu}<div>${esc(txt)}</div>${extra || ""}</div>`;

  // ------------------------------------------------------------ CLIENTE
  function telaCliente() {
    const emp = st.empresa ? st.empresa.nome : "";
    const and = st.pedidos.filter((p) => ATIVOS.includes(p.status));
    const fim = st.pedidos.filter((p) => !ATIVOS.includes(p.status));
    const aba = st.aba === "concluidos" ? "concluidos" : "andamento";
    const lista = aba === "andamento" ? and : fim;
    const nada = !st.pedidos.length;
    return topo(curto(emp, 34)) + `<main class="com-barra">
      ${nada ? "" : resumoCliente()}
      ${nada ? "" : `<div class="seg"><button class="${aba === "andamento" ? "on" : ""}" data-acao="ir" data-aba="andamento">Em andamento</button>
        <button class="${aba === "concluidos" ? "on" : ""}" data-acao="ir" data-aba="concluidos">Concluídos</button></div>
        <div class="sub mini conta-lista">${lista.length ? `${pedPneus(lista)} ${aba === "andamento" ? "em andamento" : "concluídos ou cancelados"}` : ""}</div>`}
      ${nada ? `<div class="boas-vindas card"><h3>Bem-vindo!</h3><p class="sub">Para pedir a coleta dos seus pneus, toque em <b>Pedir Nova Coleta</b>, escolha o dia e informe a quantidade e a medida. Você acompanha tudo por aqui até a entrega.</p></div>`
        : lista.length ? lista.map(cartaoCliente).join("") : vazio(aba === "andamento" ? "Nenhum pedido em andamento." : "Nenhum pedido concluído ainda.")}
      <div class="regras">${ICO.info}<div>Pedidos até <b>${st.cfg.corte}h</b> do dia útil anterior à coleta · Coleta de segunda a sexta, pela manhã · Entrega em <b>${st.cfg.dias_devolucao} dias úteis</b></div></div></main>
      <div class="barra-acao"><button class="btn-grande" data-acao="novo">${ICO.mais} Pedir Nova Coleta</button></div>`;
  }

  function resumoCliente() {
    const h = hoje(); const per = st.cliPer || "ano";
    const ini = per === "mes" ? h.slice(0, 8) + "01" : per === "ano" ? h.slice(0, 5) + "01-01" : "0000-01-01";
    const den = (d) => d && d >= ini && d <= h;
    const col = pneusDe(st.pedidos.filter((p) => den(p.coletado_em)));
    const dv = st.pedidos.filter((p) => p.status === "Devolvido" && den(p.devolvido_em));
    const ent = dv.reduce((s, p) => s + totalPneus(p) - (p.reprovados || 0), 0), rep = dv.reduce((s, p) => s + (p.reprovados || 0), 0);
    const agu = st.pedidos.filter((p) => ["Solicitado", "Confirmado"].includes(p.status));
    const casa = st.pedidos.filter((p) => ["Coletado", "Em rota de devolução"].includes(p.status));
    const op = [["mes", "Este mês"], ["ano", "Este ano"], ["tudo", "Desde o início"]];
    const fase = (ps, rot, cls) => `<div class="${cls || ""}"><b>${fmt(pneusDe(ps))}</b><span>${rot}</span><small>${plural(ps.length, "pedido", "pedidos")}</small></div>`;
    return `<div class="card resumo-cli"><h3>Seus pneus agora</h3>
      <div class="rc-grid dois">${fase(agu, "pneus aguardando coleta")}${fase(casa, "pneus na recapagem", "dest")}</div>
      <div class="linha entre" style="margin-top:10px"><h3 style="margin:0">No período</h3></div>
      <div class="mini-per">${op.map(([id, r]) => `<button class="${per === id ? "on" : ""}" data-acao="cliper" data-p="${id}">${r}</button>`).join("")}</div>
      <div class="rc-grid"><div><b>${fmt(col)}</b><span>pneus coletados</span></div><div><b>${fmt(ent)}</b><span>pneus recapados</span></div><div><b>${fmt(rep)}</b><span>devolvidos sem recapagem</span></div></div>
      ${dv.length ? (() => { const np = dv.filter((p) => p.devolvido_em <= p.devolucao_prevista).length, pc = Math.round((np / dv.length) * 100);
        return `<div class="prazo-cli ${pc >= 95 ? "bom" : pc >= 85 ? "medio" : "ruim"}"><b>${pc}%</b><span>das entregas no prazo<small>${np} de ${plural(dv.length, "pedido entregue", "pedidos entregues")} no período</small></span></div>`; })() : ""}</div>`;
  }
  const blocoTotal = (total) => `<div class="total"><span>Total</span><span>${total} pneu${total === 1 ? "" : "s"}</span></div>
    ${total > 0 && total < st.cfg.min_pneus ? `<div class="aviso">Abaixo de ${st.cfg.min_pneus} pneus o pedido fica <b>pendente</b> até a equipe confirmar.</div>` : ""}`;
  // Linhas de pneus do pedido (cliente e vendedor): medida da lista + tipo de banda
  function linhasItens(f, quem) {
    const meds = medidasCliente();
    return `<div class="cab-itens"><span>Qtd</span><span>Medida e banda</span><span></span></div>
      ${f.itens.map((i, k) => `<div class="item-ed" data-k="${k}">
        <input type="number" inputmode="numeric" min="1" max="9999" data-c="qtd" value="${esc(i.qtd)}" placeholder="0">
        <select data-c="medida" class="${i.medida ? "" : "vazio-sel"}"><option value="">Medida</option>${(i.medida && !meds.includes(i.medida) ? [i.medida] : []).concat(meds).map((m) => `<option ${m === i.medida ? "selected" : ""}>${esc(m)}</option>`).join("")}</select>
        <select data-c="banda">${TIPOS.map((b) => `<option value="${b}" ${b === i.banda ? "selected" : ""}>${b}</option>`).join("")}</select>
        <button type="button" class="rm" data-rm="${k}" aria-label="Remover">×</button></div>`).join("")}
      <div class="sub mini" style="margin:-2px 2px 8px">Não sabe a banda? Escolha <b>Definir pela Alta Performance</b>. Não achou a medida? ${quem === "vendedor" ? "Peça ao gestor para incluir." : "Fale com o seu vendedor ou com a Alta Performance para incluir."}</div>`;
  }
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  function formPedido(p) {
    const locais = (st.empresa && st.empresa.locais) || [];
    let datas = R.datasDisponiveis(st.cfg, st.feriados, 10);
    if (p && !datas.includes(p.coleta_prevista)) datas = [p.coleta_prevista].concat(datas);
    const f = { id: p ? p.id : null, local: p ? p.local_id : (locais[0] || {}).id, data: p ? p.coleta_prevista : datas[0],
      itens: p ? p.itens.map((i) => ({ qtd: i.qtd, medida: i.medida, banda: i.banda })) : [{ qtd: "", medida: "", banda: "Tração" }] };
    function desenhar(erro) {
      const total = f.itens.reduce((s, i) => s + (+i.qtd || 0), 0);
      abrirModal(`<h2>${p ? `Editar Ped. Coleta nº ${num(p.num)}` : "Pedir Nova Coleta"}</h2>
        ${locais.length > 1 ? `<label>Local de coleta</label><select id="p-local">${locais.map((l) => `<option value="${l.id}" ${l.id === f.local ? "selected" : ""}>${esc(l.nome)}${l.cidade ? " · " + esc(l.cidade) : ""}</option>`).join("")}</select>`
          : `<div class="sub">Local: <b>${esc((locais[0] || {}).nome || "—")}</b></div>`}
        <label>Dia da coleta</label>
        <div class="chips">${datas.map((d) => `<button type="button" class="chip ${d === f.data ? "on" : ""}" data-data="${d}"><small>${SEM[R.diaSemana(d)]}</small><b>${d.slice(8, 10)}</b><small>${MES[+d.slice(5, 7) - 1]}</small></button>`).join("")}</div>
        <div class="sub mini">Entrega prevista: <b>${fDS(R.maisUteis(f.data, st.cfg.dias_devolucao, st.feriados))}</b></div>
        <label>Pneus</label>
        ${linhasItens(f, "cliente")}
        <button type="button" class="btn sec cheio" id="p-add">+ Adicionar outra medida ou banda</button>
        <div id="p-total">${blocoTotal(total)}</div>
        ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}
        <div class="acoes fixas"><button class="btn sec" id="p-voltar">Voltar</button><button class="btn" id="p-salvar">${p ? "Salvar alterações" : "Enviar pedido"}</button></div>`);
      const fol = $modal.querySelector(".folha");
      const ler = () => {
        fol.querySelectorAll(".item-ed").forEach((row) => {
          const it = f.itens[+row.dataset.k];
          row.querySelectorAll("[data-c]").forEach((el) => (it[el.dataset.c] = el.value));
        });
        const sl = document.getElementById("p-local"); if (sl) f.local = sl.value;
      };
      fol.querySelectorAll("[data-data]").forEach((b) => (b.onclick = () => { ler(); f.data = b.dataset.data; desenhar(); }));
      fol.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { ler(); f.itens.splice(+b.dataset.rm, 1); if (!f.itens.length) f.itens.push({ qtd: "", medida: "", banda: "Tração" }); desenhar(); }));
      fol.querySelectorAll('[data-c="medida"]').forEach((el) => (el.onchange = () => el.classList.toggle("vazio-sel", !el.value)));
      fol.querySelectorAll('[data-c="qtd"]').forEach((el) => (el.oninput = () => { ler(); document.getElementById("p-total").innerHTML = blocoTotal(f.itens.reduce((s, i) => s + (+i.qtd || 0), 0)); }));
      document.getElementById("p-add").onclick = () => { ler(); const u = f.itens[f.itens.length - 1]; f.itens.push({ qtd: "", medida: u ? u.medida : "", banda: "Tração" }); desenhar(); };
      document.getElementById("p-voltar").onclick = fecharModal;
      document.getElementById("p-salvar").onclick = async (ev) => {
        ler();
        const itens = f.itens.filter((i) => i.medida || +i.qtd).map((i) => ({ medida: i.medida, banda: i.banda, qtd: parseInt(i.qtd, 10) }));
        if (!itens.length) return desenhar("Informe ao menos uma medida com quantidade.");
        if (itens.some((i) => !i.medida)) return desenhar("Escolha a medida de todas as linhas.");
        if (itens.some((i) => !(i.qtd >= 1))) return desenhar("Preencha a quantidade de todas as linhas.");
        if (!f.local) return desenhar("Sua empresa ainda não tem local de coleta. Fale com a equipe.");
        const b = ev.currentTarget; b.disabled = true; b.textContent = "Enviando…";
        try {
          await API.salvarPedido(f.id, f.local, f.data, itens);
          fecharModal(); toast(p ? "Pedido alterado." : "Pedido enviado! A equipe já recebeu."); st.aba = "andamento"; await recarregar();
        } catch (e) { desenhar(window.erroAmigavel(e)); }
      };
    }
    desenhar();
  }

  // ------------------------------------------------------------ EQUIPE: pedidos
  function filtrarPor(f) { const a = st.filtro, b = st.busca; st.filtro = f; st.busca = ""; const l = filtrar(st.pedidos); st.filtro = a; st.busca = b; return l; }
  function filtrar(lista) {
    const h = hoje(); const b = st.busca.trim().toLowerCase();
    let l = lista;
    if (st.filtro === "andamento") l = l.filter((p) => ATIVOS.includes(p.status));
    if (st.filtro === "pendentes") l = l.filter((p) => p.status === "Solicitado");
    if (st.filtro === "rota") l = l.filter((p) => p.status === "Em rota de devolução");
    if (st.filtro === "emcasa") l = l.filter((p) => ["Coletado", "Em rota de devolução"].includes(p.status));
    if (st.filtro === "hoje") l = l.filter((p) => (["Solicitado", "Confirmado"].includes(p.status) && p.coleta_prevista === h) || (["Coletado", "Em rota de devolução"].includes(p.status) && p.devolucao_prevista === h));
    if (st.filtro === "atrasados") l = l.filter((p) => atrasado(p, h));
    if (st.filtro === "concluidos") l = l.filter((p) => !ATIVOS.includes(p.status));
    if (b) l = l.filter((p) => num(p.num).includes(b) || String(p.num) === b || ((p.empresas && p.empresas.nome) || "").toLowerCase().includes(b) || ((p.locais && p.locais.nome) || "").toLowerCase().includes(b) || ((p.locais && p.locais.cidade) || "").toLowerCase().includes(b));
    if (["andamento", "hoje", "atrasados", "pendentes", "rota", "emcasa"].includes(st.filtro)) l = l.slice().sort((a, c) => (a.coleta_prevista || "").localeCompare(c.coleta_prevista || "") || a.num - c.num);
    return l;
  }
  function listaPedidos(modo) {
    const h = hoje();
    const novos = st.pedidos.filter((p) => p.status === "Solicitado").length;
    const atras = st.pedidos.filter((p) => atrasado(p, h)).length;
    const hj = st.pedidos.filter((p) => (["Solicitado", "Confirmado"].includes(p.status) && p.coleta_prevista === h) || (["Coletado", "Em rota de devolução"].includes(p.status) && p.devolucao_prevista === h)).length;
    const fil = [["andamento", "Em andamento"], ["pendentes", "A confirmar", novos], ["hoje", "Hoje", hj], ["atrasados", "Atrasados", atras], ["concluidos", "Concluídos"], ["todos", "Todos"]];
    const l = filtrar(st.pedidos);
    const pn = (f) => pneusDe(filtrarPor(f));
    const kpi = (f, n, um, varios) => `<button class="kpi ${n && f !== "hoje" ? "alerta" : ""} ${st.filtro === f ? "on" : ""}" data-acao="filtro" data-f="${f}"><b>${n}</b><span>${n === 1 ? um : varios}</span><small>${plural(pn(f), "pneu", "pneus")}</small></button>`;
    return `${modo === "equipe" ? `<div class="kpis">${kpi("pendentes", novos, "pedido a confirmar", "pedidos a confirmar")}${kpi("hoje", hj, "pedido para hoje", "pedidos para hoje")}${kpi("atrasados", atras, "pedido atrasado", "pedidos atrasados")}</div>` : ""}
      <div class="busca-box">${ICO.lupa}<input class="busca" type="search" id="busca" placeholder="Buscar nº, empresa, local ou cidade" value="${esc(st.busca)}"></div>
      <div class="filtros">${fil.map(([id, r]) => `<button class="${st.filtro === id ? "on" : ""}" data-acao="filtro" data-f="${id}">${r}</button>`).join("")}</div>
      <div class="sub mini conta-lista">${plural(l.length, "pedido", "pedidos")} · ${resumoRota(l)}</div>
      ${l.length ? l.slice(0, 200).map((p) => cartaoEquipe(p, modo)).join("") : vazio("Nenhum pedido neste filtro.")}
      ${l.length > 200 ? `<div class="sub" style="text-align:center">Mostrando 200 de ${l.length}. Use a busca para achar os demais.</div>` : ""}`;
  }

  // ------------------------------------------------------------ MOTORISTA: rota do dia
  const OCORRENCIAS = ["Cliente ausente ou local fechado", "Menos pneus que o pedido", "Mais pneus que o pedido", "Endereço não localizado", "Pneus sem condição de recapagem", "Outro motivo"];
  const enderecoMapa = (l) => [l.endereco, l.bairro, l.cidade, "RJ"].filter(Boolean).join(", ");
  const urlWaze = (l) => `https://waze.com/ul?q=${encodeURIComponent(enderecoMapa(l))}&navigate=yes`;
  const urlMaps = (l) => `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(enderecoMapa(l))}`;
  // Motorista só vê o que já está pronto para ele: coleta confirmada, entrega em rota e tarefa avulsa pendente
  function rotaMot(dia) {
    const h = hoje(); const em = (d) => (dia === "atr" ? d < h : d === dia);
    const col = st.pedidos.filter((p) => p.status === "Confirmado" && em(p.coleta_prevista));
    const dev = st.pedidos.filter((p) => p.status === "Em rota de devolução" && em(p.devolucao_prevista));
    const tar = st.tarefas.filter((t) => t.status === "Pendente" && em(t.data));
    return { col, dev, tar };
  }
  // ---- ordem sugerida das paradas (sem serviço pago): posição aproximada da cidade/bairro, saindo e voltando para a empresa
  const sem = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const GEO = { "nova iguacu": [-22.759, -43.451], "belford roxo": [-22.764, -43.399], "duque de caxias": [-22.786, -43.311], "queimados": [-22.716, -43.555],
    "sao joao de meriti": [-22.804, -43.372], "mesquita": [-22.783, -43.432], "nilopolis": [-22.807, -43.414], "seropedica": [-22.744, -43.707], "japeri": [-22.643, -43.653],
    "paracambi": [-22.611, -43.708], "itaguai": [-22.852, -43.775], "mage": [-22.653, -43.040], "guapimirim": [-22.537, -42.982], "niteroi": [-22.883, -43.103],
    "sao goncalo": [-22.827, -43.054], "itaborai": [-22.744, -42.859], "marica": [-22.919, -42.818], "rio bonito": [-22.709, -42.609], "tangua": [-22.730, -42.714],
    "petropolis": [-22.505, -43.178], "teresopolis": [-22.412, -42.966], "volta redonda": [-22.523, -44.104], "barra mansa": [-22.544, -44.171], "resende": [-22.469, -44.447],
    "pirai": [-22.629, -43.898], "mangaratiba": [-22.960, -44.041], "cabo frio": [-22.879, -42.019], "macae": [-22.371, -41.786], "campos dos goytacazes": [-21.754, -41.324],
    "rio de janeiro": [-22.906, -43.200] };
  const GEO_RIO = { "campo grande": [-22.902, -43.561], "santa cruz": [-22.917, -43.684], "bangu": [-22.875, -43.465], "realengo": [-22.879, -43.430], "padre miguel": [-22.875, -43.448],
    "guaratiba": [-22.990, -43.590], "sepetiba": [-22.968, -43.700], "paciencia": [-22.890, -43.640], "cosmos": [-22.910, -43.610], "inhoaiba": [-22.900, -43.590], "senador camara": [-22.865, -43.500],
    "deodoro": [-22.855, -43.385], "marechal hermes": [-22.860, -43.370], "jacarepagua": [-22.950, -43.350], "taquara": [-22.920, -43.370], "barra da tijuca": [-23.000, -43.365],
    "recreio dos bandeirantes": [-23.020, -43.460], "madureira": [-22.873, -43.338], "pavuna": [-22.810, -43.360], "iraja": [-22.830, -43.330], "penha": [-22.840, -43.280],
    "bonsucesso": [-22.865, -43.255], "ilha do governador": [-22.800, -43.200], "centro": [-22.906, -43.180], "caju": [-22.880, -43.220], "sao cristovao": [-22.900, -43.222],
    "benfica": [-22.890, -43.240], "tijuca": [-22.925, -43.235], "meier": [-22.902, -43.280], "guadalupe": [-22.840, -43.375], "anchieta": [-22.825, -43.400], "costa barros": [-22.825, -43.370] };
  const BASE = GEO["nova iguacu"]; // ponto de partida e de volta: a Alta Performance (Nova Iguaçu)
  const posDe = (l) => { const c = sem(l.cidade); if (c === "rio de janeiro" || c === "rio") return GEO_RIO[sem(l.bairro)] || GEO["rio de janeiro"]; return GEO[c] || null; };
  const dist = (a, b) => { const dx = (a[1] - b[1]) * Math.cos((a[0] * Math.PI) / 180), dy = a[0] - b[0]; return Math.sqrt(dx * dx + dy * dy); };
  function ordenarParadas(ps, modo) {
    const com = ps.filter((p) => p.pos), sem0 = ps.filter((p) => !p.pos).sort((a, b) => sem(a.l.cidade).localeCompare(sem(b.l.cidade)) || sem(a.l.bairro).localeCompare(sem(b.l.bairro)));
    const out = []; const rest = com.slice(); let at = BASE;
    if (modo === "longe" && rest.length) { rest.sort((a, b) => dist(BASE, b.pos) - dist(BASE, a.pos)); at = rest[0].pos; out.push(rest.shift()); }
    while (rest.length) { let k = 0; rest.forEach((p, i) => { const d = dist(at, p.pos) - dist(at, rest[k].pos); if (d < -1e-9 || (Math.abs(d) < 1e-9 && sem(p.l.bairro) < sem(rest[k].l.bairro))) k = i; }); at = rest[k].pos; out.push(rest.splice(k, 1)[0]); }
    return out.concat(sem0);
  }
  // Junta coletas, entregas e tarefas do mesmo endereço numa parada só
  function montarParadas(r) {
    const m = {}; const chave = (l, id) => id || "e:" + sem([l.endereco, l.cidade].join("|"));
    const add = (k, l, emp) => (m[k] = m[k] || { l, emp, col: [], dev: [], tar: [] });
    r.col.forEach((p) => add(chave(p.locais || {}, p.local_id), p.locais || {}, p.empresas && p.empresas.nome).col.push(p));
    r.dev.forEach((p) => add(chave(p.locais || {}, p.local_id), p.locais || {}, p.empresas && p.empresas.nome).dev.push(p));
    r.tar.forEach((t) => { const l = { nome: t.local_id ? "" : "", endereco: t.endereco, bairro: t.bairro, cidade: t.cidade }; add(chave(l, t.local_id), l, t.cliente).tar.push(t); });
    return Object.values(m).map((x) => Object.assign(x, { pos: posDe(x.l) }));
  }
  const linhaTarefa = (t, botoes) => `<div class="end-ped"><div style="flex:1;min-width:0"><b>${esc(t.tipo === "Outro" ? "Tarefa" : t.tipo)}</b> · ${esc(t.descricao)} <span class="tag tar">Avulsa</span>
      ${t.contato ? `<div class="sub mini">Contato: ${esc(t.contato)}</div>` : ""}
      ${t.ocorrencia ? `<div class="sub mini perigo-txt">${ICO.alerta} ${t.status === "Feita" ? "Obs.:" : "Tentativa anterior:"} ${esc(t.ocorrencia)}</div>` : ""}</div>${botoes}</div>`;
  function cartaoParada(x, i) {
    const l = x.l; const pc = x.col.reduce((s, p) => s + totalPneus(p), 0), pd = x.dev.reduce((s, p) => s + totalPneus(p), 0);
    const resumo = [pc ? `Coletar ${pc}` : "", pd ? `Entregar ${pd}` : "", x.tar.length ? plural(x.tar.length, "tarefa", "tarefas") : ""].filter(Boolean).join(" · ");
    const linhaPed = (p, tipo) => { const falta = tipo === "col" && faltaDefinir(p);
      return `<div class="end-ped"><div style="flex:1;min-width:0"><b>${tipo === "col" ? "Coletar" : "Entregar"}</b> · nº ${num(p.num)} · ${totalPneus(p)} pneus
        <div class="sub mini">${esc((p.itens || []).map((y) => `${y.qtd}× ${y.medida_exata || y.medida} ${y.banda_exata || y.banda}`).join(" · "))}</div>
        ${p.ocorrencia && tipo === "col" ? `<div class="sub mini perigo-txt">${ICO.alerta} Tentativa anterior: ${esc(p.ocorrencia)}</div>` : ""}</div>
        ${falta ? `<span class="tag pend">Banda a definir</span>` : tipo === "col" ? `<button class="btn mini-btn" data-acao="coletei" data-id="${p.id}">Coletei</button>`
          : `<button class="btn mini-btn ok" data-acao="avancar" data-id="${p.id}">Entreguei</button>`}</div>`; };
    return `<div class="card end">
      <div class="end-cab"><span class="end-n">${i + 1}</span><div style="flex:1;min-width:0"><div class="ped-emp" style="margin:0">${esc(x.emp || l.nome || "—")}</div>
        <div class="sub">${l.nome ? esc(l.nome) + " · " : ""}${esc(l.endereco || "")}</div><div class="sub mini">${esc([l.bairro, l.cidade].filter(Boolean).join(" · "))}${x.pos ? "" : " · fora do mapa da ordem"}</div></div>
        <div class="end-tot">${pc + pd ? `<b>${pc + pd}</b><span>pneus</span>` : `<b>${x.tar.length}</b><span>${x.tar.length === 1 ? "tarefa" : "tarefas"}</span>`}</div></div>
      <div class="sub mini par-res">${esc(resumo)}</div>
      ${x.col.map((p) => linhaPed(p, "col")).join("")}${x.dev.map((p) => linhaPed(p, "dev")).join("")}
      ${x.tar.map((t) => linhaTarefa(t, `<button class="btn mini-btn ok" data-acao="tarefa-feita" data-id="${t.id}">Feito</button>`)).join("")}
      ${l.endereco ? `<div class="rota-btns"><a class="btn-nav" href="${urlWaze(l)}" target="_blank" rel="noopener">${ICO.pino} Waze</a><a class="btn-nav" href="${urlMaps(l)}" target="_blank" rel="noopener">${ICO.pino} Google Maps</a></div>` : ""}
      ${x.col.some((p) => faltaDefinir(p)) ? `<div class="sub mini" style="margin-top:6px">Banda a definir: a logística precisa completar antes de você coletar.</div>` : ""}</div>`;
  }
  // Google Maps aceita cerca de 10 pontos por link: divide a rota em partes
  function linksRota(ps) {
    const pts = ps.filter((x) => x.l.endereco).map((x) => enderecoMapa(x.l)); const out = [];
    for (let i = 0; i < pts.length; i += 9) {
      const parte = pts.slice(i, i + 9); const dest = parte[parte.length - 1]; const meio = parte.slice(0, -1);
      out.push([`${i + 1}${parte.length > 1 ? "–" + (i + parte.length) : ""}`, `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(dest)}${meio.length ? "&waypoints=" + encodeURIComponent(meio.join("|")) : ""}`]);
    }
    return out;
  }
  function telaMotorista() {
    const h = hoje(); const dias = diasHoje();
    const atr = rotaMot("atr"); const nAtr = atr.col.length + atr.dev.length + atr.tar.length;
    if (st.dia !== "atr" && !dias.includes(st.dia)) st.dia = h;
    const sel = st.dia; const r = rotaMot(sel);
    const conta = (d) => { const x = rotaMot(d); return montarParadas(x).length; };
    const chip = (id, top, mid, bot, n, cls) => `<button class="chip ${sel === id ? "on" : ""} ${cls || ""}" data-acao="dia" data-d="${id}"><small>${top}</small><b>${mid}</b><small>${bot}</small>${n ? `<i>${n}</i>` : ""}</button>`;
    const titulo = sel === "atr" ? "Atrasados" : sel === h ? "Hoje" : fDS(sel);
    const modo = st.ordem || "perto";
    const pars = ordenarParadas(montarParadas(r), modo);
    const lado = (rot, n, det, ico) => `<div class="hoje-lado"><span class="rot">${ico}${rot}</span><b>${n}</b><span class="det">${det}</span></div>`;
    const nome = ((st.perfil.cadastro && st.perfil.cadastro.nome) || "").split(" ")[0];
    const links = linksRota(pars);
    return topo("Sua rota") + `<main class="com-barra"><div class="ola"><div><h2>Olá${nome ? ", " + esc(nome) : ""}!</h2><div class="sub">${fDS(h)}/${h.slice(0, 4)} · Coletas confirmadas, entregas em rota e tarefas avulsas</div></div></div>
      <div class="chips dias">${nAtr ? chip("atr", "atrasados", montarParadas(atr).length, "paradas", 0, "chip-atr") : ""}${dias.map((d, k) => chip(d, k === 0 ? "hoje" : SEM[R.diaSemana(d)], d.slice(8, 10), MES[+d.slice(5, 7) - 1], conta(d))).join("")}</div>
      <div class="hoje-hero ${sel === "atr" ? "atr" : ""}"><div class="hoje-tit">${esc(titulo)}${sel === h ? ` · ${fDS(h)}` : ""} · ${plural(pars.length, "parada", "paradas")}</div>
        <div class="hoje-dois tres">${lado("Coletar", `${fmt(pneusDe(r.col))} <i>pneus</i>`, plural(r.col.length, "pedido", "pedidos"), ICO.subir)}${lado("Entregar", `${fmt(pneusDe(r.dev))} <i>pneus</i>`, plural(r.dev.length, "pedido", "pedidos"), ICO.descer)}${lado("Tarefas", r.tar.length, "avulsas", ICO.lista)}</div></div>
      ${pars.length > 1 ? `<div class="ordem-box"><div class="sub mini">Ordem sugerida, saindo da empresa (você pode mudar):</div>
        <div class="seg"><button class="${modo === "perto" ? "on" : ""}" data-acao="ordem" data-o="perto">Mais perto primeiro</button><button class="${modo === "longe" ? "on" : ""}" data-acao="ordem" data-o="longe">Mais longe primeiro</button></div></div>` : ""}
      ${links.length ? `<div class="rota-dia">${links.map(([rot, u]) => `<a class="btn cheio" href="${u}" target="_blank" rel="noopener">${ICO.pino} Abrir rota no Google Maps${links.length > 1 ? ` (paradas ${rot})` : ""}</a>`).join("")}</div>` : ""}
      <div class="sec-t">Paradas · ${plural(pars.length, "endereço", "endereços")}</div>
      ${pars.length ? pars.map(cartaoParada).join("") : vazio(sel === "atr" ? "Nada atrasado." : "Nenhuma parada neste dia.")}</main>`;
  }
  function formTarefaFeita(id) {
    const t = st.tarefas.find((x) => x.id === id); if (!t) return;
    abrirModal(`<h2>${esc(t.tipo === "Outro" ? "Tarefa" : t.tipo)} · tarefa avulsa</h2><div class="sub">${esc(t.cliente)} · ${esc(t.descricao)}</div>
      <label for="tf-o">Observação (opcional)</label><input id="tf-o" maxlength="120" placeholder="Ex.: entregue ao Paulo, portaria">
      <div id="tf-erro"></div>
      <div class="acoes"><button class="btn sec" id="m-nao">Voltar</button><button class="btn ok" id="m-sim">Confirmar: feito</button></div>
      <button class="link perigo-txt" id="m-falha" style="width:100%;text-align:center">Não consegui fazer</button>`);
    const lerO = () => document.getElementById("tf-o").value.trim();
    document.getElementById("m-nao").onclick = fecharModal;
    document.getElementById("m-sim").onclick = async (ev) => { await ocupado(ev.currentTarget, async () => { await API.concluirTarefa(id, true, lerO()); fecharModal(); toast("Tarefa concluída."); await recarregar(); }); };
    document.getElementById("m-falha").onclick = async (ev) => {
      if (!lerO()) { document.getElementById("tf-erro").innerHTML = `<div class="erro">Escreva o motivo na observação.</div>`; return; }
      await ocupado(ev.currentTarget, async () => { await API.concluirTarefa(id, false, lerO()); fecharModal(); toast("Ocorrência registrada. A logística foi avisada."); await recarregar(); });
    };
  }

  // ------------------------------------------------------------ RECEBIMENTO: conferência dos pneus que chegaram
  const refColeta = (p) => (p.qtd_coletada != null ? p.qtd_coletada : totalPneus(p));
  function telaRecebimento() {
    const h = hoje(); const aba = st.aba === "conferidos" ? "conferidos" : "receber";
    const fila = st.pedidos.filter((p) => p.status === "Coletado" && p.qtd_recebida == null).sort((a, b) => (a.coletado_em || "").localeCompare(b.coletado_em || "") || a.num - b.num);
    const lim = R.addDias(h, -7);
    const feitos = st.pedidos.filter((p) => p.qtd_recebida != null && p.recebido_em && R.agoraSP(new Date(p.recebido_em)).data >= lim).sort((a, b) => b.recebido_em.localeCompare(a.recebido_em));
    const hojeRec = feitos.filter((p) => R.agoraSP(new Date(p.recebido_em)).data === h);
    const nome = ((st.perfil.cadastro && st.perfil.cadastro.nome) || "").split(" ")[0];
    const lista = aba === "receber" ? fila : feitos;
    const cart = (p) => { const ref = refColeta(p); const dif = p.qtd_recebida != null && p.qtd_recebida !== ref;
      return `<div class="card ped ${dif ? "atr" : ""}"><div class="linha entre" style="flex-wrap:nowrap"><div class="ped-n">nº ${num(p.num)}</div>${p.qtd_recebida != null ? `<span class="tag ${dif ? "pend" : "st-Confirmado"}">${dif ? "Diferença" : "Conferido"}</span>` : `<span class="tag st-Coletado">A conferir</span>`}</div>
        <div class="ped-emp">${esc(p.empresas && p.empresas.nome)}</div>
        <div class="sub mini">Coletado em ${fD(p.coletado_em)} · ${esc((p.locais || {}).nome || "")}</div>
        <div class="ped-meta"><span class="pill">${ICO.caminhao}Motorista trouxe ${ref}</span>${p.qtd_recebida != null ? `<span class="pill ${dif ? "ruim" : ""}">${ICO.ok}Conferido ${p.qtd_recebida}</span>` : ""}</div>
        <div class="sub mini">${esc((p.itens || []).map((y) => `${y.qtd}× ${y.medida_exata || y.medida} ${y.banda_exata || y.banda}`).join(" · "))}</div>
        ${p.obs_recebimento ? `<div class="aviso">${esc(p.obs_recebimento)}</div>` : ""}
        ${p.status === "Coletado" ? `<button class="btn ${p.qtd_recebida != null ? "sec" : ""} cheio" style="margin-top:10px" data-acao="receber" data-id="${p.id}">${p.qtd_recebida != null ? `${ICO.lapis} Corrigir conferência` : `${ICO.ok} Conferir chegada`}</button>` : ""}</div>`; };
    return topo("Recebimento") + `<main><div class="ola"><div><h2>Olá${nome ? ", " + esc(nome) : ""}!</h2><div class="sub">${fDS(h)}/${h.slice(0, 4)} · Conferência dos pneus que chegaram</div></div></div>
      <div class="hoje-hero"><div class="hoje-tit">Pneus na empresa</div><div class="hoje-dois">
        <div class="hoje-lado"><span class="rot">${ICO.descer}A conferir</span><b>${fmt(fila.reduce((s, p) => s + refColeta(p), 0))} <i>pneus</i></b><span class="det">${plural(fila.length, "pedido", "pedidos")}</span></div>
        <div class="hoje-lado"><span class="rot">${ICO.ok}Conferidos hoje</span><b>${fmt(hojeRec.reduce((s, p) => s + p.qtd_recebida, 0))} <i>pneus</i></b><span class="det">${plural(hojeRec.length, "pedido", "pedidos")}</span></div></div></div>
      <div class="seg"><button class="${aba === "receber" ? "on" : ""}" data-acao="ir" data-aba="receber">A conferir ${fila.length ? `(${fila.length})` : ""}</button><button class="${aba === "conferidos" ? "on" : ""}" data-acao="ir" data-aba="conferidos">Conferidos (7 dias)</button></div>
      ${lista.length ? lista.map(cart).join("") : vazio(aba === "receber" ? "Nenhum pneu aguardando conferência." : "Nenhuma conferência nos últimos 7 dias.")}</main>`;
  }
  function formReceber(id) {
    const p = st.pedidos.find((x) => x.id === id); if (!p) return; const ref = refColeta(p);
    abrirModal(`<h2>Conferir · Ped. nº ${num(p.num)}</h2><div class="sub">${esc(p.empresas && p.empresas.nome)} · o motorista trouxe ${plural(ref, "pneu", "pneus")}</div>
      <label for="rc-q">Quantos pneus chegaram?</label><input id="rc-q" type="number" inputmode="numeric" min="0" max="999" value="${p.qtd_recebida != null ? p.qtd_recebida : ref}">
      <label for="rc-o">Observação</label><input id="rc-o" maxlength="200" value="${esc(p.obs_recebimento || "")}" placeholder="Obrigatória se a quantidade for diferente">
      <div id="rc-erro"></div>
      <div class="acoes"><button class="btn sec" id="m-nao">Voltar</button><button class="btn ok" id="m-sim">Confirmar conferência</button></div>`);
    const erro = (m) => { document.getElementById("rc-erro").innerHTML = `<div class="erro">${esc(m)}</div>`; };
    document.getElementById("m-nao").onclick = fecharModal;
    document.getElementById("m-sim").onclick = async (ev) => {
      const q = parseInt(document.getElementById("rc-q").value || "-1", 10), o = document.getElementById("rc-o").value.trim();
      if (!(q >= 0 && q <= 999)) return erro("Informe de 0 a 999 pneus.");
      if (q !== ref && !o) return erro(`É diferente do que o motorista trouxe (${ref}): escreva o motivo.`);
      await ocupado(ev.currentTarget, async () => { await API.receber(id, q, o); fecharModal(); toast(`Ped. nº ${num(p.num)} conferido: ${plural(q, "pneu", "pneus")}.`); await recarregar(); });
    };
  }

  // ------------------------------------------------------------ LOGÍSTICA: tarefa avulsa (pneu novo etc.)
  function formTarefa(id) {
    const t0 = id ? st.tarefas.find((x) => x.id === id) : null;
    const emps = st.empresasLog || st.empresas || [];
    const datas = (() => { const out = []; let d = hoje(); while (out.length < 8) { if (R.ehUtil(d, st.feriados)) out.push(d); d = R.addDias(d, 1); } return out; })();
    const f = t0 ? { tipo: t0.tipo, descricao: t0.descricao, cad: !!t0.local_id, local: t0.local_id, cliente: t0.cliente, endereco: t0.endereco, bairro: t0.bairro || "", cidade: t0.cidade, contato: t0.contato || "", data: t0.data }
      : { tipo: "Entregar", descricao: "", cad: !!emps.length, local: null, cliente: "", endereco: "", bairro: "", cidade: "", contato: "", data: datas[0] };
    if (f.data && !datas.includes(f.data)) datas.unshift(f.data);
    const locs = []; emps.forEach((e) => (e.locais || []).forEach((l) => locs.push({ id: l.id, rot: `${e.nome} · ${l.nome}${l.cidade ? " · " + l.cidade : ""}` })));
    locs.sort((a, b) => a.rot.localeCompare(b.rot)); if (!f.local && locs[0]) f.local = locs[0].id;
    function desenhar(erro) {
      const c = (k, rot, extra) => `<label for="tf-${k}">${rot}</label><input id="tf-${k}" value="${esc(f[k] || "")}" ${extra || ""}>`;
      abrirModal(`<h2>${t0 ? `Tarefa avulsa nº ${num(t0.num)}` : "Nova tarefa avulsa"}</h2>
        <div class="sub mini">Para pneu novo ou outro produto. Não tem ligação com cotação nem estoque. O motorista vê na rota do dia.</div>
        <label>O que fazer</label><div class="seg">${["Entregar", "Coletar", "Outro"].map((x) => `<button type="button" class="${f.tipo === x ? "on" : ""}" data-tp="${x}">${x}</button>`).join("")}</div>
        ${c("descricao", "Descrição *", 'maxlength="200" placeholder="Ex.: 4 pneus novos 295/80R22.5 (nota 1234)"')}
        <label>Onde</label><div class="seg"><button type="button" class="${f.cad ? "on" : ""}" data-cad="1" ${locs.length ? "" : "disabled"}>Cliente cadastrado</button><button type="button" class="${!f.cad ? "on" : ""}" data-cad="0">Outro endereço</button></div>
        ${f.cad ? `<select id="tf-local">${locs.map((l) => `<option value="${l.id}" ${l.id === f.local ? "selected" : ""}>${esc(l.rot)}</option>`).join("")}</select>`
          : `${c("cliente", "Cliente *", 'maxlength="120"')}${c("endereco", "Endereço completo *", 'maxlength="160" placeholder="Rua, número"')}
            <div class="dupla"><div>${c("bairro", "Bairro", 'maxlength="80"')}</div><div>${c("cidade", "Cidade *", 'maxlength="80"')}</div></div>
            <div class="sub mini">Confira o endereço: é por ele que o motorista chega.</div>`}
        ${c("contato", "Contato no local", 'maxlength="80" placeholder="Nome e telefone (opcional)"')}
        <label>Dia</label><div class="chips">${datas.map((d) => `<button type="button" class="chip ${d === f.data ? "on" : ""}" data-data="${d}"><small>${SEM[R.diaSemana(d)]}</small><b>${d.slice(8, 10)}</b><small>${MES[+d.slice(5, 7) - 1]}</small></button>`).join("")}</div>
        ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}
        <div class="acoes fixas"><button class="btn sec" id="tf-v">Voltar</button><button class="btn" id="tf-s">${t0 ? "Salvar" : "Criar tarefa"}</button></div>`);
      const fol = $modal.querySelector(".folha");
      const ler = () => { ["descricao", "cliente", "endereco", "bairro", "cidade", "contato"].forEach((k) => { const el = document.getElementById("tf-" + k); if (el) f[k] = el.value; }); const s = document.getElementById("tf-local"); if (s) f.local = s.value; };
      fol.querySelectorAll("[data-tp]").forEach((b) => (b.onclick = () => { ler(); f.tipo = b.dataset.tp; desenhar(); }));
      fol.querySelectorAll("[data-cad]").forEach((b) => (b.onclick = () => { ler(); f.cad = b.dataset.cad === "1"; desenhar(); }));
      fol.querySelectorAll("[data-data]").forEach((b) => (b.onclick = () => { ler(); f.data = b.dataset.data; desenhar(); }));
      document.getElementById("tf-v").onclick = fecharModal;
      document.getElementById("tf-s").onclick = async (ev) => {
        ler();
        if (f.descricao.trim().length < 3) return desenhar("Descreva a tarefa.");
        if (f.cad && !f.local) return desenhar("Escolha o cliente.");
        if (!f.cad && (f.cliente.trim().length < 2 || f.endereco.trim().length < 5 || f.cidade.trim().length < 2)) return desenhar("Informe cliente, endereço e cidade.");
        const b = ev.currentTarget; b.disabled = true; b.textContent = "Salvando…";
        try {
          await API.salvarTarefa(t0 ? t0.id : null, { tipo: f.tipo, descricao: f.descricao.trim(), local_id: f.cad ? f.local : "", cliente: f.cliente, endereco: f.endereco, bairro: f.bairro, cidade: f.cidade, contato: f.contato, data: f.data });
          fecharModal(); toast(t0 ? "Tarefa salva." : "Tarefa criada. Já aparece na rota do motorista."); await recarregar();
        } catch (e) { desenhar(window.erroAmigavel(e)); }
      };
    }
    desenhar();
  }
  function blocoTarefas(ts) {
    return ts.map((t) => `<div class="card end tarefa ${t.status !== "Pendente" ? "fim" : ""}">
      <div class="linha entre" style="flex-wrap:nowrap"><div><b>${esc(t.tipo === "Outro" ? "Tarefa" : t.tipo)}</b> <span class="tag tar">Avulsa nº ${num(t.num)}</span></div><span class="tag ${t.status === "Feita" ? "st-Devolvido" : t.status === "Cancelada" ? "st-Cancelado" : "st-Confirmado"}">${esc(t.status)}</span></div>
      <div class="ped-emp">${esc(t.cliente)}</div><div>${esc(t.descricao)}</div>
      <div class="sub mini">${esc([t.endereco, t.bairro, t.cidade].filter(Boolean).join(" · "))}${t.contato ? " · " + esc(t.contato) : ""} · ${fDS(t.data)}</div>
      ${t.ocorrencia ? `<div class="aviso">${ICO.alerta} Motorista: ${esc(t.ocorrencia)}</div>` : ""}
      ${t.status === "Pendente" ? `<div class="linha" style="margin-top:8px;flex-wrap:nowrap"><button class="btn sec" style="flex:1" data-acao="tarefa-editar" data-id="${t.id}">${ICO.lapis} Editar</button><button class="btn perigo" style="flex:1" data-acao="tarefa-cancelar" data-id="${t.id}">Cancelar</button><button class="btn ok" style="flex:1" data-acao="tarefa-feita" data-id="${t.id}">Feita</button></div>` : ""}</div>`).join("");
  }
  function formColeta(id) {
    const p = st.pedidos.find((x) => x.id === id); if (!p) return; const tot = totalPneus(p);
    abrirModal(`<h2>Coleta · Ped. nº ${num(p.num)}</h2><div class="sub">${esc(p.empresas && p.empresas.nome)} · pedido de ${plural(tot, "pneu", "pneus")}</div>
      <label for="col-q">Quantos pneus você recolheu?</label><input id="col-q" type="number" inputmode="numeric" min="1" max="999" value="${tot}">
      <label for="col-o">Ocorrência</label><select id="col-o"><option value="">Nenhuma</option>${OCORRENCIAS.map((o) => `<option>${esc(o)}</option>`).join("")}</select>
      <label for="col-t">Observação (opcional)</label><input id="col-t" maxlength="120" placeholder="Ex.: portão fechado, falar com o João">
      <div id="col-erro"></div>
      <div class="acoes"><button class="btn sec" id="m-nao">Voltar</button><button class="btn ok" id="m-sim">Confirmar coleta</button></div>
      <button class="link perigo-txt" id="m-falha" style="width:100%;text-align:center">Não consegui coletar</button>`);
    const erro = (m) => { document.getElementById("col-erro").innerHTML = `<div class="erro">${esc(m)}</div>`; };
    const lerO = () => document.getElementById("col-o").value; const lerT = () => document.getElementById("col-t").value.trim();
    document.getElementById("m-nao").onclick = fecharModal;
    document.getElementById("m-sim").onclick = async (ev) => {
      const q = parseInt(document.getElementById("col-q").value || "0", 10);
      if (!(q >= 1 && q <= 999)) return erro("Informe de 1 a 999 pneus. Se não coletou nada, use \"Não consegui coletar\".");
      if (q !== tot && !lerO()) return erro("A quantidade é diferente do pedido: escolha a ocorrência.");
      await ocupado(ev.currentTarget, async () => { await API.coletar(id, q, lerO(), lerT()); fecharModal(); toast(`Ped. nº ${num(p.num)} coletado: ${plural(q, "pneu", "pneus")}.`); await recarregar(); });
    };
    document.getElementById("m-falha").onclick = async (ev) => {
      if (!lerO()) return erro("Escolha o motivo na lista de ocorrência.");
      await ocupado(ev.currentTarget, async () => { await API.coletar(id, 0, lerO(), lerT()); fecharModal(); toast("Ocorrência registrada. A logística foi avisada."); await recarregar(); });
    };
  }

  // ------------------------------------------------------------ AJUDA (uma página por perfil, dentro do app)
  function ajudaDe(p) {
    const c = st.cfg;
    const REGRAS = `Pedido até <b>${c.corte}h</b> do dia útil anterior à coleta · coleta de segunda a sexta, de manhã · entrega em <b>${c.dias_devolucao} dias úteis</b> após a coleta · mínimo de <b>${c.min_pneus} pneus</b> fora da rota (com 1 pneu o pedido fica pendente até a equipe confirmar).`;
    const FLUXO = "Solicitado → Confirmado → Coletado → Em rota → Entregue";
    const M = {
      cliente: { titulo: "Pedir e acompanhar suas coletas", resumo: "Em 3 toques você pede a coleta e acompanha seus pneus até a entrega.", secoes: [
        { t: "Pedir uma coleta", passos: ["Toque em <b>Pedir Nova Coleta</b>.", "Escolha o dia (só aparecem os dias possíveis) e o local, se tiver mais de um.", "Informe a <b>quantidade</b>, a <b>medida</b> e o <b>tipo de banda</b> (Direcional, Tração ou Mista).", "Envie o pedido. Ele ganha um número: <b>Ped. Coleta nº 0001</b>."] },
        { t: "Acompanhar", itens: [`As etapas: ${FLUXO}.`, "Cada pedido mostra a coleta prevista, a entrega prevista e as datas em que aconteceram.", "Quando seus pneus saem para a entrega, o app avisa.", "<b>Entregas no prazo</b>: o percentual dos seus pedidos entregues até a data prevista, no período escolhido."] },
        { t: "Editar ou cancelar", itens: [`Até <b>${c.corte}h do dia útil anterior</b> à coleta. O prazo aparece em cada pedido.`, "Depois do prazo o pedido não muda mais: fale com seu vendedor.", "Pedido cancelado não volta: faça um novo."] },
        { t: "Regras", itens: [REGRAS, "Pneus sem condição de recapagem voltam como <b>devolução</b>, junto com a entrega dos recapados."] }] },
      vendedor: { titulo: "Acompanhar sua carteira", resumo: "Você vê e age só nos clientes da sua carteira, nunca nos de outro vendedor.", secoes: [
        { t: "O que você vê", itens: ["<b>Carteira</b>: seus clientes por tempo sem pedido (até 30 dias, 31–60, 61–90, mais de 90, nunca recaparam), com pedidos em andamento e pneus no ano.", "<b>Pedidos</b>: todos os pedidos dos seus clientes, com atrasos e pendências."] },
        { t: "O que você pode fazer", itens: ["<b>Lançar pedido</b> para um cliente da sua carteira: em visita, cliente novo ou a pedido do cliente. Não é rotina.", "<b>Cadastrar cliente novo</b> na sua carteira (empresa e local de coleta).", "<b>Definir a medida e a banda exatas</b> dos pneus, até o pedido ser coletado."] },
        { t: "O que não é com você", itens: ["Lançar pedido ou ver dados de cliente de outro vendedor: o app não permite.", "Aprovar cadastro, mudar status do pedido, regras e feriados: é do gestor e da logística."] },
        { t: "Regras", itens: [`O pedido lançado por você segue as mesmas regras do cliente e fica marcado como lançado pelo vendedor. ${REGRAS}`] }] },
      logistica: { titulo: "Organizar coletas e entregas", resumo: "Você recebe os pedidos, confirma, agrupa por rota e acompanha até a entrega.", secoes: [
        { t: "O que você vê", itens: ["<b>Hoje</b>: coletas e entregas do dia e dos próximos, por endereço, sempre com pneus <b>e</b> número de endereços e empresas.", "<b>Pedidos</b>: lista com filtros (a confirmar, hoje, atrasados) e busca.", "Ocorrências registradas pelo motorista aparecem no pedido.", "A conferência do <b>recebimento</b> aparece no pedido coletado."] },
        { t: "O que você faz", passos: ["Confirme os pedidos <b>Solicitado</b>. Pedido abaixo do mínimo de pneus: decida se vale a viagem.", "Complete a <b>banda exata</b> antes da coleta (sem ela o pneu não pode ser coletado).", "Marque <b>Em rota</b> quando os pneus saírem para a entrega.", "Pneu novo ou outro produto: em <b>Hoje</b>, toque em <b>Nova tarefa avulsa</b>, informe o endereço com cuidado e o dia. O motorista vê na rota.", "Acompanhe os atrasados e as ocorrências; fale com o cliente ou o vendedor."] },
        { t: "O que não é com você", itens: ["Aprovar cadastro de cliente, regras, feriados, medidas e backup: é do gestor."] },
        { t: "Regras", itens: [REGRAS, "Pneus sem recapagem só são informados na entrega e nunca passam do total do pedido."] }] },
      motorista: { titulo: "Sua rota de coleta e entrega", resumo: "Abra o app, veja as paradas do dia, navegue pelo Waze ou Google Maps e registre cada coleta ou entrega.", secoes: [
        { t: "O que você vê", itens: ["As <b>paradas do dia</b>: coletas confirmadas, entregas em rota e <b>tarefas avulsas</b> (ex.: pneu novo), juntas por endereço.", "Uma <b>ordem sugerida</b> saindo da empresa: escolha <b>mais perto primeiro</b> ou <b>mais longe primeiro</b>. É só um norte; você decide.", "<b>Abrir rota no Google Maps</b> abre todas as paradas na ordem.", "Cada parada mostra empresa, endereço, quantos pneus e as medidas.", "Parada com <b>Banda a definir</b>: a logística ainda vai completar. Avise se precisar."] },
        { t: "Em cada parada", passos: ["Toque em <b>Waze</b> ou <b>Google Maps</b>: o navegador abre já com o endereço.", "Na coleta, toque em <b>Coletei</b>, confira quantos pneus recolheu e, se for diferente do pedido, escolha a ocorrência.", "Não conseguiu coletar? Toque em <b>Não consegui coletar</b> e escolha o motivo. A logística é avisada.", "Na entrega, toque em <b>Entreguei</b> e informe quantos pneus voltaram sem recapagem, se houver.", "Na tarefa avulsa, toque em <b>Feito</b>. Não conseguiu? Escreva o motivo e toque em <b>Não consegui fazer</b>."] },
        { t: "O que não é com você", itens: ["Criar ou alterar pedidos, definir banda, ver preços ou relatórios.", "O app <b>não rastreia</b> a sua posição: o GPS é só o do Waze ou Google Maps."] },
        { t: "Regras", itens: ["Coleta de segunda a sexta, pela manhã.", `Entrega em ${c.dias_devolucao} dias úteis após a coleta.`] }] },
      recebimento: { titulo: "Conferir os pneus que chegaram", resumo: "Quando o motorista chega, você confere quantos pneus vieram de cada pedido.", secoes: [
        { t: "O que você vê", itens: ["<b>A conferir</b>: pedidos coletados que ainda não foram conferidos, com quantos pneus o motorista trouxe e as medidas.", "<b>Conferidos</b>: o que foi conferido nos últimos 7 dias."] },
        { t: "O que você faz", passos: ["Conte os pneus do pedido.", "Toque em <b>Conferir chegada</b> e confirme a quantidade.", "Se for diferente do que o motorista trouxe, escreva o motivo. A logística vê no pedido.", "Acondicione os pneus para subir à recapagem."] },
        { t: "O que não é com você", itens: ["Reprovar pneu: é da produção (inspeção). A logística registra os reprovados na entrega.", "Criar ou alterar pedidos e mudar status."] }] },
      gestor: { titulo: "Acompanhar a operação e decidir", resumo: "O painel mostra como a operação está. Algumas ações só você ou o ADM podem fazer.", secoes: [
        { t: "O que você vê", itens: ["<b>Painel</b>: pedidos, pneus, prazos de entrega, atrasos e clientes parados.", "<b>Hoje</b> e <b>Pedidos</b>: a mesma visão da logística, com tudo em andamento.", "<b>Clientes</b>: quem pede, quem esfriou, quem está sem vendedor."] },
        { t: "Ações que dependem de você", passos: ["<b>Aprovar cadastros</b> de clientes novos e ligar ao vendedor responsável (Mais › Cadastros).", "<b>Medidas e bandas</b>: manter o cadastro atualizado.", "<b>Regras, feriados e backup</b> (Mais): o plano gratuito não tem backup automático, faça e confira a data do último.", "Cadastro de <b>equipe nova</b>: quem escolhe o cargo é o ADM."] },
        { t: "Atenção", itens: ["Cliente sem vendedor ou parado há mais de 30 dias aparece em Clientes.", "Pedido abaixo do mínimo fica pendente até a logística confirmar."] },
        { t: "Regras", itens: [REGRAS] }] }
    };
    return M[p] || { titulo: "Ajuda", resumo: "Esta tela ainda não tem manual.", secoes: [] };
  }
  function telaAjuda() {
    const p = st.perfil.papel; const A = ajudaDe(p);
    return topo(`Ajuda · ${NOME_PAPEL[p] || p}`, st.aba || "") + `<main><div class="ajuda-pag">
      <div class="aj-cab"><div class="aj-papel">${esc(NOME_PAPEL[p] || p)}</div><h2>${esc(A.titulo)}</h2><p class="sub">${esc(A.resumo)}</p></div>
      ${A.secoes.map((s) => `<section class="aj-sec"><h3>${esc(s.t)}</h3>${s.passos ? `<ol>${s.passos.map((x) => `<li>${x}</li>`).join("")}</ol>` : `<ul>${s.itens.map((x) => `<li>${x}</li>`).join("")}</ul>`}</section>`).join("")}
      <div class="aj-rod">${MARCA} · Pedido de Coleta</div></div>
      <button class="btn sec cheio no-print" data-acao="imprimir">${ICO.baixar} Imprimir ou salvar em PDF</button></main>`;
  }


  // ------------------------------------------------------------ EQUIPE: HOJE (rota do dia)
  const nEnd = (ps) => new Set(ps.map((p) => p.local_id)).size;
  const nEmp = (ps) => new Set(ps.map((p) => p.empresa_id)).size;
  const resumoRota = (ps) => `${plural(ps.reduce((s, p) => s + totalPneus(p), 0), "pneu", "pneus")} · ${plural(nEnd(ps), "endereço", "endereços")} · ${plural(nEmp(ps), "empresa", "empresas")}`;
  const linkMapa = (l) => {
    const q = [l.endereco, l.bairro, l.cidade, "RJ"].filter(Boolean).join(", ");
    return l.endereco ? `<a class="mapa" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}" target="_blank" rel="noopener">${ICO.pino} Mapa</a>` : "";
  };
  function diasHoje() {
    const h = hoje(); const out = [h]; let d = h;
    while (out.length < 6) { d = R.addDias(d, 1); if (R.ehUtil(d, st.feriados)) out.push(d); }
    return out;
  }
  function rotaDoDia(dia) {
    const h = hoje();
    const col = st.pedidos.filter((p) => ["Solicitado", "Confirmado"].includes(p.status) && (dia === "atr" ? p.coleta_prevista < h : p.coleta_prevista === dia));
    const dev = st.pedidos.filter((p) => ["Coletado", "Em rota de devolução"].includes(p.status) && (dia === "atr" ? p.devolucao_prevista < h : p.devolucao_prevista === dia));
    const tar = st.tarefas.filter((t) => (t.status === "Pendente" && (dia === "atr" ? t.data < h : t.data === dia)) || (dia !== "atr" && t.status === "Feita" && t.data === dia));
    return { col, dev, tar };
  }
  function blocoEnderecos(ps, tipo) {
    const m = {}; ps.forEach((p) => { (m[p.local_id] = m[p.local_id] || []).push(p); });
    const grupos = Object.values(m).sort((a, b) => ((a[0].locais || {}).cidade || "").localeCompare((b[0].locais || {}).cidade || "") || ((a[0].locais || {}).bairro || "").localeCompare((b[0].locais || {}).bairro || ""));
    return grupos.map((g, i) => {
      const l = g[0].locais || {}; const tot = g.reduce((s, p) => s + totalPneus(p), 0);
      return `<div class="card end">
        <div class="end-cab"><span class="end-n">${i + 1}</span><div style="flex:1;min-width:0"><div class="ped-emp" style="margin:0">${esc(g[0].empresas && g[0].empresas.nome)}</div>
          <div class="sub">${esc(l.nome)}${l.endereco ? " · " + esc(l.endereco) : ""}</div><div class="sub mini">${esc([l.bairro, l.cidade].filter(Boolean).join(" · "))}</div></div>
          <div class="end-tot"><b>${tot}</b><span>pneus</span></div></div>
        ${g.map((p) => { const nx = proximo(p.status); const pode = ehEquipe() && nx;
          return `<div class="end-ped"><div style="flex:1;min-width:0"><b>nº ${num(p.num)}</b> · ${totalPneus(p)} pneus ${tagStatus(p)}
            <div class="sub mini">${esc((p.itens || []).map((i) => descItem(i, true)).join(" · "))}</div>
            ${podeDefinir(p) ? `<button class="link mini-link" data-acao="definir" data-id="${p.id}">${faltaDefinir(p) ? "Definir bandas" : "Ver/alterar bandas"}</button>` : ""}</div>
            ${pode ? `<button class="btn mini-btn ${nx === "Devolvido" ? "ok" : ""}" data-acao="avancar" data-id="${p.id}">${esc(rotAv(nx))}</button>` : ""}</div>`; }).join("")}
        <div class="linha entre" style="margin-top:6px">${linkMapa(l)}<span class="sub mini">${tipo === "col" ? "Coleta" : "Entrega"} prevista ${fDS(tipo === "col" ? g[0].coleta_prevista : g[0].devolucao_prevista)}</span></div></div>`;
    }).join("");
  }
  function telaHoje() {
    const h = hoje(); const dias = diasHoje();
    const atr = rotaDoDia("atr"); const nAtr = atr.col.length + atr.dev.length + atr.tar.length;
    if (st.dia !== "atr" && !dias.includes(st.dia)) st.dia = h;
    const sel = st.dia; const r = rotaDoDia(sel);
    const chip = (id, top, mid, bot, n, cls) => `<button class="chip ${sel === id ? "on" : ""} ${cls || ""}" data-acao="dia" data-d="${id}"><small>${top}</small><b>${mid}</b><small>${bot}</small>${n ? `<i>${n}</i>` : ""}</button>`;
    const conta = (d) => { const x = rotaDoDia(d); return x.col.length + x.dev.length + x.tar.filter((t) => t.status === "Pendente").length; };
    const titulo = sel === "atr" ? "Atrasados" : sel === h ? "Hoje" : fDS(sel);
    const lado = (rot, ps, ico) => `<div class="hoje-lado"><span class="rot">${ico}${rot}</span><b>${fmt(ps.reduce((s, p) => s + totalPneus(p), 0))} <i>pneus</i></b>
      <span class="det">${plural(nEnd(ps), "endereço", "endereços")}<br>${plural(nEmp(ps), "empresa", "empresas")}</span></div>`;
    return `<div class="sub mini" style="margin:0 2px 4px">Número no dia = pedidos e tarefas</div><div class="chips dias">${nAtr ? chip("atr", "atrasados", nAtr, "pedidos", 0, "chip-atr") : ""}
        ${dias.map((d, k) => chip(d, k === 0 ? "hoje" : SEM[R.diaSemana(d)], d.slice(8, 10), MES[+d.slice(5, 7) - 1], conta(d))).join("")}</div>
      <div class="hoje-hero ${sel === "atr" ? "atr" : ""}"><div class="hoje-tit">${esc(titulo)}${sel === h ? ` · ${fDS(h)}` : ""}</div>
        <div class="hoje-dois">${lado("Coletar", r.col, ICO.subir)}${lado("Entregar", r.dev, ICO.descer)}</div>
        <div class="hoje-rod">${plural(r.col.length + r.dev.length, "pedido", "pedidos")} · ${plural(nEnd(r.col.concat(r.dev)), "parada", "paradas")} no total${r.col.some((p) => p.status === "Solicitado") ? ` · ${r.col.filter((p) => p.status === "Solicitado").length} ainda a confirmar` : ""}</div></div>
      <div class="sec-t">Coletas · ${resumoRota(r.col)}</div>
      ${r.col.length ? blocoEnderecos(r.col, "col") : vazio(sel === "atr" ? "Nenhuma coleta atrasada." : "Nenhuma coleta neste dia.")}
      <div class="sec-t">Entregas · ${resumoRota(r.dev)}</div>
      ${r.dev.length ? blocoEnderecos(r.dev, "dev") : vazio(sel === "atr" ? "Nenhuma entrega atrasada." : "Nenhuma entrega neste dia.")}
      <div class="sec-t">Tarefas avulsas · ${plural(r.tar.filter((t) => t.status === "Pendente").length, "pendente", "pendentes")}</div>
      ${r.tar.length ? blocoTarefas(r.tar) : `<div class="sub mini" style="margin:0 2px 8px">Nenhuma tarefa avulsa ${sel === "atr" ? "atrasada" : "neste dia"}.</div>`}
      <button class="btn sec cheio" data-acao="nova-tarefa">${ICO.mais} Nova tarefa avulsa (pneu novo, outros)</button>`;
  }

  // ------------------------------------------------------------ VENDEDOR: pedido pelo cliente
  function formVendedor(empId) {
    const lista = () => st.empresas.slice().sort((a, b) => a.nome.localeCompare(b.nome));
    let emps = lista();
    const datas = R.datasDisponiveis(st.cfg, st.feriados, 10);
    const f = { novo: !emps.length, emp: empId || (emps[0] || {}).id, local: null, data: datas[0], cli: {}, itens: [{ qtd: "", medida: "", banda: "Tração" }] };
    const locaisDe = (id) => ((emps.find((e) => e.id === id) || {}).locais || []);
    function desenhar(erro) {
      emps = lista();
      const ls = locaisDe(f.emp); if (!ls.some((l) => l.id === f.local)) f.local = (ls[0] || {}).id;
      const total = f.itens.reduce((s, i) => s + (+i.qtd || 0), 0);
      const c = (id, rot, extra) => `<label for="vc-${id}">${rot}</label><input id="vc-${id}" value="${esc(f.cli[id] || "")}" ${extra || ""}>`;
      abrirModal(`<h2>Lançar pedido para o cliente</h2>
        <div class="aviso">Use só em visita, para cliente novo ou quando o cliente pedir. O pedido fica marcado como <b>lançado pelo vendedor</b>.</div>
        <div class="seg"><button type="button" class="${!f.novo ? "on" : ""}" data-v="carteira" ${emps.length ? "" : "disabled"}>Cliente da carteira</button><button type="button" class="${f.novo ? "on" : ""}" data-v="novo">Cliente novo</button></div>
        ${f.novo ? `${c("nome", "Nome da empresa *", 'maxlength="120"')}${c("cnpj", "CNPJ", 'inputmode="numeric" maxlength="20"')}
          ${c("local", "Nome do local de coleta *", 'maxlength="120" placeholder="Ex.: Garagem Centro"')}${c("endereco", "Endereço da coleta *", 'maxlength="160"')}
          <div class="dupla"><div>${c("bairro", "Bairro", 'maxlength="80"')}</div><div>${c("cidade", "Cidade *", 'maxlength="80"')}</div></div>
          <div class="sub mini" style="margin-top:6px">O cliente entra na sua carteira. Quando ele mesmo se cadastrar no app, o gestor liga o acesso a esta empresa.</div>`
        : `<label for="vf-emp">Cliente</label><select id="vf-emp">${emps.map((e) => `<option value="${e.id}" ${e.id === f.emp ? "selected" : ""}>${esc(e.nome)}</option>`).join("")}</select>
          ${ls.length > 1 ? `<label for="vf-loc">Local de coleta</label><select id="vf-loc">${ls.map((l) => `<option value="${l.id}" ${l.id === f.local ? "selected" : ""}>${esc(l.nome)}${l.cidade ? " · " + esc(l.cidade) : ""}</option>`).join("")}</select>`
            : `<div class="sub" style="margin-top:6px">Local: <b>${esc((ls[0] || {}).nome || "—")}</b></div>`}`}
        <label>Dia da coleta</label>
        <div class="chips">${datas.map((d) => `<button type="button" class="chip ${d === f.data ? "on" : ""}" data-data="${d}"><small>${SEM[R.diaSemana(d)]}</small><b>${d.slice(8, 10)}</b><small>${MES[+d.slice(5, 7) - 1]}</small></button>`).join("")}</div>
        <label>Pneus</label>
        ${linhasItens(f, "vendedor")}
        <button type="button" class="btn sec cheio" id="v-add">+ Adicionar outra medida ou banda</button>
        <div id="v-total">${blocoTotal(total)}</div>
        ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}
        <div class="acoes fixas"><button class="btn sec" id="v-voltar">Voltar</button><button class="btn" id="v-salvar">Enviar pedido</button></div>`);
      const fol = $modal.querySelector(".folha");
      const ler = () => {
        fol.querySelectorAll(".item-ed").forEach((row) => { const it = f.itens[+row.dataset.k]; row.querySelectorAll("[data-c]").forEach((el) => (it[el.dataset.c] = el.value)); });
        ["nome", "cnpj", "local", "endereco", "bairro", "cidade"].forEach((k) => { const el = document.getElementById("vc-" + k); if (el) f.cli[k] = el.value; });
        const e = document.getElementById("vf-emp"); if (e) f.emp = e.value;
        const l = document.getElementById("vf-loc"); if (l) f.local = l.value;
      };
      fol.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => { ler(); f.novo = b.dataset.v === "novo"; desenhar(); }));
      const se = document.getElementById("vf-emp"); if (se) se.onchange = () => { ler(); f.local = null; desenhar(); };
      fol.querySelectorAll("[data-data]").forEach((b) => (b.onclick = () => { ler(); f.data = b.dataset.data; desenhar(); }));
      fol.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { ler(); f.itens.splice(+b.dataset.rm, 1); if (!f.itens.length) f.itens.push({ qtd: "", medida: "", banda: "Tração" }); desenhar(); }));
      fol.querySelectorAll('[data-c="medida"]').forEach((el) => (el.onchange = () => el.classList.toggle("vazio-sel", !el.value)));
      fol.querySelectorAll('[data-c="qtd"]').forEach((el) => (el.oninput = () => { ler(); document.getElementById("v-total").innerHTML = blocoTotal(f.itens.reduce((s, i) => s + (+i.qtd || 0), 0)); }));
      document.getElementById("v-add").onclick = () => { ler(); const u = f.itens[f.itens.length - 1]; f.itens.push({ qtd: "", medida: u ? u.medida : "", banda: "Tração" }); desenhar(); };
      document.getElementById("v-voltar").onclick = fecharModal;
      document.getElementById("v-salvar").onclick = async (ev) => {
        ler();
        const itens = f.itens.filter((i) => i.medida || +i.qtd).map((i) => ({ medida: i.medida, banda: i.banda, qtd: parseInt(i.qtd, 10) }));
        if (f.novo) {
          const k = f.cli; ["nome", "local", "endereco", "cidade"].forEach((x) => (k[x] = (k[x] || "").trim()));
          if (!k.nome) return desenhar("Informe o nome da empresa.");
          if (!k.local || !k.endereco || !k.cidade) return desenhar("Informe local, endereço e cidade da coleta.");
        } else if (!f.local) return desenhar("Escolha o cliente e o local de coleta.");
        if (!itens.length) return desenhar("Informe ao menos uma medida com quantidade.");
        if (itens.some((i) => !i.medida)) return desenhar("Escolha a medida de todas as linhas.");
        if (itens.some((i) => !(i.qtd >= 1))) return desenhar("Preencha a quantidade de todas as linhas.");
        const b = ev.currentTarget; b.disabled = true; b.textContent = "Enviando…";
        try {
          let local = f.local;
          if (f.novo) { local = await API.clientePeloVendedor(f.cli); st.empresas = await API.empresas(); f.novo = false; f.emp = (st.empresas.find((e) => (e.locais || []).some((l) => l.id === local)) || {}).id; f.local = local; }
          await API.pedidoPeloVendedor(local, f.data, itens);
          fecharModal(); toast("Pedido lançado. A logística já recebeu."); await recarregar();
        } catch (e) { desenhar(window.erroAmigavel(e)); }
      };
    }
    desenhar();
  }

  // ------------------------------------------------------------ GESTOR: painel
  const dataCriado = (p) => p._dc || (p._dc = R.agoraSP(new Date(p.criado_em)).data);
  const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 864e5);
  function uteisEntre(a, b) { let n = 0, d = a; while (d < b) { d = R.addDias(d, 1); if (R.ehUtil(d, st.feriados)) n++; } return n; }
  function periodo() {
    const h = hoje(); let ini;
    if (st.per === "mes") ini = h.slice(0, 8) + "01"; else ini = R.addDias(h, -(+st.per - 1));
    const len = diasEntre(ini, h) + 1;
    return { ini, fim: h, pini: R.addDias(ini, -len), pfim: R.addDias(ini, -1), len };
  }
  function metricas(ini, fim) {
    const dentro = (d) => d && d >= ini && d <= fim;
    const ps = st.pedidos;
    const criados = ps.filter((p) => dentro(dataCriado(p)));
    const validos = criados.filter((p) => p.status !== "Cancelado");
    const colet = ps.filter((p) => dentro(p.coletado_em));
    const devol = ps.filter((p) => p.status === "Devolvido" && dentro(p.devolvido_em));
    const pneusDev = devol.reduce((s, p) => s + totalPneus(p), 0);
    const prazos = devol.filter((p) => p.coletado_em).map((p) => uteisEntre(p.coletado_em, p.devolvido_em));
    return {
      pedidos: validos.length, pneusPedidos: validos.reduce((s, p) => s + totalPneus(p), 0),
      cancelados: criados.length - validos.length,
      pneusCol: colet.reduce((s, p) => s + totalPneus(p), 0), coletas: colet.length,
      colPrazo: pct(colet.filter((p) => p.coletado_em <= p.coleta_prevista).length, colet.length),
      devPrazo: pct(devol.filter((p) => p.devolvido_em <= p.devolucao_prevista).length, devol.length),
      reprov: pct(devol.reduce((s, p) => s + (p.reprovados || 0), 0), pneusDev), reprovN: devol.reduce((s, p) => s + (p.reprovados || 0), 0),
      prazoMedio: prazos.length ? prazos.reduce((s, x) => s + x, 0) / prazos.length : null,
      validos, colet, devol
    };
  }
  function variacao(a, b, invertido) {
    if (!b && !a) return `<span class="var">sem movimento</span>`;
    if (!b) return `<span class="var bom">▲ novo no período</span>`;
    const v = Math.round(((a - b) / b) * 100);
    if (v === 0) return `<span class="var">= período anterior</span>`;
    const bom = invertido ? v < 0 : v > 0;
    return `<span class="var ${bom ? "bom" : "ruim"}">${v > 0 ? "▲" : "▼"} ${Math.abs(v)}% vs anterior</span>`;
  }
  function selo(v, bom, ok) { // status sempre com texto, nunca só cor
    if (v == null) return `<span class="var">sem dados</span>`;
    if (v >= bom) return `<span class="selo bom">● Ótimo</span>`;
    if (v >= ok) return `<span class="selo med">● Atenção</span>`;
    return `<span class="selo ruim">● Crítico</span>`;
  }
  function seloInv(v, bom, ok) {
    if (v == null) return `<span class="var">sem dados</span>`;
    if (v <= bom) return `<span class="selo bom">● Ótimo</span>`;
    if (v <= ok) return `<span class="selo med">● Atenção</span>`;
    return `<span class="selo ruim">● Crítico</span>`;
  }
  function ultimoPedido(empId) {
    return st.pedidos.filter((p) => p.empresa_id === empId).reduce((m, p) => (dataCriado(p) > m ? dataCriado(p) : m), "");
  }
  function inativos() {
    const lim = R.addDias(hoje(), -30);
    return st.empresas.map((e) => ({ e, ult: ultimoPedido(e.id) })).filter((x) => !x.ult || x.ult < lim)
      .sort((a, b) => (a.ult || "").localeCompare(b.ult || ""));
  }
  function backupVencido() {
    const b = st.cfg.ultimo_backup; if (!b) return "nunca feito";
    const m = b.match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (!m) return null;
    const d = `${m[3]}-${m[2]}-${m[1]}`; const n = diasEntre(d, hoje());
    return n > 7 ? `último há ${n} dias` : null;
  }
  function baldes(ini, fim) {
    const out = [];
    if (st.per === "7") { let d = ini; while (d <= fim) { out.push({ ini: d, fim: d, rot: SEM[R.diaSemana(d)], tip: fDS(d) }); d = R.addDias(d, 1); } return out; }
    let d = R.addDias(ini, -((R.diaSemana(ini) + 6) % 7));
    while (d <= fim) { const f = R.addDias(d, 6); const i0 = d < ini ? ini : d; out.push({ ini: i0, fim: f > fim ? fim : f, rot: fD(i0), tip: `Semana de ${fD(i0)}` }); d = R.addDias(d, 7); }
    return out;
  }
  function telaPainel() {
    const h = hoje(); const P = periodo();
    const M = metricas(P.ini, P.fim), A = metricas(P.pini, P.pfim);
    const nome = ((st.perfil.cadastro && st.perfil.cadastro.nome) || "").split(" ")[0];
    const per = [["7", "7 dias"], ["30", "30 dias"], ["mes", "Este mês"], ["90", "90 dias"]];
    // 1. atenção
    const aConf = st.pedidos.filter((p) => p.status === "Solicitado");
    const atrCol = st.pedidos.filter((p) => ["Solicitado", "Confirmado"].includes(p.status) && p.coleta_prevista < h);
    const atrDev = st.pedidos.filter((p) => ["Coletado", "Em rota de devolução"].includes(p.status) && p.devolucao_prevista < h);
    const colHoje = st.pedidos.filter((p) => ["Solicitado", "Confirmado"].includes(p.status) && p.coleta_prevista === h);
    const bk = backupVencido();
    const att = [];
    if (st.pendentes.length) att.push(["ruim", ICO.clientes, `${st.pendentes.length} cadastro${st.pendentes.length > 1 ? "s" : ""} aguardando aprovação`, 'data-aba="mais" data-sub="cadastros"']);
    if (atrCol.length) att.push(["ruim", ICO.alerta, `Coleta atrasada: ${pedPneus(atrCol)}`, 'data-aba="pedidos" data-f="atrasados"']);
    if (atrDev.length) att.push(["ruim", ICO.alerta, `Entrega atrasada: ${pedPneus(atrDev)}`, 'data-aba="pedidos" data-f="atrasados"']);
    if (aConf.length) att.push(["med", ICO.lista, `A confirmar: ${pedPneus(aConf)}${aConf.some((p) => p.pendente) ? ` (${plural(aConf.filter((p) => p.pendente).length, "pedido", "pedidos")} abaixo do mínimo)` : ""}`, 'data-aba="pedidos" data-f="pendentes"']);
    const semBanda = st.pedidos.filter((p) => p.status === "Confirmado" && faltaDefinir(p) && p.coleta_prevista <= h);
    if (semBanda.length) att.push(["med", ICO.pneu, `Banda a definir para coletar hoje: ${pedPneus(semBanda)}`, 'data-aba="hoje"']);
    if (colHoje.length) att.push(["info", ICO.agenda, `Hoje: coletar ${resumoRota(colHoje)}`, 'data-aba="hoje"']);
    const devHoje = st.pedidos.filter((p) => ["Coletado", "Em rota de devolução"].includes(p.status) && p.devolucao_prevista === h);
    if (devHoje.length) att.push(["info", ICO.agenda, `Hoje: entregar ${resumoRota(devHoje)}`, 'data-aba="hoje"']);
    if (bk) att.push(["med", ICO.nuvem, `Backup: ${bk}`, 'data-aba="mais" data-sub="backup"']);
    // 2. operação agora
    const cnt = (s) => { const l = st.pedidos.filter((p) => p.status === s); return [l.length, l.reduce((a, p) => a + totalPneus(p), 0), nEnd(l)]; };
    const op = [["Solicitado", "A confirmar", "pendentes"], ["Confirmado", "Confirmados", "andamento"], ["Coletado", "Em recapagem", "emcasa"], ["Em rota de devolução", "Em rota", "rota"]]
      .map(([s, r, f]) => { const [n, pn, ne] = cnt(s); return `<button class="op" data-acao="ir" data-aba="pedidos" data-f="${f}"><span>${r}</span><b>${fmt(pn)}</b><small>pneus</small><small>${plural(n, "pedido", "pedidos")} · ${ne} end.</small></button>`; }).join("");
    const emCasa = cnt("Coletado")[1] + cnt("Em rota de devolução")[1];
    // 3. gráfico
    const bs = baldes(P.ini, P.fim).map((b) => { const l = M.colet.filter((p) => p.coletado_em >= b.ini && p.coletado_em <= b.fim); return Object.assign(b, { n: l.reduce((s, p) => s + totalPneus(p), 0), q: l.length }); });
    const mx = Math.max(1, ...bs.map((b) => b.n));
    const graf = `<div class="graf-tip" id="graf-tip">Toque numa barra para ver o detalhe · total ${fmt(M.pneusCol)} pneus</div>
      <div class="graf">${bs.map((b) => `<button class="col" data-acao="tip" data-t="${esc(b.tip)}: ${b.n} pneus em ${b.q} coleta${b.q === 1 ? "" : "s"}"><div class="area"><i style="height:${Math.max(b.n ? 4 : 0, (b.n / mx) * 100)}%"></i></div><span>${esc(b.rot)}</span></button>`).join("")}</div>`;
    // 4. clientes no período
    const porEmp = {}; M.validos.forEach((p) => { const k = p.empresa_id; const o = porEmp[k] = porEmp[k] || { nome: (p.empresas && p.empresas.nome) || "—", n: 0, q: 0 }; o.n += totalPneus(p); o.q++; });
    const repEmp = {}; M.devol.forEach((p) => { const o = repEmp[p.empresa_id] = repEmp[p.empresa_id] || [0, 0]; o[0] += p.reprovados || 0; o[1] += totalPneus(p); });
    const top = Object.entries(porEmp).sort((a, b) => b[1].n - a[1].n).slice(0, 5); const mxE = top.length ? top[0][1].n : 1;
    const topHtml = top.length ? top.map(([id, o], i) => { const r = repEmp[id]; return `<button class="rank" data-acao="ir" data-aba="clientes" data-busca="${esc(o.nome)}">
        <div class="linha entre" style="flex-wrap:nowrap"><span class="rk-n">${i + 1}. ${esc(curto(o.nome, 30))}</span><b>${fmt(o.n)}</b></div>
        <div class="hbar"><i style="width:${(o.n / mxE) * 100}%"></i></div>
        <div class="sub mini">${o.q} pedido${o.q > 1 ? "s" : ""}${r && r[1] ? ` · sem recapagem ${fPct(pct(r[0], r[1]))}` : ""}</div></button>`; }).join("") : `<div class="sub">Sem pedidos no período.</div>`;
    // 5. medidas
    const med = {}; M.validos.forEach((p) => (p.itens || []).forEach((i) => { const o = med[i.medida] = med[i.medida] || { n: 0, b: {} }; o.n += +i.qtd; o.b[i.banda] = (o.b[i.banda] || 0) + +i.qtd; }));
    const topM = Object.entries(med).sort((a, b) => b[1].n - a[1].n).slice(0, 6); const mxM = topM.length ? topM[0][1].n : 1;
    const bandas = {}; M.validos.forEach((p) => (p.itens || []).forEach((i) => (bandas[i.banda] = (bandas[i.banda] || 0) + +i.qtd)));
    const totB = Object.values(bandas).reduce((s, x) => s + x, 0);
    const bx = {}; M.colet.forEach((p) => (p.itens || []).forEach((i) => { if (i.banda_exata) bx[i.banda_exata] = (bx[i.banda_exata] || 0) + +i.qtd; }));
    const topBx = Object.entries(bx).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const medHtml = topM.length ? `<table class="itens"><thead><tr><th>Medida</th><th style="width:45%"></th><th class="q">Pneus</th></tr></thead><tbody>
      ${topM.map(([m, o]) => `<tr><td>${esc(m)}</td><td><div class="hbar fina"><i style="width:${(o.n / mxM) * 100}%"></i></div></td><td class="q">${fmt(o.n)}</td></tr>`).join("")}</tbody></table>
      <div class="bandas">${TIPOS.filter((b) => bandas[b] || TIPOS_BANDA.slice(0, 3).includes(b)).map((b) => `<div><b>${fPct(pct(bandas[b] || 0, totB))}</b><span>${b === "Definir pela Alta Performance" ? "A definir" : b}</span></div>`).join("")}</div>
      ${topBx.length ? `<div class="sub mini" style="margin:10px 0 4px">Bandas exatas mais usadas (pneus coletados)</div><div class="linha">${topBx.map(([b, n]) => `<span class="tag st-Solicitado">${esc(b)} · ${fmt(n)}</span>`).join("")}</div>` : ""}` : `<div class="sub">Sem pedidos no período.</div>`;
    // 6. vendedores
    const inat = inativos(); const inatIds = new Set(inat.map((x) => x.e.id));
    const vends = st.vendedores.map((v) => ({ id: v.id, nome: (v.cadastro && v.cadastro.nome) || v.email })).concat([{ id: null, nome: "Sem vendedor" }]);
    const vendHtml = `<table class="itens"><thead><tr><th>Vendedor</th><th class="q">Clientes</th><th class="q">Pneus</th><th class="q">Lanç.</th><th class="q">Inativos</th></tr></thead><tbody>
      ${vends.map((v) => { const es = st.empresas.filter((e) => (e.vendedor_id || null) === v.id); if (!v.id && !es.length) return "";
        const ids = new Set(es.map((e) => e.id)); const pn = M.validos.filter((p) => ids.has(p.empresa_id)).reduce((s, p) => s + totalPneus(p), 0);
        const ni = es.filter((e) => inatIds.has(e.id)).length;
        const lc = v.id ? M.validos.filter((p) => p.lancado_por === v.id).length : 0;
        return `<tr><td>${esc(v.nome)}</td><td class="q">${es.length}</td><td class="q">${fmt(pn)}</td><td class="q">${v.id ? lc : "—"}</td><td class="q">${ni ? `<span class="tag pend">${ni}</span>` : "0"}</td></tr>`; }).join("")}</tbody></table>`;
    // 7. inativos
    const inatHtml = inat.length ? inat.slice(0, 5).map((x) => { const v = st.vendedores.find((y) => y.id === x.e.vendedor_id);
      return `<div class="linha-lista"><div><b>${esc(curto(x.e.nome, 32))}</b><div class="sub mini">${x.ult ? `Último pedido ${fDA(x.ult)} · há ${diasEntre(x.ult, h)} dias` : "Nunca pediu"} · ${esc(v ? (v.cadastro && v.cadastro.nome) || v.email : "sem vendedor")}</div></div></div>`; }).join("")
      + (inat.length > 5 ? `<button class="link" data-acao="ir" data-aba="clientes" data-cf="inativos">Ver todos os ${inat.length}</button>` : "")
      : `<div class="sub">Todos os clientes pediram nos últimos 30 dias.</div>`;

    const kpi = (rot, val, extra, dica) => `<div class="kpi2"><span class="rot">${rot}</span><b>${val}</b>${extra}${dica ? `<small>${dica}</small>` : ""}</div>`;
    const acc = (id, ico, tit, teaser, corpo, cls) => { const ab = !!st.acc[id];
      return `<div class="acc ${ab ? "aberto" : ""} ${cls || ""}"><button class="acc-cab" data-acao="acc" data-id="${id}" aria-expanded="${ab}">${ico}<span class="acc-t">${tit}</span><span class="acc-tz">${teaser}</span>${ICO.chev}</button>
        ${ab ? `<div class="acc-corpo">${corpo}</div>` : ""}</div>`; };
    const nAtt = att.length;
    return `<div class="ola"><div><h2>Olá${nome ? ", " + esc(nome) : ""}</h2><div class="sub">${fDS(h)}/${h.slice(0, 4)} · Painel do gestor</div></div></div>
      <div class="per">${per.map(([id, r]) => `<button class="${st.per === id ? "on" : ""}" data-acao="per" data-p="${id}">${r}</button>`).join("")}</div>
      <div class="sec-t">Resultado · ${fD(P.ini)} a ${fD(P.fim)}</div>
      <div class="kpi-grid">
        ${kpi("Pedidos", fmt(M.pedidos), variacao(M.pedidos, A.pedidos), `${fmt(M.pneusPedidos)} pneus pedidos`)}
        ${kpi("Pneus coletados", fmt(M.pneusCol), variacao(M.pneusCol, A.pneusCol), `${plural(M.coletas, "coleta", "coletas")} · ${plural(nEnd(M.colet), "endereço", "endereços")}`)}
        ${kpi("Coleta no dia", fPct(M.colPrazo), selo(M.colPrazo, 95, 85), "coletado na data prevista")}
        ${kpi("Entrega no prazo", fPct(M.devPrazo), selo(M.devPrazo, 95, 85), `meta: ${st.cfg.dias_devolucao} dias úteis`)}
        ${kpi("Sem recapagem", fPct(M.reprov), seloInv(M.reprov, 5, 10), `${plural(M.reprovN, "pneu devolvido", "pneus devolvidos")} sem recapagem`)}
        ${kpi("Prazo médio", M.prazoMedio == null ? "—" : `${M.prazoMedio.toFixed(1).replace(".", ",")} <i>dias úteis</i>`, seloInv(M.prazoMedio, st.cfg.dias_devolucao, st.cfg.dias_devolucao + 1), "da coleta à entrega")}
      </div>
      ${M.cancelados ? `<div class="sub mini" style="margin:-4px 2px 10px">${M.cancelados} pedido${M.cancelados > 1 ? "s" : ""} cancelado${M.cancelados > 1 ? "s" : ""} no período (fora das contas).</div>` : ""}
      <div class="accs">
        ${acc("att", ICO.alerta, "Precisa da sua atenção", nAtt ? `<i class="bolinha">${nAtt}</i>` : `<span class="ok-tz">em dia</span>`,
          att.length ? att.map(([c, ic, t, dd]) => `<button class="att-it ${c}" data-acao="ir" ${dd}>${ic}<span>${t}</span>${ICO.chev}</button>`).join("") : `<div class="tudo-ok">${ICO.ok}<span>Tudo em dia. Nenhuma pendência agora.</span></div>`, nAtt ? "alerta" : "")}
        ${acc("op", ICO.caminhao, "Operação agora", `${fmt(emCasa)} pneus em casa`, `<div class="ops">${op}</div>`)}
        ${acc("graf", ICO.painel, `Pneus coletados ${st.per === "7" ? "por dia" : "por semana"}`, `${fmt(M.pneusCol)} pneus`, graf)}
        ${acc("top", ICO.clientes, "Clientes que mais pediram", top.length ? esc(curto(top[0][1].nome, 16)) : "—", `<div class="sub mini" style="margin-bottom:6px">Pneus pedidos no período</div>${topHtml}`)}
        ${acc("med", ICO.pneu, "Medidas mais pedidas", topM.length ? esc(topM[0][0]) : "—", medHtml)}
        ${acc("vend", ICO.pessoa, "Carteira por vendedor", plural(st.vendedores.length, "vendedor", "vendedores"), `<div class="sub mini">Pneus pedidos no período · lançados = pedidos feitos pelo vendedor · inativos = sem pedido há 30+ dias</div>${vendHtml}`)}
        ${acc("inat", ICO.relogio, "Sem pedido há 30+ dias", inat.length ? `<i class="bolinha">${inat.length}</i>` : `<span class="ok-tz">nenhum</span>`, inatHtml)}
      </div>
      <button class="btn sec cheio" data-acao="relatorio">${ICO.baixar} Baixar relatório do período (Excel)</button>`;
  }
  async function baixarRelatorio(btn) {
    await ocupado(btn, async () => {
      const P = periodo(); const M = metricas(P.ini, P.fim);
      const dentro = (d) => d && d >= P.ini && d <= P.fim;
      const lista = st.pedidos.filter((p) => dentro(dataCriado(p)) || dentro(p.coletado_em) || dentro(p.devolvido_em)).sort((a, b) => a.num - b.num);
      const t = {
        Resumo: [
          { Indicador: "Período", Valor: `${fDA(P.ini)} a ${fDA(P.fim)}` },
          { Indicador: "Pedidos (sem cancelados)", Valor: M.pedidos }, { Indicador: "Pneus pedidos", Valor: M.pneusPedidos },
          { Indicador: "Pneus coletados", Valor: M.pneusCol }, { Indicador: "Coletas", Valor: M.coletas },
          { Indicador: "Coleta no dia previsto (%)", Valor: M.colPrazo == null ? "" : M.colPrazo },
          { Indicador: "Entrega no prazo (%)", Valor: M.devPrazo == null ? "" : M.devPrazo },
          { Indicador: "Devolvidos sem recapagem (%)", Valor: M.reprov == null ? "" : M.reprov }, { Indicador: "Pneus devolvidos sem recapagem", Valor: M.reprovN },
          { Indicador: "Prazo médio coleta→entrega (dias úteis)", Valor: M.prazoMedio == null ? "" : Math.round(M.prazoMedio * 10) / 10 },
          { Indicador: "Cancelados", Valor: M.cancelados }],
        Pedidos: lista.map((p) => ({ "Nº": p.num, "Pedido em": fDA(dataCriado(p)), Cliente: (p.empresas && p.empresas.nome) || "", Local: (p.locais && p.locais.nome) || "",
          Cidade: (p.locais && p.locais.cidade) || "", Status: rotSt(p.status), Pneus: totalPneus(p), "Coleta prevista": fDA(p.coleta_prevista), "Coletado em": p.coletado_em ? fDA(p.coletado_em) : "",
          "Coleta no dia": p.coletado_em ? (p.coletado_em <= p.coleta_prevista ? "Sim" : "Não") : "", "Entrega prevista": fDA(p.devolucao_prevista),
          "Entregue em": p.devolvido_em ? fDA(p.devolvido_em) : "", "Entrega no prazo": p.devolvido_em ? (p.devolvido_em <= p.devolucao_prevista ? "Sim" : "Não") : "",
          Recapados: p.status === "Devolvido" ? totalPneus(p) - (p.reprovados || 0) : "", "Devolvidos sem recapagem": p.status === "Devolvido" ? p.reprovados || 0 : "",
          "Itens (pedido do cliente)": (p.itens || []).map((i) => `${i.qtd}x ${i.medida} ${i.banda}`).join(" | "),
          "Itens (medida e banda exatas)": (p.itens || []).map((i) => `${i.qtd}x ${i.medida_exata || "?"} ${i.banda_exata || "?"}`).join(" | ") }))
      };
      const blob = new Blob([xmlPlanilha(t)], { type: "application/vnd.ms-excel" });
      const url = URL.createObjectURL(blob); const el = document.createElement("a");
      el.href = url; el.download = `relatorio-coleta-${P.ini}-a-${P.fim}.xls`; document.body.appendChild(el); el.click(); el.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000); toast("Relatório baixado.");
    });
  }

  // ------------------------------------------------------------ EQUIPE: estrutura
  function telaEquipe() {
    const p = st.perfil.papel; let corpo = "", tit = "", voltar = null;
    if (st.aba === "painel" && ehGestor()) { corpo = telaPainel(); tit = "Painel do gestor"; }
    else if (st.aba === "pedidos") { corpo = listaPedidos(p === "vendedor" ? "vendedor" : "equipe"); tit = p === "vendedor" ? "Pedidos da carteira" : "Pedidos"; }
    else if (st.aba === "hoje" && st.perfil.papel !== "vendedor") { corpo = telaHoje(); tit = "Rota de coleta e entrega"; }
    else if (st.aba === "clientes" && ehGestor()) { corpo = telaClientes(); tit = "Clientes"; }
    else if (st.aba === "carteira") { corpo = telaCarteira(); tit = "Minha carteira"; }
    else if (st.aba === "mais" && ehGestor()) {
      const subs = { catalogo: ["Medidas e bandas", telaCatalogo], cadastros: ["Cadastros", telaCadastros], regras: ["Regras dos pedidos", telaRegras], feriados: ["Feriados", telaFeriados], backup: ["Backup", telaBackup], usuarios: [st.adm ? "Usuários e cargos" : "Usuários", telaUsuarios] };
      if (st.sub && subs[st.sub]) { tit = subs[st.sub][0]; corpo = subs[st.sub][1](); voltar = "mais"; } else { tit = "Mais opções"; corpo = telaMais(); }
    } else { st.aba = navItens()[0][0]; return telaEquipe(); }
    return topo(tit, voltar) + `<main class="com-nav">${corpo}</main>` + nav();
  }
  function telaMais() {
    const it = (sub, ico, t, s, n) => `<button class="menu-it" data-acao="ir" data-aba="mais" data-sub="${sub}">${ico}<div><b>${t}</b><span>${s}</span></div>${n ? `<i class="bolinha">${n}</i>` : ""}${ICO.chev}</button>`;
    return `<div class="card menu">
      ${it("cadastros", ICO.clientes, "Cadastros", st.pendentes.length ? `${st.pendentes.length} aguardando aprovação` : "Nenhum aguardando", st.pendentes.length)}
      ${it("catalogo", ICO.pneu, "Medidas e bandas", `${st.cat.medidas.filter((m) => m.ativo).length} medidas · ${st.cat.bandas.filter((b) => b.ativo).length} bandas ativas`)}
      ${it("regras", ICO.eng, "Regras dos pedidos", `Corte ${st.cfg.corte}h · entrega ${st.cfg.dias_devolucao} dias úteis · mínimo ${st.cfg.min_pneus} pneus`)}
      ${it("feriados", ICO.agenda, "Feriados", `${st.feriados.filter((d) => d >= hoje()).length} próximos cadastrados`)}
      ${it("backup", ICO.nuvem, "Backup", `Último: ${st.cfg.ultimo_backup || "nunca feito"}`)}
      ${it("usuarios", ICO.pessoa, st.adm ? "Usuários e cargos" : "Usuários da equipe", st.adm ? (st.pendEquipe.length ? `${st.pendEquipe.length} da equipe aguardando liberação` : "Mudar cargo, liberar e bloquear contas") : "Lista da equipe", st.adm ? st.pendEquipe.length : 0)}</div>
      <button class="btn perigo cheio" data-acao="sair">${ICO.sair} Sair da conta</button>`;
  }
  function optVend(sel) {
    return `<option value="">— Sem vendedor —</option>` + st.vendedores.map((v) => `<option value="${v.id}" ${v.id === sel ? "selected" : ""}>${esc((v.cadastro && v.cadastro.nome) || v.email)}</option>`).join("");
  }
  function telaCadastros() {
    if (!st.pendentes.length) return vazio("Nenhum cadastro aguardando aprovação.");
    return st.pendentes.map((p) => { const c = p.cadastro || {}; return `<div class="card">
      <h3>${esc(c.empresa || "(sem empresa)")}</h3>
      <div class="datas"><div><span>Responsável</span><b>${esc(c.nome || "—")}</b></div><div><span>Telefone</span><b>${esc(c.telefone || "—")}</b></div>
      <div><span>E-mail</span><b style="word-break:break-all">${esc(p.email)}</b></div><div><span>CNPJ</span><b>${esc(c.cnpj || "—")}</b></div>
      <div style="grid-column:1/-1"><span>Endereço</span><b>${esc(c.endereco || "—")}</b></div>
      <div style="grid-column:1/-1"><span>Local de coleta</span><b>${esc(c.local || "—")}${c.bairro ? " · " + esc(c.bairro) : ""}${c.cidade ? " · " + esc(c.cidade) : ""}</b></div></div>
      <label>Vendedor responsável</label><select id="v-${p.id}">${optVend(null)}</select>
      <label>Empresa</label><select id="e-${p.id}"><option value="">Criar empresa nova com estes dados</option>${st.empresas.slice().sort((a, b) => a.nome.localeCompare(b.nome)).map((e) => `<option value="${e.id}" ${c.empresa && e.nome.toLowerCase() === String(c.empresa).trim().toLowerCase() ? "selected" : ""}>Ligar a: ${esc(e.nome)}</option>`).join("")}</select>
      <div class="sub mini" style="margin-top:4px">Se o vendedor já cadastrou essa empresa, escolha "Ligar a" para não duplicar.</div>
      ${st.adm ? '<div class="sub mini" style="margin-top:4px">É funcionário, não cliente? Libere em Mais › Usuários e cargos.</div>' : ""}
      <button class="btn ok cheio" style="margin-top:12px" data-acao="aprovar" data-id="${p.id}">Aprovar e liberar acesso</button></div>`; }).join("");
  }
  function telaClientes() {
    if (!st.empresas.length) return vazio("Nenhum cliente aprovado ainda.");
    const b = st.busca.trim().toLowerCase(); const lim = R.addDias(hoje(), -30);
    const dados = st.empresas.map((e) => { const ps = st.pedidos.filter((p) => p.empresa_id === e.id && p.status !== "Cancelado"); const ult = ultimoPedido(e.id);
      return { e, ps, ult, pneus: ps.reduce((s, p) => s + totalPneus(p), 0), inativo: !ult || ult < lim, and: ps.filter((p) => ATIVOS.includes(p.status)).length }; });
    const cont = { todos: dados.length, inativos: dados.filter((d) => d.inativo).length, semvend: dados.filter((d) => !d.e.vendedor_id).length };
    let l = dados.filter((d) => !b || d.e.nome.toLowerCase().includes(b));
    if (st.cliFiltro === "inativos") l = l.filter((d) => d.inativo);
    if (st.cliFiltro === "semvend") l = l.filter((d) => !d.e.vendedor_id);
    const fil = [["todos", "Todos"], ["inativos", "Sem pedido 30+ dias"], ["semvend", "Sem vendedor"]];
    return `<div class="busca-box">${ICO.lupa}<input class="busca" type="search" id="busca" placeholder="Buscar cliente" value="${esc(st.busca)}"></div>
      <div class="filtros">${fil.map(([id, r]) => `<button class="${st.cliFiltro === id ? "on" : ""}" data-acao="clifiltro" data-f="${id}">${r} <i>${cont[id]}</i></button>`).join("")}</div>
      ${l.length ? l.map((d) => `<div class="card"><div class="linha entre" style="flex-wrap:nowrap"><h3>${esc(d.e.nome)}</h3>${d.inativo ? '<span class="tag pend">Inativo</span>' : d.and ? `<span class="tag st-Solicitado">${plural(d.and, "pedido", "pedidos")} em andamento</span>` : ""}</div>
        <div class="mini-kpis"><div><b>${d.ps.length}</b><span>pedidos</span></div><div><b>${fmt(d.pneus)}</b><span>pneus</span></div><div><b>${d.ult ? fD(d.ult) : "—"}</b><span>último</span></div></div>
        <div class="sub">${d.e.cnpj ? `CNPJ ${esc(d.e.cnpj)}<br>` : ""}${(d.e.locais || []).map((x) => esc(x.nome) + (x.cidade ? " · " + esc(x.cidade) : "")).join("<br>")}</div>
        <label>Vendedor responsável</label><select data-acao-change="vendedor" data-emp="${d.e.id}">${optVend(d.e.vendedor_id)}</select></div>`).join("") : vazio("Nenhum cliente neste filtro.")}`;
  }

  async function avancar(id, btn) {
    const p = st.pedidos.find((x) => x.id === id); if (!p) return;
    const nx = proximo(p.status);
    if (nx === "Devolvido") {
      const tot = totalPneus(p);
      abrirModal(`<h2>Entregar Ped. nº ${num(p.num)}</h2><div class="sub">${esc(p.empresas && p.empresas.nome)} · ${tot} pneus coletados</div>
        <label for="rep">Pneus devolvidos sem recapagem (sem condição de recapar)</label><input id="rep" type="number" inputmode="numeric" min="0" max="${tot}" value="0">
        <div class="total"><span>Pneus recapados</span><span id="rep-ok">${tot}</span></div>
        <div id="rep-erro"></div>
        <div class="acoes"><button class="btn sec" id="m-nao">Voltar</button><button class="btn ok" id="m-sim">Confirmar entrega</button></div>`);
      document.getElementById("rep").oninput = (e) => { const r = parseInt(e.target.value || "0", 10); document.getElementById("rep-ok").textContent = r >= 0 && r <= tot ? tot - r : "—"; };
      document.getElementById("m-nao").onclick = fecharModal;
      document.getElementById("m-sim").onclick = async (ev) => {
        const r = parseInt(document.getElementById("rep").value || "0", 10);
        if (!(r >= 0 && r <= tot)) { document.getElementById("rep-erro").innerHTML = `<div class="erro">Informe de 0 a ${tot}.</div>`; return; }
        await ocupado(ev.currentTarget, async () => { await API.avancar(id, nx, r); fecharModal(); toast(`Ped. nº ${num(p.num)} entregue: ${tot - r} recapados${r ? `, ${r} sem recapagem` : ""}.`); await recarregar(); });
      };
      return;
    }
    if (nx === "Coletado" && faltaDefinir(p)) return formDefinir(p, true); // sem banda exata não coleta
    const ok = await confirmar(`Ped. Coleta nº ${num(p.num)}`, `<p>${esc(p.empresas && p.empresas.nome)} · ${totalPneus(p)} pneus</p><p>Avançar de <b>${esc(rotSt(p.status))}</b> para <b>${esc(rotSt(nx))}</b>?</p>`, "Avançar");
    if (!ok) return;
    await ocupado(btn, async () => { await API.avancar(id, nx); toast(`Ped. nº ${num(p.num)}: ${rotSt(nx)}`); await recarregar(); });
  }

  // ------------------------------------------------------------ DEFINIR MEDIDA E BANDA EXATAS (equipe e vendedor)
  // O cliente pede "4 × 900-20 Tração"; aqui a equipe escolhe 900R20 ou 900X20 e a banda (ex.: B736).
  // Pode dividir a linha (2 B736 + 2 BDL2) e corrigir a quantidade realmente coletada.
  function formDefinir(p, coletarDepois) {
    const linhas = (p.itens || []).map((i) => ({ pedido: `${i.qtd}× ${i.medida} · ${i.banda}`, cli: i.medida, tipo: i.banda, qtd: i.qtd, me: i.medida_exata || "", be: i.banda_exata || "" }));
    linhas.forEach((l) => { if (!l.me) { const op = st.cat.medidas.filter((m) => m.ativo && m.cliente === l.cli); if (op.length === 1) l.me = op[0].codigo; } });
    const totPed = totalPneus(p);
    function desenhar(erro) {
      const tot = linhas.reduce((s, l) => s + (+l.qtd || 0), 0);
      abrirModal(`<h2>Bandas · Ped. nº ${num(p.num)}</h2>
        <div class="sub">${esc(p.empresas && p.empresas.nome)} · pedido de ${plural(totPed, "pneu", "pneus")}</div>
        ${linhas.map((l, k) => {
          let meds = st.cat.medidas.filter((m) => m.ativo && m.cliente === l.cli); if (!meds.length) meds = st.cat.medidas.filter((m) => m.ativo);
          const bs = l.me ? bandasDaMedida(l.me) : [];
          const doTipo = bs.filter((b) => b.tipo === l.tipo), outras = bs.filter((b) => b.tipo !== l.tipo);
          const opt = (b) => `<option value="${esc(b.codigo)}" ${b.codigo === l.be ? "selected" : ""}>${esc(b.codigo)}${b.descricao ? " · " + esc(b.descricao) : ""}</option>`;
          const grp = (rot, lista) => lista.length ? `<optgroup label="${esc(rot)}">${lista.map(opt).join("")}</optgroup>` : "";
          const porTipo = TIPOS_BANDA.map((t) => grp(t, outras.filter((b) => b.tipo === t))).join("");
          const bandaSel = !l.me ? `<select disabled><option>Escolha a medida</option></select>`
            : `<select data-k="${k}" data-c="be"><option value="">Banda exata</option>${doTipo.length ? grp(`${l.tipo} (pedido do cliente)`, doTipo) + (outras.length ? `<optgroup label="── Outros tipos ──"></optgroup>` + porTipo : "") : porTipo}</select>`;
          return `<div class="def-it">
            <div class="def-ped">Cliente pediu: <b>${esc(l.pedido)}</b></div>
            <div class="def-grade">
              <div><span class="mini-rot">Qtd</span><input type="number" inputmode="numeric" min="1" max="9999" data-k="${k}" data-c="qtd" value="${esc(l.qtd)}"></div>
              <div><span class="mini-rot">Medida exata</span><select data-k="${k}" data-c="me"><option value="">Medida</option>${meds.map((m) => `<option value="${esc(m.codigo)}" ${m.codigo === l.me ? "selected" : ""}>${esc(m.codigo)}</option>`).join("")}</select></div>
              <div><span class="mini-rot">Banda exata</span>${bandaSel}</div>
            </div>
            <div class="linha" style="justify-content:flex-end;gap:14px"><button type="button" class="link mini-link" data-div="${k}">Dividir em 2 bandas</button>${linhas.length > 1 ? `<button type="button" class="link mini-link perigo-txt" data-rm="${k}">Remover</button>` : ""}</div></div>`;
        }).join("")}
        <div class="total"><span>Total definido</span><span>${plural(tot, "pneu", "pneus")}</span></div>
        ${tot !== totPed ? `<div class="aviso">Diferente do pedido (${totPed}). Confira se é a quantidade realmente coletada.</div>` : ""}
        ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}
        <div class="acoes fixas"><button class="btn sec" id="d-voltar">Voltar</button><button class="btn ${coletarDepois ? "ok" : ""}" id="d-salvar">${coletarDepois ? "Salvar e marcar Coletado" : "Salvar bandas"}</button></div>`);
      const fol = $modal.querySelector(".folha");
      const ler = () => fol.querySelectorAll("[data-c]").forEach((el) => { const l = linhas[+el.dataset.k]; if (l) l[el.dataset.c] = el.value; });
      fol.querySelectorAll('[data-c="me"]').forEach((el) => (el.onchange = () => { ler(); const l = linhas[+el.dataset.k]; if (!bandasDaMedida(l.me).some((b) => b.codigo === l.be)) l.be = ""; desenhar(); }));
      fol.querySelectorAll("[data-div]").forEach((b) => (b.onclick = () => { ler(); const k = +b.dataset.div; const l = linhas[k]; const q = +l.qtd || 0;
        const metade = Math.floor(q / 2); linhas.splice(k + 1, 0, Object.assign({}, l, { qtd: q >= 2 ? q - metade : "", be: "" })); if (q >= 2) l.qtd = metade; desenhar(); }));
      fol.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { ler(); linhas.splice(+b.dataset.rm, 1); desenhar(); }));
      document.getElementById("d-voltar").onclick = fecharModal;
      document.getElementById("d-salvar").onclick = async (ev) => {
        ler();
        if (linhas.some((l) => !l.me)) return desenhar("Escolha a medida exata de todas as linhas.");
        if (linhas.some((l) => !l.be)) return desenhar("Escolha a banda exata de todas as linhas.");
        if (linhas.some((l) => !(parseInt(l.qtd, 10) >= 1))) return desenhar("Preencha a quantidade de todas as linhas.");
        const b = ev.currentTarget; b.disabled = true; b.textContent = "Salvando…";
        try {
          await API.definirItens(p.id, linhas.map((l) => ({ medida_exata: l.me, banda_exata: l.be, qtd: parseInt(l.qtd, 10) })));
          if (coletarDepois) await API.avancar(p.id, "Coletado");
          fecharModal(); toast(coletarDepois ? `Ped. nº ${num(p.num)}: Coletado` : "Bandas salvas."); await recarregar();
        } catch (e) { desenhar(window.erroAmigavel(e)); }
      };
    }
    desenhar();
  }

  // ------------------------------------------------------------ GESTOR: cadastro de medidas e bandas
  function telaCatalogo() {
    const c = st.cat; const nB = (m) => c.mb.filter((x) => x.medida === m).length;
    const usos = {}; st.pedidos.forEach((p) => (p.itens || []).forEach((i) => { if (i.banda_exata) usos[i.banda_exata] = 1; }));
    return `<div class="card"><div class="linha entre"><h3>Medidas</h3><button class="btn mini-btn" data-acao="cat-medida">${ICO.mais} Nova</button></div>
        <div class="sub mini">O cliente vê a coluna "Cliente vê". Medidas com o mesmo nome para o cliente (ex.: 900R20 e 900X20 = 900-20) aparecem como uma só; a equipe escolhe a exata na coleta.</div>
        <table class="itens" style="margin-top:8px"><thead><tr><th>Medida exata</th><th>Cliente vê</th><th class="q">Bandas</th></tr></thead><tbody>
        ${c.medidas.map((m) => `<tr class="clicavel ${m.ativo ? "" : "inativa"}" data-acao="cat-medida" data-cod="${esc(m.codigo)}"><td><b>${esc(m.codigo)}</b>${m.ativo ? "" : ' <span class="tag st-Cancelado">inativa</span>'}</td><td>${esc(m.cliente)}</td><td class="q">${nB(m.codigo)}</td></tr>`).join("")}
        </tbody></table><div class="sub mini" style="margin-top:6px">Toque numa medida para editar ou escolher as bandas dela.</div></div>
      <div class="card"><div class="linha entre"><h3>Bandas</h3><button class="btn mini-btn" data-acao="cat-banda">${ICO.mais} Nova</button></div>
        ${TIPOS_BANDA.map((t) => `<div class="cat-tipo">${t}</div><div class="cat-chips">${c.bandas.filter((b) => b.tipo === t).map((b) =>
          `<button class="cat-chip ${b.ativo ? "" : "inativa"}" data-acao="cat-banda" data-cod="${esc(b.codigo)}">${esc(b.codigo)}${b.descricao ? `<small>${esc(b.descricao)}</small>` : ""}</button>`).join("") || '<span class="sub mini">Nenhuma</span>'}</div>`).join("")}
        <div class="sub mini" style="margin-top:8px">Cinza = inativa (não aparece para escolher). Para tirar de uso, desative; o histórico continua.</div></div>`;
  }
  const COD_OK = /^[0-9A-Z./-]{3,20}$/, BANDA_OK = /^[0-9A-Z./ -]{1,20}$/;
  function formMedida(cod) {
    const c = st.cat; const m = c.medidas.find((x) => x.codigo === cod);
    const f = m ? Object.assign({}, m) : { codigo: "", cliente: "", ativo: true, ordem: c.medidas.length + 1 };
    const sel = new Set(c.mb.filter((x) => x.medida === cod).map((x) => x.banda));
    function desenhar(erro) {
      abrirModal(`<h2>${m ? `Medida ${esc(m.codigo)}` : "Nova medida"}</h2>
        ${m ? "" : `<label for="cm-cod">Medida exata *</label><input id="cm-cod" value="${esc(f.codigo)}" maxlength="20" placeholder="Ex.: 295/80R22.5, 900R20, 900X20" autocapitalize="characters">`}
        <label for="cm-cli">Como o cliente vê *</label><input id="cm-cli" value="${esc(f.cliente)}" maxlength="20" placeholder="Ex.: 900-20 (em branco = igual à exata)" autocapitalize="characters">
        <label class="check"><input type="checkbox" id="cm-at" ${f.ativo ? "checked" : ""}> Ativa (aparece para escolher)</label>
        <label>Bandas que existem nesta medida</label>
        ${TIPOS_BANDA.map((t) => `<div class="cat-tipo">${t}</div><div class="cat-chips">${c.bandas.filter((b) => b.tipo === t).map((b) =>
          `<label class="cat-check ${b.ativo ? "" : "inativa"}"><input type="checkbox" data-b="${esc(b.codigo)}" ${sel.has(b.codigo) ? "checked" : ""}> ${esc(b.codigo)}</label>`).join("")}</div>`).join("")}
        ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}
        <div class="acoes fixas"><button class="btn sec" id="cm-v">Voltar</button><button class="btn" id="cm-s">Salvar</button></div>`);
      document.getElementById("cm-v").onclick = fecharModal;
      document.getElementById("cm-s").onclick = async (ev) => {
        const cod2 = m ? m.codigo : document.getElementById("cm-cod").value.trim().toUpperCase().replace(/\s+/g, "").replace(",", ".");
        const cli = (document.getElementById("cm-cli").value.trim().toUpperCase().replace(/\s+/g, "").replace(",", ".")) || cod2;
        const ativo = document.getElementById("cm-at").checked;
        const marc = [...$modal.querySelectorAll("[data-b]")].filter((x) => x.checked).map((x) => x.dataset.b);
        Object.assign(f, { codigo: cod2, cliente: cli, ativo });
        if (!COD_OK.test(cod2)) return desenhar("Medida exata inválida. Use números, letras, / . e - (3 a 20 caracteres).");
        if (!COD_OK.test(cli)) return desenhar("\"Como o cliente vê\" inválido.");
        if (!m && c.medidas.some((x) => x.codigo === cod2)) return desenhar("Essa medida já está cadastrada.");
        if (ativo && !marc.length) return desenhar("Marque ao menos uma banda para esta medida.");
        await ocupado(ev.currentTarget, async () => {
          await API.salvarMedida({ codigo: cod2, cliente: cli, ativo, ordem: f.ordem }, !m);
          await API.ligacoes(marc.filter((b) => !sel.has(b)).map((b) => [cod2, b]), [...sel].filter((b) => !marc.includes(b)).map((b) => [cod2, b]));
          st.cat = await API.catalogo(); fecharModal(); toast("Medida salva."); render();
        });
      };
    }
    desenhar();
  }
  function formBanda(cod) {
    const c = st.cat; const b = c.bandas.find((x) => x.codigo === cod);
    const f = b ? Object.assign({}, b) : { codigo: "", tipo: "Tração", descricao: "", ativo: true, ordem: 99 };
    const sel = new Set(c.mb.filter((x) => x.banda === cod).map((x) => x.medida));
    function desenhar(erro) {
      abrirModal(`<h2>${b ? `Banda ${esc(b.codigo)}` : "Nova banda"}</h2>
        ${b ? "" : `<label for="cb-cod">Código da banda *</label><input id="cb-cod" value="${esc(f.codigo)}" maxlength="20" placeholder="Ex.: B736" autocapitalize="characters">`}
        <label for="cb-tipo">Tipo *</label><select id="cb-tipo">${TIPOS_BANDA.map((t) => `<option ${t === f.tipo ? "selected" : ""}>${t}</option>`).join("")}</select>
        <label for="cb-desc">Observação</label><input id="cb-desc" value="${esc(f.descricao || "")}" maxlength="60" placeholder="Ex.: urbana, com aba, sem aba">
        <label class="check"><input type="checkbox" id="cb-at" ${f.ativo ? "checked" : ""}> Ativa (aparece para escolher)</label>
        <label>Medidas em que esta banda existe</label>
        <div class="cat-chips">${c.medidas.map((m) => `<label class="cat-check ${m.ativo ? "" : "inativa"}"><input type="checkbox" data-m="${esc(m.codigo)}" ${sel.has(m.codigo) ? "checked" : ""}> ${esc(m.codigo)}</label>`).join("")}</div>
        ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}
        <div class="acoes fixas"><button class="btn sec" id="cb-v">Voltar</button><button class="btn" id="cb-s">Salvar</button></div>`);
      document.getElementById("cb-v").onclick = fecharModal;
      document.getElementById("cb-s").onclick = async (ev) => {
        const cod2 = b ? b.codigo : document.getElementById("cb-cod").value.trim().toUpperCase().replace(/\s+/g, " ");
        const tipo = document.getElementById("cb-tipo").value, descricao = document.getElementById("cb-desc").value.trim() || null, ativo = document.getElementById("cb-at").checked;
        const marc = [...$modal.querySelectorAll("[data-m]")].filter((x) => x.checked).map((x) => x.dataset.m);
        Object.assign(f, { codigo: cod2, tipo, descricao, ativo });
        if (!BANDA_OK.test(cod2)) return desenhar("Código inválido. Use letras, números, espaço, / . e - (até 20).");
        if (!b && c.bandas.some((x) => x.codigo === cod2)) return desenhar("Essa banda já está cadastrada.");
        if (ativo && !marc.length) return desenhar("Marque ao menos uma medida para esta banda.");
        await ocupado(ev.currentTarget, async () => {
          await API.salvarBanda({ codigo: cod2, tipo, descricao, ativo, ordem: f.ordem }, !b);
          await API.ligacoes(marc.filter((m) => !sel.has(m)).map((m) => [m, cod2]), [...sel].filter((m) => !marc.includes(m)).map((m) => [m, cod2]));
          st.cat = await API.catalogo(); fecharModal(); toast("Banda salva."); render();
        });
      };
    }
    desenhar();
  }

  // ------------------------------------------------------------ VENDEDOR (somente leitura)
  const SIT = { ativo: ["Ativo", "st-Confirmado", "pediu nos últimos 30 dias"], esfriando: ["Esfriando", "pend", "último pedido entre 31 e 60 dias"],
    risco: ["Em risco", "st-Coletado", "último pedido entre 61 e 90 dias"],
    parado: ["Parou de recapar", "st-Cancelado", "sem pedido há mais de 90 dias"], nunca: ["Nunca recapou", "st-Devolvido", "ainda não fez pedido"] };
  function situacao(ult) {
    if (!ult) return "nunca"; const d = diasEntre(ult, hoje());
    return d <= 30 ? "ativo" : d <= 60 ? "esfriando" : d <= 90 ? "risco" : "parado";
  }
  function telaCarteira() {
    const h = hoje(); const nome = ((st.perfil.cadastro && st.perfil.cadastro.nome) || "").split(" ")[0];
    const ano = h.slice(0, 5) + "01-01";
    const dados = st.empresas.map((e) => {
      const ps = st.pedidos.filter((p) => p.empresa_id === e.id);
      const ult = ultimoPedido(e.id); const andam = ps.filter((p) => ATIVOS.includes(p.status));
      return { e, ult, sit: situacao(ult), andam, pend: ps.filter((p) => p.status === "Solicitado" && p.pendente).length,
        atr: ps.filter((p) => ["Coletado", "Em rota de devolução"].includes(p.status) && p.devolucao_prevista < h).length,
        ano: ps.filter((p) => p.coletado_em && p.coletado_em >= ano).reduce((s, p) => s + totalPneus(p), 0),
        lanc: ps.filter((p) => p.lancado_por && dataCriado(p) >= R.addDias(h, -30)).length };
    });
    const cont = { todos: dados.length }; Object.keys(SIT).forEach((k) => (cont[k] = dados.filter((d) => d.sit === k).length));
    const f = st.cartFiltro || "todos"; const b = st.busca.trim().toLowerCase();
    const ord = { parado: 0, risco: 1, esfriando: 2, nunca: 3, ativo: 4 };
    const l = dados.filter((d) => (f === "todos" || d.sit === f) && (!b || d.e.nome.toLowerCase().includes(b)))
      .sort((x, y) => ord[x.sit] - ord[y.sit] || (x.ult || "").localeCompare(y.ult || "") || x.e.nome.localeCompare(y.e.nome));
    const lancMes = dados.reduce((s, d) => s + d.lanc, 0);
    const tile = (k, rot) => `<button class="ct ${f === k ? "on" : ""} ${k}" data-acao="cartfiltro" data-f="${k}"><b>${cont[k]}</b><span>${rot}</span></button>`;
    return `<div class="ola"><div><h2>Olá${nome ? ", " + esc(nome) : ""}!</h2><div class="sub">${fDS(h)}/${h.slice(0, 4)} · Sua carteira de recapagem</div></div></div>
      <div class="cart-tiles">${tile("todos", "Clientes")}${tile("ativo", "Ativos")}${tile("esfriando", "31–60 dias")}${tile("risco", "61–90 dias")}${tile("parado", "+90 dias")}${tile("nunca", "Nunca recaparam")}</div>
      <div class="sub mini" style="margin:-2px 2px 10px">${f === "todos" ? "Toque num quadro para filtrar." : esc(SIT[f][2].replace(/^./, (c) => c.toUpperCase()))}</div>
      <button class="btn sec cheio" data-acao="lancar" style="margin-bottom:6px">${ICO.mais} Lançar pedido para cliente</button>
      <div class="sub mini" style="text-align:center;margin-bottom:12px">Só para clientes da sua carteira · em visita, cliente novo ou a pedido do cliente${lancMes ? ` · você lançou ${lancMes} nos últimos 30 dias` : ""}</div>
      ${dados.length > 6 ? `<div class="busca-box">${ICO.lupa}<input class="busca" type="search" id="busca" placeholder="Buscar cliente" value="${esc(st.busca)}"></div>` : ""}
      ${!dados.length ? vazio("Nenhum cliente na sua carteira ainda. Lance um pedido de cliente novo ou peça ao gestor.") : l.length ? l.map((d) => `<div class="card">
        <div class="linha entre" style="flex-wrap:nowrap"><h3>${esc(d.e.nome)}</h3><span class="tag ${SIT[d.sit][1]}">${SIT[d.sit][0]}</span></div>
        <div class="mini-kpis"><div><b>${d.andam.length}</b><span>pedidos em andamento</span></div><div><b>${fmt(d.ano)}</b><span>pneus no ano</span></div><div><b>${d.ult ? fD(d.ult) : "—"}</b><span>${d.ult ? `há ${diasEntre(d.ult, h)} dias` : "último pedido"}</span></div></div>
        ${d.pend || d.atr ? `<div class="linha">${d.pend ? `<span class="tag pend">${d.pend} pendente${d.pend > 1 ? "s" : ""}</span>` : ""}${d.atr ? `<span class="tag st-Cancelado">${d.atr} entrega atrasada</span>` : ""}</div>` : ""}
        <button class="link" data-acao="lancar" data-emp="${d.e.id}">${ICO.mais} Lançar pedido para este cliente</button></div>`).join("") : vazio("Nenhum cliente neste filtro.")}`;
  }

  // ------------------------------------------------------------ CONFIGURAÇÃO (gestor, dentro de "Mais")
  function telaRegras() {
    const c = st.cfg;
    return `<div class="card"><h3>Regras dos pedidos</h3>
        <div class="dupla"><div><label for="cf-corte">Horário de corte (h)</label><input id="cf-corte" type="number" min="1" max="23" value="${c.corte}"></div>
        <div><label for="cf-dias">Entrega (dias úteis)</label><input id="cf-dias" type="number" min="1" max="30" value="${c.dias_devolucao}"></div></div>
        <label for="cf-min">Mínimo de pneus (abaixo fica pendente)</label><input id="cf-min" type="number" min="1" max="20" value="${c.min_pneus}">
        <div class="sub mini" style="margin-top:6px">Os dias de entrega valem para pedidos novos ou editados. Os já criados mantêm a data gravada.</div>
        <button class="btn cheio" style="margin-top:12px" data-acao="salvar-regras">Salvar regras</button></div>`;
  }
  function telaFeriados() {
    return `<div class="card"><h3>Feriados</h3><div class="sub">Sem coleta nem entrega nesses dias.</div>
        <div class="linha" style="margin-top:10px;flex-wrap:nowrap"><input id="cf-fer" type="date" style="flex:1"><button class="btn" data-acao="add-feriado">Incluir</button></div>
        <div style="margin-top:8px">${st.feriados.filter((d) => d >= R.addDias(hoje(), -31)).map((d) => `<div class="feriado"><span>${fDS(d)}/${d.slice(0, 4)}</span><button class="x" data-acao="del-feriado" data-d="${d}" aria-label="Remover">×</button></div>`).join("") || '<div class="sub" style="padding:8px 0">Nenhum feriado cadastrado.</div>'}</div></div>`;
  }
  function telaBackup() {
    return `<div class="card"><h3>Backup</h3><div class="sub">Baixa uma planilha (abre no Excel) com todos os pedidos, itens, clientes, locais e usuários. Pode repetir quando quiser; o app continua funcionando.</div>
        <div class="info">Último backup: <b>${esc(st.cfg.ultimo_backup || "nunca feito")}</b>${backupVencido() ? " · recomendado fazer agora" : ""}</div>
        <button class="btn cheio" data-acao="backup">${ICO.baixar} Fazer backup agora</button></div>`;
  }
  function telaUsuarios() {
    if (!st.usuarios) return '<div class="card"><div class="sub">Carregando…</div></div>';
    const us = st.usuarios; const b = st.busca.trim().toLowerCase();
    const nomeU = (u) => (u.cadastro && u.cadastro.nome) || "";
    const ordem = (a, c) => (nomeU(a) || a.email).localeCompare(nomeU(c) || c.email);
    const equipe = us.filter((u) => u.papel !== "cliente").sort(ordem);
    const novosEq = us.filter((u) => u.papel === "cliente" && !u.empresa_id && !u.ativo && ehCadEquipe(u)).sort(ordem);
    const novos = us.filter((u) => u.papel === "cliente" && !u.empresa_id && !u.ativo && !ehCadEquipe(u)).sort(ordem);
    const clientes = us.filter((u) => u.papel === "cliente" && u.empresa_id).sort(ordem);
    const nomeEmp = (id) => ((st.empresas.find((e) => e.id === id) || {}).nome || "");
    const acha = (u) => !b || [u.email, nomeU(u), nomeEmp(u.empresa_id)].some((x) => String(x || "").toLowerCase().includes(b));
    const cab = (u, extra) => `<div class="u-cab"><div><b>${esc(nomeU(u) || u.email)}</b><div class="sub mini" style="word-break:break-all">${esc(u.email)}${extra ? " · " + esc(extra) : ""}</div></div>
      <span class="tag ${u.ativo ? "u-at" : "u-bl"}">${u.ativo ? "Ativo" : u.papel === "cliente" && !u.empresa_id ? "Aguardando" : "Bloqueado"}</span></div>`;
    const CARGOS = [["gestor", "Gestor"], ["logistica", "Logística"], ["vendedor", "Vendedor"], ["motorista", "Motorista"], ["recebimento", "Recebimento"]];
    const sel = (u) => `<select id="uc-${u.id}">${CARGOS.map(([v, n]) => `<option value="${v}" ${u.papel === v ? "selected" : ""}>${n}</option>`).join("")}</select>`;

    if (!st.adm) {
      return `<div class="card"><h3>Equipe</h3>${equipe.map((u) => `<div class="u-it">${cab(u, NOME_PAPEL[u.papel] || u.papel)}</div>`).join("") || '<div class="sub">Ninguém na equipe ainda.</div>'}</div>
        <div class="info">Só o ADM muda cargos e bloqueia contas.</div>`;
    }
    const linhaEquipe = (u) => {
      if (u.papel === "adm" || u.id === st.perfil.id) return `<div class="u-it">${cab(u, u.papel === "adm" ? "ADM" : NOME_PAPEL[u.papel])}${u.id === st.perfil.id ? '<div class="sub mini">Sua conta (não muda por aqui)</div>' : ""}</div>`;
      return `<div class="u-it">${cab(u)}<div class="u-acoes">${sel(u)}
        <button class="btn" data-acao="u-salvar" data-id="${u.id}">Salvar cargo</button>
        <button class="btn ${u.ativo ? "perigo" : "ok"}" data-acao="u-ativo" data-id="${u.id}">${u.ativo ? "Bloquear" : "Desbloquear"}</button></div></div>`;
    };
    const linhaNovoEq = (u) => `<div class="u-it">${cab(u, (u.cadastro && u.cadastro.telefone) || "")}
      <div class="u-acoes">${sel(Object.assign({}, u, { papel: "vendedor" }))}<button class="btn ok" data-acao="u-liberar" data-id="${u.id}">Liberar</button></div></div>`;
    const linhaNovo = (u) => `<div class="u-it">${cab(u, (u.cadastro && u.cadastro.empresa) || "")}
      <div class="sub mini">É cliente? Aprove em <b>Cadastros</b>. É funcionário? Escolha o cargo e libere:</div>
      <div class="u-acoes">${sel(Object.assign({}, u, { papel: "vendedor" }))}<button class="btn ok" data-acao="u-liberar" data-id="${u.id}">Liberar como funcionário</button></div></div>`;
    const linhaCli = (u) => `<div class="u-it">${cab(u, nomeEmp(u.empresa_id))}<div class="u-acoes">
      <button class="btn ${u.ativo ? "perigo" : "ok"}" data-acao="u-ativo" data-id="${u.id}">${u.ativo ? "Bloquear acesso" : "Desbloquear"}</button></div></div>`;
    const eqF = equipe.filter(acha), nvF = novos.filter(acha), clF = clientes.filter(acha), neF = novosEq.filter(acha);
    return `<div class="busca-box">${ICO.lupa}<input class="busca" type="search" id="busca" placeholder="Buscar nome, e-mail ou empresa" value="${esc(st.busca)}"></div>
      ${novosEq.length ? `<div class="card destaque"><h3>Equipe aguardando liberação · ${novosEq.length}</h3><div class="sub mini">Escolha o cargo e libere.</div>${neF.map(linhaNovoEq).join("") || '<div class="sub">Nenhum encontrado.</div>'}</div>` : ""}
      <div class="card"><h3>Equipe · ${equipe.length}</h3>${eqF.map(linhaEquipe).join("") || '<div class="sub">Nenhum encontrado.</div>'}</div>
      ${novos.length ? `<div class="card"><h3>Cadastros de clientes · ${novos.length}</h3>${nvF.map(linhaNovo).join("") || '<div class="sub">Nenhum encontrado.</div>'}</div>` : ""}
      <div class="card"><h3>Clientes · ${clientes.length}</h3>${b ? clF.slice(0, 50).map(linhaCli).join("") || '<div class="sub">Nenhum encontrado.</div>'
        : '<div class="sub">Use a busca para achar um cliente e bloquear ou desbloquear o acesso.</div>'}</div>
      <div class="info">Funcionário novo: no app, a pessoa toca em "Criar cadastro" › "Sou da equipe Alta Performance" e aparece aqui no topo. Você escolhe o cargo e libera.</div>`;
  }
  async function salvarUsuario(id, papel, ativo, el, msg) {
    await ocupado(el, async () => { await API.definirUsuario(id, papel, ativo); st.usuarios = await API.usuarios(); await carregarGestor(); toast(msg); render(); });
  }
  async function salvarRegras(btn) {
    const v = { corte: +document.getElementById("cf-corte").value, dias_devolucao: +document.getElementById("cf-dias").value, min_pneus: +document.getElementById("cf-min").value };
    if (!(v.corte >= 1 && v.corte <= 23)) return toast("Corte deve ficar entre 1 e 23 horas.", true);
    if (!(v.dias_devolucao >= 1 && v.dias_devolucao <= 30)) return toast("Dias de entrega: de 1 a 30.", true);
    if (!(v.min_pneus >= 1 && v.min_pneus <= 20)) return toast("Mínimo de pneus: de 1 a 20.", true);
    await ocupado(btn, async () => {
      for (const k of Object.keys(v)) if (v[k] !== st.cfg[k]) await API.salvarConfig(k, v[k]);
      st.cfg = await API.config(); toast("Regras salvas."); render();
    });
  }
  function xmlPlanilha(tabelas) {
    const x = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
    const cel = (v) => {
      if (v == null) return "<Cell/>";
      if (typeof v === "number") return `<Cell><Data ss:Type="Number">${v}</Data></Cell>`;
      if (typeof v === "object") v = JSON.stringify(v);
      return `<Cell><Data ss:Type="String">${x(v)}</Data></Cell>`; // sempre texto: nada vira fórmula
    };
    const abas = Object.entries(tabelas).map(([nome, linhas]) => {
      const cols = []; linhas.forEach((l) => Object.keys(l).forEach((k) => { if (!cols.includes(k)) cols.push(k); }));
      return `<Worksheet ss:Name="${x(nome)}"><Table><Row>${cols.map((c) => `<Cell ss:StyleID="h"><Data ss:Type="String">${x(c)}</Data></Cell>`).join("")}</Row>
        ${linhas.map((l) => `<Row>${cols.map((c) => cel(l[c])).join("")}</Row>`).join("")}</Table></Worksheet>`;
    }).join("");
    return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="h"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0F3D5E" ss:Pattern="Solid"/></Style></Styles>${abas}</Workbook>`;
  }
  async function fazerBackup(btn) {
    await ocupado(btn, async () => {
      const t = await API.backup();
      const a = R.agoraSP();
      const blob = new Blob([xmlPlanilha(t)], { type: "application/vnd.ms-excel" });
      const url = URL.createObjectURL(blob);
      const el = document.createElement("a"); el.href = url; el.download = `backup-pedido-coleta-${a.data}-${a.ts.slice(11).replace(":", "h")}.xls`;
      document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      const quando = `${fDA(a.data)} ${a.ts.slice(11)}`;
      await API.salvarConfig("ultimo_backup", quando);
      st.cfg.ultimo_backup = quando;
      toast(`Backup baixado: ${t.pedidos.length} pedidos.`); render();
    });
  }
  async function sair() {
    fecharModal(); clearInterval(st.poll); await API.sair();
    Object.assign(st, { ajuda: false, perfil: null, empresa: null, pedidos: [], pendentes: [], pendEquipe: [], empresas: [], vendedores: [], usuarios: null, tarefas: [], empresasLog: null, canais: false, busca: "", filtro: "andamento", sub: null, aberto: {}, cliFiltro: "todos", adm: false });
    $app.innerHTML = ""; telaLogin();
  }

  // ------------------------------------------------------------ ações (cliques)
  const acoes = {
    cadastro: () => telaCadastro(),
    "cad-tipo": (d) => telaCadastro(null, null, d.t),
    ajuda: () => { st.ajuda = true; render(); },
    imprimir: () => { if (API.demo) return toast("Na prévia a impressão não abre. No app instalado, este botão gera o PDF."); try { window.print(); } catch (e) { toast("Não foi possível abrir a impressão.", true); } },
    coletei: (d) => formColeta(d.id),
    receber: (d) => formReceber(d.id),
    ordem: (d) => { st.ordem = d.o; try { localStorage.setItem("ap-ordem", d.o); } catch (e) {} render(); },
    "nova-tarefa": () => formTarefa(null),
    "tarefa-editar": (d) => formTarefa(d.id),
    "tarefa-feita": (d) => formTarefaFeita(d.id),
    "tarefa-cancelar": async (d, el) => {
      const t = st.tarefas.find((x) => x.id === d.id); if (!t) return;
      if (!(await confirmar(`Cancelar tarefa nº ${num(t.num)}?`, `<p>${esc(t.cliente)} · ${esc(t.descricao)}</p><p>Ela sai da rota do motorista.</p>`, "Cancelar tarefa", true))) return;
      await ocupado(el, async () => { await API.cancelarTarefa(d.id); toast("Tarefa cancelada."); await recarregar(); });
    },
    login: () => telaLogin(),
    demo: async (d) => { await API.entrar(d.email); await entrarNoApp(); },
    conta: () => abrirConta(),
    fechar: () => fecharModal(),
    sair: async () => { if (await confirmar("Sair do app", "Deseja sair desta conta?", "Sair")) await sair(); },
    "sair-ja": () => sair(),
    verificar: () => verificarLiberacao(true),
    atualizar: async (d, el) => { fecharModal(); await ocupado(el && el.isConnected ? el : null, recarregar); toast("Atualizado."); },
    ir: async (d) => {
      st.ajuda = false; st.aba = d.aba; st.sub = d.sub || null; st.busca = d.busca || "";
      if (d.f) st.filtro = d.f; if (d.cf) st.cliFiltro = d.cf; if (d.aba === "hoje") st.dia = null;
      if (d.aba === "clientes" && !d.cf) st.cliFiltro = "todos";
      window.scrollTo(0, 0); render();
      if (st.sub === "usuarios") { try { st.usuarios = await API.usuarios(); render(); } catch (e) { toast(window.erroAmigavel(e), true); } }
    },
    filtro: (d) => { st.filtro = st.filtro === d.f && d.f !== "andamento" ? "andamento" : d.f; render(); },
    clifiltro: (d) => { st.cliFiltro = d.f; render(); },
    agenda: (d) => { st.agenda = d.m; render(); },
    per: (d) => { st.per = d.p; render(); },
    abrir: (d) => { st.aberto[d.id] = !st.aberto[d.id]; render(); },
    tip: (d, el) => {
      const t = document.getElementById("graf-tip"); if (t) t.textContent = d.t;
      el.parentNode.querySelectorAll(".col").forEach((c) => c.classList.toggle("on", c === el));
    },
    relatorio: (d, el) => baixarRelatorio(el),
    acc: (d) => { st.acc[d.id] = !st.acc[d.id]; try { localStorage.setItem("ap-acc", JSON.stringify(st.acc)); } catch (e) {} render(); },
    dia: (d) => { st.dia = d.d; render(); },
    cliper: (d) => { st.cliPer = d.p; render(); },
    cartfiltro: (d) => { st.cartFiltro = st.cartFiltro === d.f ? "todos" : d.f; render(); },
    lancar: (d) => formVendedor(d.emp),
    novo: () => formPedido(null),
    editar: (d) => { const p = st.pedidos.find((x) => x.id === d.id); if (p) formPedido(p); },
    cancelar: async (d, el) => {
      const p = st.pedidos.find((x) => x.id === d.id);
      if (!(await confirmar(`Cancelar Ped. Coleta nº ${num(p.num)}?`, `<p>Coleta prevista para ${fDS(p.coleta_prevista)} · ${totalPneus(p)} pneus.</p><p>Depois de cancelado, o pedido não volta.</p>`, "Cancelar pedido", true))) return;
      await ocupado(el, async () => { await API.cancelarPedido(d.id); toast("Pedido cancelado."); await recarregar(); });
    },
    avancar: (d, el) => avancar(d.id, el),
    definir: (d) => { const p = st.pedidos.find((x) => x.id === d.id); if (p) formDefinir(p, false); },
    "cat-medida": (d) => formMedida(d.cod || null),
    "cat-banda": (d) => formBanda(d.cod || null),
    aprovar: async (d, el) => {
      const v = (document.getElementById("v-" + d.id) || {}).value || null;
      const emp = (document.getElementById("e-" + d.id) || {}).value || null;
      await ocupado(el, async () => { await API.aprovar(d.id, v, emp); toast("Cadastro aprovado. O cliente já pode pedir coleta."); await recarregar(); });
    },
    "u-salvar": (d, el) => {
      const u = st.usuarios.find((x) => x.id === d.id); const c = document.getElementById("uc-" + d.id).value;
      if (c === u.papel) return toast("O cargo já é esse.");
      salvarUsuario(d.id, c, u.ativo, el, `Cargo mudado para ${NOME_PAPEL[c]}. Vale no próximo acesso da pessoa.`);
    },
    "u-liberar": (d, el) => { const c = document.getElementById("uc-" + d.id).value; salvarUsuario(d.id, c, true, el, `Acesso liberado como ${NOME_PAPEL[c]}.`); },
    "u-ativo": async (d, el) => {
      const u = st.usuarios.find((x) => x.id === d.id); const nome = (u.cadastro && u.cadastro.nome) || u.email;
      if (u.ativo && !(await confirmar("Bloquear acesso", `<p><b>${esc(nome)}</b> não vai mais conseguir usar o app até ser desbloqueado.</p>`, "Bloquear", true))) return;
      salvarUsuario(d.id, u.papel, !u.ativo, el, u.ativo ? "Conta bloqueada." : "Conta desbloqueada.");
    },
    "salvar-regras": (d, el) => salvarRegras(el),
    "add-feriado": async (d, el) => {
      const v = document.getElementById("cf-fer").value; if (!v) return toast("Escolha a data do feriado.", true);
      await ocupado(el, async () => { await API.addFeriado(v); st.feriados = await API.feriados(); toast("Feriado incluído."); render(); });
    },
    "del-feriado": async (d, el) => { await ocupado(el, async () => { await API.delFeriado(d.d); st.feriados = await API.feriados(); render(); }); },
    backup: (d, el) => fazerBackup(el)
  };
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-acao]"); if (!el || !$app.contains(el) && !$modal.contains(el)) return;
    const f = acoes[el.dataset.acao]; if (f) { e.preventDefault(); f(el.dataset, el); }
  });
  document.addEventListener("change", async (e) => {
    const el = e.target.closest("[data-acao-change='vendedor']"); if (!el) return;
    el.disabled = true;
    try { await API.definirVendedor(el.dataset.emp, el.value || null); const emp = st.empresas.find((x) => x.id === el.dataset.emp); if (emp) emp.vendedor_id = el.value || null; toast("Vendedor atualizado."); render(); }
    catch (er) { toast(window.erroAmigavel(er), true); } finally { el.disabled = false; }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id !== "busca") return;
    st.busca = e.target.value; clearTimeout(st.tb);
    st.tb = setTimeout(() => { const pos = e.target.selectionStart; render(); const b = document.getElementById("busca"); if (b) { b.focus(); try { b.setSelectionRange(pos, pos); } catch (x) {} } }, 250);
  });
  // Ao voltar para o app (estava em segundo plano), atualiza os dados
  document.addEventListener("visibilitychange", () => { if (!document.hidden && st.perfil && st.perfil.ativo) recarregar(); });

  // PWA
  function API_DEMO() { return !!(window.APP_CONFIG && window.APP_CONFIG.DEMO); }
  if ("serviceWorker" in navigator && location.protocol === "https:" && !API_DEMO()) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  iniciar();
})();
