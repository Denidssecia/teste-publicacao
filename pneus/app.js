// Meus Pneus · Alta Performance — app do cliente (controlador de pneus)
// Pedir coleta (com números de fogo e DOT por voz), onde estão os pneus, meus pneus e relatórios.
(function () {
  "use strict";
  const R = window.Regras, V = window.Voz, C = window.APP_CONFIG || {};
  const $app = document.getElementById("app"), $modal = document.getElementById("modal");
  const TIPOS = ["Tração", "Direcional", "Mista", "Arrasto", "Definir pela Alta Performance"];
  const ETAPAS = ["Solicitado", "Confirmado", "Coletado", "Em recapagem", "Em rota de entrega", "Entregue"];
  const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  let API = window.API_REAL;
  const st = { perfil: null, cfg: { corte: 17, dias_devolucao: 2, min_pneus: 2 }, feriados: [], empresa: null, medidas: [], pedidos: [], pneus: [],
    tela: "inicio", arg: null, filtro: "andamento", fPn: "todos", busca: "", per: "mes", timer: null, canal: false };

  // ------------------------------------------------------------ utilidades
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => String(n || 0).padStart(4, "0");
  const fD = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "—");
  const fDS = (iso) => (iso ? `${SEM[R.diaSemana(iso)]} ${fD(iso)}` : "—");
  const fDA = (iso) => (iso ? `${fD(iso)}/${iso.slice(0, 4)}` : "—");
  const dia = (ts) => (ts ? (ts.length > 10 ? R.agoraSP(new Date(ts)).data : ts) : null);
  const fmt = (n) => Number(n || 0).toLocaleString("pt-BR");
  const plural = (n, s, p) => `${fmt(n)} ${n === 1 ? s : p}`;
  const hoje = () => R.agoraSP().data;
  const totalItens = (p) => (p.itens || []).reduce((s, i) => s + (+i.qtd || 0), 0);
  const qtdCol = (p) => (p.qtd_coletada != null ? p.qtd_coletada : totalItens(p));
  const qtdEnt = (p) => (p.qtd_recebida != null ? p.qtd_recebida : qtdCol(p));
  const nome1 = () => (((st.perfil && st.perfil.cadastro && st.perfil.cadastro.nome) || "").trim().split(" ")[0]);
  const up = V.up, dotTxt = V.dotTxt;
  const idadeTxt = (d) => { const x = V.idade(d); if (x == null) return ""; return x < 1 ? "menos de 1 ano" : Math.floor(x) === 1 ? "1 ano" : `${Math.floor(x)} anos`; };
  const desc = (r) => [r.marca, r.modelo, r.medida, dotTxt(r.dot)].filter(Boolean).join(" · ");
  const dotN = (d) => { const v = V.sem(d).toUpperCase().replace(/[^0-9A-Z]/g, ""); return /^(ILEG|SEMDOT|APAGADO)/.test(v) ? "ILEGIVEL" : v.replace(/\D/g, "").slice(0, 4); };
  const dotOk = (d) => { if (!d || d === "ILEGIVEL") return true; if (!/^\d{3,4}$/.test(d)) return false; const w = +d.slice(0, 2); if (w < 1 || w > 53) return false; return d.length === 3 || +d.slice(2) <= new Date().getFullYear() % 100; };

  const ICO = {
    volta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>',
    sair: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
    pneu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/></svg>',
    caminhao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4h13v12H1zM14 8h4l4 4v4h-8z"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/></svg>',
    pino: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    graf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6"/><rect x="12" y="8" width="3" height="10"/><rect x="17" y="5" width="3" height="13"/></svg>',
    lupa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
    att: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
    mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    imp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    zap: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.3 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.2.1.6-.1 1.1z"/></svg>'
  };

  function toast(msg, ruim) {
    const t = document.getElementById("toast"); t.textContent = msg; t.className = "toast" + (ruim ? " ruim" : ""); t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), ruim ? 5000 : 3000);
  }
  function abrirModal(html) { $modal.innerHTML = `<div class="folha" role="dialog" aria-modal="true">${html}</div>`; $modal.hidden = false; return $modal.querySelector(".folha"); }
  function fecharModal() { $modal.hidden = true; $modal.innerHTML = ""; }
  $modal.addEventListener("click", (e) => { if (e.target === $modal) fecharModal(); });
  function confirmar(titulo, texto, rotulo) {
    return new Promise((ok) => {
      const f = abrirModal(`<h2>${esc(titulo)}</h2><p class="sub">${esc(texto)}</p><div class="acoes"><button class="btn sec" data-r="0">Voltar</button><button class="btn" data-r="1">${esc(rotulo)}</button></div>`);
      f.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { fecharModal(); ok(b.dataset.r === "1"); }));
    });
  }
  const erroTxt = (e) => window.erroAmigavel(e);
  const faixaDemo = () => (API && API.demo ? `<div class="faixa-demo">DEMONSTRAÇÃO · dados de exemplo <button data-acao="sair-demo">Sair</button></div>` : "");

  // ------------------------------------------------------------ etapas do pedido
  function etapa(p) {
    if (p.status === "Cancelado") return "Cancelado";
    if (p.status === "Coletado") return p.qtd_recebida != null ? "Em recapagem" : "Coletado";
    if (p.status === "Em rota de devolução") return "Em rota de entrega";
    if (p.status === "Devolvido") return "Entregue";
    return p.status;
  }
  const CLS = { Solicitado: "t-sol", Confirmado: "t-con", Coletado: "t-col", "Em recapagem": "t-rec", "Em rota de entrega": "t-rot", Entregue: "t-dev", Cancelado: "t-can" };
  const tag = (p) => `<span class="tag ${CLS[etapa(p)] || "t-sol"}">${esc(etapa(p))}</span>`;
  const ativo = (p) => !["Devolvido", "Cancelado"].includes(p.status);
  function passos(p) {
    if (p.status === "Cancelado") return "";
    const i = ETAPAS.indexOf(etapa(p));
    return `<div class="passos" aria-label="Etapa ${i + 1} de ${ETAPAS.length}">${ETAPAS.map((_, k) => `<i class="${k < i ? "on" : k === i ? (k === ETAPAS.length - 1 ? "on" : "ag") : ""}"></i>`).join("")}</div>
      <div class="passo-rot"><span>Pedido</span><span>Coleta</span><span>Recapagem</span><span>Entrega</span></div>`;
  }
  const fogosDe = (p) => (p.pedido_pneus || []).slice().sort((a, b) => (+a.n || 0) - (+b.n || 0))
    .map((x) => ({ fogo: (x.pneus && x.pneus.fogo) || "", marca: x.marca || "", modelo: x.modelo || "", medida: x.medida || "", banda: x.banda || "", dot: x.dot || "", reprovado: !!x.reprovado }));
  const podeAlterar = (p) => R.podeAlterar(p, st.cfg, st.feriados);
  const podeFogo = (p) => ["Solicitado", "Confirmado"].includes(p.status);

  // situação de cada pneu (pelo último pedido em que apareceu)
  function sitPneu(pp) {
    const d = (pp && pp.pedidos) || {}, s = d.status;
    if (s === "Solicitado" || s === "Confirmado") return "Aguardando coleta";
    if (s === "Coletado") return d.qtd_recebida != null ? "Em recapagem" : "Coletado";
    if (s === "Em rota de devolução") return "Voltando para você";
    if (s === "Devolvido") return pp.reprovado ? "Devolvido sem recapagem" : "Recapado e devolvido";
    if (s === "Cancelado") return "Pedido cancelado";
    return s || "";
  }
  const histPneu = (pn) => (pn.pedido_pneus || []).filter((x) => x.pedidos && x.pedidos.status !== "Cancelado").sort((a, b) => (+b.pedidos.num || 0) - (+a.pedidos.num || 0));
  const ultPneu = (pn) => histPneu(pn)[0];
  const recapsPneu = (pn) => histPneu(pn).filter((x) => x.pedidos.status === "Devolvido" && !x.reprovado).length;
  const naAlta = (pn) => { const u = ultPneu(pn); return !!u && ["Coletado", "Em rota de devolução"].includes(u.pedidos.status); };

  // ------------------------------------------------------------ início
  const barra = document.getElementById("splash-barra");
  const prog = (p) => { if (barra) barra.style.width = p + "%"; };
  function tirarSplash() { const s = document.getElementById("splash"); if (!s) return; prog(100); setTimeout(() => { s.classList.add("sai"); setTimeout(() => s.remove(), 300); }, 150); }

  async function iniciar() {
    prog(25);
    if (/[?&]demo\b/.test(location.search)) { API = window.criarDemo(); await API.entrar(); await entrar(); return tirarSplash(); }
    if (!API) {
      tirarSplash();
      $app.innerHTML = `<div class="login"><div class="caixa"><h2>Sem conexão</h2><p class="sub">Na primeira vez o app precisa de internet para carregar. Conecte-se e tente de novo.</p><button class="btn cheio" onclick="location.reload()">Tentar de novo</button><button class="btn sec cheio" style="margin-top:10px" data-acao="demo">Ver demonstração</button></div></div>`;
      return;
    }
    try { const u = await API.sessao(); prog(60); if (u) await entrar(); else telaLogin(); } catch (e) { telaLogin(); }
    tirarSplash();
  }

  async function entrar() {
    $app.innerHTML = `${faixaDemo()}<div class="carregando"><div class="gira"></div>Carregando…</div>`;
    try {
      st.perfil = await API.meuPerfil();
      if (!st.perfil) { await API.sair(); return telaLogin("Seu cadastro não foi encontrado. Fale com a Alta Performance."); }
      if (st.perfil.papel !== "cliente") { await API.sair(); return telaLogin("Este app é dos clientes. A equipe da Alta Performance usa o Assistente Comercial."); }
      if (!st.perfil.ativo || !st.perfil.empresa_id) return telaPendente();
      const termo = (st.perfil.cadastro || {}).termo;
      if (!termo || !termo.aceito_em) return telaTermo(true);
      const [cfg, fer, emp, med] = await Promise.all([API.config(), API.feriados(), API.empresa(st.perfil.empresa_id), API.medidas()]);
      st.cfg = cfg; st.feriados = fer; st.empresa = emp; st.medidas = med; prog(85);
      await carregar();
      ligarTempoReal();
      history.replaceState({ tela: "inicio" }, "");
      st.tela = "inicio"; render();
    } catch (e) { telaLogin(erroTxt(e)); }
  }
  async function carregar() { const [ps, pn] = await Promise.all([API.pedidos(), API.pneus()]); st.pedidos = ps; st.pneus = pn; }
  async function recarregar() { try { await carregar(); if (!$modal.hidden && $modal.querySelector("#v-voz")) return; render(); } catch (e) { toast(erroTxt(e), true); } }
  function ligarTempoReal() {
    if (st.canal) return; st.canal = true;
    const ant = {}; st.pedidos.forEach((p) => (ant[p.id] = p.status));
    API.ouvir((ev) => {
      const n = ev.new || {};
      if (n.id && n.status && ant[n.id] && ant[n.id] !== n.status) {
        if (n.status === "Em rota de devolução") toast(`Seus pneus estão a caminho (Ped. nº ${num(n.num)})`);
        else if (n.status === "Coletado") toast(`Pneus coletados (Ped. nº ${num(n.num)})`);
      }
      if (n.id) ant[n.id] = n.status;
      clearTimeout(st.timer); st.timer = setTimeout(recarregar, 500);
    });
  }

  // navegação com o botão voltar do celular
  function ir(tela, arg) { st.tela = tela; st.arg = arg == null ? null : arg; history.pushState({ tela, arg: st.arg }, ""); render(); window.scrollTo(0, 0); }
  window.addEventListener("popstate", (e) => {
    if (!$modal.hidden) { fecharModal(); }
    if (!st.perfil || !st.empresa) return;
    const s = e.state || { tela: "inicio" }; st.tela = s.tela; st.arg = s.arg; render();
  });
  const voltar = () => { if (history.state && history.state.tela !== "inicio") history.back(); else { st.tela = "inicio"; render(); } };

  // ------------------------------------------------------------ login, cadastro, termo
  const cabLogin = () => `<div class="cab"><img src="../coleta/icons/logo-cor.svg" alt="Alta Performance"><div>Meus Pneus · Recapagem</div></div>`;
  function telaLogin(erro, email) {
    $app.innerHTML = `<div class="login">${cabLogin()}
      <form class="caixa" id="f-login" autocomplete="on">
        <h2>Entrar</h2><div class="sub">Pedido de coleta e acompanhamento dos seus pneus</div>
        <label for="l-email">E-mail</label><input id="l-email" type="email" inputmode="email" autocomplete="username" required value="${esc(email || "")}">
        <label for="l-senha">Senha</label><input id="l-senha" type="password" autocomplete="current-password" required>
        ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}
        <button class="btn cheio" style="margin-top:16px" type="submit">Entrar</button>
        <button type="button" class="btn sec cheio" style="margin-top:10px" data-acao="cadastro">Cadastrar minha empresa</button>
        <button type="button" class="btn sec cheio" style="margin-top:10px" data-acao="demo">Ver demonstração</button>
        <div class="sub mini" style="text-align:center;margin-top:12px">Esqueceu a senha? Fale com o seu vendedor da Alta Performance.</div>
      </form></div>`;
    document.getElementById("f-login").onsubmit = async (ev) => {
      ev.preventDefault();
      const em = document.getElementById("l-email").value.trim(), se = document.getElementById("l-senha").value;
      const b = ev.target.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Entrando…";
      try { if (!API || API.demo) API = window.API_REAL; await API.entrar(em, se); await entrar(); } catch (e) { telaLogin(erroTxt(e), em); }
    };
  }

  const FUNCOES = ["Controlador de pneus", "Supervisor / gestor de frota", "Gerente"];
  function telaCadastro(erro, d) {
    d = d || { funcao: FUNCOES[0] };
    const campo = (id, rot, tp, extra) => `<label for="c-${id}">${rot}</label><input id="c-${id}" type="${tp || "text"}" value="${esc(d[id] || "")}" ${extra || ""}>`;
    $app.innerHTML = `<div class="login">${cabLogin()}
      <form class="caixa" id="f-cad">
        <h2>Cadastro da empresa</h2><div class="sub">Depois de enviar, a Alta Performance libera o seu acesso. Cada empresa tem até 3 acessos.</div>
        ${campo("nome", "Seu nome *", "text", 'autocomplete="name" required maxlength="80"')}
        <label>Sua função *</label><div class="opc" id="c-func">${FUNCOES.map((f) => `<button type="button" class="${f === d.funcao ? "on" : ""}" data-f="${esc(f)}">${esc(f)}</button>`).join("")}</div>
        ${campo("telefone", "Telefone / WhatsApp", "tel", 'inputmode="tel" maxlength="20" autocomplete="tel"')}
        ${campo("email", "E-mail *", "email", 'autocomplete="username" required')}
//@@CONTINUA@@
