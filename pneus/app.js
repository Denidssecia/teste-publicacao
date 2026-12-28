// Meus Pneus · Alta Performance — app do cliente (controlador de pneus)
// Pedir coleta (com números de fogo e DOT por voz), onde estão os pneus, meus pneus e relatórios.
(function () {
  "use strict";
  const R = window.Regras, V = window.Voz, C = window.APP_CONFIG || {};
  const Guia = window.Guia || new Proxy({}, { get: () => () => "" }); // sem o guia (falha ao baixar), o app funciona do mesmo jeito
  const $app = document.getElementById("app"), $modal = document.getElementById("modal");
  const TIPOS = ["Tração", "Direcional", "Mista", "Arrasto", "Definir pela Alta Performance"];
  const ETAPAS = ["Solicitado", "Confirmado", "Coletado", "Em recapagem", "Em rota de entrega", "Entregue"];
  const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  let API = window.API_REAL;
  const st = { perfil: null, cfg: { corte: 17, antecedencia: 1, dias_devolucao: 2, min_pneus: 2 }, feriados: [], empresa: null, medidas: [], pedidos: [], pneus: [],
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

  // tipos de veículo da frota rápida (pneus sem contar o estepe)
  const VEIC = [["urbano", "Ônibus urbano", 6], ["rodoviario", "Ônibus rodoviário", 8], ["micro", "Micro-ônibus / VUC", 6], ["toco", "Caminhão toco", 6],
    ["truck", "Caminhão truck", 10], ["bitruck", "Caminhão bitruck", 12], ["cavalo", "Cavalo mecânico", 10], ["carreta", "Carreta 3 eixos", 12]];
  const VEIC_N = Object.fromEntries(VEIC.map((v) => [v[0], v]));
  const frotaTot = (fr) => (fr || []).reduce((a, x) => { const v = VEIC_N[x.tipo]; a.carros += +x.qtd || 0; a.pneus += (+x.qtd || 0) * (v ? v[2] : 0); return a; }, { carros: 0, pneus: 0 });
  const meuLocal = () => (st.perfil && st.perfil.local_id) || null;
  const ehDirecao = () => !meuLocal();
  const locaisDe = () => (st.empresa.locais || []).filter((l) => ehDirecao() || l.id === meuLocal());
  const nomeLocal = (id) => ((st.empresa.locais || []).find((l) => l.id === id) || {}).nome || "";
  const endTxt = (o) => [o.endereco, o.bairro, o.cidade].filter(Boolean).join(", ");
  // telefone para o WhatsApp: aceita "021 …", "+55 …" e dois números no mesmo campo (usa o 1º). Sem DDD devolve "" e o WhatsApp abre para escolher o contato.
  const zapNum = (t) => {
    for (const p of String(t || "").split(/[\/;,|]|\s(?:e|ou)\s/i)) {
      let d = p.replace(/\D/g, ""); const z = d[0] === "0"; d = d.replace(/^0+/, ""); if (z && d.length > 11) d = d.slice(2); // tira a operadora de "015 21 …"
      if (d.length >= 12 && d.startsWith("55")) d = d.slice(2).replace(/^0+/, "");
      if (d.length > 11) d = d.slice(0, d[2] === "9" ? 11 : 10);
      if (d.length === 10 || d.length === 11) return "55" + d;
    }
    return "";
  };
  const semRede = (e) => /sem conexão|failed to fetch/i.test(erroTxt(e));
  const novaChave = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (Math.random() * 16 >> +c / 4)).toString(16)));
  // ao trocar entre a conta real e a demonstração, nada de uma fica na outra
  function zera() { Object.assign(st, { perfil: null, empresa: null, pedidos: [], pneus: [], veiculos: [], movs: [], insps: [], custos: [], canal: false, vend: undefined, fLoc: "", filtro: "andamento", fPn: "todos", busca: "", per: "mes", fLocV: "", fBuscaV: "", relLoc: "", relAba: undefined, _cus: null, _pend: null, _form: null, _loc: null, _vf: null, _mv: null, _in: null, tela: "inicio", arg: null }); }
  const telTxt = (t) => { const d = String(t || "").replace(/\D/g, ""); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : t || ""; };
  const MODOS = { coleta: ["App de coleta", "Pedir coleta e acompanhar a recapagem"], completo: ["Plataforma de controle de pneus", "Coleta, frota, instalação, inspeção e relatórios"] };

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
    predio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V5l7-3v19M12 9h7v12M8 8h1M8 12h1M8 16h1M15 13h1M15 17h1"/></svg>',
    pessoa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
    lapis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    escudo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>',
    ajuda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8.2 8.6a3.9 3.9 0 1 1 5.6 3.5c-1.2.6-1.8 1.3-1.8 2.6"/><path d="M12 19h.01"/></svg>',
    fechar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    zap: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.3 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.2.1.6-.1 1.1z"/></svg>'
  };

  function toast(msg, ruim) {
    const t = document.getElementById("toast"); t.textContent = msg; t.className = "toast" + (ruim ? " ruim" : ""); t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), ruim ? 5000 : 3000);
  }
  let focoAntes = null;
  function abrirModal(html) { if ($modal.hidden) focoAntes = document.activeElement; $modal.innerHTML = `<div class="folha" role="dialog" aria-modal="true">${html}</div>`; $modal.hidden = false; $app.inert = true; return $modal.querySelector(".folha"); }
  function fecharModal() { $app.inert = false; if ($modal.hidden) return; $modal.hidden = true; $modal.innerHTML = ""; if (focoAntes && focoAntes.isConnected) focoAntes.focus({ preventScroll: true }); focoAntes = null; }
  document.addEventListener("keydown", (e) => { const ov = document.getElementById("lzOv"); if (e.key !== "Escape") return; if (ov && !ov.hidden) ov.hidden = true; else if (!$modal.hidden) fecharModal(); });
  $modal.addEventListener("click", (e) => { if (e.target === $modal) fecharModal(); });
  function confirmar(titulo, texto, rotulo, perigo) {
    return new Promise((ok) => {
      const f = abrirModal(`<h2>${esc(titulo)}</h2><p class="sub">${esc(texto)}</p><div class="acoes"><button class="btn sec" data-r="0">Voltar</button><button class="btn${perigo ? " perigo" : ""}" data-r="1">${esc(rotulo)}</button></div>`);
      f.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { fecharModal(); ok(b.dataset.r === "1"); }));
    });
  }
  function erroTxt(e) { return window.erroAmigavel(e); }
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
    return `<div class="passos" aria-label="Etapa ${i + 1} de ${ETAPAS.length}: ${esc(etapa(p))}">${ETAPAS.map((_, k) => `<i class="${k < i ? "on" : k === i ? (k === ETAPAS.length - 1 ? "on" : "ag") : ""}"></i>`).join("")}</div>
      <div class="passo-rot6">${ROT6.map((r, k) => `<span class="${k === i ? "at" : ""}">${r}</span>`).join("")}</div>`;
  }
  const ROT6 = ["Pedido", "Confirmado", "Coletado", "Recapagem", "A caminho", "Entregue"];
  // linha do tempo das 6 etapas, com data quando o banco tem
  function linhaTempo(p) {
    if (p.status === "Cancelado") return `<div class="aviso" style="margin-top:10px">${p.motivo_equipe ? `<b>A Alta Performance cancelou este pedido.</b><br>Motivo: ${esc(p.motivo_equipe)}` : "Pedido cancelado. A coleta não será feita."}</div>`;
    const i = ETAPAS.indexOf(etapa(p));
    const hora = (ts) => (ts && ts.length > 10 ? " às " + new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) : "");
    const qd = (ts) => (ts ? fDS(dia(ts)) + hora(ts) : "");
    const T = [
      ["Pedido feito", qd(p.criado_em), p.quem ? "por " + p.quem.nome : ""],
      ["Confirmado pela Alta", i >= 1 ? "" : "", i >= 1 ? `coleta marcada para ${fDS(p.coleta_prevista)}` : p.pendente ? "pedido com poucos pneus: a Alta confirma" : "a Alta confere e confirma"],
      ["Coletado", p.coletado_em ? qd(p.coletado_em) : `previsto ${fDS(p.coleta_prevista)}`, p.qtd_coletada != null ? plural(p.qtd_coletada, "pneu recolhido", "pneus recolhidos") : "o motorista da Alta recolhe os pneus"],
      ["Em recapagem", p.recebido_em ? qd(p.recebido_em) : "", p.qtd_recebida != null ? `${plural(p.qtd_recebida, "pneu conferido", "pneus conferidos")} no setor de recapagem` : "conferência e recapagem"],
      ["A caminho", "", i >= 4 ? "os pneus estão voltando para você" : "saída para entrega"],
      ["Entregue", p.devolvido_em ? qd(p.devolvido_em) : `previsto ${fDS(p.devolucao_prevista)}`, p.devolvido_em ? (p.reprovados ? `${plural(p.reprovados, "pneu voltou", "pneus voltaram")} sem recapagem` : "tudo recapado") : ""]];
    return `<ol class="tempo">${T.map(([t, q, d], k) => `<li class="${k < i || (k === i && k === 5) ? "feito" : k === i ? "agora" : ""}"><i>${k < i || (k === i && k === 5) ? ICO.ok : k + 1}</i><div><b>${t}</b>${k === i && k < 5 ? '<span class="ja">agora</span>' : ""}${q ? `<small>${esc(q)}</small>` : ""}${d && k <= i + 1 ? `<small>${esc(d)}</small>` : ""}</div></li>`).join("")}</ol>`;
  }
  // situação de um pneu dentro de um pedido
  function sitNoPedido(p, r) {
    const e = etapa(p);
    if (r.reprovado) return ["Sem condição de recapar", "rp"];
    if (e === "Solicitado" || e === "Confirmado") return ["Aguardando coleta", ""];
    if (e === "Coletado") return ["Coletado · indo para a Alta", "an"];
    if (e === "Em recapagem") return ["Em recapagem", "an"];
    if (e === "Em rota de entrega") return ["Recapado · a caminho", "ok"];
    if (e === "Entregue") return ["Recapado e entregue", "ok"];
    return [e, ""];
  }
  const fogosDe = (p) => (p.pedido_pneus || []).slice().sort((a, b) => (+a.n || 0) - (+b.n || 0))
    .map((x) => ({ fogo: (x.pneus && x.pneus.fogo) || "", marca: x.marca || "", modelo: x.modelo || "", medida: x.medida || "", banda: x.banda || "", dot: x.dot || "", reprovado: !!x.reprovado, obs: x.obs || "" }));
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

  // ------------------------------------------------------------ falar com o vendedor (WhatsApp)
  // o cadastro da empresa pode ter o e-mail no lugar do nome: o cliente nunca vê e-mail aqui
  const nomeVend = (t) => { t = String(t || "").trim(); return !t || t.includes("@") ? "" : t.toLowerCase().split(/\s+/).filter((x, i, L) => i < 2 || (i === 2 && /^(d[aeo]s?|e)$/.test(L[1]))).map((x) => (/^(d[aeo]s?|e)$/.test(x) ? x : x[0].toUpperCase() + x.slice(1))).join(" "); };
  async function pegaEmpresa() {
    const [e, v] = await Promise.all([API.empresa(st.perfil.empresa_id), API.vendedor().catch(() => null)]);
    if (!e) throw new Error("Não encontramos a sua empresa. Fale com a Alta Performance: (21) 3540-5823.");
    st.vend = v; e.vendedor_nome = nomeVend(v && v.nome) || nomeVend(e.vendedor_nome); return e;
  }
  function falarVendedor(p) {
    const v = st.vend, nm = st.empresa.vendedor_nome;
    const quem = (st.perfil.cadastro || {}).nome || "";
    const txt = `Olá${nm ? ", " + nm.split(" ")[0] : ""}! Aqui é ${quem || "o cliente"}, da ${st.empresa.nome}.` + (p ? ` Sobre o pedido de coleta nº ${num(p.num)} (${etapa(p)}): ` : " ");
    window.open((v && v.whatsapp ? "https://wa.me/" + zapNum(v.whatsapp) : "https://wa.me/") + "?text=" + encodeURIComponent(txt), "_blank");
  }

  // ------------------------------------------------------------ início
  const barra = document.getElementById("splash-barra");
  const prog = (p) => { if (barra) barra.style.width = p + "%"; };
  function tirarSplash() { const s = document.getElementById("splash"); if (!s) return; prog(100); setTimeout(() => { s.classList.add("sai"); setTimeout(() => s.remove(), 300); }, 150); }

  const troca = (url) => { const n = (history.state || {}).n || 0; if (n) { st.troca = url; history.go(-n); } else location.replace(url); };
  const abrirDemo = (tela) => troca(location.pathname + "?demo" + (tela ? "&tela=" + encodeURIComponent(tela) : ""));
  const sairDemo = () => troca(location.pathname + (st.volta ? "?tela=" + st.volta : ""));
  async function iniciar() {
    prog(25);
    const tk = (location.search.match(/[?&]autorizar=([\w-]+)/) || [])[1];
    if (tk && API) { tirarSplash(); return telaAutorizar(tk); }
    if (/[?&]demo\b/.test(location.search)) { API = window.criarDemo(); await API.entrar(); await entrar(); return tirarSplash(); }
    if (!API) {
      tirarSplash();
      $app.innerHTML = `<div class="login"><div class="caixa"><h2>Sem conexão</h2><p class="sub">${tk ? "A autorização ainda não foi registrada. Conecte-se à internet e tente de novo." : "Na primeira vez o app precisa de internet para carregar. Conecte-se e tente de novo."}</p><button class="btn cheio" onclick="location.reload()">Tentar de novo</button>${tk ? "" : `<button class="btn sec cheio" style="margin-top:10px" data-acao="demo">Ver demonstração</button>`}</div></div>`;
      return;
    }
    if (window.LINK_SENHA === "vencido") { history.replaceState(null, "", location.pathname); tirarSplash(); return telaEsqueci("", "Este link venceu ou já foi usado. Peça outro."); }
    try {
      const u = await API.sessao(); prog(60);
      if (window.LINK_SENHA) { tirarSplash(); return u ? telaNovaSenha() : telaEsqueci("", "Este link venceu ou já foi usado. Peça outro."); }
      if (u) await entrar(); else telaLogin();
    } catch (e) { if (semRede(e)) telaSemSinal(); else telaLogin(); }
    tirarSplash();
  }

  // com o login guardado e sem internet: espera o sinal, sem pedir a senha de novo
  function telaSemSinal() {
    $app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa"><h2>Sem internet</h2><p class="sub">Você continua conectado à sua conta. O app abre sozinho quando o sinal voltar.</p><button class="btn cheio" data-acao="tentar">Tentar de novo</button></div></div>`;
  }
  window.addEventListener("online", () => { if ($app.querySelector('[data-acao="tentar"]')) iniciar(); });
  async function entrar(como) {
    $app.innerHTML = `${faixaDemo()}<div class="carregando"><div class="gira"></div>Carregando…</div>`;
    try {
      st.perfil = await API.meuPerfil();
      if (!st.perfil) { await API.sair(); return telaLogin("Seu cadastro não foi encontrado. Fale com a Alta Performance."); }
      if (st.perfil.papel !== "cliente") { await API.sair(); return telaLogin("Este app é dos clientes. A equipe da Alta Performance usa o Assistente Comercial."); }
      if (!st.perfil.ativo || !st.perfil.empresa_id) return telaPendente();
      const termo = (st.perfil.cadastro || {}).termo;
      if (!termo || !termo.aceito_em || (!API.demo && termo.versao !== C.TERMO_VERSAO)) return telaTermo(!!(termo && termo.aceito_em));
      const [cfg, fer, emp, med] = await Promise.all([API.config(), API.feriados(), pegaEmpresa(), API.medidas()]);
      st.cfg = cfg; st.feriados = fer; st.empresa = emp; st.medidas = med; prog(85);
      await carregar();
      ligarTempoReal();
      st.tela = "inicio"; render(); if (como) { const n = (history.state || {}).n; if (n > 1) history.go(1 - n); return; }
      const P = new URLSearchParams(location.search), q = P.get("tela"); st.veio = P.has("tela");
      history.replaceState({ base: 1 }, "", location.pathname + (API.demo && P.has("demo") ? "?demo" : "")); history.pushState({ tela: "inicio", n: 1 }, "");
      if (["pneus", "relatorios", "painel", "frota", "onde", "empresa"].includes(q) && (completo() || !["painel", "frota"].includes(q))) { st.volta = q; ir(q); } else Guia.boasVindas();
    } catch (e) { if (semRede(e)) return telaSemSinal(); telaLogin(erroTxt(e)); }
  }
  const completo = () => st.empresa && st.empresa.modo === "completo";
  async function carregar() {
    const [ps, pn, vs, ms, is, cs] = await Promise.all([API.pedidos(), API.pneus(), completo() ? API.veiculos() : [], completo() ? API.movimentos() : [], completo() ? API.inspecoes() : [], completo() ? API.custos().catch(() => []) : []]);
    if (st._pend && ps.some((p) => p.chave === st._pend.chave)) st._pend = null; // o pedido que ficou na dúvida tinha chegado
    st.pedidos = ps; st.pneus = pn; st.veiculos = vs; st.movs = ms; st.insps = is; st.custos = cs;
  }
  // telas em que a pessoa está preenchendo: a chegada de novidade atualiza os dados, mas não redesenha a tela
  const PREENCHENDO = ["coleta", "local", "veic-form", "mov", "insp", "custos"];
  async function recarregar(calado) {
    try { await carregar(); }
    catch (e) { const t = erroTxt(e); if (calado && PREENCHENDO.includes(st.tela)) return false; if (/sessão venceu/.test(t)) { zera(); telaLogin(t); } else if (!calado) toast(semRede(e) ? "Sem internet. A tela mostra a última atualização." : t, true); return false; }
    if (!$modal.hidden || PREENCHENDO.includes(st.tela)) return true;
    if (calado && /^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "")) return true; // não tira o cursor da busca
    render(); return true;
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && st.perfil && st.empresa && API && !API.demo && Date.now() - (st.visto || 0) > 20000) { st.visto = Date.now(); recarregar(true); } });
  function ligarTempoReal() {
    if (st.canal) return; st.canal = true;
    const ant = {}; st.pedidos.forEach((p) => (ant[p.id] = p.status));
    API.ouvir((ev) => {
      const n = ev.new || {};
      if (n.id && n.status && ant[n.id] && ant[n.id] !== n.status) {
        if (n.status === "Em rota de devolução") toast(`Seus pneus estão a caminho (Ped. nº ${num(n.num)})`);
        else if (n.status === "Coletado") toast(`Pneus coletados (Ped. nº ${num(n.num)})`);
        else if (n.status === "Cancelado" && n.motivo_equipe) toast(`A Alta cancelou o pedido nº ${num(n.num)}`, true);
      }
      if (n.id) ant[n.id] = n.status;
      clearTimeout(st.timer); st.timer = setTimeout(() => recarregar(true), 500);
    });
  }

  // navegação com o botão voltar do celular
  function ir(tela, arg) { st.tela = tela; st.arg = arg == null ? null : arg; history.pushState({ tela, arg: st.arg, n: ((history.state || {}).n || 0) + 1 }, ""); render(); window.scrollTo(0, 0); }
  window.addEventListener("popstate", (e) => {
    if (st.troca) return location.replace(st.troca);
    const ov = document.getElementById("lzOv"), porCima = ov && !ov.hidden, m = ((e.state || {}).n || 0) + 1;
    const aberta = porCima || !$modal.hidden || Guia.noTour(); if (porCima) ov.hidden = true; else { fecharModal(); Guia.fim(); }
    if (!st.perfil || !st.empresa) { // antes de entrar: cadastro e senha voltam para a tela de entrar
      if (aberta && $app.querySelector("#f-cad,#f-esq")) return history.pushState({ pre: 1 }, "");
      if ($app.querySelector("#f-cad,#f-esq")) { guardaCad(); telaLogin(); requestAnimationFrame(() => window.scrollTo(0, 0)); }
      return;
    }
    if (aberta) return history.pushState({ tela: st.tela, arg: st.arg, n: m }, ""); // só fechou a janela: continua na mesma tela
    const s = e.state || {};
    // passou do Início: sai da demonstração ou do app. Se ainda estava em outra tela, vai para o Início
    if (s.base && st.tela !== "inicio") { st.tela = "inicio"; st.arg = null; history.pushState({ tela: "inicio", n: 1 }, ""); return render(); }
    if (s.base && API.demo) return sairDemo();
    if (!s.tela) return history.back(); st.tela = s.tela; st.arg = s.arg; render();
  });
  const voltar = () => { if (history.state && history.state.tela !== "inicio") history.back(); else { st.tela = "inicio"; render(); } };

  // ------------------------------------------------------------ login, cadastro, termo
  const cabLogin = () => `<div class="cab"><img src="logo-branco.png" alt="Alta Performance"><div>Meus Pneus · Recapagem</div></div>`;
  // caixinha "Mostrar senha": troca os pontinhos pela senha
  const verSenha = (ids, on) => `<label class="check vs"><input type="checkbox" data-ver="${ids}" ${on ? "checked" : ""}><span>Mostrar senha</span></label>`;
  document.addEventListener("change",e=>{const v=e.target.dataset&&e.target.dataset.ver;if(v)v.split(" ").forEach(i=>document.getElementById(i).type=e.target.checked?"text":"password")});
  function telaLogin(erro, email, senha, ver) { // com erro, a senha digitada continua no campo para a pessoa conferir
    Guia.fim(); fecharModal(); window.scrollTo(0, 0);
    $app.innerHTML = `<div class="login lg2">${cabLogin()}
      <form class="caixa" id="f-login" autocomplete="on">
        <h2>Entrar</h2><div class="sub">Coleta, recapagem e controle dos pneus da sua frota</div>
        <label for="l-email">E-mail</label><input id="l-email" type="email" inputmode="email" autocomplete="username" required value="${esc(email || "")}">
        <label for="l-senha">Senha</label><input id="l-senha" autocapitalize="none" autocorrect="off" spellcheck="false" type="${ver ? "text" : "password"}" autocomplete="current-password" required value="${esc(senha || "")}">${verSenha("l-senha", ver)}
        ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}
        <button class="btn cheio" style="margin-top:16px" type="submit">Entrar</button>
        <button type="button" class="btn sec cheio" style="margin-top:10px" data-acao="cadastro">Cadastrar minha empresa</button>
        <button type="button" class="btn sec cheio" style="margin-top:10px" data-acao="demo">Ver demonstração</button>
        <div style="text-align:center;margin-top:6px"><button type="button" class="link" data-acao="esqueci">Esqueci minha senha</button></div>
      </form>
      <section class="apres"><h2>Primeira vez aqui?</h2><p>Veja o que sua empresa ganha e como começar.</p>${Guia.ganhos()}<h3>Como começar</h3>${Guia.acesso(0)}</section></div>`;
    document.getElementById("f-login").onsubmit = async (ev) => {
      ev.preventDefault();
      const em = document.getElementById("l-email").value.trim(), se = document.getElementById("l-senha").value, vis = ev.target.querySelector("[data-ver]").checked;
      const b = ev.target.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Entrando…";
      try { if (!API || API.demo) API = window.API_REAL; if (!API) throw new Error("Failed to fetch"); await API.entrar(em, se); await entrar(); } catch (e) { telaLogin(erroTxt(e), em, se, vis); }
    };
  }

  function telaEsqueci(email, erro) {
    $app.innerHTML = `<div class="login">${cabLogin()}<form class="caixa" id="f-esq"><h2>Criar senha nova</h2><p class="sub">Digite o e-mail do seu cadastro. Mandamos um link para você criar outra senha.</p>
      <label for="q-email">E-mail</label><input id="q-email" type="email" inputmode="email" autocomplete="username" required value="${esc(email || "")}">
      ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}<button class="btn cheio" style="margin-top:16px" type="submit">Enviar link</button>
      <div style="text-align:center"><button type="button" class="link" data-acao="login">Voltar</button></div></form></div>`;
    document.getElementById("f-esq").onsubmit = async (ev) => {
      ev.preventDefault(); const em = document.getElementById("q-email").value.trim(), b = ev.target.querySelector("[type=submit]"); b.disabled = true; b.textContent = "Enviando…";
      try { if (!API || API.demo) API = window.API_REAL; if (!API) throw new Error("Failed to fetch"); await API.esqueci(em);
        $app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa"><h2>Confira seu e-mail</h2><p class="sub">Se ${esc(em)} tiver cadastro, o link chega em alguns minutos. Veja também a caixa de spam.</p><button class="btn cheio" data-acao="login">Voltar para Entrar</button></div></div>`;
      } catch (e) { telaEsqueci(em, erroTxt(e)); }
    };
  }
  function telaNovaSenha(erro, s1, s2, ver) {
    $app.innerHTML = `<div class="login">${cabLogin()}<form class="caixa" id="f-nova"><h2>Senha nova</h2>
      <label for="n-1">Senha nova (mínimo 8, com letras e números)</label><input id="n-1" autocapitalize="none" autocorrect="off" spellcheck="false" type="${ver ? "text" : "password"}" autocomplete="new-password" required value="${esc(s1 || "")}">
      <label for="n-2">Repita a senha</label><input id="n-2" autocapitalize="none" autocorrect="off" spellcheck="false" type="${ver ? "text" : "password"}" autocomplete="new-password" required value="${esc(s2 || "")}">${verSenha("n-1 n-2", ver)}
      ${erro ? `<div class="erro">${esc(erro)}</div>` : ""}<button class="btn cheio" style="margin-top:16px" type="submit">Salvar e entrar</button></form></div>`;
    document.getElementById("f-nova").onsubmit = async (ev) => {
      ev.preventDefault(); const a = document.getElementById("n-1").value, b = document.getElementById("n-2").value, vis = ev.target.querySelector("[data-ver]").checked;
      if (a.length < 8 || !/[a-z]/i.test(a) || !/\d/.test(a)) return telaNovaSenha("A senha precisa ter pelo menos 8 caracteres, com letras e números.", a, b, vis);
      if (a !== b) return telaNovaSenha("As duas senhas não estão iguais.", a, b, vis);
      ev.target.querySelector("[type=submit]").disabled = true;
      try { await API.novaSenha(a); window.LINK_SENHA = ""; history.replaceState(null, "", location.pathname); toast("Senha nova salva."); await entrar(); } catch (e) { telaNovaSenha(erroTxt(e), a, b, vis); }
    };
  }

  const FONE = '<p class="fone-a">Precisa de ajuda? Ligue para a Alta Performance: <a href="tel:+552135405823">(21) 3540-5823</a></p>';
  const cnpjOk = (d) => { const f = (n) => { const p = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const r = p.reduce((s, x, i) => s + x * d[i], 0) % 11; return r < 2 ? 0 : 11 - r; }; return /^\d{14}$/.test(d) && !/^(\d)\1+$/.test(d) && f(12) === +d[12] && f(13) === +d[13]; };
  let rasc = null, leCad = null; // o que foi digitado no cadastro volta se a pessoa sair e entrar de novo (menos a senha)
  const guardaCad = () => { if (leCad && document.getElementById("f-cad")) { rasc = leCad(); delete rasc.senha; } };
  const FUNCOES = ["Controlador de pneus", "Supervisor / gestor de frota", "Gerente", "Chefe de manutenção", "Borracheiro", "Diretor / sócio"];
  const CARGOS = ["Diretor", "Gerente", "Sócio"];
  function telaCadastro(erro, d) {
    if (!erro) window.scrollTo(0, 0);
    d = d || { funcao: FUNCOES[0], cargo: CARGOS[0], mesmo: true };
    const campo = (id, rot, tp, extra) => `<label for="c-${id}">${rot}</label><input id="c-${id}" type="${tp || "text"}" value="${esc(d[id] || "")}" ${extra || ""}>`;
    const opc = (id, lista, v) => `<div class="opc" id="c-${id}">${lista.map((f) => `<button type="button" class="${f === v ? "on" : ""}" data-v="${esc(f)}">${esc(f)}</button>`).join("")}</div>`;
    $app.innerHTML = `<div class="login">${cabLogin()}
      <form class="caixa larga" id="f-cad" novalidate>
        <h2>Cadastro da empresa</h2><div class="sub">Leva uns 3 minutos. Depois, a direção da empresa autoriza pelo WhatsApp e a Alta Performance libera o acesso.</div>
        <div class="cad"><section><div class="passo-t"><span>1</span>Empresa</div>
        ${campo("razao", "Razão social *", "text", 'required maxlength="140" autocomplete="organization"')}
        ${campo("empresa", "Nome fantasia (como vocês são conhecidos) *", "text", 'required maxlength="120"')}
        ${campo("cnpj", "CNPJ *", "text", 'inputmode="numeric" maxlength="18" placeholder="00.000.000/0000-00" required')}
        ${campo("endereco", "Endereço da empresa *", "text", 'required maxlength="160" autocomplete="street-address"')}
        <div class="dupla"><div>${campo("bairro", "Bairro", "text", 'maxlength="80"')}</div><div>${campo("cidade", "Cidade *", "text", 'required maxlength="80"')}</div></div>
        </section><section><div class="passo-t"><span>2</span>Quem autoriza pela empresa</div>
        <div class="sub mini">Diretor, gerente ou sócio. Depois do cadastro, você envia a ele um link pelo WhatsApp.</div>
        ${campo("anome", "Nome *", "text", 'required maxlength="80"')}
        <label>Cargo *</label>${opc("cargo", CARGOS, d.cargo)}
        ${campo("azap", "WhatsApp *", "tel", 'inputmode="tel" maxlength="20" required placeholder="(21) 99999-9999"')}
        </section><section><div class="passo-t"><span>3</span>Primeiro local de coleta</div>
        <div class="sub mini">Garagem, base ou filial onde ficam os pneus. Os outros locais você cadastra depois, dentro do app.</div>
        ${campo("local", "Nome do local *", "text", 'required maxlength="80" placeholder="Ex.: Garagem Centro"')}
        <label class="check" style="margin-top:10px"><input type="checkbox" id="c-mesmo" ${d.mesmo ? "checked" : ""}><span>Fica no mesmo endereço da empresa</span></label>
        <div id="c-lend" ${d.mesmo ? "hidden" : ""}>${campo("lendereco", "Endereço do local *", "text", 'maxlength="160"')}
          <div class="dupla"><div>${campo("lbairro", "Bairro", "text", 'maxlength="80"')}</div><div>${campo("lcidade", "Cidade *", "text", 'maxlength="80"')}</div></div></div>
        </section><section><div class="passo-t"><span>4</span>Seus dados de acesso</div>
        <div class="sub mini">Você fica como responsável por este local. Tudo o que você lançar fica registrado com o seu nome.</div>
        ${campo("nome", "Seu nome *", "text", 'autocomplete="name" required maxlength="80"')}
        <label>Sua função *</label>${opc("func", FUNCOES, d.funcao)}
        ${campo("telefone", "Seu WhatsApp *", "tel", 'inputmode="tel" maxlength="20" autocomplete="tel" required')}
        ${campo("email", "E-mail *", "email", 'autocomplete="username" required')}
        ${campo("senha", "Crie uma senha (mínimo 8, com letras e números) *", "password", 'autocomplete="new-password" autocapitalize="none" spellcheck="false" minlength="8" required')}${verSenha("c-senha")}
        </section></div><label class="check"><input type="checkbox" id="c-termo" ${d.termoOk ? "checked" : ""}><span>Li e aceito o <button type="button" class="link" style="padding:0;min-height:0" data-acao="ver-termo">termo de uso e de compartilhamento de dados</button></span></label>
        <div class="erro" id="c-erro" role="alert" ${erro ? "" : "hidden"}>${esc(erro || "")}</div>
        <button class="btn cheio" style="margin-top:16px" type="submit">Enviar cadastro</button>
        <div style="text-align:center"><button type="button" class="link" data-acao="login">Já tenho cadastro</button></div>${FONE}
      </form></div>`;
    const liga = (id, k) => document.querySelectorAll(`#c-${id} [data-v]`).forEach((b) => (b.onclick = () => { document.querySelectorAll(`#c-${id} [data-v]`).forEach((x) => x.classList.toggle("on", x === b)); d[k] = b.dataset.v; }));
    liga("cargo", "cargo"); liga("func", "funcao");
    document.getElementById("c-mesmo").onchange = (e) => { document.getElementById("c-lend").hidden = e.target.checked; };
    document.getElementById("c-cnpj").oninput = (e) => { const x = e.target.value.replace(/\D/g, "").slice(0, 14); e.target.value = x.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2"); };
    leCad = () => { const v = Object.assign({}, d); ["razao", "empresa", "cnpj", "endereco", "bairro", "cidade", "anome", "azap", "local", "lendereco", "lbairro", "lcidade", "nome", "telefone", "email", "senha"].forEach((k) => (v[k] = document.getElementById("c-" + k).value.trim()));
      v.mesmo = document.getElementById("c-mesmo").checked; v.termoOk = document.getElementById("c-termo").checked; return v; };
    document.getElementById("f-cad").onsubmit = async (ev) => {
      ev.preventDefault(); const v = leCad();
      const dig = (t) => String(t || "").replace(/\D/g, "");
      const mostra = (txt, id) => { document.querySelectorAll("#f-cad [aria-invalid]").forEach((x) => x.removeAttribute("aria-invalid")); const c = document.getElementById("c-" + id), er = document.getElementById("c-erro"); er.hidden = false; er.textContent = txt; (c.closest(".dupla") || c.closest("label") || c).after(er); c.setAttribute("aria-invalid", "true"); c.setAttribute("aria-describedby", "c-erro"); c.addEventListener("input", () => { c.removeAttribute("aria-invalid"); er.hidden = true; }, { once: true }); c.focus({ preventScroll: true }); window.scrollTo(0, Math.max(0, scrollY + c.getBoundingClientRect().top - 140)); };
      const falta = [[!v.razao, "a razão social", "razao"], [!v.empresa, "o nome fantasia", "empresa"], [dig(v.cnpj).length !== 14, "o CNPJ completo (14 números)", "cnpj"], [!cnpjOk(dig(v.cnpj)), "CNPJ incorreto: confira os números", "cnpj"],
        [!v.endereco, "o endereço da empresa", "endereco"], [!v.cidade, "a cidade da empresa", "cidade"], [!v.anome, "o nome de quem autoriza", "anome"], [!zapNum(v.azap), "o WhatsApp de quem autoriza, com DDD", "azap"], [!v.local, "o nome do local de coleta", "local"],
        [!v.mesmo && !v.lendereco, "o endereço do local", "lendereco"], [!v.mesmo && !v.lcidade, "a cidade do local", "lcidade"], [!v.nome, "o seu nome", "nome"], [!zapNum(v.telefone), "o seu WhatsApp, com DDD", "telefone"],
        [!/^\S+@\S+\.\S+$/.test(v.email), "um e-mail válido", "email"], [v.senha.length < 8 || !/[a-z]/i.test(v.senha) || !/\d/.test(v.senha), "uma senha com pelo menos 8 caracteres, com letras e números", "senha"]].find((x) => x[0]);
      if (falta) return mostra((falta[1].startsWith("CNPJ") ? "" : "Falta preencher ") + falta[1] + ".", falta[2]);
      if (!v.termoOk) return mostra("Para continuar, aceite o termo de uso.", "termo");
      const loc = v.mesmo ? { endereco: v.endereco, bairro: v.bairro, cidade: v.cidade } : { endereco: v.lendereco, bairro: v.lbairro, cidade: v.lcidade };
      const meta = { tipo: "cliente", app: "pneus", nome: v.nome, funcao: v.funcao, telefone: zapNum(v.telefone).slice(2), empresa: v.empresa, razao_social: v.razao, cnpj: dig(v.cnpj),
        endereco: v.endereco, bairro: v.bairro, cidade: v.cidade,
        autorizacao: { nome: v.anome, cargo: v.cargo, whatsapp: zapNum(v.azap).slice(2) },
        local: v.local, local_endereco: loc.endereco, local_bairro: loc.bairro, local_cidade: loc.cidade,
        termo: { versao: C.TERMO_VERSAO || "1.0", aceito_em: new Date().toISOString() } };
      const b = ev.target.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Enviando…";
      try {
        if (!API || API.demo) API = window.API_REAL; if (!API) throw new Error("Failed to fetch");
        const r = await API.cadastrar(v.email, v.senha, meta); rasc = leCad = null;
        if (r.confirmar) { $app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa"><h2>Confirme seu e-mail</h2><p class="sub">Enviamos um link para ${esc(v.email)}. Depois de confirmar, volte e entre com sua senha.</p><button class="btn cheio" data-acao="login">Ir para Entrar</button></div></div>`; return; }
        await entrar();
      } catch (e) { b.disabled = false; b.textContent = "Enviar cadastro"; const x = erroTxt(e); if (/já tem cadastro/.test(x)) return mostra('Este e-mail já tem cadastro. Toque em "Já tenho cadastro", no fim da tela.', "email"); const er = document.getElementById("c-erro"); b.before(er); er.hidden = false; er.textContent = x; }
    };
  }

  const TERMO = `<div class="termo">
    <p><b>Meus Pneus · Alta Performance Recauchutadora</b> — versão ${esc(C.TERMO_VERSAO || "1.0")}</p>
    <h3>1. Para que serve o app</h3><p>Para ajudar a sua empresa a cuidar melhor dos pneus e a controlar o custo da frota. Com ele você pode:</p>
    <ul><li><b>Pedir a coleta</b> de pneus para recapagem e acompanhar cada etapa, até a entrega.</li><li><b>Seguir cada pneu</b> pelo número de fogo, com o histórico de recapagens.</li><li><b>Ter relatórios de controle da própria frota:</b> pneus coletados, recapados e sem condição, aproveitamento das carcaças e prazos, por local e no total.</li></ul>
    <p>Na <b>plataforma de controle de pneus</b>, ativada com o seu vendedor, a empresa também controla os veículos e os pneus montados, o sulco e a calibragem, o custo por quilômetro (CPK) por marca e os pneus que estão na hora de recapar.</p>
    <h3>2. Quais dados ficam guardados</h3><p>Seu nome, função, e-mail e telefone; os dados da empresa (razão social, CNPJ, endereço e quem autorizou), dos locais de coleta e dos seus responsáveis; a frota informada; os pedidos; e os dados dos pneus: número de fogo, marca, modelo, medida, DOT (semana e ano de fabricação), banda e histórico de recapagem. Na plataforma de controle, também os veículos (placa ou número), a quilometragem, as trocas de pneu, as medições de sulco e calibragem e os custos que a empresa informar.</p>
    <h3>3. Com quem são compartilhados</h3><p>Com a equipe da Alta Performance (vendedor da sua carteira, logística, motoristas, recebimento e gerência), só para atender a sua empresa: coleta, recapagem, entrega, orientação técnica e propostas comerciais. Os dados não são vendidos nem repassados a terceiros.</p>
    <h3>4. Quem vê o quê</h3><p>Cada empresa vê apenas os próprios dados. Cada local de coleta pode ter até 3 acessos e vê os dados do seu local; a direção vê todos os locais. Cada pedido, lançamento e confirmação fica registrado com o nome de quem fez.</p>
    <h3>5. Seus direitos (LGPD)</h3><p>Você pode pedir a qualquer momento para ver, corrigir ou apagar seus dados pessoais, ou para encerrar o acesso, falando com o seu vendedor ou com a Alta Performance. O histórico dos pedidos e dos pneus pode ser mantido pelo tempo exigido por lei e para a garantia do serviço.</p>
    <h3>6. Cuidados com o acesso</h3><p>O acesso é pessoal. Não compartilhe sua senha. Se alguém sair da empresa, avise a Alta Performance para desativar o acesso.</p></div>`;
  function verTermo() { const f = abrirModal(`<h2>Termo de uso</h2>${TERMO}<div class="acoes fixas"><button class="btn cheio" data-r>Fechar</button></div>`); f.querySelector("[data-r]").onclick = fecharModal; }
  function telaTermo(novo) {
    $app.innerHTML = `${faixaDemo()}<div class="login">${cabLogin()}<div class="caixa"><h2>${novo ? "O termo de uso mudou" : "Antes de começar"}</h2><p class="sub">${novo ? "Agora ele explica também o controle da frota. Leia e aceite para continuar." : "Leia e aceite o termo de uso para usar o app."}</p>${TERMO}
      <div class="erro" id="t-erro" hidden></div>
      <button class="btn cheio" style="margin-top:14px" id="t-ok">Li e aceito</button>
      <div style="text-align:center"><button type="button" class="link" data-acao="sair">Sair</button></div></div></div>`;
    document.getElementById("t-ok").onclick = async (ev) => {
      const bt = ev.currentTarget; bt.disabled = true;
      try { await API.aceitarTermo(C.TERMO_VERSAO || "1.0"); await entrar(); }
      catch (e) { const x = document.getElementById("t-erro"); x.hidden = false; x.textContent = erroTxt(e); bt.disabled = false; }
    };
  }
  // ---------- link de autorização da direção (aberto pelo WhatsApp, sem login)
  async function telaAutorizar(tk, r) {
    $app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa"><div class="carregando" style="padding:20px 0"><div class="gira"></div></div></div></div>`;
    let falhou = null; try { r = r || await API.verAutorizacao(tk); } catch (e) { r = null; if (semRede(e)) falhou = 1; }
    const cx = (h) => ($app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa">${h}</div></div>`);
    if (falhou) return cx(`<h2>Sem internet</h2><p class="sub">Não consegui abrir o pedido de autorização. Nada foi registrado ainda.</p><button class="btn cheio" onclick="location.reload()">Tentar de novo</button>`);
    if (!r) return cx(`<h2>Link inválido</h2><p class="sub">Este link de autorização não existe ou foi digitado errado. Peça um novo a quem fez o cadastro.</p>`);
    const emp = `<div class="cartao" style="margin:12px 0"><div class="num" style="font-size:22px">${esc(r.empresa || "")}</div>${r.cnpj ? `<div class="sub mini">CNPJ ${esc(r.cnpj)}</div>` : ""}${r.pedido_por ? `<div class="sub mini" style="margin-top:6px">Cadastro feito por <b>${esc(r.pedido_por)}</b></div>` : ""}</div>`;
    if (r.autorizado_em) return cx(`<h2>Autorizado</h2>${emp}<div class="aut ok">${ICO.escudo}<div><b>Autorizado por ${esc(r.autorizador || "")}</b><small>${esc(r.cargo || "")} · em ${fDA(dia(r.autorizado_em))}</small></div></div><p class="sub" style="margin-top:12px">Obrigado! A Alta Performance já pode liberar o acesso da sua equipe.</p>`);
    cx(`<h2>Autorização de uso</h2><p class="sub">Olá${r.autorizador ? ", " + esc(r.autorizador.split(" ")[0]) : ""}! Sua empresa pediu para usar o app da Alta Performance:</p>${emp}
      <ul class="sub" style="padding-left:18px;margin:0 0 6px"><li>pedir coleta de pneus para recapagem;</li><li>acompanhar cada pedido e cada pneu pelo número de fogo;</li><li>ter relatórios de controle da própria frota, por garagem, base ou filial.</li></ul>
      <p class="sub mini">Cada local tem até 3 acessos, e tudo fica registrado com o nome de quem fez. Os dados são usados só para atender a sua empresa e não são repassados a terceiros. <button type="button" class="link" data-acao="ver-termo">Ler o termo de uso</button></p>
      <button class="btn cheio" style="margin-top:14px" data-acao="autorizo" data-id="${esc(tk)}">${ICO.ok} Autorizo</button>
      <p class="sub mini" style="text-align:center;margin-top:8px">Se você não reconhece este pedido, é só ignorar.</p>`);
  }

  function telaPendente() {
    const c = st.perfil.cadastro || {}; window.scrollTo(0, 0);
    if (st.perfil.empresa_id) {
      $app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa"><h2>Acesso desligado</h2><p class="sub">O seu acesso${c.empresa ? ` à conta da <b>${esc(c.empresa)}</b>` : ""} foi desligado. Para voltar a usar, fale com o seu vendedor da Alta Performance.</p><button class="btn cheio" data-acao="verificar">${ICO.att} Verificar de novo</button><div style="text-align:center"><button type="button" class="link" data-acao="sair">Sair</button></div></div></div>`;
      return;
    }
    $app.innerHTML = `<div class="login">${cabLogin()}<div class="caixa"><h2>Cadastro recebido</h2>
      <p class="sub">Olá${nome1() ? ", " + esc(nome1()) : ""}! ${c.empresa ? `O cadastro da <b>${esc(c.empresa)}</b> chegou.` : "O seu cadastro chegou."} Veja o que falta para começar:</p>
      ${Guia.acesso(c.autorizacao && c.autorizacao.autorizado_em ? 2 : 1, c.autorizacao)}
      <button class="btn azul cheio" style="margin-top:14px" data-acao="verificar">${ICO.att} Já foi liberado? Verificar</button>
      <button class="btn sec cheio" style="margin-top:10px" data-acao="demo">Conhecer o app</button>${FONE}
      <div style="text-align:center"><button type="button" class="link" data-acao="sair">Sair</button></div></div></div>`;
    if (API.ouvirPerfil) API.ouvirPerfil(() => entrar());
  }

  // ------------------------------------------------------------ telas do app
  function topo(titulo, sub, comVolta) {
    return `${faixaDemo()}<header class="topo">${comVolta ? `<button class="ico-btn" data-acao="voltar" aria-label="Voltar">${ICO.volta}</button>` : ""}
      <div class="tit"><span>${esc(titulo)}</span>${sub ? `<small>${esc(sub)}</small>` : ""}</div>
      ${comVolta ? `<button class="ico-btn" data-acao="atualizar" aria-label="Atualizar">${ICO.att}</button>` : ""}<button class="ico-btn" data-acao="ajuda" data-tour="ajuda" aria-label="Ajuda">${ICO.ajuda}</button>${comVolta ? "" : `<button class="ico-btn" data-acao="sair" aria-label="Sair">${ICO.sair}</button>`}</header>`;
  }
  function render() {
    if (!st.perfil || !st.empresa) return;
    const t = st.tela;
    if (t === "onde") return telaOnde();
    if (t === "pedido") return telaPedido(st.arg);
    if (t === "pneus") return telaPneus();
    if (t === "pneu") return telaPneu(st.arg);
    const semV = completo() && !(st.veiculos || []).length;
    if (t === "painel" && semV) return telaVazia("Painel do gestor", "painel");
    if (t === "relatorios" && semV && st.relAba !== "recap") return telaVazia("Relatórios", "relfrota", window.Rel.abas());
    if (t === "relatorios" && (!completo() || st.relAba === "recap") && !st.pedidos.some((p) => p.coletado_em)) return telaVazia("Relatórios", "relatorios", completo() ? window.Rel.abas() : "");
    if (t === "relatorios") return (completo() && st.relAba !== "recap") ? window.Rel.telaRelFrota() : telaRelatorios();
    if (t === "custos" && completo()) return window.Rel.telaCustos();
    if (t === "painel" && completo()) return window.Rel.telaPainel();
    if (t === "coleta") return telaColeta(st.arg);
    if (t === "empresa") return telaEmpresa();
    if (t === "local") return telaLocal(st.arg);
    if (completo() || API.demo) {
      if (t === "frota") return window.Frota.telaFrota();
      if (t === "veiculo") return window.Frota.telaVeiculo(st.arg);
      if (t === "veic-form") return window.Frota.telaVeicForm(st.arg);
      if (t === "mov") return window.Frota.telaMov(st.arg);
      if (t === "insp") return window.Insp.telaInsp(st.arg);
      if (t === "atencao") return window.Insp.telaAtencao();
    }
    return telaInicio();
  }

  function telaVazia(tit, k, antes) { $app.innerHTML = `${topo(tit, st.empresa.nome, true)}<main class="pag">${antes || ""}${Guia.vazio(k)}</main>`; }
  function telaInicio() {
    const ps = st.pedidos, h = hoje();
    const andam = ps.filter(ativo), naRota = ps.filter((p) => p.status === "Em rota de devolução" && !(p.ocorrencia_entrega && p.devolucao_prevista > h));
    const aColetar = ps.filter((p) => ["Solicitado", "Confirmado"].includes(p.status));
    const pneusAlta = andam.filter((p) => ["Coletado", "Em rota de devolução"].includes(p.status)).reduce((s, p) => s + qtdCol(p), 0);
    const ini = h.slice(0, 7) + "-01", noMes = ps.filter((p) => dia(p.devolvido_em) >= ini && p.status === "Devolvido").reduce((s, p) => s + qtdEnt(p), 0);
    const proxCol = aColetar.map((p) => p.coleta_prevista).sort()[0];
    const ls = locaisDe(), vend = st.empresa.vendedor_nome || "o seu vendedor";
    const mini = (p) => `<button class="cartao toca mini-ped" data-ped="${esc(p.id)}"><div class="linha"><span class="num" style="font-size:20px">Ped. nº ${num(p.num)}</span>${tag(p)}</div>
      <div class="datas"><span><b>${plural(qtdCol(p) || totalItens(p), "pneu", "pneus")}</b>${p.locais && (st.empresa.locais || []).length > 1 ? " · " + esc(p.locais.nome) : ""}</span><span>${p.devolvido_em ? "" : p.coletado_em ? `Entrega <b>${fDS(p.devolucao_prevista)}</b>` : `Coleta <b>${fDS(p.coleta_prevista)}</b>`}</span></div>${passos(p)}</button>`;
    $app.innerHTML = `${topo(st.empresa.nome, `Olá, ${nome1() || "bem-vindo"}${meuLocal() ? " · " + nomeLocal(meuLocal()) : ""}`)}
    <main class="pag ini"><div class="ini-a">
      ${naRota.length ? `<div class="ok-box" style="margin:0 0 12px">${ICO.caminhao.replace("<svg", '<svg style="width:20px;height:20px;vertical-align:-4px"')} <b>${plural(naRota.reduce((s, p) => s + qtdEnt(p), 0), "pneu está", "pneus estão")} a caminho</b> da sua empresa.</div>` : ""}
      <button class="pedir-g" data-ir="coleta" data-tour="coleta"><span class="ic">${ICO.caminhao}</span><div><b>Pedir coleta</b><small>${proxCol ? `Próxima coleta marcada: ${fDS(proxCol)}` : "Pneus para recapagem: medida e quantidade"}</small></div><span class="seta">›</span></button>
      ${Guia.cartaoPassos()}
      <section data-tour="onde"><div class="h3 linha"><span>Onde estão meus pneus</span>${andam.length ? `<span class="sub mini">${plural(andam.length, "pedido", "pedidos")}${pneusAlta ? ` · ${pneusAlta} na Alta` : ""}</span>` : ""}</div>
      ${andam.length ? andam.slice(0, 3).map(mini).join("") : `<div class="cartao vazio-ini">${ICO.pino}<div>Nenhum pedido em andamento.<br><span class="sub mini">Quando você pedir coleta, acompanha aqui cada etapa, até a entrega.</span></div></div>`}
      ${ps.length ? `<button class="btn sec cheio" data-ir="onde">${andam.length > 3 ? `Ver os ${andam.length} pedidos` : "Ver todos os pedidos"} ›</button>` : ""}</section></div><div class="ini-b">
      ${completo() ? (() => { const L = window.Insp.alertas(), r = L.filter((y) => y.x.sem === "r").length; if (!L.length) return "";
        return `<button class="faixa-at ${r ? "r" : "a"}" data-ir="atencao"><span class="ic">!</span><div><b>${r ? plural(r, "pneu", "pneus") + " para coletar (3 mm ou menos)" : plural(L.length, "pneu pede", "pneus pedem") + " atenção"}</b><small>${r && L.length > r ? `e mais ${L.length - r} para acompanhar · ` : ""}toque para ver</small></div><span class="seta">›</span></button>`; })() : ""}
      ${completo() ? (() => { const vs = st.veiculos || [], tot = vs.reduce((a, v) => a + window.Frota.posicoes(v.tipo).length - 1, 0), m = st.pneus.filter((p) => p.veiculo_id && p.posicao !== "EST").length;
        return `<button class="faixa-emp frota-b" data-ir="frota" data-tour="frota"><span class="ic">${ICO.caminhao}</span><div><b>Minha frota</b><small>${vs.length ? `${plural(vs.length, "veículo", "veículos")} · ${fmt(m)} de ${fmt(tot)} pneus lançados` : "Cadastre os veículos e lance os pneus montados"}</small></div><span class="seta">›</span></button>`; })() : ""}
      ${completo() && ehDirecao() ? `<button class="faixa-emp pnl-b" data-ir="painel" data-tour="painel"><span class="ic">${ICO.graf}</span><div><b>Painel do gestor</b><small>Visão da frota inteira<span class="so-cel"> · melhor no computador</span></small></div><span class="seta">›</span></button>` : ""}
      <div class="duas-ini">
        <button class="botao-p" data-ir="pneus" data-tour="pneus"><span class="ic">${ICO.pneu}</span><div><b>Meus pneus</b><small>${st.pneus.length ? plural(st.pneus.length, "pneu", "pneus") : "pelo nº de fogo"}</small></div></button>
        <button class="botao-p" data-ir="relatorios" data-tour="relatorios"><span class="ic">${ICO.graf}</span><div><b>Relatórios</b><small>${noMes ? `${noMes} entregues no mês` : "coletas e recapagens"}</small></div></button>
      </div>
      <button class="faixa-emp" data-ir="empresa" data-tour="empresa"><span class="ic">${ICO.predio}</span><div><b>${ehDirecao() ? "Minha empresa" : "Meu local"}</b>
        <small>${ehDirecao() ? `${plural((st.empresa.locais || []).length, "local", "locais")} · responsáveis, frota e acessos` : `${esc((ls[0] || {}).nome || "")} · responsável e frota`}</small></div><span class="seta">›</span></button>
      <button class="btn zap cheio" style="margin-top:12px" data-acao="vendedor">${ICO.zap} Falar com ${esc(vend)}</button>
      <div class="rodape"><button class="link" data-acao="ajuda">Ajuda</button><button class="link" data-acao="ver-termo">Termo de uso</button></div></div>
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
      <div class="datas"><span><b>${plural(qtdCol(p) || tot, "pneu", "pneus")}</b>${p.reprovados ? ` · <span style="color:var(--vermelho)">${p.reprovados} sem recapagem</span>` : ""}</span>${fg.length ? `<span>Nº de fogo: <b>${comN} de ${fg.length}</b></span>` : ""}</div>
      ${p.quem || (p.locais && (st.empresa.locais || []).length > 1) ? `<div class="quem">${p.locais && (st.empresa.locais || []).length > 1 ? `${ICO.pino}<span>${esc(p.locais.nome)}</span>` : ""}${p.quem ? `${ICO.pessoa}<span>${esc(p.quem.nome)}</span>` : ""}</div>` : ""}
      ${passos(p)}</button>`;
  }
  function telaOnde() {
    const F = { andamento: (p) => ativo(p), entregues: (p) => p.status === "Devolvido", todos: () => true };
    const LS2 = ehDirecao() ? st.empresa.locais || [] : [];
    const base = st.pedidos.filter((p) => !st.fLoc || p.local_id === st.fLoc);
    const lista = base.filter(F[st.filtro] || F.andamento);
    const n = (f) => base.filter(F[f]).length;
    $app.innerHTML = `${topo("Onde estão meus pneus", st.empresa.nome, true)}
    <main class="pag">
      ${LS2.length > 1 ? `<select class="sel-local" id="o-loc" aria-label="Local"><option value="">Todos os locais (${LS2.length})</option>${LS2.map((l) => `<option value="${esc(l.id)}" ${st.fLoc === l.id ? "selected" : ""}>${esc(l.nome)}</option>`).join("")}</select>` : ""}
      ${!st.pedidos.length ? Guia.vazio("onde") : `<div class="filtros">${[["andamento", "Em andamento"], ["entregues", "Entregues"], ["todos", "Todos"]].map(([f, r]) => `<button class="${st.filtro === f ? "on" : ""}" data-filtro="${f}">${r} (${n(f)})</button>`).join("")}</div>
      ${lista.length ? lista.map(cartaoPedido).join("") : `<div class="vazio">${ICO.pneu}<div>${st.filtro === "andamento" ? "Nenhum pedido em andamento." : "Nenhum pedido aqui."}</div><button class="btn" style="margin-top:14px" data-ir="coleta">Pedir coleta</button></div>`}`}
    </main>`;
    const so = document.getElementById("o-loc"); if (so) so.onchange = () => { st.fLoc = so.value; render(); };
  }
  function telaPedido(id) {
    const p = st.pedidos.find((x) => x.id === id);
    if (!p) { st.tela = "onde"; return telaOnde(); }
    const fg = fogosDe(p), ed = podeAlterar(p);
    const its = (p.itens || []).map((i) => `<tr><td>${i.qtd}×</td><td>${esc(i.medida)}</td><td>${esc(i.banda === "Definir pela Alta Performance" ? "Banda a definir" : i.banda)}</td></tr>`).join("");
    const linha = (rot, v) => (v ? `<div class="linha" style="padding:6px 0;border-top:1px solid var(--borda)"><span class="sub">${rot}</span><b style="text-align:right">${v}</b></div>` : "");
    $app.innerHTML = `${topo(`Pedido nº ${num(p.num)}`, etapa(p), true)}
    <main class="pag">
      <div class="cartao"><div class="linha"><span class="num">Ped. nº ${num(p.num)}</span>${tag(p)}</div>${p.motivo_equipe && ["Solicitado", "Confirmado"].includes(p.status) ? `<div class="aviso" style="margin-top:10px"><b>A Alta remarcou a coleta para ${fDS(p.coleta_prevista)}.</b><br>Motivo: ${esc(p.motivo_equipe)}</div>` : ""}${p.status === "Em rota de devolução" && p.ocorrencia_entrega ? `<div class="aviso" style="margin-top:10px"><b>Tentamos entregar em ${fDS(dia(p.tentativa_em))}.</b><br>Motivo: ${esc(p.ocorrencia_entrega)}<br>Nova entrega: ${fDS(p.devolucao_prevista)}</div>` : ""}${linhaTempo(p)}
        <div style="margin-top:10px">
        ${linha("Local", esc((p.locais || {}).nome || ""))}
        ${p.quem ? linha("Pedido por", `${esc(p.quem.nome)}<div class="sub mini" style="font-weight:400">${esc(p.quem.funcao || "")}</div>`) : ""}
        ${linha("Pedido feito", fDA(dia(p.criado_em)) + (p.criado_em && p.criado_em.length > 10 ? ` às ${new Date(p.criado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}` : ""))}
        ${(() => { const r = ((st.empresa.locais || []).find((l) => l.id === p.local_id) || {}).responsavel; return r && r.nome ? linha("Responsável do local", `${esc(r.nome)}<div class="sub mini" style="font-weight:400">${esc(r.funcao || "")}</div>`) : ""; })()}
        ${linha(p.coletado_em ? "Coletado" : "Coleta prevista", fDS(p.coletado_em ? dia(p.coletado_em) : p.coleta_prevista))}
        ${p.qtd_coletada != null ? linha("Pneus coletados", fmt(p.qtd_coletada)) : ""}
        ${p.qtd_recebida != null ? linha("Conferidos na Alta", fmt(p.qtd_recebida)) : ""}
        ${p.reprovados ? linha("Sem condição de recapar", `<span style="color:var(--vermelho)">${fmt(p.reprovados)}</span>`) : ""}
        ${p.status === "Cancelado" ? "" : linha(p.devolvido_em ? "Entregue" : "Entrega prevista", fDS(p.devolvido_em ? dia(p.devolvido_em) : p.devolucao_prevista))}
        </div></div>
      <div class="h3">Pneus do pedido</div>
      <div class="cartao"><table class="itens">${its}</table><div class="total"><span>Total</span><span>${plural(totalItens(p), "pneu", "pneus")}</span></div></div>
      <div class="h3">Pneu a pneu ${fg.length ? `· ${fg.filter((x) => x.fogo).length} de ${fg.length} com nº de fogo` : ""}</div>
      ${fg.length && fg.some((r) => r.reprovado) ? `<div class="aviso rp-av"><b>${plural(fg.filter((r) => r.reprovado).length, "pneu sem condição", "pneus sem condição")} de recapar.</b> A carcaça não passou na inspeção; o pneu volta para você como veio. Veja o motivo abaixo.</div>`
        : p.reprovados && !fg.length ? `<div class="aviso rp-av"><b>${plural(p.reprovados, "pneu voltou", "pneus voltaram")} sem recapagem.</b> ${p.obs_entrega ? `Motivo: ${esc(p.obs_entrega)}` : "Para saber o motivo, fale com o vendedor."}</div>` : ""}
      <div class="cartao">${fg.length ? `<div class="lista" style="box-shadow:none;margin:0">${fg.map((r) => { const [sx, cx] = sitNoPedido(p, r); return `<div class="pn pp ${cx}"><span class="fg" style="${r.fogo ? "" : "color:var(--cinza);font-size:18px"}">${r.fogo ? esc(r.fogo) : "sem nº"}</span><div class="meio"><span class="sit">${esc(sx)}</span><small>${esc(desc(r) || "Sem marca e medida")}</small>${r.reprovado ? `<div class="mot">Motivo: ${r.obs ? esc(r.obs) : "fale com o vendedor para saber"}</div>` : ""}</div></div>`; }).join("")}</div>`
        : `<p class="sub" style="margin:0">${podeFogo(p) ? "Ainda sem números de fogo. Se os pneus já estão separados, você pode lançar agora. Se não, o motorista da Alta anota na coleta." : "Os números de fogo deste pedido não foram registrados."}</p>`}
        ${podeFogo(p) ? `<button class="btn sec cheio" style="margin-top:10px" data-acao="lancar-fogos" data-id="${esc(p.id)}">${fg.length ? "Alterar números de fogo" : "Lançar números de fogo"}</button>` : ""}</div>
      <button class="btn zap cheio" data-acao="vendedor" data-id="${esc(p.id)}">${ICO.zap} Falar com o vendedor sobre este pedido</button>
      ${ed ? `<div class="acoes"><button class="btn sec" data-acao="alterar" data-id="${esc(p.id)}">Alterar pedido</button><button class="btn perigo" data-acao="cancelar" data-id="${esc(p.id)}">Cancelar pedido</button></div>
        <p class="sub mini" style="text-align:center">Dá para alterar ou cancelar até ${esc(fTS(R.limiteAlteracao(p, st.cfg, st.feriados)))}.</p>` : ""}
    </main>`;
  }
  const fTS = (t) => (t.slice(11, 16) === "00:00" ? `o fim de ${fDS(R.addDias(t.slice(0, 10), -1))}` : `${fDS(t.slice(0, 10))} às ${t.slice(11, 16)}`);

  // ---------- Pedir coleta (e alterar)
  function linhasPneu(f) {
    const meds = st.medidas;
    return `<div class="cab-itens"><span>Quantidade</span><span>Medida</span><span>Banda</span><span></span></div>
      ${f.itens.map((i, k) => `<div class="item-ed" data-k="${k}">
        <div class="cont qtd"><button type="button" data-menos="${k}" aria-label="Menos um pneu">−</button><input type="number" inputmode="numeric" min="1" max="999" data-c="qtd" value="${esc(i.qtd)}" placeholder="0" aria-label="Quantidade"><button type="button" data-mais="${k}" aria-label="Mais um pneu">+</button></div>
        <select data-c="medida" aria-label="Medida"><option value="">Medida</option>${(i.medida && !meds.includes(i.medida) ? [i.medida] : []).concat(meds).map((m) => `<option ${m === i.medida ? "selected" : ""}>${esc(m)}</option>`).join("")}</select>
        <select data-c="banda" aria-label="Banda">${TIPOS.map((b) => `<option value="${b}" ${b === i.banda ? "selected" : ""}>${b === "Definir pela Alta Performance" ? "Alta define" : b}</option>`).join("")}</select>
        <button type="button" class="rm" data-rm="${k}" aria-label="Tirar linha">×</button></div>`).join("")}
      <p class="sub mini" style="margin:0 2px 8px">Não sabe a banda? Deixe em <b>Alta define</b>. Não achou a medida? Fale com o seu vendedor.</p>`;
  }
  function telaColeta(id) {
    const p = id ? st.pedidos.find((x) => x.id === id) : null;
    if (id && (!p || !podeAlterar(p))) { toast("Este pedido não pode mais ser alterado."); st.tela = "onde"; return telaOnde(); }
    const locais = locaisDe();
    let datas = R.datasDisponiveis(st.cfg, st.feriados, 10);
    if (p && !datas.includes(p.coleta_prevista)) datas = [p.coleta_prevista].concat(datas);
    const f = st._form && st._form.id === (p ? p.id : null) ? st._form : (st._form = { id: p ? p.id : null, chave: novaChave(), local: p ? p.local_id : meuLocal() || (locais[0] || {}).id, data: p ? p.coleta_prevista : datas[0],
      itens: p ? p.itens.map((i) => ({ qtd: i.qtd, medida: i.medida, banda: i.banda })) : [{ qtd: "", medida: st.medidas[0] || "", banda: TIPOS[4] }], L: p ? fogosDe(p) : [], vozAberta: !!(p && fogosDe(p).length) });
    const total = () => f.itens.reduce((s, i) => s + (+i.qtd || 0), 0);
    $app.innerHTML = `${topo(p ? `Alterar pedido nº ${num(p.num)}` : "Pedir coleta", st.empresa.nome, true)}
    <main class="pag">
      ${st._pend === f ? `<div class="aviso" style="margin:0 0 12px"><b>Este pedido pode não ter chegado.</b> A internet falhou no envio. Confira e envie de novo: o app não repete o pedido.</div>` : ""}
      <div class="cartao">
        ${locais.length > 1 ? `<label for="p-local" style="margin-top:0">Local de coleta</label><select id="p-local">${locais.map((l) => `<option value="${l.id}" ${l.id === f.local ? "selected" : ""}>${esc(l.nome)}${l.cidade ? " · " + esc(l.cidade) : ""}</option>`).join("")}</select>`
          : `<div class="sub">Local: <b>${esc((locais[0] || {}).nome || "—")}</b></div>`}
        <div class="sub mini" style="margin-top:6px">${ICO.pessoa.replace("<svg", '<svg style="width:16px;height:16px;vertical-align:-3px"')} Pedido em nome de <b>${esc((st.perfil.cadastro || {}).nome || "")}</b></div>
        <label>Dia da coleta</label>
        <div class="chips">${datas.map((d) => `<button type="button" class="chip ${d === f.data ? "on" : ""}" data-data="${d}"><small>${SEM[R.diaSemana(d)]}</small><b>${d.slice(8, 10)}</b><small>${MES[+d.slice(5, 7) - 1]}</small></button>`).join("")}</div>
        <div class="sub mini">Entrega prevista: <b id="p-ent">${fDS(R.maisUteis(f.data, st.cfg.dias_devolucao, st.feriados))}</b></div>
        <label>Pneus</label>
        <div id="p-itens">${linhasPneu(f)}</div>
        <button type="button" class="btn sec cheio" id="p-add">${ICO.mais} Outra medida ou banda</button>
        <div id="p-total"></div>
      </div>
      <div class="cartao">
        <div class="linha"><div><b style="font:700 21px var(--fn);color:var(--azul)">Números de fogo e DOT</b><div class="sub mini">Opcional. Se não lançar, o motorista anota na coleta.</div></div></div>
        ${f.vozAberta ? `<div id="v-voz"></div>` : `<button class="btn sec cheio" style="margin-top:10px" id="p-voz">Lançar agora (digitando ou falando)</button>`}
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
    const sl = document.getElementById("p-local"); if (sl) sl.onchange = ler;
    document.querySelectorAll("[data-data]").forEach((b) => (b.onclick = () => { f.data = b.dataset.data; document.querySelectorAll("[data-data]").forEach((x) => x.classList.toggle("on", x === b)); document.getElementById("p-ent").textContent = fDS(R.maisUteis(f.data, st.cfg.dias_devolucao, st.feriados)); }));
    document.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { ler(); f.itens.splice(+b.dataset.rm, 1); if (!f.itens.length) f.itens.push({ qtd: "", medida: "", banda: TIPOS[4] }); telaColeta(id); }));
    document.querySelectorAll('[data-c="qtd"]').forEach((el) => (el.oninput = () => { ler(); pintaTotal(); }));
    const passo = (k, d) => { ler(); const it = f.itens[k]; it.qtd = Math.max(0, Math.min(999, (parseInt(it.qtd, 10) || 0) + d)) || ""; const el = document.querySelector(`.item-ed[data-k="${k}"] [data-c="qtd"]`); if (el) el.value = it.qtd; pintaTotal(); };
    document.querySelectorAll("[data-mais]").forEach((b) => (b.onclick = () => passo(+b.dataset.mais, 1)));
    document.querySelectorAll("[data-menos]").forEach((b) => (b.onclick = () => passo(+b.dataset.menos, -1)));
    document.querySelectorAll('[data-c="medida"],[data-c="banda"]').forEach((el) => (el.onchange = ler));
    document.getElementById("p-add").onclick = () => { ler(); const u = f.itens[f.itens.length - 1]; f.itens.push({ qtd: "", medida: u ? u.medida : "", banda: u ? u.banda : TIPOS[4] }); telaColeta(id); };
    const bv = document.getElementById("p-voz"); if (bv) bv.onclick = () => { ler(); f.vozAberta = true; telaColeta(id); setTimeout(() => { const t = document.getElementById("vzT"); if (t) t.focus(); }, 50); };
    if (f.vozAberta) pintaVoz = window.Lanca.caixa(document.getElementById("v-voz"), f.L, { ped: () => pedDe(f.itens), meds: () => st.medidas, banda: (me) => (f.itens.find((i) => i.medida === me) || {}).banda || "" });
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
      if (n && !(await window.Lanca.conferir(f.L, pedDe(itens)))) return;
      b.disabled = true; b.textContent = "Enviando…";
      try {
        // 1º grava; só depois atualiza a lista. O código f.chave faz o servidor reconhecer o mesmo pedido se o envio se repetir.
        const pid = await API.salvarPedido(f.id, f.local, f.data, itens, f.chave);
        const tinha = p ? fogosDe(p).length : 0;
        let msg = p ? "Pedido alterado." : "Pedido enviado! A Alta Performance já recebeu.", ruim = false;
        if (n || tinha) { try { await API.registrarFogos(pid || f.id, envia(f.L)); } catch (e) { ruim = true; msg = "Pedido salvo, mas os números de fogo não: " + erroTxt(e) + " Abra o pedido e lance de novo."; } }
        st._form = null; st._pend = null;
        try { await carregar(); } catch (e) { if (!ruim) msg += " A lista atualiza quando a internet voltar."; }
        st.filtro = "andamento"; history.replaceState({ tela: "onde", n: (history.state || {}).n }, ""); st.tela = "onde"; render(); window.scrollTo(0, 0); toast(msg, ruim);
      } catch (e) { b.disabled = false; b.innerHTML = `${ICO.ok} ${p ? "Salvar alterações" : "Enviar pedido"}`; if (semRede(e) && !p) st._pend = f; erro(semRede(e) ? "A internet falhou e não sei se o pedido chegou. Toque em enviar de novo quando tiver sinal: o app não repete o pedido." : erroTxt(e)); }
    };
  }
  // medidas do pedido com quantidade (para o contador "4/6" do lançamento)
  const pedDe = (itens) => { const m = {}; (itens || []).forEach((i) => { if (i.medida) m[i.medida] = (m[i.medida] || 0) + (parseInt(i.qtd, 10) || 0); }); return Object.entries(m).map(([medida, qtd]) => ({ medida, qtd })); };
  const envia = (L) => L.map((r) => ({ fogo: up(r.fogo), marca: r.marca || "", modelo: r.modelo || "", medida: r.medida || "", banda: r.banda || "", dot: r.dot || "", sem_marcacao: !up(r.fogo) }));
  function validaLista(L) {
    const vs = L.map((r) => up(r.fogo)).filter(Boolean), rep = vs.find((v, i) => vs.indexOf(v) !== i);
    if (rep) return "Número de fogo repetido: " + rep;
    const d = L.find((r) => r.dot && !window.Lanca.dotOk(r.dot)); if (d) return `DOT inválido no pneu ${d.fogo || "sem número"}: ${d.dot}. São 4 números: semana e ano, ex.: 2524.`;
    const c = L.find((r) => !window.Lanca.fogoOk(up(r.fogo))); if (c) return `Número de fogo ${c.fogo}: tem de ter de 5 a 9 dígitos.`;
    return "";
  }
  // Lançar/alterar só os números de fogo de um pedido
  function formFogos(id) {
    const p = st.pedidos.find((x) => x.id === id); if (!p) return;
    const veio = JSON.stringify(fogosDe(p)), g = (st._fg = st._fg || {}), L = g[id] && g[id].veio === veio ? g[id].L : (g[id] = { veio, L: fogosDe(p) }).L;
    const fol = abrirModal(`<h2>Números de fogo · nº ${num(p.num)}</h2><p class="sub" style="margin-top:-4px">${plural(totalItens(p), "pneu", "pneus")} no pedido</p><div id="v-voz"></div><div id="f-erro"></div>
      <div class="acoes fixas"><button class="btn sec" data-r="0">Voltar</button><button class="btn" data-r="1">${ICO.ok} Salvar</button></div>`);
    window.Lanca.caixa(document.getElementById("v-voz"), L, { ped: () => pedDe(p.itens || []), meds: () => st.medidas, banda: (me) => ((p.itens || []).find((i) => i.medida === me) || {}).banda || "" });
    if (JSON.stringify(L) !== veio) document.getElementById("f-erro").innerHTML = '<div class="aviso">Os números que você já tinha lançado estão aqui. Falta salvar.</div>';
    fol.querySelector('[data-r="0"]').onclick = fecharModal;
    fol.querySelector('[data-r="1"]').onclick = async (ev) => {
      const bt = ev.currentTarget; const v = validaLista(L); if (v) { document.getElementById("f-erro").innerHTML = `<div class="erro">${esc(v)}</div>`; return; }
      if (L.length && !(await window.Lanca.conferir(L, pedDe(p.itens || [])))) return;
      bt.disabled = true;
      try { await API.registrarFogos(p.id, envia(L)); delete st._fg[id]; fecharModal(); toast("Números de fogo salvos."); await recarregar(); }
      catch (e) { bt.disabled = false; document.getElementById("f-erro").innerHTML = `<div class="erro">${esc(erroTxt(e))}</div>`; }
    };
  }

  // ---------- Minha empresa: dados, autorização, locais (responsável e frota) e acessos
  async function telaEmpresa() {
    const e = st.empresa, au = e.autorizacao || {}, md = MODOS[e.modo] || MODOS.coleta, dir = ehDirecao();
    const ls = locaisDe();
    $app.innerHTML = `${topo(dir ? "Minha empresa" : "Meu local", e.nome, true)}
    <main class="pag">
      ${dir ? `<div class="cartao">
        <div class="linha" style="align-items:flex-start;flex-wrap:wrap"><div style="min-width:0;flex:1 1 220px"><div class="num" style="font-size:24px">${esc(e.razao_social || e.nome)}</div>
          <div class="sub mini">${e.cnpj ? "CNPJ " + esc(e.cnpj) : "CNPJ não informado"}</div></div><span class="tag t-con">${esc(md[0])}</span></div>
        ${endTxt(e) ? `<div class="end">${ICO.pino}<span>${esc(endTxt(e))}</span></div>` : ""}
        <div class="aut ${au.autorizado_em ? "ok" : "esp"}">${ICO.escudo}<div>${au.autorizado_em
          ? `<b>Autorizado por ${esc(au.nome)}</b><small>${esc(au.cargo || "")} · em ${fDA(dia(au.autorizado_em))}</small>`
          : `<b>Falta a autorização da direção</b><small>${au.nome ? `Envie o pedido para ${esc(au.nome)} (${esc(au.cargo || "direção")}) no botão abaixo` : "A direção da empresa precisa autorizar o uso"}</small>`}</div></div>
        ${au.autorizado_em ? "" : `<button class="btn zap cheio" style="margin-top:10px" data-acao="pedir-aut">${ICO.zap} Enviar pedido de autorização</button>`}
      </div>` : ""}
      <div class="h3 linha"><span>${dir ? `Locais de coleta e gestão (${ls.length})` : "Meu local"}</span>${dir ? `<button class="btn mini-btn" data-acao="local">${ICO.mais} Novo local</button>` : ""}</div>
      ${ls.length ? ls.map(cartaoLocal).join("") : `<div class="vazio">${ICO.pino}<div>Nenhum local cadastrado.<br>Cada garagem, base ou filial é um local, com o seu responsável.</div></div>`}
      ${dir ? `<div class="h3">Acessos ao app</div><div class="cartao" id="e-acessos"><div class="carregando" style="padding:14px 0"><div class="gira"></div></div></div>
      <p class="sub mini" style="margin:0 2px">Até 3 acessos por local. A direção vê todos os locais; quem é de um local vê só o dele. Todo pedido fica registrado com o nome de quem fez.</p>` : ""}
      ${API.demo ? `<div class="cartao demo-vc"><b>Demonstração · ver como</b><div class="opc" style="margin-top:8px"><button class="${dir ? "on" : ""}" data-acao="ver-como">Direção</button>${(e.locais || []).slice(0, 2).map((l) => `<button class="${meuLocal() === l.id ? "on" : ""}" data-acao="ver-como" data-id="${esc(l.id)}">Responsável · ${esc(l.nome)}</button>`).join("")}</div></div>` : ""}
    </main>`;
    if (dir) {
      try {
        const A = await API.acessos(), box = document.getElementById("e-acessos"); if (!box) return;
        const grupos = [[null, "Direção (todos os locais)"]].concat((e.locais || []).map((l) => [l.id, l.nome]));
        box.innerHTML = grupos.map(([id, nm]) => { const g = A.filter((a) => (a.local_id || null) === id); if (!g.length && id === null) return "";
          return `<div class="ac-g"><div class="ac-t"><span>${esc(nm)}</span>${id ? `<em class="${g.length >= 3 ? "cheio" : ""}">${g.length} de 3</em>` : ""}</div>
          ${g.length ? g.map((a) => `<div class="ac">${ICO.pessoa}<div><b>${esc(a.nome)}</b><small>${esc(a.funcao || "")} · ${esc(a.email || "")}</small></div></div>`).join("") : `<div class="sub mini" style="padding:4px 0 8px">Ninguém com acesso ainda.</div>`}</div>`; }).join("");
      } catch (er) { const box = document.getElementById("e-acessos"); if (box) box.innerHTML = `<div class="sub">${esc(erroTxt(er))}</div>`; }
    }
  }
  function cartaoLocal(l) {
    const r = l.responsavel || {}, t = frotaTot(l.frota), and = st.pedidos.filter((p) => p.local_id === l.id && ativo(p)).length;
    return `<div class="cartao loc">
      <div class="linha" style="align-items:flex-start"><div style="min-width:0"><div class="num" style="font-size:23px">${esc(l.nome)}</div>${endTxt(l) ? `<div class="sub mini">${esc(endTxt(l))}</div>` : ""}</div>
        <button class="ico-btn claro" data-acao="local" data-id="${esc(l.id)}" aria-label="Editar ${esc(l.nome)}">${ICO.lapis}</button></div>
      <div class="resp ${r.nome ? "" : "falta"}">${ICO.pessoa}<div>${r.nome ? `<b>${esc(r.nome)}</b><small>${esc(r.funcao || "Responsável")}${r.whatsapp ? " · " + esc(telTxt(r.whatsapp)) : ""}</small>` : `<b>Sem responsável</b><small>Cadastre quem responde pelos pneus deste local</small>`}</div>
        ${r.whatsapp ? `<a class="zap-b" href="https://wa.me/${zapNum(r.whatsapp)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(r.nome)}">${ICO.zap}</a>` : ""}</div>
      <div class="loc-n"><div><b>${t.carros ? fmt(t.carros) : "—"}</b><span>veículos</span></div><div><b>${t.pneus ? fmt(t.pneus) : "—"}</b><span>pneus rodando</span></div><div><b>${fmt(and)}</b><span>pedidos em andamento</span></div></div>
      ${!t.carros ? `<button class="link" style="padding:6px 0 0;min-height:36px" data-acao="local" data-id="${esc(l.id)}">Informar a frota deste local</button>` : ""}
    </div>`;
  }
  function telaLocal(id) {
    const novo = !id || id === "novo", l0 = novo ? null : (st.empresa.locais || []).find((x) => x.id === id);
    if (!novo && !l0) { st.tela = "empresa"; return telaEmpresa(); }
    if (!ehDirecao() && (novo || l0.id !== meuLocal())) { st.tela = "empresa"; return telaEmpresa(); }
    const f = st._loc && st._loc.k === id ? st._loc : (st._loc = { k: id, id: l0 ? l0.id : null, nome: l0 ? l0.nome : "", endereco: l0 ? l0.endereco || "" : "", bairro: l0 ? l0.bairro || "" : "", cidade: l0 ? l0.cidade || "" : "",
      responsavel: Object.assign({ nome: "", funcao: FUNCOES[0], whatsapp: "" }, (l0 && l0.responsavel) || {}),
      frota: VEIC.map((v) => ({ tipo: v[0], qtd: +(((l0 && l0.frota) || []).find((x) => x.tipo === v[0]) || {}).qtd || 0 })) });
    const r = f.responsavel;
    const campo = (k, rot, extra, o) => `<label for="lc-${k}">${rot}</label><input id="lc-${k}" value="${esc((o || f)[k] || "")}" ${extra || ""}>`;
    $app.innerHTML = `${topo(novo ? "Novo local" : "Editar local", st.empresa.nome, true)}
    <main class="pag">
      <div class="cartao">
        <div class="sec-t">${ICO.pino} Local</div>
        ${campo("nome", "Nome do local *", 'maxlength="80" placeholder="Ex.: Garagem Centro, Base Caxias"')}
        ${novo && ehDirecao() ? `<button type="button" class="link" style="padding:6px 0;min-height:36px" id="lc-mesmo">Usar o endereço da empresa</button>` : ""}
        ${campo("endereco", "Endereço *", 'maxlength="160" autocomplete="street-address"')}
        <div class="dupla"><div>${campo("bairro", "Bairro", 'maxlength="80"')}</div><div>${campo("cidade", "Cidade *", 'maxlength="80"')}</div></div>
      </div>
      <div class="cartao">
        <div class="sec-t">${ICO.pessoa} Responsável pelos pneus</div>
        <p class="sub mini" style="margin:2px 0 0">Quem responde pelo envio, pelo recebimento e pelos números de fogo deste local.</p>
        ${campo("rnome", "Nome *", 'maxlength="80" autocomplete="name"', { rnome: r.nome })}
        <label>Função *</label><div class="opc" id="lc-func">${FUNCOES.map((fn) => `<button type="button" class="${fn === r.funcao ? "on" : ""}" data-f="${esc(fn)}">${esc(fn)}</button>`).join("")}</div>
        ${campo("rzap", "WhatsApp *", 'type="tel" inputmode="tel" maxlength="20" placeholder="(21) 99999-9999"', { rzap: r.whatsapp })}
      </div>
      <div class="cartao">
        <div class="sec-t">${ICO.caminhao} Frota deste local</div>
        <p class="sub mini" style="margin:2px 0 8px">Quantos veículos de cada tipo. Dá para preencher depois.</p>
        <div id="lc-frota"></div>
      </div>
      <div id="lc-erro"></div>
      <div class="acoes"><button class="btn sec" data-acao="voltar">Voltar</button><button class="btn" id="lc-ok">${ICO.ok} Salvar local</button></div>
    </main>`;
    const pintaFrota = () => {
      const t = frotaTot(f.frota);
      document.getElementById("lc-frota").innerHTML = f.frota.map((x, i) => { const v = VEIC_N[x.tipo];
        return `<div class="fr ${x.qtd ? "on" : ""}"><div class="fr-n"><b>${esc(v[1])}</b><small>${v[2]} pneus${x.qtd ? ` · ${fmt(x.qtd * v[2])} no total` : ""}</small></div>
          <div class="cont"><button type="button" data-m="${i}" aria-label="Menos ${esc(v[1])}">−</button><input type="number" inputmode="numeric" min="0" max="999" data-q="${i}" value="${x.qtd || ""}" placeholder="0" aria-label="Quantidade de ${esc(v[1])}"><button type="button" data-p="${i}" aria-label="Mais ${esc(v[1])}">+</button></div></div>`; }).join("")
        + `<div class="total"><span>${plural(t.carros, "veículo", "veículos")}</span><span>${plural(t.pneus, "pneu", "pneus")}</span></div>`;
      const B = document.getElementById("lc-frota");
      B.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { const x = f.frota[+b.dataset.m]; x.qtd = Math.max(0, (+x.qtd || 0) - 1); pintaFrota(); }));
      B.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => { const x = f.frota[+b.dataset.p]; x.qtd = Math.min(999, (+x.qtd || 0) + 1); pintaFrota(); }));
      B.querySelectorAll("[data-q]").forEach((el) => (el.onchange = () => { f.frota[+el.dataset.q].qtd = Math.max(0, Math.min(999, parseInt(el.value, 10) || 0)); pintaFrota(); }));
    };
    const ler = () => { ["nome", "endereco", "bairro", "cidade"].forEach((k) => (f[k] = document.getElementById("lc-" + k).value.trim())); r.nome = document.getElementById("lc-rnome").value.trim(); r.whatsapp = document.getElementById("lc-rzap").value.trim(); };
    document.querySelectorAll("#lc-func [data-f]").forEach((b) => (b.onclick = () => { document.querySelectorAll("#lc-func [data-f]").forEach((x) => x.classList.toggle("on", x === b)); r.funcao = b.dataset.f; }));
    const bm = document.getElementById("lc-mesmo"); if (bm) bm.onclick = () => { ler(); const e = st.empresa; f.endereco = e.endereco || ""; f.bairro = e.bairro || ""; f.cidade = e.cidade || ""; telaLocal(id); };
    pintaFrota();
    document.getElementById("lc-ok").onclick = async (ev) => {
      ler(); const erro = (m) => { document.getElementById("lc-erro").innerHTML = `<div class="erro">${esc(m)}</div>`; document.getElementById("lc-erro").scrollIntoView({ block: "center" }); };
      if (!f.nome) return erro("Dê um nome ao local.");
      if (!f.endereco || !f.cidade) return erro("Informe o endereço e a cidade do local.");
      if (!r.nome) return erro("Informe o nome do responsável pelos pneus.");
      if (!zapNum(r.whatsapp)) return erro("Informe o WhatsApp do responsável com DDD.");
      const b = ev.currentTarget; b.disabled = true; b.textContent = "Salvando…";
      try {
        await API.salvarLocal({ id: f.id, nome: f.nome, endereco: f.endereco, bairro: f.bairro, cidade: f.cidade, responsavel: { nome: r.nome, funcao: r.funcao, whatsapp: zapNum(r.whatsapp).slice(2) }, frota: f.frota.filter((x) => x.qtd > 0) });
        try { st.empresa = await pegaEmpresa(); } catch (e) { if (!semRede(e)) throw e; }
        st._loc = null; toast(novo ? "Local cadastrado." : "Local salvo.");
        history.back();
      } catch (e) { b.disabled = false; b.innerHTML = `${ICO.ok} Salvar local`; erro(erroTxt(e)); }
    };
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
    $app.innerHTML = `${topo("Meus pneus", !st.pneus.length ? st.empresa.nome : `${plural(st.pneus.length, "pneu", "pneus")} · ${plural(recs, "recapagem", "recapagens")}${med != null ? ` · idade média ${med.toFixed(1).replace(".", ",")} anos` : ""}`, true)}
    <main class="pag">
      ${st.pneus.length ? `<div class="busca">${ICO.lupa}<input id="b-pn" type="search" placeholder="Número de fogo, marca ou medida" value="${esc(st.busca)}" autocapitalize="characters" autocomplete="off" aria-label="Buscar pneu"></div>
      <div class="filtros">${[["todos", "Todos"], ["alta", "Na Alta"], ["frota", "Na frota"], ["sem", "Sem recapagem"]].map(([f, r]) => `<button class="${st.fPn === f ? "on" : ""}" data-fpn="${f}">${r} (${n(f)})</button>`).join("")}</div>
      <div id="l-pn">${listaPneus(lista)}</div>`
      : Guia.vazio("pneus")}
    </main>`;
    const b = document.getElementById("b-pn");
    if (b) b.oninput = () => { st.busca = b.value; const q2 = up(st.busca); document.getElementById("l-pn").innerHTML = listaPneus(base.filter((pn) => !q2 || up(pn.fogo).includes(q2) || up(pn.medida).includes(q2) || up(pn.marca).includes(q2) || up(pn.modelo).includes(q2))); };
  }
  const mont = (pn) => { const v = pn.veiculo_id && (st.veiculos || []).find((x) => x.id === pn.veiculo_id); return v ? "Montado · " + window.Frota.nomeV(v) : "Na frota"; };
  function listaPneus(ls) {
    if (!ls.length) return `<div class="vazio">${ICO.lupa}<div>Nenhum pneu encontrado.</div></div>`;
    const mx = 150;
    return `<div class="lista">${ls.slice(0, mx).map((pn) => { const u = ultPneu(pn), v = recapsPneu(pn);
      return `<button class="pn" data-pn="${esc(pn.id)}"><span class="fg">${esc(pn.fogo)}</span><div class="meio"><b style="font-weight:600;font-size:15px">${esc(u ? sitPneu(u) : mont(pn))}</b><small>${esc(desc(pn) || "Sem marca e medida")}</small></div><div class="vid">${v}<small>${v === 1 ? "recap." : "recaps."}</small></div></button>`; }).join("")}</div>
      ${ls.length > mx ? `<p class="sub mini" style="text-align:center">Mostrando ${mx} de ${ls.length}. Busque pelo número.</p>` : ""}`;
  }
  function telaPneu(id) {
    const pn = st.pneus.find((x) => x.id === id);
    if (!pn) { st.tela = "pneus"; return telaPneus(); }
    const H = histPneu(pn), u = H[0], idd = idadeTxt(pn.dot);
    const vm = pn.veiculo_id && (st.veiculos || []).find((v) => v.id === pn.veiculo_id);
    const mvs = (st.movs || []).filter((m) => m.pneu_sai === pn.id || m.pneu_entra === pn.id).sort((a, b) => (b.criado_em || "").localeCompare(a.criado_em || ""));
    const info = (r, v) => `<div class="kpi" style="padding:10px 12px"><span>${r}</span><div style="font:700 22px var(--fn);color:var(--azul)">${v || "—"}</div></div>`;
    $app.innerHTML = `${topo(`Pneu ${pn.fogo}`, u ? sitPneu(u) : "", true)}
    <main class="pag">
      <div class="kpis">
        ${info("Marca", esc(pn.marca))}${info("Modelo", esc(pn.modelo))}
        ${info("Medida", esc(pn.medida))}${info("DOT (fabricação)", pn.dot ? esc(pn.dot === "ILEGIVEL" ? "Ilegível" : pn.dot.length === 4 ? `${pn.dot.slice(0, 2)}/${pn.dot.slice(2)}` : pn.dot) + (idd ? `<div class="sub mini" style="font:400 13px Roboto,sans-serif">${idd}</div>` : "") : "—")}
        ${info("Recapagens na Alta", fmt(recapsPneu(pn)))}${info("Situação", esc(u ? sitPneu(u) : "—"))}
      </div>
      ${vm ? `<button class="faixa-emp frota-b" data-veic="${esc(vm.id)}"><span class="ic">${ICO.caminhao}</span><div><b>Montado no ${esc(window.Frota.nomeV(vm))}</b><small>${esc(pn.posicao)} · ${esc(window.Frota.lblPos(vm.tipo, pn.posicao))}</small></div><span class="seta">›</span></button>` : ""}
      ${completo() ? window.Insp.cardVida(pn) + (pn.veiculo_id ? window.Rel.cardCusto(pn) : "") : ""}
      ${mvs.length ? `<div class="h3">Movimentos na frota</div><div class="cartao"><div class="hist">${mvs.map((m) => { const vv = (st.veiculos || []).find((v) => v.id === m.veiculo_id);
        const t = { instalacao: "Instalado", troca: m.pneu_sai === pn.id ? "Retirado na troca" : "Instalado na troca", rodizio: "Rodízio", retirada: "Retirado" }[m.tipo];
        return `<div class="${m.pneu_sai === pn.id && m.tipo !== "rodizio" ? "rp" : ""}"><b>${t} · ${esc(vv ? window.Frota.nomeV(vv) : "")} ${esc(m.tipo === "rodizio" ? m.posicao + " → " + m.posicao_destino : m.posicao)}</b><div class="sub mini">${esc([fDA(m.data), m.km ? fmt(m.km) + " km" : "", m.sulco_sai != null && m.pneu_sai === pn.id ? String(m.sulco_sai).replace(".", ",") + " mm" : "", m.motivo].filter(Boolean).join(" · "))}</div></div>`; }).join("")}</div></div>` : ""}
      <div class="h3">Histórico de recapagem</div>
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
    const den = (d) => d && d >= per.ini && d <= per.fim, lid = window.Rel ? window.Rel.locSel() : "";
    const PS = lid ? st.pedidos.filter((p) => p.local_id === lid) : st.pedidos;
    const col = PS.filter((p) => den(dia(p.coletado_em)) && p.status !== "Cancelado");
    const ent = PS.filter((p) => p.status === "Devolvido" && den(dia(p.devolvido_em)));
    const feitos = PS.filter((p) => den(dia(p.criado_em)));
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
    const RL = window.Rel, cp = completo(), lid = RL.locSel();
    $app.innerHTML = `${topo("Relatórios", [st.empresa.nome, lid ? nomeLocal(lid) : "", per.rot].filter(Boolean).join(" · "), true)}
    <main class="pag">
      ${cp ? RL.abas() : ""}${RL.seletorLocal()}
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
      ${cp ? "" : `<div class="cartao" style="background:var(--azul-claro);box-shadow:none"><b style="color:var(--azul)">Plataforma de controle de pneus:</b> custo por km (CPK) por marca, vida útil, calibragem e relatório por veículo. Fale com ${esc(st.empresa.vendedor_nome || "seu vendedor")} para ativar.</div>`}
      <div class="acoes"><button class="btn sec" data-acao="rel-pdf-recap">${ICO.imp} Imprimir / PDF</button><button class="btn sec" data-acao="zap">${ICO.zap} Enviar resumo</button></div>
    </main>`;
    st._resumo = `*Recapagem · ${st.empresa.nome}* (${per.rot})\nPneus coletados: ${fmt(m.nCol)}\nPneus entregues: ${fmt(m.nEnt)}\nSem condição de recapar: ${fmt(m.nRep)}\nAproveitamento das carcaças: ${pct(m.apr)}\nPedidos feitos: ${fmt(m.feitos.length)}\n— Meus Pneus · Alta Performance`;
  }

  // ------------------------------------------------------------ cliques
  document.addEventListener("click", async (ev) => {
    const el = ev.target.closest("[data-acao],[data-ir],[data-ped],[data-pn],[data-veic],[data-filtro],[data-fpn],[data-per]"); if (!el) return;
    const d = el.dataset;
    if (d.ir) { st._form = d.ir === "coleta" ? st._pend || null : null; return ir(d.ir); }
    if (d.ped) return ir("pedido", d.ped);
    if (d.pn) return ir("pneu", d.pn);
    if (d.veic) return ir("veiculo", d.veic);
    if (d.filtro) { st.filtro = d.filtro; return render(); }
    if (d.fpn) { st.fPn = d.fpn; return render(); }
    if (d.per) { st.per = d.per; return render(); }
    switch (d.acao) {
      case "voltar": st._form = st.tela === "coleta" ? null : st._form; return voltar();
      case "atualizar": { el.disabled = true; const ok = await recarregar(); el.disabled = false; if (ok) toast("Atualizado."); return; }
      case "tentar": return iniciar();
      case "esqueci": history.pushState({ pre: 1 }, ""); return telaEsqueci((document.getElementById("l-email") || {}).value || "");
      case "cadastro": history.pushState({ pre: 1 }, ""); return telaCadastro(null, rasc);
      case "login": guardaCad(); telaLogin(); if ((history.state || {}).pre) history.back(); return;
      case "ver-termo": return verTermo();
      case "vendedor": return falarVendedor(d.id ? st.pedidos.find((x) => x.id === d.id) : null);
      case "demo": return abrirDemo(d.tela);
      case "ajuda": return Guia.ajuda();
      case "sair-demo": return sairDemo();
      case "sair":
        if (API.demo) return sairDemo();
        if (!(await confirmar("Sair do app?", "Para entrar de novo, use seu e-mail e senha.", "Sair"))) return;
        try { await API.sair(); } catch (e) {} zera(); return telaLogin();
      case "verificar": await entrar(); if ($app.querySelector('[data-acao="verificar"]')) toast("Ainda não foi liberado. Assim que liberarem, esta tela abre sozinha."); return;
      case "pedir-aut": {
        el.disabled = true;
        try {
          const a = await API.linkAutorizacao(), quem = (st.perfil.cadastro || {}).nome || "";
          const link = location.origin + location.pathname + "?autorizar=" + a.token;
          const txt = `Olá, ${(a.nome || "").split(" ")[0] || "tudo bem"}! ${quem ? quem + " cadastrou" : "Cadastramos"} a ${a.empresa || "empresa"} no app da Alta Performance para pedir coleta de pneus para recapagem e acompanhar a frota. Para liberar, preciso da sua autorização. É só abrir o link e tocar em "Autorizo": ${link}`;
          window.open((a.whatsapp ? "https://wa.me/" + zapNum(a.whatsapp) : "https://wa.me/") + "?text=" + encodeURIComponent(txt), "_blank");
          st.pediu = 1; if (st.empresa) render(); else telaPendente(); toast("WhatsApp aberto. Confira se a mensagem foi enviada."); return;
        } catch (e) { toast(erroTxt(e), true); }
        el.disabled = false; return;
      }
      case "autorizo": {
        el.disabled = true; el.textContent = "Registrando…";
        try { const r = await API.autorizar(d.id); if (!r || !r.autorizado_em) throw new Error("A autorização não foi registrada. Tente de novo."); return telaAutorizar(d.id, r); } catch (e) { toast(erroTxt(e), true); el.disabled = false; el.innerHTML = `${ICO.ok} Autorizo`; }
        return;
      }
      case "lancar-fogos": return formFogos(d.id);
      case "alterar": st._form = null; return ir("coleta", d.id);
      case "cancelar": {
        const p = st.pedidos.find((x) => x.id === d.id); if (!p) return;
        if (!(await confirmar(`Cancelar o pedido nº ${num(p.num)}?`, "A coleta deste pedido não será feita.", "Cancelar pedido", true))) return;
        try { await API.cancelarPedido(p.id); p.status = "Cancelado"; p.motivo_equipe = null; toast("Pedido cancelado."); try { await carregar(); } catch (e) { if (!semRede(e)) throw e; } voltar(); } catch (e) { toast(erroTxt(e), true); }
        return;
      }
      case "imprimir": return window.print();
      case "local": return ir("local", d.id || "novo");
      case "veic-novo": st._vf = null; return ir("veic-form", "novo");
      case "veic-editar": st._vf = null; return ir("veic-form", d.id);
      case "mov": st._mv = null; return ir("mov", { v: d.id });
      case "insp": st._in = null; return ir("insp", d.id);
      case "pedir-coleta-pn": st._form = st._pend || null; return ir("coleta");
      case "id-veic":
        if (st.empresa.id_veiculo === d.id) return;
        try { await API.definirIdVeiculo(d.id); st.empresa.id_veiculo = d.id; render(); toast(d.id === "carro" ? "Veículos identificados pelo nº do carro." : "Veículos identificados pela placa."); } catch (e) { toast(erroTxt(e), true); }
        return;
      case "ver-como": if (API.demo && API.verComo) { API.verComo(d.id || null); st.fLoc = ""; return entrar(true); } return;
      case "zap": return window.open("https://wa.me/?text=" + encodeURIComponent(st._resumo || ""), "_blank");
    }
  });

  window.AP = { st, api: () => API, esc, topo, ir, toast, abrirModal, fecharModal, confirmar, ICO, fmt, plural, erroTxt, VEIC, VEIC_N, locaisDe, nomeLocal, meuLocal, ehDirecao,
    hoje, fDA, dia, up, dotTxt, render,
    // depois de gravar: se só a atualização da lista falhar, não mostra erro (senão a pessoa grava de novo)
    carregar: async () => { try { await carregar(); } catch (e) { if (!semRede(e)) throw e; } }, recapsPneu, histPneu, metricas, periodo, barras, telaRelatorios, fD, MES, get $app() { return $app; } };

  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  iniciar();
})();
