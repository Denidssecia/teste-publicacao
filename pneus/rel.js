// Fase 5 · Relatórios e CPK por marca — desempenho por marca (CPK previsto e km por mm), pneus para coletar,
// calibragem e alinhamento, movimentações, comparação por local, tabela de custos, PDF e resumo no WhatsApp.
// O app só faz a conta: o custo é o que a empresa informa. Nada de preço automático.
(function () {
  "use strict";
  const A = () => window.AP, I = () => window.Insp, F = () => window.Frota;
  const LIM = 3; // mm: ponto de coleta para recapar (regra do Denilson)
  const brl = (v, c) => (v == null || isNaN(v) ? "—" : "R$ " + Number(v).toLocaleString("pt-BR", { minimumFractionDigits: c == null ? 2 : c, maximumFractionDigits: c == null ? 2 : c }));
  const cpkT = (v) => brl(v, 4);
  const milT = (v) => (v == null ? "—" : brl(v * 1000));
  const kmT = (v) => (v == null ? "—" : Math.round(v).toLocaleString("pt-BR") + " km");
  const n1 = (x) => (x == null ? "—" : String(Math.round(x * 10) / 10).replace(".", ","));
  const lerValor = (t) => { const o = String(t == null ? "" : t).trim(); if (!o) return null; if (/[^\d.,\sR$]/i.test(o.replace(/^r\$/i, ""))) return NaN; let s = o.replace(/[^\d.,]/g, ""); if (!s) return NaN;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const v = +s; return v > 0 && v < 100000 ? Math.round(v * 100) / 100 : NaN; };
  const valCampo = (v) => (v == null ? "" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const chaveMMM = (o) => [o.marca || "", o.modelo || "", o.medida || ""].join("|");

  // ------------------------------------------------------------ custo e CPK
  function custoTab(tipo, marca, modelo, medida) {
    const C = A().st.custos || [], u = A().up, eq = (a, b) => u(a || "") === u(b || "");
    if (tipo === "recap") { const c = C.find((x) => x.tipo === "recap" && eq(x.medida, medida)); return c ? +c.valor : null; }
    const c = C.find((x) => x.tipo === "novo" && eq(x.marca, marca) && eq(x.modelo, modelo) && eq(x.medida, medida))
      || C.find((x) => x.tipo === "novo" && eq(x.marca, marca) && !x.modelo && eq(x.medida, medida));
    return c ? +c.valor : null;
  }
  // custo da vida atual do pneu: pneu novo (ajuste do pneu ou tabela) ou a recapagem da medida
  function custoVida(pn) {
    const r = A().recapsPneu(pn);
    if (r > 0) { const v = custoTab("recap", "", "", pn.medida); return { v, de: v != null ? `recapagem ${pn.medida}` : null, recap: r }; }
    if (pn.custo) return { v: +pn.custo, de: "ajustado neste pneu", recap: 0 };
    const v = custoTab("novo", pn.marca, pn.modelo, pn.medida); return { v, de: v != null ? "tabela de custos" : null, recap: 0 };
  }
  // CPK previsto = custo da vida ÷ km que o pneu roda do sulco inicial até 3 mm, pela velocidade de desgaste medida.
  function cpkPneu(pn) {
    const x = I().vida(pn), c = custoVida(pn);
    let kmVida = null, kmmm = null, cpk = null;
    if (x.taxa && x.pts.length) { kmmm = 10000 / x.taxa; const s0 = x.pts[0].s; if (s0 > LIM) kmVida = ((s0 - LIM) / x.taxa) * 10000; }
    if (kmVida && c.v) cpk = c.v / kmVida;
    return { x, c, kmVida, kmmm, cpk };
  }

  // ------------------------------------------------------------ filtros (local)
  const st = () => A().st;
  const locSel = () => (A().meuLocal() || st().relLoc || "");
  const veicsF = () => (st().veiculos || []).filter((v) => !locSel() || v.local_id === locSel());
  const montadosF = () => { const ids = new Set(veicsF().map((v) => v.id)); return (st().pneus || []).filter((p) => p.veiculo_id && ids.has(p.veiculo_id) && p.posicao !== "EST"); };
  const movsF = (per) => (st().movs || []).filter((m) => (!locSel() || m.local_id === locSel()) && (!per || (m.data >= per.ini && m.data <= per.fim)));

  function porMarca(pneus) {
    const g = {};
    pneus.forEach((pn) => {
      const k = pn.marca || "Sem marca", o = (g[k] = g[k] || { marca: k, n: 0, nDados: 0, custo: 0, km: 0, kmmmS: 0, kmmmN: 0, modelos: {}, semCusto: 0 });
      const r = cpkPneu(pn); o.n++; o.modelos[pn.modelo || "—"] = (o.modelos[pn.modelo || "—"] || 0) + 1;
      if (r.kmmm) { o.kmmmS += r.kmmm; o.kmmmN++; }
      if (r.c.v == null) o.semCusto++;
      if (r.cpk) { o.nDados++; o.custo += r.c.v; o.km += r.kmVida; }
    });
    return Object.values(g).map((o) => Object.assign(o, { cpk: o.km ? o.custo / o.km : null, kmmm: o.kmmmN ? o.kmmmS / o.kmmmN : null, kmVida: o.nDados ? o.km / o.nDados : null }))
      .sort((a, b) => (a.cpk == null) - (b.cpk == null) || (a.cpk || 0) - (b.cpk || 0) || b.n - a.n);
  }
  function resumoFrota(per) {
    const vs = veicsF(), mont = montadosF(), mar = porMarca(mont);
    const tot = mar.reduce((a, o) => ({ c: a.c + o.custo, k: a.k + o.km }), { c: 0, k: 0 });
    const kmms = mont.map((p) => cpkPneu(p).kmmm).filter(Boolean);
    const al = I().alertas().filter((y) => !locSel() || y.v.local_id === locSel());
    const coletar = al.filter((y) => y.x.sem === "r"), irreg = al.filter((y) => y.x.irreg);
    const vencidas = vs.map((v) => ({ v, d: I().inspVencida(v) })).filter((o) => o.d == null || o.d > 30);
    const calib = [];
    vs.forEach((v) => { const ls = mont.filter((p) => p.veiculo_id === v.id).map((p) => ({ p, lb: I().vida(p).libras })).filter((o) => o.lb);
      if (ls.length < 2) return; const srt = ls.map((o) => +o.lb).sort((a, b) => a - b), med = srt[Math.floor(srt.length / 2)];
      ls.forEach((o) => { if (Math.abs(o.lb - med) >= 10) calib.push({ p: o.p, v, lb: o.lb, med }); }); });
    const semCusto = mont.filter((p) => custoVida(p).v == null).length, semMed = mont.filter((p) => !cpkPneu(p).kmmm).length;
    const movs = movsF(per);
    return { vs, mont, mar, cpk: tot.k ? tot.c / tot.k : null, kmmm: kmms.length ? kmms.reduce((a, b) => a + b, 0) / kmms.length : null,
      coletar, irreg, vencidas, calib, semCusto, semMed, movs };
  }

  // ------------------------------------------------------------ partes da tela
  function abas() {
    const a = st().relAba === "recap" ? "recap" : "frota";
    return `<div class="rel-abas" role="tablist"><button role="tab" class="${a === "frota" ? "on" : ""}" data-acao="rel-aba" data-id="frota">Frota e CPK</button>
      <button role="tab" class="${a === "recap" ? "on" : ""}" data-acao="rel-aba" data-id="recap">Recapagem</button></div>`;
  }
  function seletorLocal() {
    const a = A(), ls = a.st.empresa.locais || [];
    if (!a.ehDirecao() || ls.length < 2) return "";
    return `<div class="rel-loc"><label for="rel-loc">Local</label><select id="rel-loc" >
      <option value="">Todos os locais (${ls.length})</option>${ls.map((l) => `<option value="${a.esc(l.id)}" ${l.id === a.st.relLoc ? "selected" : ""}>${a.esc(l.nome)}</option>`).join("")}</select></div>`;
  }
  function filtrosPer() {
    const s = st();
    return `<div class="filtros">${[["mes", "Este mês"], ["passado", "Mês passado"], ["3m", "3 meses"], ["ano", "Este ano"]].map(([f, r]) => `<button class="${s.per === f ? "on" : ""}" data-per="${f}">${r}</button>`).join("")}</div>`;
  }
  function tabelaMarcas(mar) {
    const a = A(), esc = a.esc, com = mar.filter((o) => o.cpk != null), mx = Math.max(0, ...com.map((o) => o.cpk));
    if (!mar.length) return `<p class="sub" style="margin:0">Nenhum pneu montado. Lance os pneus em <b>Minha frota</b>.</p>`;
    return `<div class="cpk-l">${mar.map((o, i) => { const mel = o.cpk != null && i === 0 && com.length > 1;
      const mods = Object.entries(o.modelos).sort((x, y) => y[1] - x[1]).map(([m, n]) => `${m} (${n})`).join(" · ");
      return `<div class="cpk-m ${mel ? "mel" : ""}"><div class="cpk-t"><div><b>${esc(o.marca)}</b><small>${esc(mods)}</small></div>
        <div class="cpk-v">${o.cpk != null ? `<b>${cpkT(o.cpk)}</b><small>por km · ${milT(o.cpk)} a cada 1.000 km</small>` : `<b class="sd">sem CPK</b><small>${o.semCusto === o.n ? "falta o custo" : "faltam medições"}</small>`}</div></div>
        ${o.cpk != null ? `<i class="cpk-b" style="width:${Math.max(6, (o.cpk / mx) * 100)}%"></i>` : ""}
        <div class="cpk-d"><span><em>${a.fmt(o.n)}</em> ${o.n === 1 ? "pneu" : "pneus"}${o.nDados && o.nDados < o.n ? ` (${o.nDados} com CPK)` : ""}</span>
          <span><em>${o.kmmm ? Math.round(o.kmmm).toLocaleString("pt-BR") : "—"}</em> km por mm</span><span><em>${o.kmVida ? kmT(o.kmVida) : "—"}</em> previstos por vida</span></div>
        ${mel ? `<div class="cpk-sel">Menor custo por km da frota</div>` : ""}</div>`; }).join("")}</div>`;
  }
  const linhaPn = (p, v, dir, cls) => { const esc = A().esc;
    return `<button class="pn ${cls || ""}" data-pn="${esc(p.id)}"><span class="fg">${esc(p.fogo)}</span><div class="meio"><b style="font-weight:600;font-size:15px">${esc(F().nomeV(v))} · ${esc(p.posicao || "")}</b><small>${esc([p.marca, p.modelo].filter(Boolean).join(" ") || "Sem marca")}</small></div>${dir}</button>`; };
  function porLocal() {
    const a = A(), ls = a.st.empresa.locais || [];
    if (!a.ehDirecao() || ls.length < 2 || a.st.relLoc) return "";
    const ant = a.st.relLoc, linhas = ls.map((l) => { a.st.relLoc = l.id; const r = resumoFrota(null); return { l, r }; }); a.st.relLoc = ant;
    return `<div class="h3">Comparação entre os locais</div><div class="cartao rel-tab-w"><table class="rel-tab"><thead><tr><th>Local</th><th>Veíc.</th><th>Pneus</th><th>Coletar</th><th>CPK / km</th></tr></thead>
      <tbody>${linhas.map(({ l, r }) => `<tr><td>${a.esc(l.nome)}</td><td>${r.vs.length}</td><td>${r.mont.length}</td><td class="${r.coletar.length ? "vm" : ""}">${r.coletar.length}</td><td>${r.cpk != null ? cpkT(r.cpk) : "—"}</td></tr>`).join("")}</tbody></table></div>`;
  }

  // ------------------------------------------------------------ tela Frota e CPK
  function telaRelFrota() {
    const a = A(), s = a.st, esc = a.esc, per = a.periodo(), r = resumoFrota(per);
    const nomeLoc = locSel() ? a.nomeLocal(locSel()) : (s.empresa.locais || []).length > 1 ? "todos os locais" : "";
    const TIP = { instalacao: "Instalações", troca: "Trocas", rodizio: "Rodízios", retirada: "Retiradas" };
    const cMov = {}; r.movs.forEach((m) => (cMov[m.tipo] = (cMov[m.tipo] || 0) + 1));
    const alin = r.movs.filter((m) => m.alinhamento === true).length, semAlin = r.movs.filter((m) => m.alinhamento === false).length;
    a.$app.innerHTML = `${a.topo("Relatórios", [s.empresa.nome, nomeLoc].filter(Boolean).join(" · "), true)}
    <main class="pag">
      ${abas()}${seletorLocal()}
      <div class="kpis">
        <div class="kpi cpk-k"><b>${r.cpk != null ? cpkT(r.cpk) : "—"}</b><span>CPK previsto da frota (por km)</span></div>
        <div class="kpi"><b>${r.kmmm ? Math.round(r.kmmm).toLocaleString("pt-BR") : "—"}</b><span>km por mm de sulco (média)</span></div>
        <div class="kpi"><b>${a.fmt(r.vs.length)}</b><span>veículos</span></div>
        <div class="kpi"><b>${a.fmt(r.mont.length)}</b><span>pneus montados</span></div>
        <div class="kpi ${r.coletar.length ? "verm" : "verde"}"><b>${a.fmt(r.coletar.length)}</b><span>pneus para coletar (3 mm ou menos)</span></div>
      </div>

      <div class="h3 linha"><span>Desempenho por marca (CPK)</span><button class="mini-btn" data-ir="custos">Custos ›</button></div>
      ${r.semCusto ? `<button class="aviso-cpk" data-ir="custos"><b>${a.plural(r.semCusto, "pneu está", "pneus estão")} sem custo.</b> Sem o custo não dá para calcular o CPK. <u>Preencher custos</u></button>` : ""}
      <div class="cartao">${tabelaMarcas(r.mar)}
        <p class="sub mini nota-cpk"><b>CPK previsto</b> = custo da vida do pneu (novo ou recapagem) ÷ km que ele vai rodar do sulco inicial até 3 mm, pela velocidade de desgaste medida nas inspeções. Precisa do custo e de pelo menos uma inspeção depois da instalação.${r.semMed ? ` ${a.plural(r.semMed, "pneu ainda não tem", "pneus ainda não têm")} medição suficiente.` : ""}</p></div>

      <div class="h3">Pneus para coletar e recapar</div>
      ${r.coletar.length ? `<div class="lista">${r.coletar.map((y) => linhaPn(y.p, y.v, `<span class="sem-t s-r">${n1(y.x.atual)} mm</span>`, "at s-r")).join("")}</div>
        <button class="btn cheio" style="margin-top:10px" data-ir="coleta">${a.ICO.caminhao} Pedir coleta</button>`
        : `<div class="cartao"><p class="sub" style="margin:0">Nenhum pneu montado com 3 mm ou menos.</p></div>`}

      <div class="h3">Calibragem e alinhamento</div>
      <div class="cartao rel-ca">
        <div><b>${a.fmt(r.irreg.length)}</b><span>com desgaste irregular — conferir alinhamento</span></div>
        <div><b>${a.fmt(r.calib.length)}</b><span>com calibragem 10 libras ou mais fora do veículo</span></div>
        <div><b>${a.fmt(r.vencidas.length)}</b><span>veículos sem inspeção há mais de 30 dias</span></div>
      </div>
      ${r.irreg.length || r.calib.length ? `<div class="lista">${r.irreg.map((y) => linhaPn(y.p, y.v, `<span class="sem-t s-a">irregular</span>`)).join("")}${r.calib.map((c) => linhaPn(c.p, c.v, `<span class="sem-t s-a">${c.lb} lb</span>`)).join("")}</div>` : ""}
      ${r.vencidas.length ? `<div class="chips-v">${r.vencidas.map((o) => `<button class="chip-v" data-veic="${esc(o.v.id)}">${esc(F().nomeV(o.v))}<small>${o.d == null ? "nunca inspecionado" : `há ${o.d} dias`}</small></button>`).join("")}</div>` : ""}

      <div class="h3">Movimentações · ${esc(per.rot)}</div>
      ${filtrosPer()}
      <div class="cartao">${r.movs.length ? `<div class="rel-mov">${Object.keys(TIP).map((t) => `<div><b>${cMov[t] || 0}</b><span>${TIP[t]}</span></div>`).join("")}</div>
        <p class="sub mini" style="margin:10px 0 0">Alinhamento feito em ${alin} ${alin === 1 ? "movimento" : "movimentos"}${semAlin ? ` · não feito em ${semAlin}` : ""}.</p>`
        : `<p class="sub" style="margin:0">Nenhuma movimentação no período.</p>`}</div>

      ${porLocal()}

      <div class="acoes"><button class="btn sec" data-acao="rel-pdf">${a.ICO.imp} PDF / imprimir</button><button class="btn sec" data-acao="rel-zap">${a.ICO.zap} Enviar resumo</button></div>
    </main>`;
    s._resumoFrota = textoZap(r, per, nomeLoc);
  }
  function textoZap(r, per, nomeLoc) {
    const s = st(), L = [`*Relatório da frota · ${s.empresa.nome}*${nomeLoc ? ` (${nomeLoc})` : ""}`, `Data: ${A().fDA(A().hoje())}`, ""];
    L.push(`CPK previsto da frota: ${r.cpk != null ? cpkT(r.cpk) + " por km (" + milT(r.cpk) + " a cada 1.000 km)" : "—"}`);
    L.push(`Veículos: ${r.vs.length} · Pneus montados: ${r.mont.length}`, `Pneus para coletar (3 mm ou menos): ${r.coletar.length}`, "", "*CPK por marca*");
    r.mar.forEach((o) => L.push(`• ${o.marca}: ${o.cpk != null ? cpkT(o.cpk) + "/km" : "sem CPK"} · ${o.kmmm ? Math.round(o.kmmm).toLocaleString("pt-BR") + " km/mm" : "—"} · ${o.n} ${o.n === 1 ? "pneu" : "pneus"}`));
    L.push("", `Desgaste irregular: ${r.irreg.length} · Calibragem fora: ${r.calib.length} · Sem inspeção há 30 dias: ${r.vencidas.length} veíc.`, `Movimentações (${per.rot}): ${r.movs.length}`, "— Meus Pneus · Alta Performance");
    return L.join("\n");
  }

  // ------------------------------------------------------------ PDF (página de impressão)
  function cabPdf(tit, sub) {
    const s = st();
    return `<div class="ip-cab"><img src="../coleta/icons/logo-cor.svg" alt="Alta Performance"><div><h1>${tit}</h1><p>${A().esc(sub)}</p></div></div>
      <div class="ip-emp"><b>${A().esc(s.empresa.razao_social || s.empresa.nome)}</b>${s.empresa.cnpj ? ` · CNPJ ${A().esc(s.empresa.cnpj)}` : ""}<span>Emitido em ${A().fDA(A().hoje())} por ${A().esc(((s.perfil || {}).cadastro || {}).nome || "")}</span></div>`;
  }
  const rodPdf = () => `<div class="ip-rod">Alta Performance Recauchutadora · (21) 3540-5823${st().empresa.vendedor_nome ? " · Vendedor: " + A().esc(st().empresa.vendedor_nome) : ""}<br>Relatório gerado pelo app Meus Pneus. CPK previsto calculado com os custos informados pela empresa.</div>`;
  function imprimir(html) {
    let d = document.getElementById("impressao"); if (!d) { d = document.createElement("div"); d.id = "impressao"; document.body.appendChild(d); }
    d.innerHTML = html; document.body.classList.add("imprimindo");
    const fim = () => { document.body.classList.remove("imprimindo"); window.removeEventListener("afterprint", fim); };
    window.addEventListener("afterprint", fim);
    const img = d.querySelector("img"); const vai = () => setTimeout(() => window.print(), 60);
    if (img && !img.complete) { img.onload = vai; img.onerror = vai; } else vai();
  }
  function pdfFrota() {
    const a = A(), esc = a.esc, per = a.periodo(), r = resumoFrota(per), nomeLoc = locSel() ? a.nomeLocal(locSel()) : "Todos os locais";
    const k = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`;
    imprimir(`${cabPdf("RELATÓRIO DA FROTA E CPK", `${nomeLoc} · movimentações: ${per.rot}`)}
      <div class="ip-kpis">${k(r.cpk != null ? cpkT(r.cpk) : "—", "CPK previsto da frota (por km)")}${k(r.kmmm ? Math.round(r.kmmm).toLocaleString("pt-BR") : "—", "km por mm (média)")}${k(r.vs.length, "veículos")}${k(r.mont.length, "pneus montados")}${k(r.coletar.length, "para coletar (≤ 3 mm)")}</div>
      <h2>Desempenho por marca</h2>
      <table><thead><tr><th>Marca</th><th>Modelos</th><th>Pneus</th><th>km por mm</th><th>km previstos por vida</th><th>CPK (por km)</th><th>A cada 1.000 km</th></tr></thead>
      <tbody>${r.mar.map((o, i) => `<tr class="${i === 0 && o.cpk != null ? "mel" : ""}"><td><b>${esc(o.marca)}</b></td><td>${esc(Object.keys(o.modelos).join(", "))}</td><td>${o.n}</td><td>${o.kmmm ? Math.round(o.kmmm).toLocaleString("pt-BR") : "—"}</td><td>${o.kmVida ? kmT(o.kmVida) : "—"}</td><td><b>${o.cpk != null ? cpkT(o.cpk) : "—"}</b></td><td>${milT(o.cpk)}</td></tr>`).join("") || `<tr><td colspan="7">Sem pneus montados.</td></tr>`}</tbody></table>
      <p class="ip-nota">CPK previsto = custo da vida do pneu (novo ou recapagem) ÷ km previstos do sulco inicial até 3 mm, pela velocidade de desgaste medida nas inspeções.</p>
      <h2>Pneus para coletar e recapar (3 mm ou menos)</h2>
      <table><thead><tr><th>Nº de fogo</th><th>Veículo</th><th>Posição</th><th>Marca / modelo</th><th>Sulco</th></tr></thead>
      <tbody>${r.coletar.map((y) => `<tr><td><b>${esc(y.p.fogo)}</b></td><td>${esc(F().nomeV(y.v))}</td><td>${esc(y.p.posicao)}</td><td>${esc([y.p.marca, y.p.modelo].filter(Boolean).join(" "))}</td><td class="vm">${n1(y.x.atual)} mm</td></tr>`).join("") || `<tr><td colspan="5">Nenhum.</td></tr>`}</tbody></table>
      <h2>Calibragem e alinhamento</h2>
      <table><thead><tr><th>Nº de fogo</th><th>Veículo</th><th>Posição</th><th>Situação</th></tr></thead>
      <tbody>${r.irreg.map((y) => `<tr><td>${esc(y.p.fogo)}</td><td>${esc(F().nomeV(y.v))}</td><td>${esc(y.p.posicao)}</td><td>Desgaste irregular — conferir alinhamento</td></tr>`).join("")}${r.calib.map((c) => `<tr><td>${esc(c.p.fogo)}</td><td>${esc(F().nomeV(c.v))}</td><td>${esc(c.p.posicao)}</td><td>${c.lb} libras (veículo em ${c.med})</td></tr>`).join("")}${r.vencidas.map((o) => `<tr><td>—</td><td>${esc(F().nomeV(o.v))}</td><td>—</td><td>${o.d == null ? "Nunca inspecionado" : `Sem inspeção há ${o.d} dias`}</td></tr>`).join("") || (r.irreg.length || r.calib.length ? "" : `<tr><td colspan="4">Tudo em dia.</td></tr>`)}</tbody></table>
      ${rodPdf()}`);
  }
  function pdfRecap() {
    const a = A(), per = a.periodo(), m = a.metricas(per), pct = (v) => (v == null ? "—" : String(v).replace(".", ",") + "%");
    const k = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`;
    const tab = (o, t) => { const ls = Object.entries(o).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]);
      return `<table><thead><tr><th>${t}</th><th>Pneus</th></tr></thead><tbody>${ls.map(([n, v]) => `<tr><td>${a.esc(n)}</td><td>${v}</td></tr>`).join("") || `<tr><td colspan="2">Sem dados no período.</td></tr>`}</tbody></table>`; };
    imprimir(`${cabPdf("RELATÓRIO DE RECAPAGEM", `${locSel() ? a.nomeLocal(locSel()) : "Todos os locais"} · ${per.rot}`)}
      <div class="ip-kpis">${k(m.nCol, "pneus coletados")}${k(m.nEnt, "pneus entregues")}${k(m.nRep, "sem condição de recapar")}${k(pct(m.apr), "aproveitamento das carcaças")}${k(m.prazo == null ? "—" : m.prazo.toFixed(1).replace(".", ","), "dias úteis da coleta à entrega")}</div>
      <div class="ip-2"><div><h2>Coletados por medida</h2>${tab(m.porMed, "Medida")}</div><div><h2>Coletados por marca</h2>${tab(m.porMar, "Marca")}</div></div>
      <h2>Idade dos pneus coletados (DOT)</h2>${tab(m.faixas, "Idade")}
      ${rodPdf()}`);
  }

  // ------------------------------------------------------------ tela de custos
  function linhasCustos() {
    const s = st(), C = s.custos || [], novos = {}, recs = {};
    (s.pneus || []).forEach((p) => { if (p.marca && p.medida) { const k = chaveMMM(p); (novos[k] = novos[k] || { marca: p.marca, modelo: p.modelo || "", medida: p.medida, n: 0 }).n++; }
      if (p.medida) (recs[p.medida] = recs[p.medida] || { medida: p.medida, n: 0 }).n++; });
    C.forEach((c) => { if (c.tipo === "novo") { const k = chaveMMM(c); novos[k] = novos[k] || { marca: c.marca, modelo: c.modelo, medida: c.medida, n: 0 }; }
      else recs[c.medida] = recs[c.medida] || { medida: c.medida, n: 0 }; });
    const ord = (a, b) => (a.marca || "").localeCompare(b.marca || "") || (a.modelo || "").localeCompare(b.modelo || "") || (a.medida || "").localeCompare(b.medida || "");
    return { novos: Object.values(novos).sort(ord).map((o) => Object.assign(o, { valor: custoTab("novo", o.marca, o.modelo, o.medida) })),
      recs: Object.values(recs).sort((a, b) => a.medida.localeCompare(b.medida)).map((o) => Object.assign(o, { valor: custoTab("recap", "", "", o.medida) })) };
  }
  function telaCustos() {
    const a = A(), esc = a.esc, s = a.st, pode = a.ehDirecao(), L = s._cus || (s._cus = linhasCustos());
    const lin = (o, i, t) => `<div class="cus-l"><div><b>${esc(t === "novo" ? [o.marca, o.modelo].filter(Boolean).join(" ") : o.medida)}</b><small>${esc(t === "novo" ? o.medida : "recapagem")}${o.n ? ` · ${a.plural(o.n, "pneu", "pneus")}` : ""}</small></div>
      <label class="cus-v"><span>R$</span><input data-t="${t}" data-i="${i}" inputmode="decimal" maxlength="10" value="${esc(o.edit != null ? o.edit : valCampo(o.valor))}" placeholder="0,00" ${pode ? "" : "disabled"} aria-label="Custo ${esc(t === "novo" ? o.marca + " " + o.modelo + " " + o.medida : "recapagem " + o.medida)}"></label></div>`;
    a.$app.innerHTML = `${a.topo("Custos para o CPK", s.empresa.nome, true)}
    <main class="pag">
      <div class="cartao" style="background:var(--azul-claro);box-shadow:none"><p style="margin:0">Informe quanto a empresa paga em cada pneu novo e em cada recapagem. O app usa esses valores só para calcular o <b>custo por km (CPK)</b> da sua frota.${pode ? "" : "<br><b>Só a direção da empresa altera os custos.</b>"}</p></div>
      <div class="h3">Pneu novo · por marca, modelo e medida</div>
      <div class="cartao cus">${L.novos.length ? L.novos.map((o, i) => lin(o, i, "novo")).join("") : `<p class="sub" style="margin:0">Os pneus aparecem aqui quando são lançados com marca e medida.</p>`}</div>
      <div class="h3">Recapagem · por medida</div>
      <div class="cartao cus">${L.recs.length ? L.recs.map((o, i) => lin(o, i, "recap")).join("") : `<p class="sub" style="margin:0">Sem medidas ainda.</p>`}</div>
      <p class="sub mini">Um pneu com preço diferente da tabela pode ser ajustado na ficha do pneu.</p>
      ${pode ? `<div class="acoes"><button class="btn sec" data-acao="voltar">Voltar</button><button class="btn" id="cus-ok">${a.ICO.ok} Salvar custos</button></div>` : ""}
    </main>`;
    document.querySelectorAll(".cus-v input").forEach((inp) => { inp.oninput = () => { (inp.dataset.t === "novo" ? L.novos : L.recs)[+inp.dataset.i].edit = inp.value; inp.classList.remove("inv"); }; });
    const ok = document.getElementById("cus-ok");
    if (ok) ok.onclick = async () => {
      const lista = [], ruins = [];
      [["novo", L.novos], ["recap", L.recs]].forEach(([t, ls]) => ls.forEach((o, i) => { if (o.edit == null) return; const v = lerValor(o.edit);
        if (Number.isNaN(v)) ruins.push(document.querySelector(`.cus-v input[data-t="${t}"][data-i="${i}"]`));
        else lista.push({ tipo: t, marca: t === "novo" ? o.marca : "", modelo: t === "novo" ? o.modelo : "", medida: o.medida, valor: v }); }));
      if (ruins.length) { ruins.forEach((x) => x && x.classList.add("inv")); ruins[0] && ruins[0].focus(); return a.toast("Valor inválido. Use, por exemplo, 2.450,00", true); }
      if (!lista.length) return a.toast("Nenhum valor alterado.");
      ok.disabled = true; ok.textContent = "Salvando…";
      try { await a.api().salvarCustos(lista); s.custos = await a.api().custos(); s._cus = null; a.toast("Custos salvos."); history.back(); }
      catch (e) { a.toast(a.erroTxt(e), true); ok.disabled = false; ok.innerHTML = `${a.ICO.ok} Salvar custos`; }
    };
  }

  // ------------------------------------------------------------ ficha do pneu: custo e CPK
  function cardCusto(pn) {
    const a = A(), r = cpkPneu(pn), c = r.c, pode = a.ehDirecao() && c.recap === 0;
    return `<div class="cartao cpk-pn"><div class="linha"><div><span class="sub mini">${c.recap ? `Custo da ${c.recap}ª recapagem` : "Custo do pneu novo"}</span>
      <b>${c.v != null ? brl(c.v) : "Sem custo"}</b><small>${esc2(c.de || "não está na tabela de custos")}</small></div>
      <div style="text-align:right"><span class="sub mini">CPK previsto</span><b>${r.cpk != null ? cpkT(r.cpk) : "—"}</b><small>${r.cpk != null ? milT(r.cpk) + " a cada 1.000 km" : r.kmmm ? "falta o custo" : "faltam medições"}</small></div></div>
      ${r.kmVida ? `<p class="sub mini" style="margin:8px 0 0">Vida prevista: ${kmT(r.kmVida)} até 3 mm · ${Math.round(r.kmmm).toLocaleString("pt-BR")} km por mm.</p>` : ""}
      ${pode ? `<button class="link" style="padding:6px 0 0;min-height:36px" data-acao="custo-pn" data-id="${a.esc(pn.id)}">Ajustar o custo deste pneu</button>` : c.v == null ? `<button class="link" style="padding:6px 0 0;min-height:36px" data-ir="custos">Preencher custos</button>` : ""}</div>`;
  }
  const esc2 = (t) => A().esc(t);
  async function ajustarCusto(id) {
    const a = A(), pn = a.st.pneus.find((x) => x.id === id); if (!pn) return;
    const tab = custoTab("novo", pn.marca, pn.modelo, pn.medida);
    const f = a.abrirModal(`<h2>Custo do pneu ${a.esc(pn.fogo)}</h2><p class="sub">${a.esc([pn.marca, pn.modelo, pn.medida].filter(Boolean).join(" · "))}<br>Tabela: ${tab != null ? brl(tab) : "sem valor"}. Deixe em branco para usar a tabela.</p>
      <label for="cp-v">Valor pago neste pneu (R$)</label><input id="cp-v" inputmode="decimal" maxlength="10" value="${pn.custo ? valCampo(pn.custo) : ""}" placeholder="${tab != null ? valCampo(tab) : "0,00"}">
      <div class="acoes fixas"><button class="btn sec" data-x>Cancelar</button><button class="btn" data-s>${a.ICO.ok} Salvar</button></div>`);
    const inp = f.querySelector("#cp-v"); setTimeout(() => inp.focus(), 50);
    f.querySelector("[data-x]").onclick = a.fecharModal;
    f.querySelector("[data-s]").onclick = async (ev) => {
      const v = inp.value.trim() ? lerValor(inp.value) : null;
      if (Number.isNaN(v)) { inp.classList.add("inv"); return a.toast("Valor inválido. Use, por exemplo, 2.450,00", true); }
      ev.target.disabled = true;
      try { await a.api().custoPneu(id, v); pn.custo = v; a.fecharModal(); a.toast(v ? "Custo do pneu ajustado." : "O pneu volta a usar a tabela."); a.render(); }
      catch (e) { a.toast(a.erroTxt(e), true); ev.target.disabled = false; }
    };
  }


  // ------------------------------------------------------------ 5b · Painel do gestor (pensado para o computador)
  function telaPainel() {
    const a = A(), s = a.st, esc = a.esc, r = resumoFrota(null), VN = a.VEIC_N;
    const nomeLoc = locSel() ? a.nomeLocal(locSel()) : (s.empresa.locais || []).length > 1 ? "todos os locais" : "";
    const al = I().alertas().filter((y) => !locSel() || y.v.local_id === locSel());
    const SIT = (y) => (y.x.sem === "r" ? (I().critico(y.x.atual) ? ["r", "Crítico"] : ["r", "Coletar"]) : y.x.irreg ? ["a", "Irregular"] : ["a", "Acompanhar"]);
    const vrows = r.vs.map((v) => { const ps = r.mont.filter((p) => p.veiculo_id === v.id), xs = ps.map((p) => I().vida(p).atual).filter((x) => x != null);
      const mn = xs.length ? Math.min(...xs) : null, d = I().inspVencida(v), tot = F().posicoes(v.tipo).length - 1;
      const nAl = al.filter((y) => y.v.id === v.id).length;
      const sit = mn != null && mn <= LIM ? ["r", "Coletar"] : d == null ? ["n", "Sem inspeção"] : d > 30 ? ["a", `Inspeção há ${d} dias`] : nAl ? ["a", "Acompanhar"] : ["v", "Em dia"];
      return { v, ps, mn, d, tot, sit }; }).sort((x, y) => "rnav".indexOf(x.sit[0]) - "rnav".indexOf(y.sit[0]) || (x.mn || 99) - (y.mn || 99));
    const k = (v, t, c) => `<div class="kpi ${c || ""}"><b>${v}</b><span>${t}</span></div>`;
    a.$app.innerHTML = `${a.topo("Painel do gestor", [s.empresa.nome, nomeLoc].filter(Boolean).join(" · "), true)}
    <main class="pag pnl">
      <div class="pnl-top">${seletorLocal()}<div class="pnl-bts"><button class="btn sec" data-acao="rel-pdf">${a.ICO.imp} PDF</button><button class="btn sec" data-ir="relatorios">${a.ICO.graf} Relatórios</button></div></div>
      <div class="kpis pnl-k">
        ${k(r.cpk != null ? cpkT(r.cpk) : "—", "CPK previsto da frota (por km)", "cpk-k")}
        ${k(r.kmmm ? Math.round(r.kmmm).toLocaleString("pt-BR") : "—", "km por mm (média)")}
        ${k(a.fmt(r.vs.length), "veículos")}
        ${k(a.fmt(r.mont.length), "pneus montados")}
        ${k(a.fmt(r.coletar.length), "para coletar (≤ 3 mm)", r.coletar.length ? "verm" : "verde")}
        ${k(a.fmt(r.irreg.length + r.calib.length), "calibragem / alinhamento", r.irreg.length + r.calib.length ? "verm" : "verde")}
        ${k(a.fmt(r.vencidas.length), "sem inspeção há 30 dias", r.vencidas.length ? "verm" : "verde")}
      </div>
      <div class="pnl-g">
        <section><div class="h3">Pneus que pedem atenção <span class="sub mini">${al.length}</span></div>
          <div class="cartao rel-tab-w">${al.length ? `<table class="rel-tab tab-toca"><thead><tr><th>Nº de fogo</th><th>Veículo</th><th>Pos.</th><th>Marca / modelo</th><th>Sulco</th><th>Situação</th></tr></thead><tbody>
            ${al.map((y) => { const t = SIT(y); return `<tr data-pn="${esc(y.p.id)}" tabindex="0"><td><b>${esc(y.p.fogo)}</b></td><td>${esc(F().nomeV(y.v))}</td><td>${esc(y.p.posicao)}</td><td>${esc([y.p.marca, y.p.modelo].filter(Boolean).join(" "))}</td><td>${n1(y.x.atual)} mm</td><td><span class="sem-t s-${t[0]}">${t[1]}</span></td></tr>`; }).join("")}</tbody></table>`
            : `<p class="sub" style="margin:14px">Nenhum pneu montado pedindo atenção.</p>`}</div></section>
        <section><div class="h3 linha"><span>CPK e km por mm, por marca</span><button class="mini-btn" data-ir="custos">Custos ›</button></div>
          <div class="cartao rel-tab-w"><table class="rel-tab"><thead><tr><th>Marca</th><th>Pneus</th><th>km/mm</th><th>km por vida</th><th>CPK / km</th><th>1.000 km</th></tr></thead><tbody>
            ${r.mar.map((o, i) => `<tr class="${i === 0 && o.cpk != null ? "mel" : ""}"><td><b>${esc(o.marca)}</b><div class="sub mini">${esc(Object.keys(o.modelos).join(", "))}</div></td><td>${o.n}</td><td>${o.kmmm ? Math.round(o.kmmm).toLocaleString("pt-BR") : "—"}</td><td>${o.kmVida ? kmT(o.kmVida) : "—"}</td><td><b>${o.cpk != null ? cpkT(o.cpk) : "—"}</b></td><td>${milT(o.cpk)}</td></tr>`).join("") || `<tr><td colspan="6">Sem pneus montados.</td></tr>`}</tbody></table>
            ${r.semCusto ? `<button class="aviso-cpk" style="margin:10px;width:calc(100% - 20px)" data-ir="custos"><b>${a.plural(r.semCusto, "pneu sem custo", "pneus sem custo")}.</b> <u>Preencher custos</u></button>` : ""}</div></section>
        <section class="pnl-full"><div class="h3 linha"><span>Veículos <span class="sub mini">${r.vs.length}</span></span>
          <div class="busca pnl-busca">${a.ICO.lupa}<input id="pnl-b" type="search" placeholder="Buscar veículo, placa ou local" aria-label="Buscar veículo"></div></div>
          <div class="cartao rel-tab-w"><table class="rel-tab tab-toca" id="pnl-v"><thead><tr><th>Veículo</th>${a.ehDirecao() && !locSel() ? "<th>Local</th>" : ""}<th>Tipo</th><th>Km</th><th>Pneus</th><th>Menor sulco</th><th>Última inspeção</th><th>Situação</th></tr></thead><tbody>
            ${vrows.map((o) => `<tr data-veic="${esc(o.v.id)}" tabindex="0" data-q="${esc(a.up([F().nomeV(o.v), o.v.placa, o.v.numero, o.v.modelo, a.nomeLocal(o.v.local_id)].join(" ")))}"><td><b>${esc(F().nomeV(o.v))}</b><div class="sub mini">${esc(o.v.modelo || "")}</div></td>
              ${a.ehDirecao() && !locSel() ? `<td>${esc(a.nomeLocal(o.v.local_id))}</td>` : ""}<td>${esc((VN[o.v.tipo] || [])[1] || o.v.tipo)}</td><td>${o.v.km ? a.fmt(o.v.km) : "—"}</td><td>${o.ps.length} de ${o.tot}</td>
              <td>${o.mn != null ? `<span class="sem-t s-${I().sem(o.mn)}">${n1(o.mn)} mm</span>` : "—"}</td><td>${o.d == null ? "nunca" : o.d === 0 ? "hoje" : `há ${o.d} dias`}</td><td><span class="sem-t s-${o.sit[0]}">${esc(o.sit[1])}</span></td></tr>`).join("") || `<tr><td colspan="8">Nenhum veículo cadastrado.</td></tr>`}</tbody></table></div></section>
        ${porLocal() ? `<section class="pnl-full">${porLocal()}</section>` : ""}
      </div>
    </main>`;
    const b = document.getElementById("pnl-b");
    if (b) b.oninput = () => { const q = a.up(b.value); document.querySelectorAll("#pnl-v tbody tr[data-q]").forEach((tr) => (tr.hidden = !!q && !tr.dataset.q.includes(q))); };
    s._resumoFrota = textoZap(r, a.periodo(), nomeLoc);
  }
  document.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.matches && ev.target.matches("tr[data-pn],tr[data-veic]")) ev.target.click(); });

  // ------------------------------------------------------------ cliques e campos desta parte
  document.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-acao]"); if (!el) return; const d = el.dataset, s = st();
    if (d.acao === "rel-aba") { s.relAba = d.id; A().render(); window.scrollTo(0, 0); }
    else if (d.acao === "rel-pdf") pdfFrota();
    else if (d.acao === "rel-pdf-recap") pdfRecap();
    else if (d.acao === "rel-zap") window.open("https://wa.me/?text=" + encodeURIComponent(s._resumoFrota || ""), "_blank");
    else if (d.acao === "custo-pn") ajustarCusto(d.id);
  });
  document.addEventListener("click", (ev) => { if (ev.target.closest('[data-ir="custos"]')) st()._cus = null; }, true);
  document.addEventListener("change", (ev) => { if (ev.target && ev.target.id === "rel-loc") { st().relLoc = ev.target.value; A().render(); } });

  window.Rel = { telaPainel, telaRelFrota, telaCustos, cardCusto, cpkPneu, custoVida, abas, seletorLocal, locSel, pdfRecap, porMarca, cpkT, milT };
})();
