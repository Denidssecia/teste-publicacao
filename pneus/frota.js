// Fase 3 · Frota e movimentos — Minha frota, veículo com desenho por tipo e Instalar/trocar (instalação, troca, rodízio, retirada).
(function () {
  "use strict";
  const A = () => window.AP; // contexto do app.js (estado, utilidades, API)

  // eixos por tipo: 1 = rodado simples (2 pneus), 2 = rodado duplo (4 pneus). Mais o estepe.
  const EIXOS = { urbano: [1, 2], rodoviario: [1, 2, 1], micro: [1, 2], toco: [1, 2], truck: [1, 2, 2], bitruck: [1, 1, 2, 2], cavalo: [1, 2, 2], carreta: [2, 2, 2] };
  const CABINE = { urbano: "onibus", rodoviario: "onibus", micro: "onibus", carreta: "carreta" };
  function posicoes(tipo) {
    const out = [];
    (EIXOS[tipo] || [1, 2]).forEach((d, i) => {
      const e = i + 1;
      if (d === 1) out.push({ c: e + "E", e, d, k: 0, lbl: `Eixo ${e} · esquerdo` }, { c: e + "D", e, d, k: 3, lbl: `Eixo ${e} · direito` });
      else out.push({ c: e + "EE", e, d, k: 0, lbl: `Eixo ${e} · esquerdo externo` }, { c: e + "EI", e, d, k: 1, lbl: `Eixo ${e} · esquerdo interno` },
        { c: e + "DI", e, d, k: 2, lbl: `Eixo ${e} · direito interno` }, { c: e + "DE", e, d, k: 3, lbl: `Eixo ${e} · direito externo` });
    });
    out.push({ c: "EST", e: 0, d: 0, lbl: "Estepe" });
    return out;
  }
  const lblPos = (tipo, c) => (posicoes(tipo).find((p) => p.c === c) || { lbl: c }).lbl;
  const MOV = { instalacao: "Instalação", troca: "Troca", rodizio: "Rodízio", retirada: "Retirada" };
  const MOTIVOS = ["Sulco baixo", "Furo ou corte", "Desgaste irregular", "Avaria na carcaça", "Rodízio programado", "Outro"];
  const DESTINOS = [["estoque", "Estoque"], ["recapagem", "Recapagem na Alta"], ["descarte", "Descarte"]];

  const idTipo = () => (A().st.empresa.id_veiculo === "carro" ? "carro" : "placa");
  const placaTxt = (p) => (p && p.length === 7 ? p.slice(0, 3) + "-" + p.slice(3) : p || "");
  const nomeV = (v) => (idTipo() === "carro" ? (v.numero ? "Carro " + v.numero : placaTxt(v.placa)) : (v.placa ? placaTxt(v.placa) : "Carro " + v.numero));
  const subV = (v) => (idTipo() === "carro" ? (v.numero && v.placa ? placaTxt(v.placa) : "") : (v.placa && v.numero ? "Carro " + v.numero : ""));
  const montados = (vid) => A().st.pneus.filter((p) => p.veiculo_id === vid);
  const pneuEm = (vid, c) => A().st.pneus.find((p) => p.veiculo_id === vid && p.posicao === c);
  const pneuFogo = (f) => A().st.pneus.find((p) => p.fogo === f);
  const pneuId = (id) => A().st.pneus.find((p) => p.id === id);

  // ------------------------------------------------------------ desenho do veículo (visto de cima, frente para cima)
  function desenho(v, o) {
    o = o || {};
    const PS = posicoes(v.tipo), ex = EIXOS[v.tipo] || [1, 2], W = 320, TW = 30, TH = 74, top = 58, passo = 104;
    const X = { 1: [44, null, null, 246], 2: [30, 64, 226, 260] };
    const H = top + ex.length * passo + 92;
    const cab = CABINE[v.tipo] || "caminhao";
    const yE = (e) => top + (e - 1) * passo + 14;
    let s = `<svg class="veic-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="Desenho do veículo">`;
    // chassi
    const yb = top - 30, ye = top + ex.length * passo - 14;
    if (cab === "onibus") s += `<rect x="78" y="${yb}" width="164" height="${ye - yb}" rx="26" class="ch-corpo"/><rect x="94" y="${yb + 8}" width="132" height="22" rx="8" class="ch-vidro"/>`;
    else if (cab === "carreta") s += `<rect x="96" y="${yb}" width="128" height="${ye - yb}" rx="8" class="ch-corpo"/><circle cx="160" cy="${yb + 16}" r="7" class="ch-vidro"/>`;
    else s += `<rect x="92" y="${yb}" width="136" height="46" rx="16" class="ch-corpo"/><rect x="104" y="${yb + 6}" width="112" height="16" rx="6" class="ch-vidro"/>
      <rect x="138" y="${yb + 46}" width="44" height="${ye - yb - 46}" rx="6" class="ch-corpo"/>`;
    s += `<text x="160" y="16" class="ch-frente">FRENTE</text>`;
    ex.forEach((d, i) => {
      const y = yE(i + 1) + TH / 2;
      s += `<line x1="${X[d][0] + TW}" x2="${X[d][3]}" y1="${y}" y2="${y}" class="ch-eixo"/><text x="160" y="${y - 6}" class="ch-en">${i + 1}</text>`;
    });
    PS.forEach((p) => {
      let x, y, w = TW, h = TH;
      if (p.c === "EST") { w = TH; h = TW; x = (W - w) / 2; y = ye + 30; }
      else { x = X[p.d][p.k]; y = yE(p.e); }
      const pn = pneuEm(v.id, p.c), sel = o.sel === p.c, alvo = o.alvo === p.c;
      const sm = pn && window.Insp ? window.Insp.vida(pn).sem : "";
      const cls = ["pt", pn ? "ch" : "vz", sm ? "s-" + sm : "", sel ? "sel" : "", alvo ? "alvo" : "", o.dis && o.dis(p.c, pn) ? "dis" : ""].join(" ");
      const tx = pn ? pn.fogo : "+", tr = p.c === "EST" ? "" : ` transform="rotate(-90 ${x + w / 2} ${y + h / 2})"`;
      s += `<g class="${cls}" data-pos="${p.c}" tabindex="0" role="button" aria-label="${A().esc(p.lbl)}: ${pn ? "pneu " + pn.fogo : "vazio"}">
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/>
        <text x="${x + w / 2}" y="${y + h / 2 + 4}"${tr} class="${pn ? (tx.length > 7 ? "pq" : "") : "mais"}">${A().esc(tx)}</text></g>`;
    });
    s += `<text x="160" y="${ye + 22}" class="ch-en">estepe</text></svg>`;
    return s;
  }

  // ------------------------------------------------------------ Minha frota
  function telaFrota() {
    const a = A(), st = a.st, esc = a.esc, dir = a.ehDirecao();
    const LS = dir ? st.empresa.locais || [] : [];
    const q = a.up(st.fBuscaV || "");
    const vs = (st.veiculos || []).filter((v) => v.ativo !== false && (!st.fLocV || v.local_id === st.fLocV))
      .filter((v) => !q || a.up([v.numero, v.placa, v.modelo].join(" ")).includes(q));
    const tot = vs.reduce((s, v) => { s.pos += posicoes(v.tipo).length - 1; s.mont += montados(v.id).filter((p) => p.posicao !== "EST").length; return s; }, { pos: 0, mont: 0 });
    const it = idTipo();
    a.$app.innerHTML = `${a.topo("Minha frota", !(st.veiculos || []).length ? st.empresa.nome : `${a.plural(vs.length, "veículo", "veículos")} · ${a.fmt(tot.mont)} de ${a.fmt(tot.pos)} pneus lançados`, true)}
    <main class="pag">
      ${dir ? `<div class="cartao idv"><div><b>Identificar os veículos por</b><small>Empresa de ônibus costuma usar o número do carro; transportadora, a placa.</small></div>
        <div class="opc"><button class="${it === "placa" ? "on" : ""}" data-acao="id-veic" data-id="placa">Placa</button><button class="${it === "carro" ? "on" : ""}" data-acao="id-veic" data-id="carro">Nº do carro</button></div></div>` : ""}
      ${LS.length > 1 ? `<select class="sel-local" id="fv-loc" aria-label="Local"><option value="">Todos os locais (${LS.length})</option>${LS.map((l) => `<option value="${esc(l.id)}" ${st.fLocV === l.id ? "selected" : ""}>${esc(l.nome)}</option>`).join("")}</select>` : ""}
      ${(st.veiculos || []).length ? `<div class="busca">${a.ICO.lupa}<input id="fv-b" type="search" placeholder="${it === "carro" ? "Número do carro ou placa" : "Placa ou número do carro"}" value="${esc(st.fBuscaV || "")}" autocapitalize="characters" autocomplete="off" aria-label="Buscar veículo"></div>` : ""}
      <button class="btn cheio" data-acao="veic-novo" style="margin-bottom:12px">${a.ICO.mais} Cadastrar veículo</button>
      <div id="fv-l">${listaV(vs)}</div>
    </main>`;
    const sl = document.getElementById("fv-loc"); if (sl) sl.onchange = () => { st.fLocV = sl.value; a.render(); };
    const b = document.getElementById("fv-b"); if (b) b.oninput = () => { st.fBuscaV = b.value; const q2 = a.up(b.value);
      document.getElementById("fv-l").innerHTML = listaV((st.veiculos || []).filter((v) => v.ativo !== false && (!st.fLocV || v.local_id === st.fLocV) && (!q2 || a.up([v.numero, v.placa, v.modelo].join(" ")).includes(q2)))); };
  }
  function listaV(vs) {
    const a = A(), esc = a.esc;
    if (!(a.st.veiculos || []).length && window.Guia) return window.Guia.vazio("frota");
    if (!vs.length) return `<div class="vazio">${a.ICO.caminhao}<div>${(a.st.veiculos || []).length ? "Nenhum veículo encontrado." : ""}</div></div>`;
    const multi = (a.st.empresa.locais || []).length > 1;
    return vs.map((v) => {
      const P = posicoes(v.tipo).filter((p) => p.c !== "EST"), m = montados(v.id), n = m.filter((p) => p.posicao !== "EST").length, est = m.some((p) => p.posicao === "EST");
      const tp = a.VEIC_N[v.tipo] || ["", v.tipo];
      return `<button class="cartao toca veic" data-veic="${esc(v.id)}">
        <div class="linha"><div style="min-width:0"><div class="num">${esc(nomeV(v))}</div><div class="sub mini">${esc([tp[1], v.modelo, subV(v)].filter(Boolean).join(" · "))}</div></div>
          <div class="vk">${v.km ? `<b>${a.fmt(v.km)}</b><small>km</small>` : `<small>sem km</small>`}</div></div>
        <div class="vb"><i style="width:${(n / P.length) * 100}%" class="${n === P.length ? "cheia" : ""}"></i></div>
        ${(() => { const al = m.map((p) => window.Insp.vida(p).sem), r = al.filter((s) => s === "r").length, am = al.filter((s) => s === "a").length, d = window.Insp.inspVencida(v);
          return `<div class="v-al">${r ? `<span class="sem-t s-r">${r} para coletar (3 mm ou menos)</span>` : ""}${am ? `<span class="sem-t s-a">${am} entre 3 e 6 mm</span>` : ""}${m.length && (d == null || d > window.Insp.LIM.diasInsp) ? `<span class="sem-t s-n">${d == null ? "sem inspeção" : "inspeção há " + d + " dias"}</span>` : ""}</div>`; })()}
        <div class="datas"><span><b>${n} de ${P.length}</b> pneus${est ? " + estepe" : ""}</span>${multi ? `<span>${esc(a.nomeLocal(v.local_id))}</span>` : ""}</div></button>`;
    }).join("");
  }

  // ------------------------------------------------------------ cadastrar / editar veículo
  function telaVeicForm(id) {
    const a = A(), st = a.st, esc = a.esc, v0 = id && id !== "novo" ? (st.veiculos || []).find((x) => x.id === id) : null;
    const f = st._vf && st._vf.k === id ? st._vf : (st._vf = { k: id, id: v0 ? v0.id : null, tipo: v0 ? v0.tipo : "", numero: v0 ? v0.numero || "" : "", placa: v0 ? v0.placa || "" : "",
      modelo: v0 ? v0.modelo || "" : "", km: v0 && v0.km ? String(v0.km) : "", local_id: v0 ? v0.local_id : a.meuLocal() || st.fLocV || ((a.locaisDe()[0] || {}).id) });
    const it = idTipo(), LS = a.locaisDe(), temPn = v0 && montados(v0.id).length;
    const cNum = `<label for="vf-numero">Nº do carro${it === "carro" ? " *" : " (opcional)"}</label><input id="vf-numero" value="${esc(f.numero)}" maxlength="20" autocapitalize="characters" placeholder="Ex.: 21045">`;
    const cPl = `<label for="vf-placa">Placa${it === "placa" ? " *" : " (opcional)"}</label><input id="vf-placa" value="${esc(placaTxt(f.placa))}" maxlength="8" autocapitalize="characters" placeholder="ABC-1D23">`;
    a.$app.innerHTML = `${a.topo(v0 ? "Editar veículo" : "Cadastrar veículo", st.empresa.nome, true)}
    <main class="pag">
      <div class="cartao"><div class="sec-t">${a.ICO.caminhao} Tipo de veículo *</div>
        ${temPn ? `<p class="sub mini" style="margin:4px 0 0">Para mudar o tipo, retire antes os pneus deste veículo.</p>` : ""}
        <div class="tipos">${a.VEIC.map((t) => `<button type="button" class="${f.tipo === t[0] ? "on" : ""}" data-t="${t[0]}" ${temPn && f.tipo !== t[0] ? "disabled" : ""}><b>${esc(t[1])}</b><small>${t[2]} pneus + estepe</small></button>`).join("")}</div></div>
      <div class="cartao"><div class="sec-t">Identificação</div>
        ${it === "carro" ? cNum + cPl : cPl + cNum}
        <label for="vf-modelo">Modelo (opcional)</label><input id="vf-modelo" value="${esc(f.modelo)}" maxlength="60" placeholder="Ex.: Mercedes O-500U, Volvo FH 540">
        <label for="vf-km">Km atual no hodômetro</label><input id="vf-km" value="${f.km ? a.fmt(+f.km) : ""}" inputmode="numeric" maxlength="11" placeholder="Ex.: 185.400">
        ${LS.length > 1 ? `<label for="vf-loc">Local</label><select id="vf-loc">${LS.map((l) => `<option value="${esc(l.id)}" ${l.id === f.local_id ? "selected" : ""}>${esc(l.nome)}</option>`).join("")}</select>` : `<div class="sub mini" style="margin-top:10px">Local: <b>${esc((LS[0] || {}).nome || "—")}</b></div>`}
      </div>
      <div id="vf-erro"></div>
      <div class="acoes"><button class="btn sec" data-acao="voltar">Voltar</button><button class="btn" id="vf-ok">${a.ICO.ok} Salvar veículo</button></div>
    </main>`;
    const ler = () => { f.numero = document.getElementById("vf-numero").value.trim().toUpperCase(); f.placa = document.getElementById("vf-placa").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      f.modelo = document.getElementById("vf-modelo").value.trim(); f.km = document.getElementById("vf-km").value.replace(/\D/g, ""); const s = document.getElementById("vf-loc"); if (s) f.local_id = s.value; };
    document.querySelectorAll(".tipos [data-t]").forEach((b) => (b.onclick = () => { ler(); f.tipo = b.dataset.t; telaVeicForm(id); }));
    const km = document.getElementById("vf-km"); km.oninput = () => { const d = km.value.replace(/\D/g, "").slice(0, 7); km.value = d ? a.fmt(+d) : ""; };
    const pl = document.getElementById("vf-placa"); pl.oninput = () => { const d = pl.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7); pl.value = placaTxt(d); };
    document.getElementById("vf-ok").onclick = async (ev) => {
      ler(); const er = (t, el) => window.Lanca.janela("erro", "Falta corrigir", t, [{ t: "Corrigir", f: () => el && el.focus() }]);
      if (!f.tipo) return er("Escolha o tipo de veículo.");
      if (it === "carro" && !f.numero) return er("Informe o número do carro.", document.getElementById("vf-numero"));
      if (it === "placa" && !f.placa) return er("Informe a placa.", document.getElementById("vf-placa"));
      if (f.placa && !/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(f.placa)) return er("Placa inválida. Use o formato ABC-1234 ou ABC-1D23.", document.getElementById("vf-placa"));
      const b = ev.currentTarget; b.disabled = true; b.textContent = "Salvando…";
      try {
        const nid = await a.api().salvarVeiculo({ id: f.id, tipo: f.tipo, numero: f.numero, placa: f.placa, modelo: f.modelo, km: f.km, local_id: f.local_id });
        st._vf = null; await a.carregar(); a.toast(v0 ? "Veículo salvo." : "Veículo cadastrado.");
        if (v0) history.back(); else { history.replaceState({ tela: "veiculo", arg: nid, n: (history.state || {}).n }, ""); st.tela = "veiculo"; st.arg = nid; a.render(); window.scrollTo(0, 0); }
      } catch (e) { b.disabled = false; b.innerHTML = `${a.ICO.ok} Salvar veículo`; er(a.erroTxt(e)); }
    };
  }

  // ------------------------------------------------------------ tela do veículo
  function telaVeiculo(id) {
    const a = A(), st = a.st, esc = a.esc, v = (st.veiculos || []).find((x) => x.id === id);
    if (!v) { st.tela = "frota"; return telaFrota(); }
    const P = posicoes(v.tipo), m = montados(v.id), n = m.filter((p) => p.posicao !== "EST").length, tp = a.VEIC_N[v.tipo] || ["", v.tipo];
    const H = (st.movs || []).filter((x) => x.veiculo_id === v.id).sort((x, y) => (y.criado_em || "").localeCompare(x.criado_em || ""));
    a.$app.innerHTML = `${a.topo(nomeV(v), [tp[1], subV(v)].filter(Boolean).join(" · "), true)}
    <main class="pag">
      <div class="cartao">
        <div class="linha"><div class="loc-n v3"><div><b>${n}/${P.length - 1}</b><span>pneus${m.some((p) => p.posicao === "EST") ? " + estepe" : ""}</span></div><div><b>${v.km ? a.fmt(v.km) : "—"}</b><span>km atual</span></div><div><b>${H.length}</b><span>movimentos</span></div></div>
          <button class="ico-btn claro" data-acao="veic-editar" data-id="${esc(v.id)}" aria-label="Editar veículo">${a.ICO.lapis}</button></div>
        ${(st.empresa.locais || []).length > 1 || v.modelo ? `<div class="sub mini" style="margin-top:8px">${esc([v.modelo, a.nomeLocal(v.local_id)].filter(Boolean).join(" · "))}</div>` : ""}
      </div>
      <button class="pedir-g" data-acao="mov" data-id="${esc(v.id)}"><span class="ic">${a.ICO.pneu}</span><div><b>Instalar / trocar pneu</b><small>Instalação, troca, rodízio ou retirada</small></div><span class="seta">›</span></button>
      <button class="faixa-emp insp-b" data-acao="insp" data-id="${esc(v.id)}"><span class="ic">${a.ICO.ok}</span><div><b>Inspeção</b><small>${(() => { const d = window.Insp.inspVencida(v); return d == null ? "Sulco e calibragem · nunca feita" : `Sulco e calibragem · última ${d === 0 ? "hoje" : "há " + a.plural(d, "dia", "dias")}`; })()}</small></div><span class="seta">›</span></button>
      <div class="cartao veic-d"><div class="sub mini" style="text-align:center;margin-bottom:4px">Toque num pneu para ver ou trocar</div>${desenho(v)}
        <div class="leg"><span><i class="s-v"></i>acima de 6 mm</span><span><i class="s-a"></i>3,1 a 6</span><span><i class="s-r"></i>3 ou menos: coletar</span><span><i class="ch"></i>sem medição</span><span><i class="vz"></i>vazio</span></div></div>
      <div class="h3">Pneus montados</div>
      <div class="lista">${P.map((p) => { const pn = pneuEm(v.id, p.c);
        const x = pn ? window.Insp.vida(pn) : null;
        return `<button class="pn" data-pos-l="${p.c}"><span class="pc">${p.c}</span><div class="meio"><b style="font-weight:600;font-size:15px">${pn ? "Fogo " + esc(pn.fogo) : "Vazio"}</b><small>${esc(pn ? [pn.marca, pn.modelo, pn.medida, a.dotTxt(pn.dot)].filter(Boolean).join(" · ") || "sem marca e medida" : p.lbl)}</small></div>${x && x.sem ? `<span class="sem-t s-${x.sem}">${window.Insp.n1(x.atual)} mm</span>` : ""}<span class="seta-p">›</span></button>`; }).join("")}</div>
      <div class="h3">Histórico do veículo</div>
      <div class="cartao">${H.length ? `<div class="hist">${H.slice(0, 30).map((x) => linhaMov(v, x)).join("")}</div>` : `<p class="sub" style="margin:0">Nenhum movimento ainda. Comece lançando os pneus montados com <b>Instalar / trocar pneu</b>.</p>`}</div>
    </main>`;
    const abre = (c) => folhaPos(v, c);
    document.querySelectorAll(".veic-d [data-pos]").forEach((g) => { g.onclick = () => abre(g.dataset.pos); g.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abre(g.dataset.pos); } }; });
    document.querySelectorAll("[data-pos-l]").forEach((b) => (b.onclick = () => abre(b.dataset.posL)));
  }
  function linhaMov(v, x) {
    const a = A(), esc = a.esc, s = pneuId(x.pneu_sai), e = pneuId(x.pneu_entra);
    const qm = x.tipo === "rodizio" ? `${x.posicao} → ${x.posicao_destino}${e ? ` (troca com ${e.fogo})` : ""}` : x.posicao;
    const pn = x.tipo === "instalacao" ? `entrou ${e ? e.fogo : "?"}` : x.tipo === "retirada" ? `saiu ${s ? s.fogo : "?"}` : x.tipo === "troca" ? `saiu ${s ? s.fogo : "?"}, entrou ${e ? e.fogo : "?"}` : `pneu ${s ? s.fogo : "?"}`;
    const ext = [x.km ? a.fmt(x.km) + " km" : "", x.libras ? x.libras + " lb" : "", x.sulco_sai != null ? String(x.sulco_sai).replace(".", ",") + " mm" : "", x.motivo, x.destino ? "→ " + (DESTINOS.find((d) => d[0] === x.destino) || [0, x.destino])[1] : "",
      x.alinhamento ? "alinhamento" : "", x.balanceamento ? "balanceamento" : ""].filter(Boolean).join(" · ");
    return `<div class="${x.tipo === "retirada" ? "rp" : ""}"><b>${MOV[x.tipo]} · ${esc(qm)}</b><div class="sub mini">${esc(a.fDA(x.data))} · ${esc(pn)}${ext ? " · " + esc(ext) : ""}${x.quem ? " · por " + esc(x.quem) : ""}</div>${x.obs ? `<div class="sub mini">“${esc(x.obs)}”</div>` : ""}</div>`;
  }
  function folhaPos(v, c) {
    const a = A(), esc = a.esc, pn = pneuEm(v.id, c);
    const f = a.abrirModal(`<h2>${esc(c)} · ${esc(lblPos(v.tipo, c))}</h2>
      ${pn ? `<div class="cartao" style="box-shadow:none;border:1px solid var(--borda)"><div class="num">Fogo ${esc(pn.fogo)}</div><div class="sub">${esc([pn.marca, pn.modelo, pn.medida].filter(Boolean).join(" · ") || "Sem marca e medida")}</div>
        ${pn.dot ? `<div class="sub mini">DOT ${esc(a.dotTxt(pn.dot))}</div>` : ""}</div>
        <div class="bts-pos"><button class="btn" data-m="troca">Trocar</button><button class="btn sec" data-m="rodizio">Rodízio</button><button class="btn sec" data-m="retirada">Retirar</button></div>
        <button class="btn sec cheio" style="margin-top:8px" data-ver="${esc(pn.id)}">Ver ficha do pneu</button>`
      : `<p class="sub">Posição vazia.</p><button class="btn cheio" data-m="instalacao">${a.ICO.mais} Instalar pneu aqui</button>`}
      <button class="btn sec cheio" style="margin-top:8px" data-fecha>Fechar</button>`);
    f.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { a.fecharModal(); a.st._mv = null; a.ir("mov", { v: v.id, pos: c, tipo: b.dataset.m }); }));
    const vb = f.querySelector("[data-ver]"); if (vb) vb.onclick = () => { a.fecharModal(); a.ir("pneu", vb.dataset.ver); };
    f.querySelector("[data-fecha]").onclick = a.fecharModal;
  }

  // ------------------------------------------------------------ Instalar / trocar
  function telaMov(arg) {
    const a = A(), st = a.st, esc = a.esc, v = (st.veiculos || []).find((x) => x.id === (arg || {}).v);
    if (!v) { st.tela = "frota"; return telaFrota(); }
    const f = st._mv && st._mv.v === v.id ? st._mv : (st._mv = { v: v.id, tipo: arg.tipo || "", pos: arg.pos || "", dest: "", data: a.hoje(), km: "", libras: "", motivo: "", sulco: "", destino: "",
      alin: null, bal: null, obs: "", fogo: "", marca: "", modelo: "", medida: "", dot: "" });
    const sai = f.pos ? pneuEm(v.id, f.pos) : null;
    if (f.pos && !f.tipo) f.tipo = sai ? "troca" : "instalacao";
    if (f.tipo === "instalacao" && sai) f.tipo = "troca";
    if (["troca", "rodizio", "retirada"].includes(f.tipo) && f.pos && !sai) f.tipo = "instalacao";
    const entra = ["instalacao", "troca"].includes(f.tipo), saiu = ["troca", "retirada"].includes(f.tipo);
    if (entra && sai && !f.marca && !f.medida && !f.fogo) { f.marca = sai.marca || ""; f.medida = sai.medida || ""; }
    const ex = f.fogo && pneuFogo(f.fogo);
    const outroV = ex && ex.veiculo_id ? (st.veiculos || []).find((x) => x.id === ex.veiculo_id) : null;
    const chip = (k, val, rot, on) => `<button type="button" class="${on ? "on" : ""}" data-k="${k}" data-v="${esc(val)}">${esc(rot)}</button>`;
    const sn = (k, rot) => `<div class="sn"><span>${rot}</span><div class="opc">${chip(k, "1", "Sim", f[k] === true)}${chip(k, "0", "Não", f[k] === false)}</div></div>`;
    const M = window.Lanca, marcas = M.marcas(), mods = f.marca ? M.modelos(f.marca) : [];
    const meds = [...new Set([...(st.medidas || []), ...M.MEDS0])];
    const opt = (ls, val, ph) => `<option value="">${ph}</option>${(val && !ls.includes(val) ? [val] : []).concat(ls).map((x) => `<option ${x === val ? "selected" : ""}>${esc(x)}</option>`).join("")}`;
    a.$app.innerHTML = `${a.topo("Instalar / trocar", nomeV(v), true)}
    <main class="pag">
      <div class="cartao"><div class="sec-t">1 · O que foi feito</div>
        <div class="mov4">${Object.entries(MOV).map(([k, r]) => `<button type="button" class="${f.tipo === k ? "on" : ""}" data-tipo="${k}">${r}</button>`).join("")}</div>
        <p class="sub mini" style="margin:6px 0 0">${{ instalacao: "Pneu novo ou do estoque numa posição vazia.", troca: "Sai um pneu e entra outro na mesma posição.", rodizio: "O pneu muda de posição no mesmo veículo.", retirada: "O pneu sai e a posição fica vazia." }[f.tipo] || "Escolha o movimento ou toque direto na posição."}</p></div>
      <div class="cartao"><div class="sec-t">2 · Posição${f.pos ? `: <span class="pos-at">${esc(f.pos)}</span>` : ""}</div>
        <p class="sub mini" style="margin:2px 0 4px">${f.pos ? esc(lblPos(v.tipo, f.pos)) + (sai ? ` · está o pneu <b>${esc(sai.fogo)}</b>` : " · vazia") : "Toque na posição no desenho."}</p>
        <div class="veic-d mini-d" id="mv-d1">${desenho(v, { sel: f.pos, alvo: f.dest, dis: (c, pn) => (f.tipo === "instalacao" && pn) || (["troca", "rodizio", "retirada"].includes(f.tipo) && !pn && f.tipo !== "rodizio") })}</div>
        ${f.tipo === "rodizio" && f.pos ? `<div class="aviso" style="margin-top:6px">${f.dest ? `Vai para <b>${esc(f.dest)}</b> (${esc(lblPos(v.tipo, f.dest))})${pneuEm(v.id, f.dest) ? ` e o pneu <b>${esc(pneuEm(v.id, f.dest).fogo)}</b> vem para ${esc(f.pos)}` : ""}. Toque em outra posição para mudar.` : "Agora toque na posição de <b>destino</b>."}</div>` : ""}
      </div>
      ${saiu && sai ? `<div class="cartao"><div class="sec-t">3 · Pneu que sai · <span class="pos-at">${esc(sai.fogo)}</span></div>
        <div class="sub mini">${esc([sai.marca, sai.modelo, sai.medida].filter(Boolean).join(" · "))}</div>
        <label>Motivo</label><div class="opc">${MOTIVOS.map((x) => chip("motivo", x, x, f.motivo === x)).join("")}</div>
        <label for="mv-sulco">Sulco na retirada (mm)</label><input id="mv-sulco" inputmode="decimal" maxlength="4" value="${esc(f.sulco)}" placeholder="Ex.: 3,5">
        <label>Para onde vai</label><div class="opc">${DESTINOS.map(([k, r]) => chip("destino", k, r, f.destino === k)).join("")}</div></div>` : ""}
      ${entra ? `<div class="cartao"><div class="sec-t">${saiu ? "4" : "3"} · Pneu que entra</div>
        <div class="lz-campos" style="margin-top:6px"><div class="cx"><label for="mv-fogo">Nº de fogo *</label><input id="mv-fogo" inputmode="numeric" maxlength="9" value="${esc(f.fogo)}" placeholder="5 a 9 dígitos"></div>
          <div class="cx"><label for="mv-dot">DOT</label><input id="mv-dot" inputmode="numeric" maxlength="4" value="${esc(ex ? (ex.dot === "ILEGIVEL" ? "" : ex.dot || f.dot) : f.dot)}" placeholder="2524" ${ex && ex.dot && ex.dot !== "ILEGIVEL" ? "disabled" : ""}></div></div>
        <div id="mv-ach">${ex ? (outroV ? `<div class="erro">O pneu ${esc(ex.fogo)} está montado no ${esc(nomeV(outroV))} (${esc(ex.posicao)}). Retire de lá antes, ou use Rodízio se for no mesmo veículo.</div>`
          : `<div class="ok-box">Pneu já cadastrado: <b>${esc([ex.marca, ex.modelo, ex.medida].filter(Boolean).join(" · ") || "sem marca e medida")}</b></div>`) : f.fogo.length >= 5 ? `<div class="sub mini" style="margin-top:6px">Pneu novo no sistema: informe marca, modelo e medida.</div>` : ""}</div>
        ${ex && !outroV && ex.marca && ex.medida ? "" : `<div class="lz-sel" style="margin-top:10px"><div class="cx"><label for="mv-marca">Marca</label><select id="mv-marca">${opt(marcas, f.marca, "Marca")}</select></div>
          <div class="cx"><label for="mv-modelo">Modelo</label><select id="mv-modelo">${opt(mods, f.modelo, f.marca ? "Modelo" : "Escolha a marca")}</select></div>
          <div class="cx lz-med"><label for="mv-medida">Medida</label><select id="mv-medida">${opt(meds, f.medida, "Medida")}</select></div></div>`}
        <div class="dupla"><div><label for="mv-se">Sulco (mm)</label><input id="mv-se" inputmode="decimal" maxlength="4" value="${esc(f.se || "")}" placeholder="Ex.: 16"></div>
          <div><label for="mv-lb">Calibragem (libras)</label><input id="mv-lb" inputmode="numeric" maxlength="3" value="${esc(f.libras)}" placeholder="Ex.: 110"></div></div>
        <p class="sub mini" style="margin:6px 0 0">O sulco na instalação é o ponto de partida da vida útil do pneu.</p></div>` : ""}
      <div class="cartao"><div class="sec-t">Quando e serviços</div>
        <div class="dupla"><div><label for="mv-data">Data</label><input id="mv-data" type="date" value="${esc(f.data)}" max="${a.hoje()}"></div>
          <div><label for="mv-km">Km do hodômetro</label><input id="mv-km" inputmode="numeric" maxlength="9" value="${f.km ? a.fmt(+f.km) : ""}" placeholder="${v.km ? "último " + a.fmt(v.km) : "Ex.: 185.400"}"></div></div>
        ${sn("alin", "Alinhamento feito?")}${sn("bal", "Balanceamento feito?")}
        <label for="mv-obs">Observação</label><input id="mv-obs" maxlength="300" value="${esc(f.obs)}" placeholder="Opcional">
      </div>
      <div class="acoes"><button class="btn sec" data-acao="voltar">Voltar</button><button class="btn" id="mv-ok">${a.ICO.ok} Salvar movimento</button></div>
    </main>`;
    const ler = () => {
      const g = (i) => document.getElementById(i);
      if (g("mv-sulco")) f.sulco = g("mv-sulco").value.replace(/[^\d,.]/g, "");
      if (g("mv-fogo")) f.fogo = g("mv-fogo").value.replace(/\D/g, "");
      if (g("mv-dot") && !g("mv-dot").disabled) f.dot = g("mv-dot").value.replace(/\D/g, "");
      ["marca", "modelo", "medida"].forEach((k) => { if (g("mv-" + k)) f[k] = g("mv-" + k).value; });
      if (g("mv-lb")) f.libras = g("mv-lb").value.replace(/\D/g, "");
      if (g("mv-se")) f.se = g("mv-se").value.replace(/[^\d,.]/g, "");
      f.data = g("mv-data").value || a.hoje(); f.km = g("mv-km").value.replace(/\D/g, ""); f.obs = g("mv-obs").value.trim();
    };
    const re = () => { const y = window.scrollY; ler(); telaMov(arg); window.scrollTo(0, y); };
    document.querySelectorAll("[data-tipo]").forEach((b) => (b.onclick = () => { ler(); f.tipo = b.dataset.tipo; f.dest = ""; if (f.tipo === "instalacao" && f.pos && pneuEm(v.id, f.pos)) f.pos = ""; if (f.tipo !== "instalacao" && f.pos && !pneuEm(v.id, f.pos)) f.pos = ""; re(); }));
    document.querySelectorAll("#mv-d1 [data-pos]").forEach((g) => (g.onclick = () => {
      ler(); const c = g.dataset.pos, pn = pneuEm(v.id, c);
      if (f.tipo === "rodizio" && f.pos && c !== f.pos) { f.dest = c; return re(); }
      if (g.classList.contains("dis")) { window.Lanca.janela("aten", f.tipo === "instalacao" ? "Posição ocupada" : "Posição vazia", f.tipo === "instalacao" ? `Na ${c} já tem o pneu ${pn.fogo}. Use Troca.` : `Na ${c} não tem pneu. Use Instalação.`, [{ t: "Entendi" }]); return; }
      f.pos = c; f.dest = ""; if (!f.tipo) f.tipo = pn ? "troca" : "instalacao"; re();
    }));
    document.querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => { ler(); const k = b.dataset.k; f[k] = k === "alin" || k === "bal" ? b.dataset.v === "1" : (f[k] === b.dataset.v ? "" : b.dataset.v); re(); }));
    const fg = document.getElementById("mv-fogo"); if (fg) fg.onchange = re;
    const mc = document.getElementById("mv-marca"); if (mc) mc.onchange = () => { ler(); f.modelo = ""; re(); };
    const km = document.getElementById("mv-km"); km.oninput = () => { const d = km.value.replace(/\D/g, "").slice(0, 7); km.value = d ? a.fmt(+d) : ""; };
    document.getElementById("mv-ok").onclick = async (ev) => {
      ler(); const J = window.Lanca, g = (i) => document.getElementById(i);
      const er = (t, el) => { if (el) { el.classList.remove("lz-treme"); void el.offsetWidth; el.classList.add("lz-treme"); } J.janela("erro", "Falta corrigir", t, [{ t: "Corrigir", f: () => el && el.focus && el.focus() }]); };
      if (!f.tipo) return er("Escolha o que foi feito: instalação, troca, rodízio ou retirada.");
      if (!f.pos) return er("Toque na posição do pneu no desenho.", g("mv-d1"));
      if (f.tipo === "rodizio" && !f.dest) return er("Toque na posição de destino do rodízio.", g("mv-d1"));
      if (entra) {
        if (!J.fogoOk(f.fogo) || !f.fogo) return er("Número de fogo tem de ter de 5 a 9 dígitos.", g("mv-fogo"));
        if (outroV) return er(`O pneu ${f.fogo} está montado no ${nomeV(outroV)}. Retire de lá antes.`, g("mv-fogo"));
        if (f.dot && !J.dotOk(f.dot)) return er("DOT inválido: " + J.dotLe(f.dot).txt + ".", g("mv-dot"));
        if (!ex && !f.medida) return er("Escolha a medida do pneu novo.", g("mv-medida"));
        if (f.libras && (+f.libras < 30 || +f.libras > 200)) return er("Calibragem fora do normal (30 a 200 libras).", g("mv-lb"));
      }
      const sul = f.sulco ? +f.sulco.replace(",", ".") : null, sen = entra && f.se ? +f.se.replace(",", ".") : null;
      if (sen != null && (isNaN(sen) || sen > 30)) return er("Sulco do pneu que entra em milímetros, ex.: 16.", g("mv-se"));
      if (sul != null && (isNaN(sul) || sul > 30)) return er("Sulco em milímetros, ex.: 3,5.", g("mv-sulco"));
      if (f.km && v.km && +f.km < v.km) return er(`O km informado é menor que o último registrado (${a.fmt(v.km)}).`, g("mv-km"));
      const b = ev.currentTarget; b.disabled = true; b.textContent = "Salvando…";
      try {
        await a.api().registrarMovimento({ veiculo_id: v.id, tipo: f.tipo, posicao: f.pos, posicao_destino: f.dest || null, fogo: entra ? f.fogo : "", marca: f.marca, modelo: f.modelo, medida: f.medida,
          dot: f.dot || null, motivo: saiu ? f.motivo : "", destino: saiu ? f.destino : "", sulco: saiu && sul != null ? sul : null, sulco_entra: sen, km: f.km, libras: entra ? f.libras : "", alinhamento: f.alin, balanceamento: f.bal, obs: f.obs, data: f.data });
        const rec = saiu && f.destino === "recapagem"; st._mv = null; await a.carregar();
        J.som("ok"); if (!rec) a.toast(`${MOV[f.tipo]} registrada.`);
        history.back();
        if (rec) await new Promise((r) => setTimeout(r, 350));
        if (rec && (await a.confirmar("Pedir coleta para recapagem?", `O pneu ${sai.fogo} saiu para recapagem. Quer já pedir a coleta?`, "Pedir coleta"))) { a.st._form = null; a.ir("coleta"); }
      } catch (e) { b.disabled = false; b.innerHTML = `${a.ICO.ok} Salvar movimento`; er(a.erroTxt(e)); }
    };
  }

  window.Frota = { telaFrota, telaVeiculo, telaVeicForm, telaMov, posicoes, nomeV, montados, pneuEm, lblPos };
})();
