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
        ${campo("senha", "Crie uma senha (mínimo 8, com letras e números) *", "password", 'autocomplete="new-password" minlength="8" required')}
        <div class="sep"></div>
        ${campo("empresa", "Nome da empresa *", "text", 'required maxlength="120"')}
        ${campo("cnpj", "CNPJ", "text", 'inputmode="numeric" maxlength="20"')}
        ${campo("endereco", "Endereço da coleta *", "text", 'required maxlength="160"')}
        ${campo("local", "Nome do local de coleta *", "text", 'required maxlength="120" placeholder="Ex.: Garagem Centro"')}
        <div class="dupla"><div>${campo("bairro", "Bairro", "text", 'maxlength="80"')}</div><div>${campo("cidade", "Cidade *", "text", 'required maxlength="80"')}</div></div>
        <label class="check"><input type="checkbox" id="c-termo" ${d.termoOk ? "checked" : ""}><span>Li e aceito o <button type="button" class="link" style="padding:0;min-height:0" data-acao="ver-termo">termo de uso e de compartilhamento de dados</button>.</span></label>
        ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}
        <button class="btn cheio" style="margin-top:16px" type="submit">Enviar cadastro</button>
        <div style="text-align:center"><button type="button" class="link" data-acao="login">Já tenho cadastro — Entrar</button></div>
      </form></div>`;
    document.querySelectorAll("#c-func [data-f]").forEach((b) => (b.onclick = () => { document.querySelectorAll("#c-func [data-f]").forEach((x) => x.classList.toggle("on", x === b)); d.funcao = b.dataset.f; }));
    document.getElementById("f-cad").onsubmit = async (ev) => {
      ev.preventDefault();
      const v = {}; ["nome", "telefone", "email", "senha", "empresa", "cnpj", "endereco", "local", "bairro", "cidade"].forEach((k) => (v[k] = document.getElementById("c-" + k).value.trim()));
      v.funcao = d.funcao || FUNCOES[0]; v.termoOk = document.getElementById("c-termo").checked;
      if (!v.termoOk) return telaCadastro("Para continuar, aceite o termo de uso.", v);
      const { email, senha } = v;
      const meta = { tipo: "cliente", app: "pneus", nome: v.nome, funcao: v.funcao, telefone: v.telefone, empresa: v.empresa, cnpj: v.cnpj, endereco: v.endereco, local: v.local, bairro: v.bairro, cidade: v.cidade,
        termo: { versao: C.TERMO_VERSAO || "1.0", aceito_em: new Date().toISOString() } };
      const b = ev.target.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Enviando…";
      try {
        if (!API || API.demo) API = window.API_REAL;
        const r = await API.cadastrar(email, senha, meta);
        if (r.confirmar) { $app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa"><h2>Confirme seu e-mail</h2><p class="sub">Enviamos um link para ${esc(email)}. Depois de confirmar, volte e entre com sua senha.</p><button class="btn cheio" data-acao="login">Ir para Entrar</button></div></div>`; return; }
        await entrar();
      } catch (e) { delete v.senha; telaCadastro(erroTxt(e), v); }
    };
  }

  const TERMO = `<div class="termo">
    <p><b>Meus Pneus · Alta Performance Recauchutadora</b> — versão ${esc(C.TERMO_VERSAO || "1.0")}</p>
    <h3>1. Para que serve o app</h3><p>Pedir coleta de pneus para recapagem, acompanhar cada pedido e cada pneu pelo número de fogo e ver relatórios da recapagem da sua frota.</p>
    <h3>2. Quais dados ficam guardados</h3><p>Seu nome, função, e-mail e telefone; os dados da empresa e dos locais de coleta; os pedidos; e os dados dos pneus: número de fogo, marca, modelo, medida, DOT (semana e ano de fabricação), banda e histórico de recapagem.</p>
    <h3>3. Com quem são compartilhados</h3><p>Com a equipe da Alta Performance (vendedor da sua carteira, logística, motoristas, recebimento e gerência), só para atender a sua empresa: coleta, recapagem, entrega, orientação técnica e propostas comerciais. Os dados não são vendidos nem repassados a terceiros.</p>
    <h3>4. Quem vê o quê</h3><p>Cada empresa vê apenas os próprios dados. A empresa pode ter até 3 acessos (controlador, supervisor/gestor e gerente), e todos veem as mesmas informações.</p>
    <h3>5. Seus direitos (LGPD)</h3><p>Você pode pedir a qualquer momento para ver, corrigir ou apagar seus dados pessoais, ou para encerrar o acesso, falando com o seu vendedor ou com a Alta Performance. O histórico dos pedidos e dos pneus pode ser mantido pelo tempo exigido por lei e para a garantia do serviço.</p>
    <h3>6. Cuidados com o acesso</h3><p>O acesso é pessoal. Não compartilhe sua senha. Se alguém sair da empresa, avise a Alta Performance para desativar o acesso.</p></div>`;
  function verTermo() { const f = abrirModal(`<h2>Termo de uso</h2>${TERMO}<div class="acoes fixas"><button class="btn cheio" data-r>Fechar</button></div>`); f.querySelector("[data-r]").onclick = fecharModal; }
  function telaTermo() {
    $app.innerHTML = `${faixaDemo()}<div class="login">${cabLogin()}<div class="caixa"><h2>Antes de começar</h2><p class="sub">Leia e aceite o termo de uso para usar o app.</p>${TERMO}
      <div class="erro" id="t-erro" hidden></div>
      <button class="btn cheio" style="margin-top:14px" id="t-ok">Li e aceito</button>
      <div style="text-align:center"><button type="button" class="link" data-acao="sair">Sair</button></div></div></div>`;
    document.getElementById("t-ok").onclick = async (ev) => {
      const bt = ev.currentTarget; bt.disabled = true;
      try { await API.aceitarTermo(C.TERMO_VERSAO || "1.0"); await entrar(); }
      catch (e) { const x = document.getElementById("t-erro"); x.hidden = false; x.textContent = erroTxt(e); bt.disabled = false; }
    };
  }
  function telaPendente() {
    const c = st.perfil.cadastro || {};
    $app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa"><h2>Cadastro recebido</h2>
      <p class="sub">Olá, ${esc(nome1() || "tudo bem")}! A Alta Performance está conferindo o cadastro${c.empresa ? ` da <b>${esc(c.empresa)}</b>` : ""} e logo libera o seu acesso.</p>
      <button class="btn cheio" style="margin-top:14px" data-acao="verificar">${ICO.att} Já foi liberado? Verificar</button>
      <div style="text-align:center"><button type="button" class="link" data-acao="sair">Sair</button></div></div></div>`;
    if (API.ouvirPerfil) API.ouvirPerfil(() => entrar());
  }

  // ------------------------------------------------------------ telas do app
  function topo(titulo, sub, comVolta) {
    return `${faixaDemo()}<header class="topo">${comVolta ? `<button class="ico-btn" data-acao="voltar" aria-label="Voltar">${ICO.volta}</button>` : ""}
      <div class="tit">${esc(titulo)}${sub ? `<small>${esc(sub)}</small>` : ""}</div>
      ${comVolta ? `<button class="ico-btn" data-acao="atualizar" aria-label="Atualizar">${ICO.att}</button>` : `<button class="ico-btn" data-acao="sair" aria-label="Sair">${ICO.sair}</button>`}</header>`;
  }
  function render() {
    if (!st.perfil || !st.empresa) return;
    const t = st.tela;
    if (t === "onde") return telaOnde();
    if (t === "pedido") return telaPedido(st.arg);
    if (t === "pneus") return telaPneus();
    if (t === "pneu") return telaPneu(st.arg);
    if (t === "relatorios") return telaRelatorios();
    if (t === "coleta") return telaColeta(st.arg);
    return telaInicio();
  }

  function telaInicio() {
    const ps = st.pedidos, h = hoje();
    const andam = ps.filter(ativo), naRota = ps.filter((p) => p.status === "Em rota de devolução");
    const aColetar = ps.filter((p) => ["Solicitado", "Confirmado"].includes(p.status));
    const pneusAlta = andam.filter((p) => ["Coletado", "Em rota de devolução"].includes(p.status)).reduce((s, p) => s + qtdCol(p), 0);
    const ini = h.slice(0, 7) + "-01", noMes = ps.filter((p) => dia(p.devolvido_em) >= ini && p.status === "Devolvido").reduce((s, p) => s + qtdEnt(p), 0);
    const proxCol = aColetar.map((p) => p.coleta_prevista).sort()[0];
    $app.innerHTML = `${topo(st.empresa.nome, `Olá, ${nome1() || "bem-vindo"}`)}
    <main class="pag">
      ${naRota.length ? `<div class="ok-box" style="margin:0 0 12px">${ICO.caminhao.replace("<svg", '<svg style="width:20px;height:20px;vertical-align:-4px"')} <b>${plural(naRota.reduce((s, p) => s + qtdEnt(p), 0), "pneu está", "pneus estão")} a caminho</b> da sua empresa.</div>` : ""}
      <div class="grade4">
        <button class="botao4 lar" data-ir="coleta"><span class="ic">${ICO.caminhao}</span><div><b>Pedir coleta</b><small>${proxCol ? `Próxima coleta: ${fDS(proxCol)}` : "Medida, quantidade e números de fogo"}</small></div></button>
        <button class="botao4" data-ir="onde">${andam.length ? `<span class="bolha">${andam.length}</span>` : ""}<span class="ic">${ICO.pino}</span><div><b>Onde estão meus pneus</b><small>${andam.length ? `${plural(andam.length, "pedido", "pedidos")} em andamento${pneusAlta ? ` · ${pneusAlta} na Alta` : ""}` : "Nenhum pedido em andamento"}</small></div></button>
        <button class="botao4" data-ir="pneus"><span class="ic">${ICO.pneu}</span><div><b>Meus pneus</b><small>${st.pneus.length ? `${plural(st.pneus.length, "pneu", "pneus")} pelo número de fogo` : "Histórico pelo número de fogo"}</small></div></button>
        <button class="botao4" data-ir="relatorios"><span class="ic">${ICO.graf}</span><div><b>Relatórios</b><small>${noMes ? `${plural(noMes, "pneu entregue", "pneus entregues")} este mês` : "Coletados, entregues e reprovados"}</small></div></button>
      </div>
      <div class="rodape">Vendedor: <b>${esc(st.empresa.vendedor_nome || "Alta Performance")}</b><br>${esc(C.VERSAO || "")}<br>
        <button class="link" data-acao="ver-termo">Termo de uso</button></div>
    </main>`;
  }

  // ---------- Onde estão meus pneus
  function cartaoPedido(p) {
    const fg = fogosDe(p), comN = fg.filter((x) => x.fogo).length, tot = totalItens(p);
    const col = p.coletado_em ? `Coletado <b>${fDS(dia(p.coletado_em))}</b>` : `Coleta <b>${fDS(p.coleta_prevista)}</b>`;
    const ent = p.devolvido_em ? `Entregue <b>${fDS(dia(p.devolvido_em))}</b>` : p.status === "Cancelado" ? "" : `Entrega prevista <b>${fDS(p.devolucao_prevista)}</b>`;
    return `<button class="cartao toca" data-ped="${esc(p.id)}">
      <div class="linha"><span class="num">Ped. nº ${num(p.num)}</span>${tag(p)}</div>
      <div class="datas"><span>${col}</span>${ent ? `<span>${ent}</span>` : ""}</div>
      <div class="datas"><span><b>${plural(qtdCol(p) || tot, "pneu", "pneus")}</b>${p.reprovados ? ` · <span style="color:var(--vermelho)">${p.reprovados} sem recapagem</span>` : ""}</span>${fg.length ? `<span>Nº de fogo: <b>${comN} de ${fg.length}</b></span>` : ""}${p.locais && (st.empresa.locais || []).length > 1 ? `<span>${esc(p.locais.nome)}</span>` : ""}</div>
      ${passos(p)}</button>`;
  }
  function telaOnde() {
    const F = { andamento: (p) => ativo(p), entregues: (p) => p.status === "Devolvido", todos: () => true };
    const lista = st.pedidos.filter(F[st.filtro] || F.andamento);
    const n = (f) => st.pedidos.filter(F[f]).length;
    $app.innerHTML = `${topo("Onde estão meus pneus", st.empresa.nome, true)}
    <main class="pag">
      <div class="filtros">${[["andamento", "Em andamento"], ["entregues", "Entregues"], ["todos", "Todos"]].map(([f, r]) => `<button class="${st.filtro === f ? "on" : ""}" data-filtro="${f}">${r} (${n(f)})</button>`).join("")}</div>
      ${lista.length ? lista.map(cartaoPedido).join("") : `<div class="vazio">${ICO.pneu}<div>${st.filtro === "andamento" ? "Nenhum pedido em andamento." : "Nenhum pedido aqui."}</div><button class="btn" style="margin-top:14px" data-ir="coleta">${ICO.mais} Pedir coleta</button></div>`}
    </main>`;
  }
  function telaPedido(id) {
    const p = st.pedidos.find((x) => x.id === id);
    if (!p) { st.tela = "onde"; return telaOnde(); }
    const fg = fogosDe(p), ed = podeAlterar(p);
    const its = (p.itens || []).map((i) => `<tr><td>${i.qtd}×</td><td>${esc(i.medida)}</td><td>${esc(i.banda === "Definir pela Alta Performance" ? "Banda a definir" : i.banda)}</td></tr>`).join("");
    const linha = (rot, v) => (v ? `<div class="linha" style="padding:6px 0;border-top:1px solid var(--borda)"><span class="sub">${rot}</span><b style="text-align:right">${v}</b></div>` : "");
    $app.innerHTML = `${topo(`Pedido nº ${num(p.num)}`, etapa(p), true)}
    <main class="pag">
      <div class="cartao"><div class="linha"><span class="num">Ped. nº ${num(p.num)}</span>${tag(p)}</div>${passos(p)}
        <div style="margin-top:10px">
        ${linha("Local", esc((p.locais || {}).nome || ""))}
        ${linha("Pedido feito", fDA(dia(p.criado_em)))}
        ${linha(p.coletado_em ? "Coletado" : "Coleta prevista", fDS(p.coletado_em ? dia(p.coletado_em) : p.coleta_prevista))}
        ${p.qtd_coletada != null ? linha("Pneus coletados", fmt(p.qtd_coletada)) : ""}
        ${p.qtd_recebida != null ? linha("Conferidos na Alta", fmt(p.qtd_recebida)) : ""}
        ${p.reprovados ? linha("Sem condição de recapar", `<span style="color:var(--vermelho)">${fmt(p.reprovados)}</span>`) : ""}
        ${p.status === "Cancelado" ? "" : linha(p.devolvido_em ? "Entregue" : "Entrega prevista", fDS(p.devolvido_em ? dia(p.devolvido_em) : p.devolucao_prevista))}
        </div></div>
      <div class="h3">Pneus do pedido</div>
      <div class="cartao"><table class="itens">${its}</table><div class="total"><span>Total</span><span>${plural(totalItens(p), "pneu", "pneus")}</span></div></div>
      <div class="h3">Números de fogo ${fg.length ? `· ${fg.filter((x) => x.fogo).length} de ${fg.length}` : ""}</div>
      <div class="cartao">${fg.length ? `<div class="lista" style="box-shadow:none;margin:0">${fg.map((r) => `<div class="pn" style="padding:8px 4px;min-height:52px"><span class="fg" style="${r.fogo ? "" : "color:var(--cinza);font-size:18px"}">${r.fogo ? esc(r.fogo) : "sem nº"}</span><div class="meio"><small>${esc(desc(r) || "Sem marca e medida")}</small>${r.reprovado ? '<span class="tag t-rep" style="margin-top:2px">Sem recapagem</span>' : ""}</div></div>`).join("")}</div>`
        : `<p class="sub" style="margin:0">${podeFogo(p) ? "Ainda sem números de fogo. Se os pneus já estão separados, você pode lançar agora. Se não, o motorista da Alta anota na coleta." : "Os números de fogo deste pedido não foram registrados."}</p>`}
        ${podeFogo(p) ? `<button class="btn sec cheio" style="margin-top:10px" data-acao="lancar-fogos" data-id="${esc(p.id)}">${fg.length ? "Alterar números de fogo" : "Lançar números de fogo"}</button>` : ""}</div>
      ${ed ? `<div class="acoes"><button class="btn sec" data-acao="alterar" data-id="${esc(p.id)}">Alterar pedido</button><button class="btn perigo" data-acao="cancelar" data-id="${esc(p.id)}">Cancelar pedido</button></div>
        <p class="sub mini" style="text-align:center">Dá para alterar ou cancelar até ${esc(fTS(R.limiteAlteracao(p, st.cfg, st.feriados)))}.</p>` : ""}
    </main>`;
  }
  const fTS = (t) => (t.slice(11, 16) === "00:00" ? `o fim de ${fDS(R.addDias(t.slice(0, 10), -1))}` : `${fDS(t.slice(0, 10))} às ${t.slice(11, 16)}`);

  // ---------- Pedir coleta (e alterar)
  function linhasPneu(f) {
    const meds = st.medidas;
    return `<div class="cab-itens"><span>Qtd</span><span>Medida</span><span>Banda</span><span></span></div>
      ${f.itens.map((i, k) => `<div class="item-ed" data-k="${k}">
        <input type="number" inputmode="numeric" min="1" max="999" data-c="qtd" value="${esc(i.qtd)}" placeholder="0" aria-label="Quantidade">
        <select data-c="medida" aria-label="Medida"><option value="">Medida</option>${(i.medida && !meds.includes(i.medida) ? [i.medida] : []).concat(meds).map((m) => `<option ${m === i.medida ? "selected" : ""}>${esc(m)}</option>`).join("")}</select>
        <select data-c="banda" aria-label="Banda">${TIPOS.map((b) => `<option value="${b}" ${b === i.banda ? "selected" : ""}>${b === "Definir pela Alta Performance" ? "Alta define" : b}</option>`).join("")}</select>
        <button type="button" class="rm" data-rm="${k}" aria-label="Tirar linha">×</button></div>`).join("")}
      <p class="sub mini" style="margin:0 2px 8px">Não sabe a banda? Escolha <b>Alta define</b>. Não achou a medida? Fale com o seu vendedor.</p>`;
  }
  function telaColeta(id) {
    const p = id ? st.pedidos.find((x) => x.id === id) : null;
    if (id && (!p || !podeAlterar(p))) { toast("Este pedido não pode mais ser alterado."); st.tela = "onde"; return telaOnde(); }
    const locais = st.empresa.locais || [];
    let datas = R.datasDisponiveis(st.cfg, st.feriados, 10);
    if (p && !datas.includes(p.coleta_prevista)) datas = [p.coleta_prevista].concat(datas);
    const f = st._form && st._form.id === (p ? p.id : null) ? st._form : (st._form = { id: p ? p.id : null, local: p ? p.local_id : (locais[0] || {}).id, data: p ? p.coleta_prevista : datas[0],
      itens: p ? p.itens.map((i) => ({ qtd: i.qtd, medida: i.medida, banda: i.banda })) : [{ qtd: "", medida: st.medidas[0] || "", banda: "Tração" }], L: p ? fogosDe(p) : [], vozAberta: !!(p && fogosDe(p).length) });
    const total = () => f.itens.reduce((s, i) => s + (+i.qtd || 0), 0);
    $app.innerHTML = `${topo(p ? `Alterar pedido nº ${num(p.num)}` : "Pedir coleta", st.empresa.nome, true)}
    <main class="pag">
      <div class="cartao">
        ${locais.length > 1 ? `<label for="p-local" style="margin-top:0">Local de coleta</label><select id="p-local">${locais.map((l) => `<option value="${l.id}" ${l.id === f.local ? "selected" : ""}>${esc(l.nome)}${l.cidade ? " · " + esc(l.cidade) : ""}</option>`).join("")}</select>`
          : `<div class="sub">Local: <b>${esc((locais[0] || {}).nome || "—")}</b></div>`}
        <label>Dia da coleta</label>
        <div class="chips">${datas.map((d) => `<button type="button" class="chip ${d === f.data ? "on" : ""}" data-data="${d}"><small>${SEM[R.diaSemana(d)]}</small><b>${d.slice(8, 10)}</b><small>${MES[+d.slice(5, 7) - 1]}</small></button>`).join("")}</div>
        <div class="sub mini">Entrega prevista: <b>${fDS(R.maisUteis(f.data, st.cfg.dias_devolucao, st.feriados))}</b></div>
        <label>Pneus</label>
        <div id="p-itens">${linhasPneu(f)}</div>
        <button type="button" class="btn sec cheio" id="p-add">${ICO.mais} Outra medida ou banda</button>
        <div id="p-total"></div>
      </div>
      <div class="cartao">
        <div class="linha"><div><b style="font:700 21px var(--fn);color:var(--azul)">Números de fogo e DOT</b><div class="sub mini">Opcional. Se não lançar, o motorista anota na coleta.</div></div></div>
        ${f.vozAberta ? `<div id="v-voz"></div>` : `<button class="btn sec cheio" style="margin-top:10px" id="p-voz">Lançar agora (falando ou digitando)</button>`}
      </div>
      <div id="p-erro"></div>
      <div class="acoes"><button class="btn sec" data-acao="voltar">Voltar</button><button class="btn" id="p-salvar">${ICO.ok} ${p ? "Salvar alterações" : "Enviar pedido"}</button></div>
    </main>`;
    const ler = () => {
      document.querySelectorAll(".item-ed").forEach((row) => { const it = f.itens[+row.dataset.k]; row.querySelectorAll("[data-c]").forEach((el) => (it[el.dataset.c] = el.value)); });
      const sl = document.getElementById("p-local"); if (sl) f.local = sl.value;
    };
    const pintaTotal = () => {
      const t = total();
      document.getElementById("p-total").innerHTML = `<div class="total"><span>Total</span><span>${plural(t, "pneu", "pneus")}</span></div>
        ${t > 0 && t < st.cfg.min_pneus ? `<div class="aviso">Abaixo de ${st.cfg.min_pneus} pneus o pedido fica <b>pendente</b> até a Alta confirmar.</div>` : ""}`;
      if (pintaVoz) pintaVoz();
    };
    let pintaVoz = null;
    const redesenha = () => { ler(); telaColeta(id); };
    document.querySelectorAll("[data-data]").forEach((b) => (b.onclick = () => { ler(); f.data = b.dataset.data; telaColeta(id); }));
    document.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { ler(); f.itens.splice(+b.dataset.rm, 1); if (!f.itens.length) f.itens.push({ qtd: "", medida: "", banda: "Tração" }); redesenha(); }));
    document.querySelectorAll('[data-c="qtd"]').forEach((el) => (el.oninput = () => { ler(); pintaTotal(); }));
    document.querySelectorAll('[data-c="medida"],[data-c="banda"]').forEach((el) => (el.onchange = ler));
    document.getElementById("p-add").onclick = () => { ler(); const u = f.itens[f.itens.length - 1]; f.itens.push({ qtd: "", medida: u ? u.medida : "", banda: u ? u.banda : "Tração" }); redesenha(); };
    const bv = document.getElementById("p-voz"); if (bv) bv.onclick = () => { ler(); f.vozAberta = true; telaColeta(id); setTimeout(() => { const t = document.getElementById("vzT"); if (t) t.focus(); }, 50); };
    if (f.vozAberta) pintaVoz = caixaVoz(document.getElementById("v-voz"), f.L, { alvo: total, meds: () => f.itens.map((i) => i.medida).filter(Boolean).concat(st.medidas), banda: (me) => (f.itens.find((i) => i.medida === me) || {}).banda || "" });
    pintaTotal();
    document.getElementById("p-salvar").onclick = async (ev) => {
      const b = ev.currentTarget; ler();
      const erro = (m) => { document.getElementById("p-erro").innerHTML = `<div class="erro">${esc(m)}</div>`; document.getElementById("p-erro").scrollIntoView({ block: "center" }); };
      const itens = f.itens.filter((i) => i.medida || +i.qtd).map((i) => ({ medida: i.medida, banda: i.banda, qtd: parseInt(i.qtd, 10) }));
      if (!itens.length) return erro("Informe ao menos uma medida com quantidade.");
      if (itens.some((i) => !i.medida)) return erro("Escolha a medida de todas as linhas.");
      if (itens.some((i) => !(i.qtd >= 1))) return erro("Preencha a quantidade de todas as linhas.");
      if (!f.local) return erro("Sua empresa ainda não tem local de coleta. Fale com o seu vendedor.");
      const v = validaLista(f.L); if (v) return erro(v);
      const t = total(), n = f.L.length;
      if (n && n !== t && !(await confirmar("Quantidade diferente", `O pedido tem ${t} pneus e você lançou ${n} números de fogo. Enviar assim mesmo?`, "Enviar"))) return;
      b.disabled = true; b.textContent = "Enviando…";
      try {
        const pid = await API.salvarPedido(f.id, f.local, f.data, itens);
        const tinha = p ? fogosDe(p).length : 0;
        if (n || tinha) {
          try { await API.registrarFogos(pid || f.id, envia(f.L)); }
          catch (e) { st._form = null; await recarregar(); return toast("Pedido salvo, mas os números de fogo não: " + erroTxt(e), true); }
        }
        st._form = null; toast(p ? "Pedido alterado." : "Pedido enviado! A Alta Performance já recebeu.");
        await carregar(); st.filtro = "andamento"; history.replaceState({ tela: "onde" }, ""); st.tela = "onde"; render(); window.scrollTo(0, 0);
      } catch (e) { b.disabled = false; b.innerHTML = `${ICO.ok} ${p ? "Salvar alterações" : "Enviar pedido"}`; erro(erroTxt(e)); }
    };
  }
  const envia = (L) => L.map((r) => ({ fogo: up(r.fogo), marca: r.marca || "", modelo: r.modelo || "", medida: r.medida || "", banda: r.banda || "", dot: r.dot || "", sem_marcacao: !up(r.fogo) }));
  function validaLista(L) {
    const vs = L.map((r) => up(r.fogo)).filter(Boolean), rep = vs.find((v, i) => vs.indexOf(v) !== i);
    if (rep) return "Número de fogo repetido: " + rep;
    const d = L.find((r) => r.dot && !dotOk(r.dot)); if (d) return `DOT inválido no pneu ${d.fogo || "sem número"}: ${d.dot}. Use semana e ano, ex.: 2524.`;
    return "";
  }
  // Lançar/alterar só os números de fogo de um pedido
  function formFogos(id) {
    const p = st.pedidos.find((x) => x.id === id); if (!p) return;
    const L = fogosDe(p);
    const fol = abrirModal(`<h2>Números de fogo · nº ${num(p.num)}</h2><p class="sub" style="margin-top:-4px">${plural(totalItens(p), "pneu", "pneus")} no pedido</p><div id="v-voz"></div><div id="f-erro"></div>
      <div class="acoes fixas"><button class="btn sec" data-r="0">Voltar</button><button class="btn" data-r="1">${ICO.ok} Salvar</button></div>`);
    caixaVoz(document.getElementById("v-voz"), L, { alvo: () => totalItens(p), meds: () => (p.itens || []).map((i) => i.medida).concat(st.medidas), banda: (me) => ((p.itens || []).find((i) => i.medida === me) || {}).banda || "" });
    fol.querySelector('[data-r="0"]').onclick = fecharModal;
    fol.querySelector('[data-r="1"]').onclick = async (ev) => {
      const bt = ev.currentTarget; const v = validaLista(L); if (v) { document.getElementById("f-erro").innerHTML = `<div class="erro">${esc(v)}</div>`; return; }
      bt.disabled = true;
      try { await API.registrarFogos(p.id, envia(L)); fecharModal(); toast("Números de fogo salvos."); await recarregar(); }
      catch (e) { bt.disabled = false; document.getElementById("f-erro").innerHTML = `<div class="erro">${esc(erroTxt(e))}</div>`; }
    };
  }

  // ---------- Caixa de voz: o cliente fala pelo 🎤 do teclado ("Bridgestone R268 295, DOT 2524, fogo 11, 25 e 32")
  function caixaVoz(el, L, o) {
    const ul = L[L.length - 1]; let ult = ul ? { marca: ul.marca, modelo: ul.modelo, medida: ul.medida } : {}, ed = -1;
    el.innerHTML = `<div class="voz">
      <div class="voz-cont" id="vzC"></div>
      <textarea id="vzT" rows="2" placeholder="Toque aqui, use o 🎤 do teclado e fale. Ex.: Bridgestone R268 295, DOT 2524, fogo 11, 25 e 32" autocapitalize="sentences" enterkeyhint="done" aria-label="Fale ou digite marca, modelo, medida, DOT e números de fogo"></textarea>
      <div class="duas"><button type="button" class="btn" id="vzAdd">${ICO.mais} Adicionar</button><button type="button" class="btn sec" id="vzSem">+ Sem número</button></div>
      <div class="voz-msg" id="vzM" aria-live="polite"></div>
      <div id="vzL"></div></div>
      <datalist id="vzMar">${V.marcas.map((m) => `<option value="${esc(m)}">`).join("")}</datalist><datalist id="vzMed">${[...new Set(o.meds())].map((m) => `<option value="${esc(m)}">`).join("")}</datalist>`;
    const $ = (i) => el.querySelector("#" + i);
    const msg = (t, ruim) => { const m = $("vzM"); m.textContent = t || ""; m.className = "voz-msg" + (ruim ? " ruim" : ""); };
    const pinta = () => {
      const a = o.alvo ? o.alvo() : 0, n = L.length;
      $("vzC").innerHTML = `<b class="${a && n === a ? "ok" : a && n > a ? "mais" : ""}">${n}</b><span>${a ? `de ${a} pneus do pedido` : n === 1 ? "pneu lançado" : "pneus lançados"}</span>`;
      $("vzL").innerHTML = n ? L.map((r, i) => i === ed
        ? `<div class="vl"><span class="n">${i + 1}</span><div class="m"><input class="fgi" data-f="${i}" value="${esc(r.fogo)}" placeholder="sem nº" maxlength="20" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Número de fogo">
            <div class="g3"><input data-k="marca" list="vzMar" value="${esc(r.marca)}" placeholder="Marca" aria-label="Marca"><input data-k="modelo" value="${esc(r.modelo)}" placeholder="Modelo" aria-label="Modelo">
            <input data-k="medida" list="vzMed" value="${esc(r.medida)}" placeholder="Medida" aria-label="Medida"><input data-k="dot" value="${esc(r.dot === "ILEGIVEL" ? "Ilegível" : r.dot)}" placeholder="DOT ex. 2524" maxlength="8" aria-label="DOT: semana e ano de fabricação"></div>
            <button type="button" class="btn cheio" style="margin-top:6px;min-height:44px" data-okk>Pronto</button></div><button type="button" class="x" data-x="${i}" aria-label="Tirar pneu ${i + 1}">✕</button></div>`
        : `<div class="vl"><span class="n">${i + 1}</span><div class="m"><input class="fgi" data-f="${i}" value="${esc(r.fogo)}" placeholder="sem nº" maxlength="20" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Número de fogo do pneu ${i + 1}"><button type="button" class="d" data-e="${i}">${esc(desc(r) || "Marca, modelo, medida e DOT")}${r.dot ? "" : " · sem DOT"} ✎</button></div><button type="button" class="x" data-x="${i}" aria-label="Tirar pneu ${i + 1}">✕</button></div>`).reverse().join("")
        : `<p class="sub mini" style="text-align:center;margin:8px 0 0">Nenhum pneu lançado ainda.</p>`;
      const B = $("vzL");
      B.querySelectorAll("[data-f]").forEach((e) => (e.oninput = () => { const v = up(e.value); if (e.value !== v) e.value = v; L[+e.dataset.f].fogo = v; }));
      B.querySelectorAll("[data-k]").forEach((e) => (e.oninput = () => { const r = L[ed]; const k = e.dataset.k; r[k] = k === "dot" ? dotN(e.value) : e.value.trim(); if (k === "medida") r.banda = o.banda ? o.banda(r.medida) : ""; }));
      B.querySelectorAll("[data-e]").forEach((e) => (e.onclick = () => { ed = +e.dataset.e; pinta(); }));
      B.querySelectorAll("[data-okk]").forEach((e) => (e.onclick = () => { const r = L[ed]; if (r) { if (r.dot && !dotOk(r.dot)) return msg(`DOT ${r.dot}: use semana e ano, ex.: 2524`, true); ult = { marca: r.marca, modelo: r.modelo, medida: r.medida }; } ed = -1; msg(""); pinta(); }));
      B.querySelectorAll("[data-x]").forEach((e) => (e.onclick = () => { const r = L.splice(+e.dataset.x, 1)[0]; ed = -1; msg(`Tirado: ${r.fogo || "pneu sem número"}`); pinta(); }));
    };
    const add = () => {
      const t = $("vzT").value.trim();
      if (!t) { $("vzT").focus(); return msg("Toque no 🎤 do teclado e fale a marca, a medida, o DOT e os números de fogo."); }
      const r = V.lerFrase(t, ult, [...new Set(o.meds())]);
      const ja = new Set(L.map((x) => up(x.fogo)).filter(Boolean)), rep = [], nov = [];
      r.pneus.forEach((x) => { if (x.fogo && ja.has(x.fogo)) return rep.push(x.fogo); if (x.fogo) ja.add(x.fogo); nov.push(Object.assign({}, x, { banda: o.banda ? o.banda(x.medida) : "", reprovado: false })); });
      if (L.length + nov.length > 300) return msg("Máximo de 300 pneus por pedido.", true);
      L.push(...nov); if (nov.length) ult = r.ult; $("vzT").value = ""; ed = -1;
      msg(nov.length ? `✓ ${nov.length === 1 ? "1 pneu" : nov.length + " pneus"}: ${nov.map((x) => x.fogo || "sem nº").join(", ")}${desc(nov[0]) ? " · " + desc(nov[0]) : " · sem marca e medida (toque em ✎)"}${nov[0].dot ? "" : " · sem DOT"}${rep.length ? " · já estava na lista: " + rep.join(", ") : ""}${r.aviso ? " · " + r.aviso : ""}`
        : rep.length ? "Já estava na lista: " + rep.join(", ") : r.aviso, !nov.length);
      pinta();
    };
    $("vzAdd").onclick = add;
    $("vzT").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); add(); } };
    $("vzSem").onclick = () => { if (L.length >= 300) return; L.push({ fogo: "", marca: ult.marca || "", modelo: ult.modelo || "", medida: ult.medida || "", dot: "", banda: o.banda ? o.banda(ult.medida) : "", reprovado: false }); ed = -1; msg("✓ Pneu sem número lançado"); pinta(); };
    pinta(); return pinta;
  }

  // ---------- Meus pneus
  function telaPneus() {
    const F = { todos: () => true, alta: naAlta, frota: (pn) => !naAlta(pn) && (ultPneu(pn) || {}).reprovado !== true, sem: (pn) => histPneu(pn).some((x) => x.reprovado) };
    const q = up(st.busca);
    const base = st.pneus.filter(F[st.fPn] || F.todos);
    const lista = base.filter((pn) => !q || up(pn.fogo).includes(q) || up(pn.medida).includes(q) || up(pn.marca).includes(q) || up(pn.modelo).includes(q));
    const recs = st.pneus.reduce((s, pn) => s + recapsPneu(pn), 0);
    const ids = st.pneus.map((pn) => V.idade(pn.dot)).filter((x) => x != null), med = ids.length ? ids.reduce((a, b) => a + b, 0) / ids.length : null;
    const n = (f) => st.pneus.filter(F[f]).length;
    $app.innerHTML = `${topo("Meus pneus", `${plural(st.pneus.length, "pneu", "pneus")} · ${plural(recs, "recapagem", "recapagens")}${med != null ? ` · idade média ${med.toFixed(1).replace(".", ",")} anos` : ""}`, true)}
    <main class="pag">
      ${st.pneus.length ? `<div class="busca">${ICO.lupa}<input id="b-pn" type="search" placeholder="Número de fogo, marca ou medida" value="${esc(st.busca)}" autocapitalize="characters" autocomplete="off" aria-label="Buscar pneu"></div>
      <div class="filtros">${[["todos", "Todos"], ["alta", "Na Alta"], ["frota", "Na frota"], ["sem", "Sem recapagem"]].map(([f, r]) => `<button class="${st.fPn === f ? "on" : ""}" data-fpn="${f}">${r} (${n(f)})</button>`).join("")}</div>
      <div id="l-pn">${listaPneus(lista)}</div>`
      : `<div class="vazio">${ICO.pneu}<div>Nenhum pneu registrado ainda.<br>Os pneus aparecem aqui quando o número de fogo é lançado no pedido de coleta — por você ou pelo motorista da Alta.</div></div>`}
    </main>`;
    const b = document.getElementById("b-pn");
    if (b) b.oninput = () => { st.busca = b.value; const q2 = up(st.busca); document.getElementById("l-pn").innerHTML = listaPneus(base.filter((pn) => !q2 || up(pn.fogo).includes(q2) || up(pn.medida).includes(q2) || up(pn.marca).includes(q2) || up(pn.modelo).includes(q2))); };
  }
  function listaPneus(ls) {
    if (!ls.length) return `<div class="vazio">${ICO.lupa}<div>Nenhum pneu encontrado.</div></div>`;
    const mx = 150;
    return `<div class="lista">${ls.slice(0, mx).map((pn) => { const u = ultPneu(pn), v = recapsPneu(pn);
      return `<button class="pn" data-pn="${esc(pn.id)}"><span class="fg">${esc(pn.fogo)}</span><div class="meio"><b style="font-weight:600;font-size:15px">${esc(u ? sitPneu(u) : "—")}</b><small>${esc(desc(pn) || "Sem marca e medida")}</small></div><div class="vid">${v}<small>${v === 1 ? "recap." : "recaps."}</small></div></button>`; }).join("")}</div>
      ${ls.length > mx ? `<p class="sub mini" style="text-align:center">Mostrando ${mx} de ${ls.length}. Busque pelo número.</p>` : ""}`;
  }
  function telaPneu(id) {
    const pn = st.pneus.find((x) => x.id === id);
    if (!pn) { st.tela = "pneus"; return telaPneus(); }
    const H = histPneu(pn), u = H[0], idd = idadeTxt(pn.dot);
    const info = (r, v) => `<div class="kpi" style="padding:10px 12px"><span>${r}</span><div style="font:700 22px var(--fn);color:var(--azul)">${v || "—"}</div></div>`;
    $app.innerHTML = `${topo(`Pneu ${pn.fogo}`, u ? sitPneu(u) : "", true)}
    <main class="pag">
      <div class="kpis">
        ${info("Marca", esc(pn.marca))}${info("Modelo", esc(pn.modelo))}
        ${info("Medida", esc(pn.medida))}${info("DOT (fabricação)", pn.dot ? esc(pn.dot === "ILEGIVEL" ? "Ilegível" : pn.dot.length === 4 ? `${pn.dot.slice(0, 2)}/${pn.dot.slice(2)}` : pn.dot) + (idd ? `<div class="sub mini" style="font:400 13px Roboto,sans-serif">${idd}</div>` : "") : "—")}
        ${info("Recapagens na Alta", fmt(recapsPneu(pn)))}${info("Situação", esc(u ? sitPneu(u) : "—"))}
      </div>
      <div class="h3">Histórico</div>
      <div class="cartao">${H.length ? `<div class="hist">${H.map((x) => `<div class="${x.reprovado ? "rp" : ""}"><b>Pedido nº ${num(x.pedidos.num)} · ${esc(sitPneu(x))}</b><div class="sub mini">${esc([x.banda ? "Banda " + x.banda : "", x.pedidos.coletado_em ? "coletado " + fDA(dia(x.pedidos.coletado_em)) : "coleta prevista " + fDA(x.pedidos.coleta_prevista), x.pedidos.devolvido_em ? "entregue " + fDA(dia(x.pedidos.devolvido_em)) : ""].filter(Boolean).join(" · "))}</div>
        ${x.pedidos.id ? `<button class="link" style="padding:4px 0;min-height:32px" data-ped="${esc(x.pedidos.id)}">Ver pedido</button>` : ""}</div>`).join("")}</div>` : `<p class="sub" style="margin:0">Sem pedidos.</p>`}</div>
    </main>`;
  }

  // ---------- Relatórios
  function periodo() {
    const h = hoje(), y = +h.slice(0, 4), m = +h.slice(5, 7);
    const ini = (yy, mm) => `${yy}-${String(mm).padStart(2, "0")}-01`;
    const ant = m === 1 ? [y - 1, 12] : [y, m - 1];
    if (st.per === "passado") { const fim = R.addDias(ini(y, m), -1); return { ini: ini(ant[0], ant[1]), fim, rot: `${MES[ant[1] - 1]}/${ant[0]}` }; }
    if (st.per === "3m") { const d = new Date(Date.UTC(y, m - 3, 1)); return { ini: d.toISOString().slice(0, 10), fim: h, rot: "últimos 3 meses" }; }
    if (st.per === "ano") return { ini: `${y}-01-01`, fim: h, rot: String(y) };
    return { ini: ini(y, m), fim: h, rot: `${MES[m - 1]}/${y}` };
  }
  function metricas(per) {
    const den = (d) => d && d >= per.ini && d <= per.fim;
    const col = st.pedidos.filter((p) => den(dia(p.coletado_em)) && p.status !== "Cancelado");
    const ent = st.pedidos.filter((p) => p.status === "Devolvido" && den(dia(p.devolvido_em)));
    const feitos = st.pedidos.filter((p) => den(dia(p.criado_em)));
    const nCol = col.reduce((s, p) => s + qtdCol(p), 0), nEnt = ent.reduce((s, p) => s + qtdEnt(p), 0), nRep = ent.reduce((s, p) => s + (+p.reprovados || 0), 0);
    const uteis = (a, b) => { let n = 0, d = a; while (d < b) { d = R.addDias(d, 1); if (R.ehUtil(d, st.feriados)) n++; } return n; };
    const prazos = ent.filter((p) => p.coletado_em).map((p) => uteis(dia(p.coletado_em), dia(p.devolvido_em)));
    const porMed = {}; col.forEach((p) => (p.itens || []).forEach((i) => (porMed[i.medida] = (porMed[i.medida] || 0) + (+i.qtd || 0))));
    const lancados = col.flatMap(fogosDe), porMar = {}; lancados.forEach((r) => { const k = r.marca || "Sem marca"; porMar[k] = (porMar[k] || 0) + 1; });
    const faixas = { "Até 3 anos": 0, "3 a 5 anos": 0, "Mais de 5 anos": 0, "Sem DOT": 0 };
    lancados.forEach((r) => { const x = V.idade(r.dot); if (x == null) faixas["Sem DOT"]++; else if (x < 3) faixas["Até 3 anos"]++; else if (x <= 5) faixas["3 a 5 anos"]++; else faixas["Mais de 5 anos"]++; });
    return { col, ent, feitos, nCol, nEnt, nRep, apr: nEnt ? Math.round(((nEnt - nRep) / nEnt) * 1000) / 10 : null, prazo: prazos.length ? prazos.reduce((a, b) => a + b, 0) / prazos.length : null, porMed, porMar, faixas, nLanc: lancados.length };
  }
  function barras(obj) {
    const ls = Object.entries(obj).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); if (!ls.length) return `<p class="sub" style="margin:0">Sem dados no período.</p>`;
    const mx = Math.max(...ls.map((x) => x[1]));
    return `<div class="barras">${ls.map(([k, v]) => `<div><span>${esc(k)}</span><i style="width:${Math.max(4, (v / mx) * 100)}%"></i><em>${fmt(v)}</em></div>`).join("")}</div>`;
  }
  function telaRelatorios() {
    const per = periodo(), m = metricas(per), pct = (v) => (v == null ? "—" : String(v).replace(".", ",") + "%");
    $app.innerHTML = `${topo("Relatórios", `${st.empresa.nome} · ${per.rot}`, true)}
    <main class="pag">
      <div class="filtros">${[["mes", "Este mês"], ["passado", "Mês passado"], ["3m", "3 meses"], ["ano", "Este ano"]].map(([f, r]) => `<button class="${st.per === f ? "on" : ""}" data-per="${f}">${r}</button>`).join("")}</div>
      <div class="kpis">
        <div class="kpi"><b>${fmt(m.nCol)}</b><span>pneus coletados</span></div>
        <div class="kpi verde"><b>${fmt(m.nEnt)}</b><span>pneus entregues</span></div>
        <div class="kpi verm"><b>${fmt(m.nRep)}</b><span>sem condição de recapar</span></div>
        <div class="kpi"><b>${pct(m.apr)}</b><span>aproveitamento das carcaças</span></div>
        <div class="kpi"><b>${fmt(m.feitos.length)}</b><span>pedidos feitos</span></div>
        <div class="kpi"><b>${m.prazo == null ? "—" : m.prazo.toFixed(1).replace(".", ",")}</b><span>dias úteis da coleta à entrega</span></div>
      </div>
      <div class="h3">Coletados por medida</div><div class="cartao">${barras(m.porMed)}</div>
      <div class="h3">Coletados por marca</div><div class="cartao">${m.nLanc ? barras(m.porMar) : `<p class="sub" style="margin:0">A marca aparece quando o número de fogo é lançado.</p>`}</div>
      <div class="h3">Idade dos pneus coletados (DOT)</div><div class="cartao">${m.nLanc ? barras(m.faixas) : `<p class="sub" style="margin:0">A idade aparece quando o DOT é lançado.</p>`}</div>
      <div class="cartao" style="background:var(--azul-claro);box-shadow:none"><b style="color:var(--azul)">Em breve:</b> custo por km (CPK), km rodado e relatório por placa, para quem quiser controlar a frota.</div>
      <div class="acoes"><button class="btn sec" data-acao="imprimir">${ICO.imp} Imprimir / PDF</button><button class="btn sec" data-acao="zap">${ICO.zap} Enviar resumo</button></div>
    </main>`;
    st._resumo = `*Recapagem · ${st.empresa.nome}* (${per.rot})\nPneus coletados: ${fmt(m.nCol)}\nPneus entregues: ${fmt(m.nEnt)}\nSem condição de recapar: ${fmt(m.nRep)}\nAproveitamento das carcaças: ${pct(m.apr)}\nPedidos feitos: ${fmt(m.feitos.length)}\n— Meus Pneus · Alta Performance`;
  }

  // ------------------------------------------------------------ cliques
  document.addEventListener("click", async (ev) => {
    const el = ev.target.closest("[data-acao],[data-ir],[data-ped],[data-pn],[data-filtro],[data-fpn],[data-per]"); if (!el) return;
    const d = el.dataset;
    if (d.ir) { st._form = null; return ir(d.ir); }
    if (d.ped) return ir("pedido", d.ped);
    if (d.pn) return ir("pneu", d.pn);
    if (d.filtro) { st.filtro = d.filtro; return render(); }
    if (d.fpn) { st.fPn = d.fpn; return render(); }
    if (d.per) { st.per = d.per; return render(); }
    switch (d.acao) {
      case "voltar": st._form = st.tela === "coleta" ? null : st._form; return voltar();
      case "atualizar": el.disabled = true; await recarregar(); toast("Atualizado."); return;
      case "cadastro": return telaCadastro();
      case "login": return telaLogin();
      case "ver-termo": return verTermo();
      case "demo": API = window.criarDemo(); await API.entrar(); return entrar();
      case "sair-demo": st.perfil = null; st.empresa = null; st.canal = false; API = window.API_REAL; return telaLogin();
      case "sair":
        if (!API.demo && !(await confirmar("Sair do app?", "Para entrar de novo, use seu e-mail e senha.", "Sair"))) return;
        try { await API.sair(); } catch (e) {} st.perfil = null; st.empresa = null; st.canal = false; if (API.demo) API = window.API_REAL; return telaLogin();
      case "verificar": return entrar();
      case "lancar-fogos": return formFogos(d.id);
      case "alterar": st._form = null; return ir("coleta", d.id);
      case "cancelar": {
        const p = st.pedidos.find((x) => x.id === d.id); if (!p) return;
        if (!(await confirmar(`Cancelar o pedido nº ${num(p.num)}?`, "A coleta deste pedido não será feita.", "Cancelar pedido"))) return;
        try { await API.cancelarPedido(p.id); toast("Pedido cancelado."); await carregar(); voltar(); } catch (e) { toast(erroTxt(e), true); }
        return;
      }
      case "imprimir": return window.print();
      case "zap": return window.open("https://wa.me/?text=" + encodeURIComponent(st._resumo || ""), "_blank");
    }
  });

  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  iniciar();
})();
