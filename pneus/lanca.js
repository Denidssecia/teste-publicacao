// Lançamento do pneu na coleta (Fase 2 · v4): marca, modelo e medida em listas, nº de fogo (5 a 9 dígitos) e DOT (4 números)
// em campos separados, tabela dos lançados, voz em segundo plano, janelas de erro com bip e vibração, conferência pneu a pneu.
(function () {
  "use strict";
  const V = window.Voz;
  const BASE = {
    Bridgestone: ["R167E", "R168", "R163", "R268", "R268 Trailer", "R269", "R289", "R155", "M729", "M736", "M765", "M814", "M842", "L325"],
    Firestone: ["FS440", "FS557", "FS558", "FS403 Classic", "FS538 Classic", "FD663 II"],
    Michelin: ["X InCity", "X Multi Z", "X Multi D", "X Line Energy Z", "XZE", "XDE"],
    Pirelli: ["FR01", "TR01", "FG01", "FR85"],
    Goodyear: ["KMax S", "KMax D"],
    Continental: ["HSR2", "HDR2"],
    Dayton: ["D300", "D660D"]
  };
  const MEDS0 = ["295/80R22.5", "275/80R22.5", "215/75R17.5", "235/75R17.5", "225/75R17.5", "275/70R22.5", "295/60R22.5", "315/80R22.5", "385/65R22.5", "1000-20", "1100-22", "900-20"];
  const NV = "+ Incluir nova…";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sem = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const chave = (s) => sem(s).replace(/[^a-z0-9]/g, "");
  let EX = { mar: {}, med: [] };
  try { EX = Object.assign(EX, JSON.parse(localStorage.getItem("apNovos")) || {}); } catch (e) {}
  const salvaEX = () => { try { localStorage.setItem("apNovos", JSON.stringify(EX)); } catch (e) {} };
  const marcas = () => [...new Set([...Object.keys(BASE), ...V.marcas, ...Object.keys(EX.mar)])];
  const modelos = (m) => [...new Set([...(BASE[m] || []), ...((EX.mar || {})[m] || [])])];
  const ANO = new Date().getFullYear() % 100;

  // DOT: sempre 4 números (semana 01–53 + ano). "ILEGIVEL" = não dá para ler.
  function dotLe(d) {
    if (d === "ILEGIVEL") return { ok: true, txt: "ilegível" };
    if (!d) return { ok: true, txt: "" };
    if (!/^\d{4}$/.test(d)) return { ok: false, txt: "são 4 números: semana e ano" };
    const s = +d.slice(0, 2), a = +d.slice(2);
    if (s < 1 || s > 53) return { ok: false, txt: "a semana vai de 01 a 53" };
    if (a > ANO) return { ok: false, txt: `o ano 20${d.slice(2)} ainda não chegou` };
    const id = Math.max(0, new Date().getFullYear() - (2000 + a));
    return { ok: true, id, txt: `sem. ${s} de 20${d.slice(2)} · ${id ? id + (id > 1 ? " anos" : " ano") : "menos de 1 ano"}` };
  }
  const dotOk = (d) => dotLe(d).ok;
  const fogoOk = (f) => !f || /^\d{5,9}$/.test(f);

  // ---------- som do app + vibração
  let AC = null;
  function som(tipo) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      const seq = tipo === "erro" ? [[880, 0, 0.14], [660, 0.18, 0.22]] : tipo === "aten" ? [[740, 0, 0.16], [740, 0.22, 0.16]] : [[1046, 0, 0.09]];
      seq.forEach(([f, t0, d]) => {
        const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
        o.type = "square"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + t0); g.gain.exponentialRampToValueAtTime(0.25, t + t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + t0 + d);
        o.connect(g).connect(AC.destination); o.start(t + t0); o.stop(t + t0 + d + 0.02);
      });
    } catch (e) {}
    try { navigator.vibrate && navigator.vibrate(tipo === "erro" ? [200, 80, 200] : tipo === "aten" ? [150, 80, 150] : 40); } catch (e) {}
  }

  // ---------- janela grande (vermelha = erro, laranja = atenção, verde = ok)
  function janela(tipo, tit, txt, botoes, extra) {
    som(tipo);
    let ov = document.getElementById("lzOv");
    if (!ov) { ov = document.createElement("div"); ov.id = "lzOv"; ov.className = "lz-ov"; document.body.appendChild(ov); }
    ov.innerHTML = `<div class="lz-mod ${tipo}" role="alertdialog" aria-modal="true" aria-labelledby="lzT"><div class="ic">${tipo === "ok" ? "✓" : "!"}</div>
      <h3 id="lzT">${esc(tit)}</h3><p id="lzP">${esc(txt)}</p><div id="lzX">${extra || ""}</div>
      <div class="bts">${botoes.map((b, i) => `<button type="button" class="btn${b.sec ? " sec" : ""} cheio" data-b="${i}">${esc(b.t)}</button>`).join("")}</div></div>`;
    ov.hidden = false;
    ov.querySelectorAll("[data-b]").forEach((x) => (x.onclick = () => { const b = botoes[+x.dataset.b]; if (b.manter && b.f) return b.f(x); ov.hidden = true; b.f && b.f(); }));
    const b1 = ov.querySelector("[data-b]"); if (b1) b1.focus();
    return ov;
  }
  const fechaJanela = () => { const ov = document.getElementById("lzOv"); if (ov) ov.hidden = true; };
  function treme(el) { if (!el) return; el.classList.remove("lz-treme"); void el.offsetWidth; el.classList.add("lz-treme"); setTimeout(() => el.classList.remove("lz-treme"), 2500); }
  function erro(tit, txt, el) { treme(el); janela("erro", tit, txt, [{ t: "Corrigir", f: () => { if (el) { el.focus(); el.select && el.select(); } } }]); }

  // ---------- leitura da voz: "Bridgestone R268 295, DOT 2524, fogo 17 21 45 92, fogo 17 21 45 93"
  function lerVoz(raw, stt, meds) {
    const t = sem(raw).replace(/(\d)\.(\d)/g, "$1$2");
    const r = { marca: stt.marca, modelo: stt.modelo, medida: stt.medida, dot: "", fogos: [], curtos: [] };
    const t2 = V.num(t);
    const m = marcas().slice().sort((a, b) => b.length - a.length).find((x) => chave(t2).includes(chave(x)));
    if (m) { r.marca = m; const mo = modelos(m).slice().sort((a, b) => b.length - a.length).find((x) => chave(t2).includes(chave(x))); r.modelo = mo || (m === stt.marca ? stt.modelo : ""); }
    const partes = t2.split(/\bfogos?\b|\bproximo\b|\boutro\b|[;\n]/);
    let cab = partes.shift() || "";
    const so = (x) => x.match(/\d+/g) || [];
    const dm = t2.match(/\b(?:dot|dote|doti)\b[\s,:-]*((?:\d+[\s,]*){1,3})/);
    if (dm) r.dot = so(dm[1]).join("").slice(0, 4);
    if (/\b(?:dot )?ilegivel\b|\bsem dot\b/.test(t2)) r.dot = "ILEGIVEL";
    cab = cab.replace(/\b(?:dot|dote|doti)\b[\s,:-]*(?:\d+[\s,]*){0,3}/, " ").replace(/\b[a-z]+\d+[a-z]*\b/g, " ");
    if (r.modelo) cab = cab.replace(new RegExp(sem(r.modelo).replace(/[^a-z0-9]+/g, "\\W*"), "g"), " ");
    const nc = so(cab).join(" ");
    const md = meds.find((x) => { const d = x.replace(/\D/g, ""); return nc.replace(/\s/g, "").includes(d) || nc.split(" ").some((p) => p.length >= 3 && d.startsWith(p)); });
    if (md) r.medida = md;
    if (!r.dot) { const q = so(cab).find((x) => x.length === 4 && !(md && md.replace(/\D/g, "").includes(x))); if (q) r.dot = q; }
    partes.forEach((seg) => {
      seg = seg.replace(/\b(?:dot|dote|doti)\b[\s,:-]*(?:\d+[\s,]*){0,3}/, " ");
      const n = so(seg); if (!n.length) return;
      const runs = []; let cur = "";
      n.forEach((x) => { if (x.length >= 5) { if (cur) { runs.push(cur); cur = ""; } runs.push(x); } else cur += x; });
      if (cur) runs.push(cur);
      runs.forEach((j) => { if (j.length === 4 && !r.dot) { r.dot = j; return; } if (j.length < 5 || j.length > 9) { r.curtos.push(j); return; } r.fogos.push(j); });
    });
    return r;
  }

  // ---------- a caixa de lançamento. L = lista de pneus (alterada aqui). o = { ped(): [{medida,qtd}], meds(): [...], banda(medida) }
  function caixa(el, L, o) {
    const ped = () => (o.ped ? o.ped() : []).filter((p) => p.medida);
    const alvo = () => ped().reduce((a, b) => a + (+b.qtd || 0), 0);
    const u = L[L.length - 1];
    const stt = { marca: u ? u.marca : "", modelo: u ? u.modelo : "", medida: u ? u.medida : (ped()[0] || {}).medida || "", semN: false, ileg: false };
    let ed = -1;
    el.innerHTML = `<div class="lz">
      <div class="lz-cont"><b id="lzN">0</b><div><div id="lzTt"></div><div class="lz-meds" id="lzMd"></div></div></div>
      <div class="lz-form" id="lzF">
        <div class="lz-tit" id="lzFt">Lançar pneu</div>
        <div class="lz-sel">
          <div class="cx"><label for="lzMar">Marca</label><select id="lzMar"></select><div class="lz-novo" id="lzNMar" hidden><input id="lzIMar" placeholder="Nome da marca" autocapitalize="words"><button type="button" data-nv="Mar">Incluir</button></div></div>
          <div class="cx"><label for="lzMod">Modelo</label><select id="lzMod"></select><div class="lz-novo" id="lzNMod" hidden><input id="lzIMod" placeholder="Ex.: R167E" autocapitalize="characters"><button type="button" data-nv="Mod">Incluir</button></div></div>
          <div class="cx lz-med"><label for="lzMed">Medida</label><select id="lzMed"></select><div class="lz-novo" id="lzNMed" hidden><input id="lzIMed" placeholder="Ex.: 315/80R22.5" autocapitalize="characters"><button type="button" data-nv="Med">Incluir</button></div><div class="dica" id="lzDMed"></div></div>
        </div>
        <div class="lz-campos">
          <div class="cx"><label for="lzFogo">Nº de fogo <i id="lzFc"></i></label>
            <input id="lzFogo" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="ex. 293245" enterkeyhint="next">
            <div class="dica" id="lzDF">5 a 9 dígitos</div><button type="button" class="lz-mini" id="lzSemN">Pneu sem número</button></div>
          <div class="cx"><label for="lzDot">DOT</label>
            <input id="lzDot" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="SSAA" enterkeyhint="done">
            <div class="dica" id="lzDD">semana + ano</div><button type="button" class="lz-mini" id="lzIleg">Ilegível</button></div>
        </div>
        <button type="button" class="btn cheio" id="lzAdd">+ Adicionar pneu</button>
        <button type="button" class="btn sec cheio" id="lzCanc" hidden style="margin-top:8px">Cancelar alteração</button>
        <div class="lz-msg" id="lzM" aria-live="polite"></div>
        <div class="lz-voz"><button type="button" class="lz-mini" id="lzVz">Prefere falar? Lançar vários pneus por voz</button>
          <div id="lzVb" hidden><textarea id="lzVt" rows="3" placeholder="Toque aqui, use o 🎤 do teclado e fale. Ex.: Bridgestone R268 295, DOT 2524, fogo 17 21 45 92, fogo 17 21 45 93. Fale &quot;fogo&quot; antes de cada número."></textarea>
          <button type="button" class="btn sec cheio" id="lzVok" style="margin-top:8px">Lançar o que falei</button></div></div>
      </div>
      <div class="lz-tit" style="margin-top:14px">Pneus lançados</div><div class="sub mini" style="margin:-2px 0 6px">Toque na linha para alterar.</div>
      <div id="lzL"></div></div>`;
    const $ = (i) => el.querySelector("#" + i);
    const msg = (t, c) => { $("lzM").textContent = t || ""; $("lzM").className = "lz-msg" + (c ? " " + c : ""); };
    const opts = (lista, sel, vazio) => (vazio ? `<option value="">${vazio}</option>` : "") + lista.map((v) => `<option${v === sel ? " selected" : ""}>${esc(v)}</option>`).join("") + `<option value="__novo">${NV}</option>`;
    function listas() {
      if (stt.marca && !marcas().includes(stt.marca)) { (EX.mar[stt.marca] = EX.mar[stt.marca] || []); }
      $("lzMar").innerHTML = opts(marcas(), stt.marca, stt.marca ? "" : "Escolha");
      const ms = modelos(stt.marca); if (stt.modelo && !ms.includes(stt.modelo)) ms.push(stt.modelo);
      $("lzMod").innerHTML = stt.marca ? opts(ms, stt.modelo, "Escolha") : `<option value="">Escolha a marca</option>`; $("lzMod").disabled = !stt.marca;
      const P = ped(), pm = P.map((p) => p.medida);
      const out = [...new Set([...(o.meds ? o.meds() : []), ...MEDS0, ...EX.med, ...(stt.medida ? [stt.medida] : [])])].filter((m) => m && !pm.includes(m));
      $("lzMed").innerHTML = `${stt.medida ? "" : `<option value="">Escolha</option>`}${P.length ? `<optgroup label="Do pedido">${P.map((p) => `<option value="${esc(p.medida)}"${p.medida === stt.medida ? " selected" : ""}>${esc(p.medida)} · ${L.filter((x) => x.medida === p.medida).length}/${+p.qtd || 0}</option>`).join("")}</optgroup>` : ""}<optgroup label="Outras medidas">${out.map((m) => `<option${m === stt.medida ? " selected" : ""}>${esc(m)}</option>`).join("")}</optgroup><option value="__novo">${NV}</option>`;
      const fora = stt.medida && P.length && !pm.includes(stt.medida);
      $("lzDMed").textContent = fora ? "Essa medida não está no pedido" : ""; $("lzDMed").className = "dica" + (fora ? " erro" : "");
      $("lzSemN").classList.toggle("on", stt.semN); $("lzSemN").textContent = stt.semN ? "Sem número ✓ (toque para digitar)" : "Pneu sem número";
      $("lzIleg").classList.toggle("on", stt.ileg); $("lzIleg").textContent = stt.ileg ? "Ilegível ✓" : "Ilegível";
      $("lzFogo").disabled = stt.semN; $("lzDot").disabled = stt.ileg;
    }
    function dicas() {
      const f = $("lzFogo").value, d = $("lzDot").value;
      $("lzFc").textContent = f ? f.length + " dígitos" : "";
      const r = stt.ileg ? { ok: true, txt: "DOT ilegível" } : dotLe(d);
      $("lzDD").textContent = d || stt.ileg ? r.txt : "semana + ano";
      $("lzDD").className = "dica" + (d && !r.ok ? " erro" : d && r.ok ? " ok" : "");
      $("lzDot").classList.toggle("erro", !!d && !r.ok);
      const rep = f && L.some((x, i) => i !== ed && x.fogo === f);
      $("lzDF").textContent = rep ? "esse número já está na lista" : stt.semN ? "" : "5 a 9 dígitos";
      $("lzDF").className = "dica" + (rep ? " erro" : ""); $("lzFogo").classList.toggle("erro", !!rep);
    }
    function limpa() { $("lzFogo").value = ""; $("lzDot").value = ""; stt.semN = false; stt.ileg = false; ed = -1; $("lzFt").textContent = "Lançar pneu"; $("lzAdd").textContent = "+ Adicionar pneu"; $("lzCanc").hidden = true; listas(); dicas(); }
    function add() {
      const f = $("lzFogo").value.trim(), d = stt.ileg ? "ILEGIVEL" : $("lzDot").value.trim();
      if (!stt.semN && !f) return erro("Falta o número de fogo", "Digite o número de fogo ou toque em \"Pneu sem número\".", $("lzFogo"));
      if (!stt.semN && !fogoOk(f)) return erro("Número de fogo curto", `O número ${f} tem só ${f.length} dígitos. O fogo tem de 5 a 9. Confira.`, $("lzFogo"));
      if (f && L.some((x, i) => i !== ed && x.fogo === f)) return erro("Número repetido", `O fogo ${f} já foi lançado neste pedido.`, $("lzFogo"));
      const r = dotLe(d); if (!r.ok) return erro("DOT errado", `DOT ${d}: ${r.txt}. O DOT é semana (01 a 53) + ano. Ex.: 2524 = semana 25 de 2024.`, $("lzDot"));
      if (!stt.marca || !stt.modelo || !stt.medida) return erro("Falta marca, modelo ou medida", "Escolha a marca, o modelo e a medida do pneu.", !stt.marca ? $("lzMar") : !stt.modelo ? $("lzMod") : $("lzMed"));
      if (ed < 0 && L.length >= 300) return erro("Limite do pedido", "Máximo de 300 pneus por pedido.", null);
      const p = { fogo: stt.semN ? "" : f, marca: stt.marca, modelo: stt.modelo, medida: stt.medida, dot: d, banda: o.banda ? o.banda(stt.medida) : "", reprovado: false };
      if (ed >= 0) { Object.assign(L[ed], p); msg("✓ Pneu alterado", "ok"); }
      else { L.push(p); som("ok"); msg(`✓ Pneu ${L.length} lançado${p.fogo ? ": fogo " + p.fogo : " sem número"}${d ? "" : " · sem DOT"}`, "ok"); }
      limpa(); pinta(); if (!stt.semN) $("lzFogo").focus();
    }
    function pinta() {
      const n = L.length, a = alvo();
      $("lzN").textContent = n; $("lzN").className = a && n === a ? "ok" : a && n > a ? "mais" : "";
      $("lzTt").textContent = !a ? (n === 1 ? "pneu lançado" : "pneus lançados") : n > a ? `de ${a} pneus · ${n - a} a mais que o pedido` : `de ${a} pneus do pedido`;
      $("lzMd").innerHTML = ped().map((p) => `<span>${esc(p.medida)}: ${L.filter((x) => x.medida === p.medida).length}/${+p.qtd || 0}</span>`).join("");
      listas();
      $("lzL").innerHTML = n ? `<table class="lz-tab"><thead><tr><th>#</th><th>Nº de fogo</th><th>Pneu</th><th style="text-align:center">DOT</th><th></th></tr></thead><tbody>${L.map((r, i) => {
        const dl = dotLe(r.dot);
        return `<tr class="${i === ed ? "ed" : ""}" data-e="${i}"><td class="n">${i + 1}</td><td class="f${r.fogo ? "" : " sem"}">${r.fogo ? esc(r.fogo) : "sem nº"}</td>
          <td class="m"><b>${esc([r.marca, r.modelo].filter(Boolean).join(" ") || "Sem marca")}</b><small>${esc(r.medida || "sem medida")}</small></td>
          ${r.dot ? `<td class="d${dl.ok ? "" : " ruim"}">${r.dot === "ILEGIVEL" ? "—" : esc(r.dot.length === 4 ? r.dot.slice(0, 2) + "/" + r.dot.slice(2) : r.dot)}<small>${r.dot === "ILEGIVEL" ? "ilegível" : !dl.ok ? "corrigir" : dl.id ? dl.id + (dl.id > 1 ? " anos" : " ano") : "novo"}</small></td>` : `<td class="d falta">sem DOT</td>`}
          <td class="a"><button type="button" data-x="${i}" aria-label="Tirar pneu ${i + 1}">✕</button></td></tr>`;
      }).reverse().join("")}</tbody></table>` : `<p class="sub mini" style="text-align:center;margin:8px 0">Nenhum pneu lançado ainda.</p>`;
      $("lzL").querySelectorAll("[data-x]").forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); const r = L.splice(+b.dataset.x, 1)[0]; if (ed >= 0) limpa(); pinta(); msg(`Tirado: ${r.fogo || "pneu sem número"}`); }));
      $("lzL").querySelectorAll("[data-e]").forEach((b) => (b.onclick = () => {
        ed = +b.dataset.e; const r = L[ed];
        stt.marca = r.marca || ""; stt.modelo = r.modelo || ""; stt.medida = r.medida || ""; stt.semN = !r.fogo; stt.ileg = r.dot === "ILEGIVEL";
        $("lzFogo").value = r.fogo || ""; $("lzDot").value = stt.ileg ? "" : r.dot || "";
        $("lzFt").textContent = `Alterar pneu ${ed + 1}`; $("lzAdd").textContent = "Salvar alteração"; $("lzCanc").hidden = false;
        pinta(); dicas(); $("lzF").scrollIntoView({ behavior: "smooth", block: "start" });
      }));
    }
    function voz() {
      const raw = $("lzVt").value;
      if (!raw.trim()) return erro("Nada para lançar", "Toque na caixa, use o microfone do teclado e fale.", $("lzVt"));
      const meds = [...new Set([...ped().map((p) => p.medida), ...(o.meds ? o.meds() : []), ...MEDS0, ...EX.med])];
      const r = lerVoz(raw, stt, meds);
      if (!r.fogos.length) return erro("Não entendi os números de fogo", "Fale \"fogo\" antes de cada número. Ex.: \"Bridgestone R268 295, DOT 2524, fogo 17 21 45 92, fogo 17 21 45 93\".", $("lzVt"));
      if (r.dot && !dotOk(r.dot)) return erro("DOT errado", `Entendi DOT ${r.dot}: ${dotLe(r.dot).txt}. Fale de novo ou corrija depois na lista.`, $("lzVt"));
      if (!r.marca || !r.modelo || !r.medida) return erro("Falta marca, modelo ou medida", `Não entendi ${[!r.marca && "a marca", !r.modelo && "o modelo", !r.medida && "a medida"].filter(Boolean).join(", ")}. Escolha nas listas e fale de novo, ou fale tudo junto.`, !r.marca ? $("lzMar") : !r.modelo ? $("lzMod") : $("lzMed"));
      stt.marca = r.marca; stt.modelo = r.modelo; stt.medida = r.medida;
      const rep = []; let k = 0;
      r.fogos.forEach((f) => { if (L.some((x) => x.fogo === f)) rep.push(f); else if (L.length < 300) { L.push({ fogo: f, marca: r.marca, modelo: r.modelo, medida: r.medida, dot: r.dot, banda: o.banda ? o.banda(r.medida) : "", reprovado: false }); k++; } });
      $("lzVt").value = ""; pinta();
      const det = `${r.marca} ${r.modelo} · ${r.medida} · ${r.dot === "ILEGIVEL" ? "DOT ilegível" : r.dot ? "DOT " + r.dot.slice(0, 2) + "/" + r.dot.slice(2) : "sem DOT"}`;
      if (rep.length || r.curtos.length || !r.dot) janela("aten", `${k} pneu${k === 1 ? "" : "s"} lançado${k === 1 ? "" : "s"}, confira`,
        det + (rep.length ? ` · já estava na lista: ${rep.join(", ")}` : "") + (r.curtos.length ? ` · não lancei (fogo tem de 5 a 9 dígitos): ${r.curtos.join(", ")}` : "") + (!r.dot ? " · fale \"DOT\" e os 4 números" : ""),
        [{ t: "Entendi" }], `<p class="lz-fogos">${r.fogos.map(esc).join(" · ")}</p>`);
      else { som("ok"); msg(`✓ ${k} pneu${k === 1 ? "" : "s"} lançado${k === 1 ? "" : "s"}: ${r.fogos.join(", ")} · ${det}`, "ok"); }
    }
    $("lzFogo").addEventListener("input", (e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 9); if (v !== e.target.value) e.target.value = v; dicas(); });
    $("lzDot").addEventListener("input", (e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 4); if (v !== e.target.value) e.target.value = v; dicas(); if (v.length === 4 && dotOk(v)) $("lzAdd").focus(); });
    $("lzFogo").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); stt.ileg ? add() : $("lzDot").focus(); } });
    $("lzDot").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); add(); } });
    $("lzSemN").onclick = () => { stt.semN = !stt.semN; if (stt.semN) $("lzFogo").value = ""; listas(); dicas(); };
    $("lzIleg").onclick = () => { stt.ileg = !stt.ileg; if (stt.ileg) $("lzDot").value = ""; listas(); dicas(); };
    const novoAbre = (k, on) => { $("lzN" + k).hidden = !on; if (on) $("lzI" + k).focus(); };
    $("lzMar").onchange = (e) => { if (e.target.value === "__novo") return novoAbre("Mar", 1); novoAbre("Mar", 0); stt.marca = e.target.value; stt.modelo = modelos(stt.marca)[0] || ""; listas(); };
    $("lzMod").onchange = (e) => { if (e.target.value === "__novo") return novoAbre("Mod", 1); novoAbre("Mod", 0); stt.modelo = e.target.value; };
    $("lzMed").onchange = (e) => { if (e.target.value === "__novo") return novoAbre("Med", 1); novoAbre("Med", 0); stt.medida = e.target.value; listas(); };
    el.querySelectorAll("[data-nv]").forEach((b) => (b.onclick = () => {
      const k = b.dataset.nv, inp = $("lzI" + k), v = inp.value.trim().replace(/\s+/g, " ");
      if (!v) return inp.focus();
      if (k === "Mar") { const ex = marcas().find((x) => chave(x) === chave(v)); const n = ex || v.charAt(0).toUpperCase() + v.slice(1); if (!ex) EX.mar[n] = []; stt.marca = n; stt.modelo = ""; msg(ex ? `${n} já estava na lista` : `✓ Marca ${n} incluída`, "ok"); }
      if (k === "Mod") { const ex = modelos(stt.marca).find((x) => chave(x) === chave(v)); if (!ex) (EX.mar[stt.marca] = EX.mar[stt.marca] || []).push(v); stt.modelo = ex || v; msg(ex ? `${stt.modelo} já estava na lista` : `✓ Modelo ${v} incluído em ${stt.marca}`, "ok"); }
      if (k === "Med") { const n = v.toUpperCase().replace(/\s+/g, "").replace(",", "."); const ex = [...MEDS0, ...EX.med, ...(o.meds ? o.meds() : [])].find((x) => chave(x) === chave(n)); if (!ex) EX.med.push(n); stt.medida = ex || n; msg(ex ? `${stt.medida} já estava na lista` : `✓ Medida ${n} incluída`, "ok"); }
      salvaEX(); inp.value = ""; novoAbre(k, 0); listas();
    }));
    $("lzAdd").onclick = add; $("lzCanc").onclick = () => { limpa(); pinta(); msg(""); };
    $("lzVz").onclick = () => { $("lzVb").hidden = !$("lzVb").hidden; if (!$("lzVb").hidden) $("lzVt").focus(); };
    $("lzVok").onclick = voz;
    listas(); dicas(); pinta();
    return pinta;
  }

  // ---------- antes de enviar: quantidade e conferência pneu a pneu. Resolve true para enviar.
  function conferir(L, P) {
    return new Promise((fim) => {
      const n = L.length, alvo = P.reduce((a, b) => a + (+b.qtd || 0), 0);
      const ruim = L.find((r) => !fogoOk(r.fogo) || !dotOk(r.dot));
      if (ruim) { const i = L.indexOf(ruim); return janela("erro", "Pneu com erro", `O pneu ${i + 1} (${ruim.fogo || "sem número"}) tem ${!fogoOk(ruim.fogo) ? "número de fogo fora de 5 a 9 dígitos" : "DOT inválido"}. Toque na linha para corrigir.`, [{ t: "Corrigir", f: () => fim(false) }]); }
      const confere = () => {
        if (!n) return fim(true);
        const lin = L.map((r, i) => `<tr><td><input type="checkbox" data-c="${i}" aria-label="Conferi o pneu ${i + 1}"></td><td><b class="lz-cf">${r.fogo ? esc(r.fogo) : "sem nº"}</b><br><small>${esc([r.marca, r.modelo].filter(Boolean).join(" "))} · ${esc(r.medida || "")}</small></td><td class="lz-cd">${r.dot ? (r.dot === "ILEGIVEL" ? "ilegível" : esc(r.dot.slice(0, 2) + "/" + r.dot.slice(2))) : '<span style="color:var(--laranja2)">sem DOT</span>'}</td></tr>`).join("");
        const ov = janela("ok", "Conferir pneu a pneu", "Marque cada pneu que está separado para a coleta.",
          [{ t: `Enviar pedido (0 de ${n})`, manter: true, f: (bt) => {
            const k = cks.filter((c) => c.checked).length;
            if (k < n) { som("erro"); treme(bt); ov.querySelector("#lzP").innerHTML = `<b style="color:var(--vermelho)">Faltam ${n - k} pneus sem conferir.</b> Marque todos para enviar.`; return; }
            fechaJanela(); fim(true);
          } }, { t: "Marcar todos", sec: 1, manter: true, f: () => { cks.forEach((c) => (c.checked = true)); at(); } }, { t: "Voltar e corrigir", sec: 1, f: () => fim(false) }],
          `<div class="lz-chkw"><table class="lz-chk">${lin}</table></div>`);
        const bt = ov.querySelector('[data-b="0"]'), cks = [...ov.querySelectorAll("[data-c]")];
        const at = () => { const k = cks.filter((c) => c.checked).length; bt.textContent = `Enviar pedido (${k} de ${n})`; bt.style.opacity = k === n ? 1 : 0.6; };
        cks.forEach((c) => (c.onchange = at)); at();
      };
      if (n && alvo && n !== alvo) {
        const porMed = P.map((p) => `${p.medida}: ${L.filter((x) => x.medida === p.medida).length} de ${+p.qtd || 0}`).join(" · ");
        return janela("aten", n < alvo ? `Faltam ${alvo - n} pneus` : `${n - alvo} pneus a mais`, `O pedido é de ${alvo} pneus e você lançou ${n}. ${porMed}.`,
          [{ t: "Continuar lançando", f: () => fim(false) }, { t: "Enviar assim mesmo", sec: 1, f: confere }]);
      }
      confere();
    });
  }

  window.Lanca = { caixa, conferir, dotOk, fogoOk, dotLe, janela, som, lerVoz, marcas, modelos, MEDS0 };
})();
