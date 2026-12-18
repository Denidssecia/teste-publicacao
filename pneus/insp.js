// Fase 4 · Inspeção e vida útil — sulco em 3 pontos + calibragem por posição, semáforo, vida útil do pneu (km/mm, gráfico, previsão).
(function () {
  "use strict";
  const A = () => window.AP;
  const F = () => window.Frota;
  const LIM = { verde: 6, recap: 3, legal: 1.6, irreg: 1.5, diasInsp: 30 };
  const n1 = (x) => (x == null || x === "" ? "" : String(Math.round(x * 10) / 10).replace(".", ","));
  const num = (t) => { const x = String(t == null ? "" : t).replace(",", ".").replace(/[^\d.]/g, ""); return x === "" ? null : +x; };

  // ------------------------------------------------------------ cálculos
  const inspsDe = (pid) => (A().st.insps || []).filter((i) => i.pneu_id === pid).sort((a, b) => (a.data + a.criado_em).localeCompare(b.data + b.criado_em));
  const menor = (i) => { const v = [i.sulco_ext, i.sulco_cen, i.sulco_int].filter((x) => x != null).map(Number); return v.length ? Math.min(...v) : null; };
  const irregular = (i) => { const v = [i.sulco_ext, i.sulco_cen, i.sulco_int].filter((x) => x != null).map(Number); return v.length >= 2 && Math.max(...v) - Math.min(...v) >= LIM.irreg; };
  function instalacao(pn) { // último movimento em que o pneu entrou no veículo atual
    return (A().st.movs || []).filter((m) => m.pneu_entra === pn.id && ["instalacao", "troca"].includes(m.tipo) && m.veiculo_id === pn.veiculo_id)
      .sort((a, b) => (b.criado_em || "").localeCompare(a.criado_em || ""))[0];
  }
  function vida(pn) {
    const st = A().st, I = inspsDe(pn.id), u = I[I.length - 1], ins = pn.veiculo_id ? instalacao(pn) : null;
    const v = pn.veiculo_id && (st.veiculos || []).find((x) => x.id === pn.veiculo_id);
    const pts = [];
    if (ins && ins.sulco_entra != null && ins.km) pts.push({ km: +ins.km, s: +ins.sulco_entra, d: ins.data, t: "instalação" });
    I.forEach((i) => { const s = menor(i); if (s != null && i.km) pts.push({ km: +i.km, s, d: i.data, t: "inspeção" }); });
    pts.sort((a, b) => a.km - b.km);
    const atual = u ? menor(u) : ins && ins.sulco_entra != null ? +ins.sulco_entra : null;
    const kmRod = ins && ins.km && v && v.km ? Math.max(0, v.km - ins.km) : null;
    let taxa = null, prev3 = null, prev16 = null;
    if (pts.length >= 2) {
      const p0 = pts[0], p1 = pts[pts.length - 1], dk = p1.km - p0.km, ds = p0.s - p1.s;
      if (dk >= 1000 && ds > 0) {
        taxa = (ds / dk) * 10000; // mm a cada 10 mil km
        if (atual != null) { prev3 = atual > LIM.recap ? ((atual - LIM.recap) / taxa) * 10000 : 0; prev16 = atual > LIM.legal ? ((atual - LIM.legal) / taxa) * 10000 : 0; }
      }
    }
    const dias = u ? Math.round((Date.parse(A().hoje()) - Date.parse(u.data)) / 864e5) : null;
    return { atual, sem: sem(atual), u, irreg: u ? irregular(u) : false, libras: u ? u.libras : null, kmRod, taxa, prev3, prev16, pts, dias, ins };
  }
  function sem(s) { if (s == null) return ""; return s <= LIM.recap ? "r" : s <= LIM.verde ? "a" : "v"; }
  const critico = (s) => s != null && s < LIM.recap; // abaixo de 3 mm: já passou do ponto de coleta
  const SEMT = { v: "Bom", a: "Atenção", r: "Coletar para recapar" };
  const semT = (s) => (critico(s) ? "Crítico" : SEMT[sem(s)]);
  function alertas() { // pneus montados que pedem atenção
    const st = A().st, out = [];
    (st.pneus || []).filter((p) => p.veiculo_id).forEach((p) => {
      const x = vida(p), v = (st.veiculos || []).find((y) => y.id === p.veiculo_id); if (!v) return;
      if (x.sem === "r") out.push({ p, v, x, n: 0, t: critico(x.atual) ? `Sulco ${n1(x.atual)} mm — crítico, passou do ponto de coleta` : `Sulco ${n1(x.atual)} mm — hora de coletar para recapar` });
      else if (x.irreg) out.push({ p, v, x, n: 1, t: "Desgaste irregular — conferir alinhamento" });
      else if (x.sem === "a") out.push({ p, v, x, n: 2, t: `Sulco ${n1(x.atual)} mm — acompanhar` });
    });
    return out.sort((a, b) => a.n - b.n || (a.x.atual || 99) - (b.x.atual || 99));
  }
  function inspVencida(v) { // dias desde a última inspeção do veículo (null = nunca)
    const I = (A().st.insps || []).filter((i) => i.veiculo_id === v.id).map((i) => i.data).sort();
    return I.length ? Math.round((Date.parse(A().hoje()) - Date.parse(I[I.length - 1])) / 864e5) : null;
  }

  // ------------------------------------------------------------ tela de inspeção do veículo
  function telaInsp(vid) {
    const a = A(), st = a.st, esc = a.esc, v = (st.veiculos || []).find((x) => x.id === vid);
    if (!v) { st.tela = "frota"; return F().telaFrota(); }
    const P = F().posicoes(v.tipo).filter((p) => F().pneuEm(v.id, p.c));
    const f = st._in && st._in.v === v.id ? st._in : (st._in = { v: v.id, data: a.hoje(), km: "", obs: "", it: {} });
    P.forEach((p) => { if (!f.it[p.c]) f.it[p.c] = { e: "", c: "", i: "", lb: "" }; });
    a.$app.innerHTML = `${a.topo("Inspeção", F().nomeV(v), true)}
    <main class="pag">
      ${P.length ? `<div class="cartao"><div class="dupla"><div><label for="in-data">Data</label><input id="in-data" type="date" value="${esc(f.data)}" max="${a.hoje()}"></div>
        <div><label for="in-km">Km do hodômetro *</label><input id="in-km" inputmode="numeric" maxlength="9" value="${f.km ? a.fmt(+f.km) : ""}" placeholder="${v.km ? "último " + a.fmt(v.km) : "Ex.: 185.400"}"></div></div>
        <p class="sub mini" style="margin:8px 0 0">Sulco em milímetros nos 3 pontos da banda (externo, centro e interno) e a calibragem em libras. Deixe em branco o que não mediu.</p></div>
      <div class="in-lista">${P.map((p) => { const pn = F().pneuEm(v.id, p.c), x = vida(pn), u = x.u, g = f.it[p.c];
        const cx = (k, rot, ant) => `<div class="cx"><label for="in-${p.c}-${k}">${rot}</label><input id="in-${p.c}-${k}" data-p="${p.c}" data-k="${k}" inputmode="decimal" maxlength="${k === "lb" ? 3 : 4}" value="${esc(g[k])}" placeholder="${ant != null && ant !== "" ? esc(n1(ant)) : "—"}"></div>`;
        return `<div class="cartao in-pos s-${x.sem || "n"}" id="in-c-${p.c}"><div class="linha"><div><span class="pc">${esc(p.c)}</span> <b>Fogo ${esc(pn.fogo)}</b><div class="sub mini">${esc(p.lbl)}${u ? ` · última: ${esc(a.fDA(u.data))}` : " · nunca inspecionado"}</div></div>
          ${x.sem ? `<span class="sem-t s-${x.sem}">${n1(x.atual)} mm</span>` : ""}</div>
          <div class="in-cx">${cx("e", "Ext.", u && u.sulco_ext)}${cx("c", "Centro", u && u.sulco_cen)}${cx("i", "Int.", u && u.sulco_int)}${cx("lb", "Libras", u && u.libras)}</div>
          <div class="in-res" id="in-r-${p.c}"></div></div>`; }).join("")}</div>
      <div class="cartao"><label for="in-obs" style="margin-top:0">Observação</label><input id="in-obs" maxlength="300" value="${esc(f.obs)}" placeholder="Opcional"></div>
      <div class="acoes"><button class="btn sec" data-acao="voltar">Voltar</button><button class="btn" id="in-ok">${a.ICO.ok} Salvar inspeção</button></div>`
      : `<div class="cartao vazio-ini"><div>Nenhum pneu montado neste veículo.<br><span class="sub mini">Lance os pneus em <b>Instalar / trocar pneu</b> antes de inspecionar.</span></div></div>`}
    </main>`;
    if (!P.length) return;
    const g = (i) => document.getElementById(i);
    const resumo = (c) => { const t = f.it[c], vs = [num(t.e), num(t.c), num(t.i)].filter((x) => x != null), el = g("in-r-" + c), card = g("in-c-" + c);
      if (!vs.length) { el.innerHTML = ""; return; } const m = Math.min(...vs), s = sem(m), ir = vs.length >= 2 && Math.max(...vs) - m >= LIM.irreg;
      card.className = `cartao in-pos s-${s}`;
      el.innerHTML = `<span class="sem-t s-${s}">${n1(m)} mm · ${semT(m)}</span>${ir ? `<span class="sem-t s-a">Desgaste irregular</span>` : ""}`; };
    document.querySelectorAll(".in-cx input").forEach((inp) => {
      inp.oninput = () => { const k = inp.dataset.k; inp.value = k === "lb" ? inp.value.replace(/\D/g, "").slice(0, 3) : inp.value.replace(".", ",").replace(/[^\d,]/g, "").slice(0, 4);
        f.it[inp.dataset.p][k] = inp.value; if (k !== "lb") resumo(inp.dataset.p); };
      inp.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); const L = [...document.querySelectorAll(".in-cx input")], j = L.indexOf(inp); if (L[j + 1]) L[j + 1].focus(); } };
    });
    P.forEach((p) => resumo(p.c));
    const km = g("in-km"); km.oninput = () => { const d = km.value.replace(/\D/g, "").slice(0, 7); km.value = d ? a.fmt(+d) : ""; f.km = d; };
    g("in-data").onchange = () => (f.data = g("in-data").value || a.hoje());
    g("in-obs").oninput = () => (f.obs = g("in-obs").value.trim());
    g("in-ok").onclick = async (ev) => {
      const J = window.Lanca;
      const er = (t, el) => { if (el) { el.classList.remove("lz-treme"); void el.offsetWidth; el.classList.add("lz-treme"); } J.janela("erro", "Falta corrigir", t, [{ t: "Corrigir", f: () => el && el.focus && el.focus() }]); };
      if (!f.km) return er("Informe o km do hodômetro: é ele que calcula a vida útil do pneu.", km);
      if (v.km && +f.km < v.km) return er(`O km informado é menor que o último registrado (${a.fmt(v.km)}).`, km);
      const itens = [];
      for (const p of P) {
        const t = f.it[p.c], e = num(t.e), c = num(t.c), i = num(t.i), lb = t.lb ? +t.lb : null;
        for (const [val, k] of [[e, "e"], [c, "c"], [i, "i"]]) if (val != null && (val > 30 || isNaN(val))) return er(`${p.c}: sulco fora do normal (0 a 30 mm).`, g(`in-${p.c}-${k}`));
        if (lb != null && (lb < 30 || lb > 200)) return er(`${p.c}: calibragem fora do normal (30 a 200 libras).`, g(`in-${p.c}-lb`));
        if (e != null || c != null || i != null || lb != null) itens.push({ posicao: p.c, ext: e, cen: c, int: i, libras: lb });
      }
      if (!itens.length) return er("Preencha o sulco ou a calibragem de pelo menos um pneu.", document.querySelector(".in-cx input"));
      const b = ev.currentTarget; b.disabled = true; b.textContent = "Salvando…";
      try {
        await a.api().registrarInspecao({ veiculo_id: v.id, data: f.data, km: f.km, obs: f.obs, itens });
        st._in = null; await a.carregar(); J.som("ok");
        const crit = itens.map((x) => ({ x, m: Math.min(...[x.ext, x.cen, x.int].filter((y) => y != null)) })).filter((y) => isFinite(y.m) && y.m <= LIM.recap);
        history.back();
        if (crit.length) {
          await new Promise((r) => setTimeout(r, 350));
          J.janela("aten", `${a.plural(crit.length, "pneu", "pneus")} no ponto de coleta`,
            `${crit.map((y) => y.x.posicao + " (" + n1(y.m) + " mm" + (y.m < LIM.recap ? ", crítico" : "") + ")").join(", ")}: com 3 mm é hora de coletar; abaixo disso já passou do ponto. Retire para recapar com segurança. Use Trocar no desenho e escolha "Recapagem na Alta".`,
            [{ t: "Entendi" }, { t: "Pedir coleta", f: () => { a.st._form = null; a.ir("coleta"); } }]);
        } else a.toast("Inspeção registrada.");
      } catch (e) { b.disabled = false; b.innerHTML = `${a.ICO.ok} Salvar inspeção`; er(a.erroTxt(e)); }
    };
  }

  // ------------------------------------------------------------ vida útil na ficha do pneu
  function grafico(pts) {
    if (pts.length < 2) return "";
    const W = 320, H = 150, L = 34, R = 10, T = 12, B = 26, k0 = pts[0].km, k1 = Math.max(pts[pts.length - 1].km, k0 + 1), sM = Math.max(16, ...pts.map((p) => p.s));
    const X = (k) => L + ((k - k0) / (k1 - k0)) * (W - L - R), Y = (s) => T + (1 - s / sM) * (H - T - B);
    const lin = (s, c, t) => `<line x1="${L}" x2="${W - R}" y1="${Y(s)}" y2="${Y(s)}" class="${c}"/><text x="${L + 4}" y="${Y(s) - 3}" class="gt-r">${t}</text>`;
    return `<svg class="g-sulco" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sulco por km rodado">
      ${[0, 4, 8, 12, 16].filter((s) => s <= sM).map((s) => `<text x="${L - 6}" y="${Y(s) + 4}" class="gt-y">${s}</text>`).join("")}
      ${lin(LIM.recap, "gl-r", "3 mm · recapar")}${lin(LIM.legal, "gl-l", "1,6 legal")}
      <polyline points="${pts.map((p) => X(p.km) + "," + Y(p.s)).join(" ")}" class="gl"/>
      ${pts.map((p) => `<circle cx="${X(p.km)}" cy="${Y(p.s)}" r="4" class="gp s-${sem(p.s)}"/>`).join("")}
      <text x="${L}" y="${H - 6}" class="gt-x">${A().fmt(k0)} km</text><text x="${W - R}" y="${H - 6}" class="gt-x" text-anchor="end">${A().fmt(k1)} km</text></svg>`;
  }
  function cardVida(pn) {
    const a = A(), esc = a.esc, x = vida(pn);
    if (!pn.veiculo_id && !x.u) return "";
    const k = (r, val, c) => `<div class="kpi ${c || ""}" style="padding:10px 12px"><span>${r}</span><div style="font:700 22px var(--fn);color:var(--azul)">${val || "—"}</div></div>`;
    return `<div class="h3">Vida útil</div>
    <div class="cartao vida s-${x.sem || "n"}">
      <div class="linha"><div><div class="sub mini">Sulco atual (menor ponto)</div><div class="vida-s">${x.atual != null ? n1(x.atual) + " mm" : "Sem medição"}</div></div>
        ${x.sem ? `<span class="sem-t s-${x.sem}">${semT(x.atual)}</span>` : ""}</div>
      ${x.u ? `<div class="sub mini">Última inspeção ${esc(a.fDA(x.u.data))}${x.dias != null ? ` (${x.dias === 0 ? "hoje" : "há " + a.plural(x.dias, "dia", "dias")})` : ""}: ext. ${n1(x.u.sulco_ext) || "—"} · centro ${n1(x.u.sulco_cen) || "—"} · int. ${n1(x.u.sulco_int) || "—"}${x.libras ? ` · ${x.libras} lb` : ""}</div>` : `<div class="sub mini">Faça a inspeção no veículo para acompanhar o desgaste.</div>`}
      ${x.irreg ? `<div class="aviso">Diferença de ${n1(LIM.irreg)} mm ou mais entre os pontos da banda: desgaste irregular. Confira alinhamento e calibragem.</div>` : ""}
      ${x.sem === "r" ? `<div class="erro">${critico(x.atual) ? "Crítico: abaixo de 3 mm já passou do ponto de coleta. Recolha já para recapar com segurança (limite legal 1,6 mm)." : "Chegou a 3 mm: hora de coletar para recapar e preservar a carcaça."}</div><button class="btn cheio" style="margin-top:10px" data-acao="pedir-coleta-pn">${a.ICO.caminhao} Pedir coleta para recapagem</button>` : ""}
    </div>
    <div class="kpis">${k("Km rodado aqui", x.kmRod != null ? a.fmt(x.kmRod) : "")}${k("Desgaste", x.taxa != null ? n1(x.taxa) + " mm<small style='font-size:14px'> /10 mil km</small>" : "")}
      ${k("Até 3 mm (recapar)", x.prev3 != null ? (x.prev3 > 0 ? "≈ " + a.fmt(Math.round(x.prev3 / 1000) * 1000) + " km" : "Já chegou") : "", x.prev3 === 0 ? "verm" : "")}${k("Até 1,6 mm (legal)", x.prev16 != null ? (x.prev16 > 0 ? "≈ " + a.fmt(Math.round(x.prev16 / 1000) * 1000) + " km" : "Já chegou") : "", x.prev16 === 0 ? "verm" : "")}</div>
    ${x.pts.length >= 2 ? `<div class="cartao"><div class="sub mini" style="margin-bottom:4px">Sulco (mm) × km do veículo</div>${grafico(x.pts)}</div>` : x.taxa == null ? `<p class="sub mini" style="margin:6px 2px 0">A previsão aparece depois de duas medições com pelo menos 1.000 km de diferença.</p>` : ""}`;
  }

  // ------------------------------------------------------------ tela "Pneus que pedem atenção"
  function telaAtencao() {
    const a = A(), esc = a.esc, L = alertas();
    a.$app.innerHTML = `${a.topo("Pedem atenção", a.plural(L.length, "pneu", "pneus"), true)}
    <main class="pag">
      <p class="sub mini" style="margin:0 2px 10px">Pela última inspeção. Vermelho: 3 mm ou menos (hora de coletar; abaixo de 3 é crítico). Amarelo: acima de 3 até 6 mm ou desgaste irregular.</p>
      ${L.length ? `<div class="lista">${L.map((y) => `<button class="pn at s-${y.x.irreg && y.x.sem !== "r" ? "a" : y.x.sem}" data-pn="${esc(y.p.id)}"><span class="pc">${esc(y.p.posicao)}</span><div class="meio"><b style="font-weight:600;font-size:15px">${esc(F().nomeV(y.v))} · fogo ${esc(y.p.fogo)}</b><small>${esc(y.t)}</small></div><span class="seta-p">›</span></button>`).join("")}</div>`
        : `<div class="cartao vazio-ini"><div>Nenhum pneu pedindo atenção.<br><span class="sub mini">Faça as inspeções para acompanhar o sulco.</span></div></div>`}
    </main>`;
  }

  window.Insp = { critico, telaInsp, telaAtencao, cardVida, vida, sem, alertas, inspVencida, n1, LIM };
})();
