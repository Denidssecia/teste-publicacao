// Meus Pneus · guia do cliente: boas-vindas, tour, primeiros passos, ajuda e telas ainda vazias.
// Só orienta: não grava nada no servidor. O que a pessoa já viu fica no aparelho (na demonstração, só na memória).
(function () {
  "use strict";
  const A = () => window.AP, st = () => A().st, esc = (s) => A().esc(s);
  const cp = () => st().empresa && st().empresa.modo === "completo";
  const mem = {};
  const chave = () => "ap-guia:" + ((st().perfil || {}).id || "");
  function visto() { let v = {}; if (!A().api().demo) try { v = JSON.parse(localStorage.getItem(chave())) || {}; } catch (e) {} return Object.assign(v, mem[chave()]); }
  function marca(k, val) { const v = mem[chave()] = Object.assign(visto(), { [k]: val == null ? 1 : val }); if (!A().api().demo) try { localStorage.setItem(chave(), JSON.stringify(v)); } catch (e) {} }

  // ------------------------------------------------------------ o que o app entrega (login, boas-vindas)
  const GANHOS = [
    ["caminhao", "Coleta sem telefonema", "Peça pelo celular ou pelo computador e escolha o dia."],
    ["pino", "Cada pneu no seu lugar", "Veja se está na coleta, na recapagem ou a caminho."],
    ["graf", "Controle da própria frota", "Relatórios de recapagem e, na plataforma completa, custo por km, sulco e calibragem."]];
  const ganhos = () => `<ul class="ganhos">${GANHOS.map(([i, t, d]) => `<li><span class="ic">${A().ICO[i]}</span><div><b>${t}</b><small>${d}</small></div></li>`).join("")}</ul>`;

  // ------------------------------------------------------------ trilha: lista de passos com feito / agora / depois
  const trilha = (L) => { const ag = L.findIndex((x) => !x.ok);
    return `<ol class="trilha">${L.map((x, i) => `<li class="${x.ok ? "feito" : i === ag ? "agora" : ""}"><i aria-hidden="true">${x.ok ? A().ICO.ok : i + 1}</i><div><b>${esc(x.t)}</b><span class="so-leitor">${x.ok ? " (feito)" : i === ag ? " (agora)" : ""}</span>${x.d ? `<small>${esc(x.d)}</small>` : ""}${!x.ok && x.bt ? x.bt : ""}</div></li>`).join("")}</ol>`; };
  // antes do login e na espera da liberação
  const btAut = () => `<button type="button" class="btn zap" data-acao="pedir-aut">${A().ICO.zap} Pedir autorização</button>`;
  const falta = (au) => st().pediu ? `O WhatsApp foi aberto. Se ${au.nome} ainda não recebeu a mensagem, envie de novo.` : `Envie a mensagem para ${au.nome}. É só abrir o link e tocar em "Autorizo".`;
  const acesso = (n, au) => trilha([
    { t: n > 0 ? "Empresa cadastrada" : "Cadastre a empresa", d: n > 0 ? "" : "Razão social, CNPJ, local de coleta e seus dados.", ok: n > 0, bt: n ? "" : `<button type="button" class="btn azul" data-acao="cadastro">Cadastrar minha empresa</button>` },
    { t: "A direção autoriza", ok: n > 1, d: n > 1 ? `Autorizado por ${au.nome}.` : n && au && au.nome ? falta(au) : "Você envia um link ao diretor, gerente ou sócio pelo WhatsApp.", bt: n === 1 && au && au.nome ? btAut() : "" },
    { t: "A Alta Performance libera", d: "Conferimos o cadastro e abrimos o seu acesso." },
    { t: "Você pede a primeira coleta", d: "Diga a medida e a quantidade. O motorista busca no dia marcado." }]);

  // ------------------------------------------------------------ primeiros passos (Início)
  function passos() {
    const s = st(), e = s.empresa, dir = A().ehDirecao(), au = e.autorizacao || {}, ls = A().locaisDe();
    const L = [{ t: "Empresa cadastrada", d: "Acesso liberado pela Alta Performance.", ok: true }];
    if (dir) L.push({ t: "Autorização da direção", ok: !!au.autorizado_em, d: au.nome ? falta(au) : "Envie o link para quem responde pela empresa.", bt: btAut() });
    const resp = (l) => !!(l.responsavel && l.responsavel.nome), cheio = (l) => resp(l) && (l.frota || []).length > 0, l0 = ls.find((l) => !cheio(l));
    L.push({ t: "Local e frota", ok: ls.some(cheio), d: l0 && resp(l0) ? `Falta informar quantos veículos ficam em ${l0.nome}.` : "Informe quem cuida dos pneus e quantos veículos ficam no local.",
      bt: `<button class="btn azul" data-acao="local" data-id="${esc(l0 ? l0.id : "novo")}">Completar</button>` });
    if (cp()) { const v = (s.veiculos || [])[0];
      L.push({ t: "Primeiro veículo", ok: s.pneus.some((p) => p.veiculo_id), d: v ? "O veículo está cadastrado. Agora lance os pneus montados nele." : "Cadastre pela placa ou pelo número do carro e lance os pneus montados.",
        bt: v ? `<button class="btn azul" data-veic="${esc(v.id)}">Lançar pneus</button>` : `<button class="btn azul" data-acao="veic-novo">Cadastrar</button>` }); }
    L.push({ t: "Primeiro pedido de coleta", ok: s.pedidos.some((p) => p.status !== "Cancelado"), d: "Toque em Pedir coleta, no alto desta tela." });
    return L;
  }
  let okPri = ""; // o aviso de conclusão fica até a pessoa fechar o app
  function cartaoPassos() {
    const L = passos(), n = L.filter((x) => x.ok).length;
    if (n === L.length) { if (visto().pri === 1) { marca("pri", 2); okPri = chave(); } if (okPri !== chave()) return ""; return `<div class="ok-box pri-ok" role="status"><b>Primeiros passos concluídos.</b> Se precisar, a ajuda está no botão ?.</div>`; }
    if (visto().oculta) return ""; if (visto().pri !== 1) marca("pri");
    return `<section class="cartao pri" data-tour="passos" aria-label="Primeiros passos"><div class="pri-t"><div><h2>Primeiros passos</h2><p>${n} de ${L.length} prontos</p></div><button class="link" data-guia="ocultar">Ocultar</button></div>
      <div class="pri-b" aria-hidden="true"><i style="transform:scaleX(${n / L.length})"></i></div>${trilha(L)}</section>`;
  }

  // ------------------------------------------------------------ boas-vindas (uma vez por pessoa)
  function boasVindas() {
    if (visto().bv || (A().api().demo && st().veio)) return; marca("bv");
    const nm = String(((st().perfil || {}).cadastro || {}).nome || "").trim().split(" ")[0];
    const f = A().abrirModal(`<div class="bv"><h2 tabindex="-1">Boas-vindas${nm ? ", " + esc(nm) : ""}!</h2><p class="sub">Aqui a ${esc(st().empresa.nome)} pede a coleta, acompanha a recapagem e controla os próprios pneus.</p>${ganhos()}
      <div class="acoes"><button class="btn" data-guia="tour">Conhecer o app em 1 minuto</button><button class="btn sec" data-guia="fechar">Agora não</button></div><p class="sub mini bv-n">A ajuda e este tour ficam no botão <b>?</b>, no alto da tela.</p></div>`);
    f.querySelector("h2").focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ tour pelo Início
  const TOUR = [
    ["passos", "Primeiros passos", "O que falta para a sua empresa usar tudo. O passo da vez tem o botão para resolver."],
    ["coleta", "Pedir coleta", "Escolha o dia, a medida e a quantidade. O número de fogo é opcional: se você não lançar, o motorista anota."],
    ["onde", "Onde estão meus pneus", "Cada pedido passa por 6 etapas, do pedido à entrega. Você vê em qual ele está."],
    ["frota", "Minha frota", "Cadastre os veículos e registre onde cada pneu está montado. Daqui saem o sulco, a calibragem e o custo por km."],
    ["painel", "Painel do gestor", "A frota inteira numa tela só, com o que pede providência primeiro."],
    ["pneus", "Meus pneus", "A história de cada pneu pelo número de fogo. Ele entra aqui quando o número é lançado, por você ou pelo motorista."],
    ["relatorios", "Relatórios", "Quantos pneus foram recapados, quantos não tinham condição e o prazo. Dá para imprimir e enviar."],
    ["empresa", "Empresa e locais", "Endereços de coleta, responsáveis, frota e quem tem acesso."],
    ["ajuda", "Ajuda sempre à mão", "Toque aqui para saber o que fazer em cada tela ou refazer este tour."]];
  let T = null;
  const alvo = (k) => { const e = document.querySelector(`#app [data-tour="${k}"]`); return e && e.getClientRects().length ? e : null; };
  function tour() {
    A().fecharModal(); fim();
    if (st().tela !== "inicio") A().ir("inicio");
    const L = TOUR.filter(([k]) => alvo(k)); if (!L.length) return;
    const o = document.createElement("div"); o.className = "tour"; o.innerHTML = `<div class="tour-anel"></div><div class="tour-bal" role="dialog" aria-modal="true" aria-labelledby="tr-t" tabindex="-1"></div>`;
    document.body.appendChild(o); T = { L, i: 0, o, tela: st().tela, foco: document.activeElement, mo: new MutationObserver(() => poe()) }; T.mo.observe(document.getElementById("app"), { childList: true }); T.i = -1; passo(0); if (!T) return;
    addEventListener("resize", poe); addEventListener("scroll", poe, { passive: true }); document.addEventListener("keydown", tecla, true);
  }
  function fim(topo) { if (!T) return; const f = T.foco; T.mo.disconnect(); T.o.remove(); T = null; removeEventListener("resize", poe); removeEventListener("scroll", poe); document.removeEventListener("keydown", tecla, true); if (topo) scrollTo(0, 0); if (f && f.isConnected) f.focus({ preventScroll: true }); }
  function tecla(e) {
    if (e.key === "Escape") { e.preventDefault(); fim(); } else if (e.key === "ArrowRight") passo(T.i + 1); else if (e.key === "ArrowLeft") passo(T.i - 1);
    else if (e.key === "Tab") { const B = [...T.o.querySelectorAll("button")], k = B.indexOf(document.activeElement); e.preventDefault(); B[(k + (e.shiftKey ? -1 : 1) + B.length) % B.length].focus(); }
  }
  function passo(i) {
    const d0 = i < T.i ? -1 : 1; while (T.L[i] && !alvo(T.L[i][0])) i += d0; // o item pode ter saído da tela numa atualização
    if (i < 0) return; if (i >= T.L.length) return fim(true); T.i = i;
    const [k, t, d] = T.L[i], u = i === T.L.length - 1, b = T.o.querySelector(".tour-bal"), e = alvo(k);
    b.innerHTML = `<div class="tour-n"><span>${i + 1} de ${T.L.length}</span>${u ? "" : `<button class="link" data-guia="fim">Sair do tour</button>`}</div><h2 id="tr-t">${k === "empresa" ? (A().ehDirecao() ? "Minha empresa" : "Meu local") : t}</h2><p>${k === "empresa" && !A().ehDirecao() ? "O endereço, o responsável e a frota do seu local." : d}</p><div class="tour-bt">${i ? `<button class="btn sec" data-guia="ant">Voltar</button>` : ""}<button class="btn" data-guia="prox">${u ? "Começar a usar" : "Próximo"}</button></div>`;
    poe(); const r = e.getBoundingClientRect(), tp = topoH();
    if (k !== "ajuda" && (r.top < tp + 8 || r.bottom + b.offsetHeight + 32 > innerHeight)) scrollTo(0, Math.max(0, scrollY + r.top - tp - 14));
    poe(); b.querySelector('[data-guia="prox"]').focus({ preventScroll: true });
  }
  const topoH = () => (document.querySelector("#app .topo") || { offsetHeight: 0 }).offsetHeight;
  function poe() {
    if (!T) return; const e = alvo(T.L[T.i][0]); if (!e) return st().perfil && document.querySelector("#app .ini") ? passo(T.i + 1) : fim();
    const r = e.getBoundingClientRect(), a = T.o.querySelector(".tour-anel"), b = T.o.querySelector(".tour-bal"), W = document.documentElement.clientWidth, H = innerHeight, g = 14;
    const w = H < 480 ? W - 24 : Math.min(380, W - 24); b.style.width = w + "px"; const h = b.offsetHeight;
    // onde o balão cabe sem cobrir o item: embaixo, em cima, ao lado; se não couber, o item aparece em parte
    const lado = r.right + g + w < W - 12 ? r.right + g : r.left - g - w > 12 ? r.left - g - w : 0, cabeB = r.bottom + g + h <= H - 12, cabeC = r.top - g - h >= 12;
    const alt = cabeB || cabeC || lado ? Math.min(r.height, H - Math.max(r.top, 0) - 8) : Math.min(r.height, Math.max(80, H - Math.max(r.top, topoH()) - h - 40));
    Object.assign(a.style, { left: r.left - 6 + "px", top: r.top - 6 + "px", width: r.width + 12 + "px", height: alt + 12 + "px" });
    let x = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), W - w - 12), y = r.top + alt + g;
    if (!cabeB && cabeC) y = r.top - g - h; else if (!cabeB && lado) { x = lado; y = Math.max(topoH() + 12, Math.min(r.top, H - h - 12)); } else if (!cabeB) y = Math.min(y, H - h - 12);
    Object.assign(b.style, { left: x + "px", top: y + "px" });
  }

  // ------------------------------------------------------------ ajuda (o que fazer nesta tela + dúvidas)
  const TELA = {
    inicio: () => "Comece por Pedir coleta. Nesta tela ficam também os pedidos em andamento e os atalhos para os seus pneus e relatórios.",
    coleta: () => "Escolha o dia, toque em + para a quantidade e confira a medida e a banda. Se não souber a banda, deixe em \"Alta define\". No fim, toque em Enviar pedido.",
    onde: () => st().pedidos.length ? "Toque em um pedido para ver as etapas, os pneus e o motivo de algum que não pôde ser recapado." : "Os seus pedidos vão aparecer aqui, com a etapa de cada um.",
    pedido: () => "A linha do tempo mostra a etapa de agora. Enquanto o prazo permite, os botões Alterar e Cancelar aparecem no fim da tela.",
    pneus: () => st().pneus.length ? "Busque pelo número de fogo, marca ou medida. Toque no pneu para ver as recapagens dele." : "Um pneu entra nesta lista quando o número de fogo dele é lançado, por você ou pelo motorista.",
    pneu: () => "Aqui está a história deste pneu: marca, medida, idade e cada recapagem.",
    relatorios: () => document.querySelector("#app .vz") ? "Esta tela se preenche sozinha com os seus dados. O quadro tracejado é só um exemplo." : cp() && st().relAba !== "recap" ? "O alto mostra o custo e o estado da frota hoje. O período vale para as movimentações. No fim da tela você imprime ou envia o resumo." : "Os botões de período mudam os números. No fim da tela você imprime, salva em PDF ou envia o resumo pelo WhatsApp.",
    empresa: () => A().ehDirecao() ? "Cadastre cada garagem, base ou filial como um local, com o seu responsável. A direção vê todos os locais." : "Confira o endereço, o responsável e a frota do seu local. O lápis abre a edição.",
    local: () => "Preencha o endereço e quem responde pelos pneus. A frota pode ficar para depois.",
    frota: () => "Cadastre o veículo pela placa ou pelo número do carro. Depois toque nele para lançar os pneus montados.",
    veiculo: () => "Para começar, use Instalar / trocar pneu e lance os pneus que já estão montados. Tocar em um pneu do desenho também abre as opções.",
    "veic-form": () => "Escolha o tipo do veículo: o desenho das rodas sai dele. A placa ou o número do carro identifica cada um.",
    mov: () => "Escolha o que foi feito, a posição e o pneu. O km do hodômetro é o que permite calcular o custo por km.",
    insp: () => "Meça a profundidade do sulco em três pontos do pneu e a calibragem. O app avisa quando está na hora de recapar.",
    atencao: () => "Estes pneus estão perto do limite ou com desgaste irregular. Com 3 mm ou menos, peça a coleta para preservar a carcaça.",
    custos: () => "Informe quanto a empresa paga pelo pneu novo e pela recapagem. Com isso o app calcula o custo por km.",
    painel: () => (st().veiculos || []).length ? "O resumo da frota inteira. Os veículos que pedem providência aparecem primeiro." : "O painel se monta com os veículos, os pneus e as inspeções. O quadro tracejado é só um exemplo." };
  const DUV = () => [
    ["Quando a Alta busca os pneus?", `Pedidos feitos até as ${st().cfg.corte}h de um dia útil podem ser coletados ${+st().cfg.antecedencia > 1 ? `a partir de ${st().cfg.antecedencia} dias úteis depois` : "já no próximo dia útil"}. Ao pedir, o app mostra só os dias disponíveis.`],
    ["O que é número de fogo?", "É o número que a sua empresa grava na lateral do pneu. No app ele tem de 5 a 9 algarismos e serve para contar a história de cada pneu. Se o pneu não tiver número, a coleta acontece do mesmo jeito."],
    ["E o DOT?", "São os 4 números finais do código DOT, na lateral do pneu: a semana e o ano de fabricação. 2524 quer dizer semana 25 de 2024."],
    ["O que é a banda?", "É a borracha nova aplicada na recapagem. O desenho muda conforme o lugar do pneu: direcional na frente, tração no eixo que puxa. Na dúvida, deixe que a Alta define."],
    ...(cp() ? [["O que é CPK?", "É o custo por quilômetro: quanto o pneu custou, com as recapagens, dividido pelos quilômetros que ele roda. Serve para comparar marcas e saber qual sai mais barata na sua operação."]] : []),
    ["Por que Meus pneus está vazio?", "Um pneu só aparece ali quando tem o número de fogo lançado. Você pode lançar no pedido, ou o motorista lança na coleta."],
    ["Quando aparecem os relatórios?", "Os de recapagem começam na primeira coleta." + (cp() ? " Os da frota, quando você cadastra os veículos e lança os pneus." : "")],
    ["Como dou acesso a outra pessoa?", "Ela abre este mesmo app, toca em \"Cadastrar minha empresa\" e preenche o cadastro com o CNPJ da empresa. A Alta Performance confere e libera. Cada local pode ter até 3 acessos."],
    ["O que significa \"sem condição de recapar\"?", "A carcaça não passou na inspeção, por exemplo por um corte na lateral. O pneu volta para você como foi, e o motivo aparece no pedido."]];
  const TRAB = ["coleta", "local", "veic-form", "mov", "insp", "custos"]; // telas em preenchimento: a ajuda não oferece nada que tire a pessoa dali
  function ajuda() {
    const s = st(), vz = s.empresa.vendedor_nome;
    const f = A().abrirModal(`<div class="aj"><div class="aj-t"><h2 tabindex="-1">Ajuda</h2><button class="ico-btn claro" data-guia="fechar" aria-label="Fechar ajuda">${A().ICO.fechar}</button></div>
      ${TELA[s.tela] ? `<div class="aj-aqui"><b>Nesta tela</b><p>${TELA[s.tela]()}</p></div>` : ""}
      ${TRAB.includes(s.tela) ? "" : `<div class="aj-b"><button class="btn azul" data-guia="tour">Fazer o tour do app</button>${semDemo() ? "" : `<button class="btn sec" data-acao="demo" data-tela="${esc(s.tela)}">Ver com dados de exemplo</button>`}</div>`}
      ${s.tela === "inicio" && visto().oculta && passos().some((x) => !x.ok) ? `<button class="link aj-p" data-guia="mostrar">Mostrar os primeiros passos</button>` : ""}
      <h3>Dúvidas comuns</h3>${DUV().map(([p, r]) => `<details><summary>${esc(p)}</summary><p>${esc(r)}</p></details>`).join("")}
      <button class="btn zap cheio" data-acao="vendedor">${A().ICO.zap} Falar com ${esc(vz || "o seu vendedor")}</button>
      <div class="aj-r"><button class="link" data-acao="ver-termo">Termo de uso</button><span>Versão ${esc((window.APP_CONFIG || {}).VERSAO)}</span></div></div>`);
    f.querySelector("h2").focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ telas que ainda não têm dados
  const semDemo = () => A().api().demo || st()._pend; // com pedido na dúvida, nada que recarregue o app
  const amostra = (h) => `<div class="amostra" role="img" aria-label="Exemplo de como a tela fica, com dados fictícios"><span class="am-s">Exemplo, com dados fictícios</span><div aria-hidden="true">${h}</div></div>`;
  const pnEx = (f, s, d, n) => `<div class="pn"><span class="fg">${f}</span><div class="meio"><b>${s}</b><small>${d}</small></div><div class="vid">${n}<small>recaps.</small></div></div>`;
  const kEx = (n, t, c) => `<div class="kpi ${c || ""}"><b>${n}</b><span>${t}</span></div>`;
  const VZ = {
    onde: () => ["Acompanhe cada pedido até a entrega", "Quando você pedir uma coleta, ela aparece aqui e avança por 6 etapas. Você sabe onde os pneus estão sem precisar ligar.",
      `<div class="cartao" style="margin:0"><div class="linha"><span class="num">Ped. nº 0123</span><span class="tag t-rec">Em recapagem</span></div><div class="datas"><span><b>6 pneus</b></span></div><div class="passos">${[1, 1, 1, 2, 0, 0].map((x) => `<i class="${x === 1 ? "on" : x ? "ag" : ""}"></i>`).join("")}</div><div class="sub mini" style="margin-top:6px">Etapa 4 de 6: em recapagem</div></div>`, bCol()],
    frota: () => ["Cadastre o primeiro veículo", "Com os veículos cadastrados, você registra onde cada pneu está montado e acompanha o sulco, a calibragem e o custo por km.",
      `<div class="cartao" style="margin:0"><div class="num">Carro 21045</div><div class="sub mini">Ônibus urbano · KRT 4B21</div><div class="datas"><span><b>6 de 6</b> pneus lançados</span><span><b>182.400</b> km</span></div></div>`, ""],
    pneus: () => ["Seus pneus vão aparecer aqui", "Cada pneu entra na lista pelo número de fogo, lançado por você no pedido ou pelo motorista na coleta. A partir daí o app guarda as recapagens, a marca e a idade dele.",
      `<div class="lista">${pnEx("29314", "Em recapagem", "Bridgestone · R268 · 295/80R22.5", 1)}${pnEx("29320", "Recapado e devolvido", "Michelin · X Multi D · 295/80R22.5", 2)}</div>`, bCol()],
    relatorios: () => ["Seus relatórios começam na primeira coleta", "Assim que os pneus forem coletados, você acompanha quantos foram recapados, quantos não tinham condição e o prazo de cada entrega. Dá para imprimir ou enviar pelo WhatsApp.",
      `<div class="kpis">${kEx(48, "pneus coletados")}${kEx(45, "pneus entregues", "verde")}${kEx("93,8%", "aproveitamento das carcaças")}${kEx("2,1", "dias úteis da coleta à entrega")}</div>`, bCol()],
    relfrota: () => ["Relatórios da frota", "Com os veículos cadastrados e os pneus lançados, você vê o custo por km, a vida útil por marca, a calibragem e os pneus que estão na hora de recapar.",
      `<div class="kpis">${kEx("R$ 0,0410", "CPK previsto da frota (por km)", "cpk-k")}${kEx(12, "veículos")}${kEx(3, "pneus para coletar", "verm")}</div>`, bVei()],
    painel: () => ["O painel mostra a frota inteira", "Ele se monta com os veículos, os pneus e as inspeções. Comece cadastrando o primeiro veículo.",
      `<div class="kpis">${kEx("R$ 0,0410", "CPK previsto da frota (por km)", "cpk-k")}${kEx(12, "veículos")}${kEx("4", "inspeções vencidas")}</div>`, bVei()] };
  const bCol = () => st().pedidos.some((p) => !["Devolvido", "Cancelado"].includes(p.status)) ? `<button class="btn" data-ir="onde">Ver o pedido em andamento</button>` : `<button class="btn" data-ir="coleta">Pedir coleta</button>`;
  const bVei = () => `<button class="btn" data-acao="veic-novo">Cadastrar veículo</button>`;
  function vazio(k) { const [t, d, am, bt] = VZ[k](); return `<section class="vz"><div class="vz-t"><h2>${t}</h2><p>${d}</p><div class="vz-b">${bt}${semDemo() ? "" : `<button class="btn sec" data-acao="demo" data-tela="${esc(st().tela)}">Ver com dados de exemplo</button>`}</div></div>${amostra(am)}</section>`; }

  document.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-guia]"); if (!el) return;
    const k = el.dataset.guia;
    if (k === "tour") tour(); else if (k === "fechar") A().fecharModal(); else if (k === "fim") fim(true); else if (k === "prox") passo(T.i + 1); else if (k === "ant") passo(T.i - 1);
    else if (k === "ocultar") { marca("oculta"); A().render(); A().toast("Os primeiros passos foram ocultados. Para trazer de volta, use o botão ?."); }
    else if (k === "mostrar") { marca("oculta", 0); A().fecharModal(); A().render(); }
  });

  window.Guia = { ganhos, acesso, cartaoPassos, boasVindas, ajuda, vazio, fim: () => fim(), noTour: () => !!T };
})();
