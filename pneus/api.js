// Meus Pneus · Alta Performance — camada de dados (Supabase real ou demonstração).
// Usa o MESMO banco do Assistente e do app de Coleta. Só a chave pública vai aqui.
(function () {
  const C = window.APP_CONFIG || {};
  // link do e-mail "esqueci minha senha": o endereço chega com #type=recovery (ou com o erro do link vencido)
  window.LINK_SENHA = /type=recovery/.test(location.hash) ? "ok" : /error(_code)?=/.test(location.hash) ? "vencido" : "";
  const SEL_PED = "*, quem, itens(id, medida, banda, qtd, medida_exata, banda_exata), locais(*), pedido_pneus(n, medida, banda, marca, modelo, dot, sem_marcacao, reprovado, obs, pneus(fogo))";
  const SEL_PNEU = "id, fogo, marca, modelo, medida, dot, custo, criado_em, veiculo_id, posicao, pedido_pneus(reprovado, banda, sem_marcacao, pedidos(id, num, status, coletado_em, devolvido_em, qtd_recebida, coleta_prevista, devolucao_prevista))";

  function erroAmigavel(e) {
    const m = (e && (e.message || e.error_description || e.msg)) || String(e || "Erro");
    if (/Invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
    if (/Email not confirmed/i.test(m)) return "E-mail ainda não confirmado. Abra o link que chegou no seu e-mail.";
    if (/already registered|already been registered/i.test(m)) return "Este e-mail já tem cadastro. Use \"Entrar\".";
    if (/Password should|weak.?password/i.test(m)) return "A senha precisa ter pelo menos 8 caracteres, com letras e números.";
    if (/different from the old|same.*password/i.test(m)) return "A senha nova precisa ser diferente da antiga.";
    if (/jwt|refresh token|session.*(missing|expired|not found)|not authenticated/i.test(m)) return "Sua sessão venceu. Entre de novo com seu e-mail e senha.";
    if (/rate limit|only request this after/i.test(m)) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
    if (/Failed to fetch|NetworkError|Load failed|network request failed|timeout|aborted/i.test(m)) return "Sem conexão com a internet. Tente de novo.";
    return m;
  }
  window.erroAmigavel = erroAmigavel;

  // ------------------------------------------------------------------ SUPABASE
  function criarSupabase() {
    const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "ap-pneus-auth" }
    });
    const ok = (r) => { if (r.error) throw new Error(erroAmigavel(r.error)); return r.data; };
    async function todas(q) {
      const out = []; let i = 0;
      for (;;) { const d = ok(await q().range(i, i + 999)); out.push(...d); if (d.length < 1000) return out; i += 1000; }
    }
    let uid = null;
    return {
      demo: false,
      async sessao() { const { data, error } = await sb.auth.getSession();
        // sem sinal, a renovação falha mas o login continua guardado: não é caso de pedir a senha de novo
        if (!data.session && (!navigator.onLine || (error && /fetch|network|load failed/i.test(error.message || "")))) { let g = null; try { g = localStorage.getItem("ap-pneus-auth"); } catch (e) {} if (g) throw new Error("Failed to fetch"); }
        uid = data.session ? data.session.user.id : null; return data.session ? data.session.user : null; },
      async entrar(email, senha) { const d = ok(await sb.auth.signInWithPassword({ email, password: senha })); uid = d.user.id; return d.user; },
      async cadastrar(email, senha, dados) {
        const d = ok(await sb.auth.signUp({ email, password: senha, options: { data: dados, emailRedirectTo: location.origin + location.pathname } }));
        if (!d.session && d.user && Array.isArray(d.user.identities) && !d.user.identities.length) throw new Error("already registered");
        if (!d.session) return { confirmar: true };
        uid = d.user.id; return { user: d.user };
      },
      async esqueci(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
      async novaSenha(s) { ok(await sb.auth.updateUser({ password: s })); },
      async sair() { try { await sb.removeAllChannels(); } catch (e) {} await sb.auth.signOut(); uid = null; },
      async meuPerfil() { return ok(await sb.from("perfis").select("*").eq("id", uid).maybeSingle()); },
      async aceitarTermo(v) { return ok(await sb.rpc("aceitar_termo", { p_versao: v })); },
      async config() {
        const d = ok(await sb.from("config").select("chave, valor")); const c = {}; d.forEach((x) => (c[x.chave] = x.valor));
        return { corte: +c.corte || 17, antecedencia: +c.antecedencia || 1, dias_devolucao: +c.dias_devolucao || 2, min_pneus: +c.min_pneus || 2 };
      },
      async feriados() { return ok(await sb.from("feriados").select("data").order("data")).map((x) => x.data); },
      async empresa(id) { return ok(await sb.from("empresas").select("id, nome, razao_social, cnpj, endereco, bairro, cidade, modo, id_veiculo, autorizacao, vendedor_nome, locais(*)").eq("id", id).maybeSingle()); },
      async salvarLocal(l) { return ok(await sb.rpc("salvar_local", { p_local: l })); },
      // vendedor da carteira (nome e WhatsApp). Se a função ainda não existir no banco, o app abre o WhatsApp sem número.
      async vendedor() { try { const r = await sb.rpc("meu_vendedor"); return r.error ? null : r.data; } catch (e) { return null; } },
      async acessos() { return ok(await sb.rpc("acessos_empresa")); },
      async linkAutorizacao() { return ok(await sb.rpc("link_autorizacao")); },
      async verAutorizacao(t) { return ok(await sb.rpc("ver_autorizacao", { p_token: t })); },
      async autorizar(t) { return ok(await sb.rpc("autorizar_empresa", { p_token: t })); },
      async medidas() {
        const d = ok(await sb.from("medidas").select("cliente, ativo, ordem").order("ordem"));
        const out = []; d.filter((m) => m.ativo).forEach((m) => { if (m.cliente && !out.includes(m.cliente)) out.push(m.cliente); }); return out;
      },
      async pedidos() { return todas(() => sb.from("pedidos").select(SEL_PED).order("num", { ascending: false })); },
      async pneus() { return todas(() => sb.from("pneus").select(SEL_PNEU).order("fogo")); },
      async salvarPedido(id, local, coleta, itens, chave) { return ok(await sb.rpc("salvar_pedido", { p_id: id || null, p_local: local, p_coleta: coleta, p_itens: itens, p_chave: id ? null : chave || null })); },
      async registrarFogos(id, lista) { return ok(await sb.rpc("registrar_fogos", { p_pedido: id, p_pneus: lista })); },
      async cancelarPedido(id) { return ok(await sb.rpc("cancelar_pedido", { p_id: id })); },
      // Fase 3 · frota e movimentos
      async veiculos() { return todas(() => sb.from("veiculos").select("*").eq("ativo", true).order("criado_em")); },
      async movimentos() { return todas(() => sb.from("movimentos").select("*").order("criado_em", { ascending: false })); },
      async salvarVeiculo(v) { return ok(await sb.rpc("salvar_veiculo", { p: v })); },
      async registrarMovimento(m) { return ok(await sb.rpc("registrar_movimento", { p: m })); },
      async definirIdVeiculo(t) { return ok(await sb.rpc("definir_id_veiculo", { p_tipo: t })); },
      // Fase 4 · inspeção
      async inspecoes() { return todas(() => sb.from("inspecoes").select("*").order("data", { ascending: false })); },
      async registrarInspecao(p) { return ok(await sb.rpc("registrar_inspecao", { p })); },
      // Fase 5 · custos (CPK)
      async custos() { return ok(await sb.from("custos").select("tipo, marca, modelo, medida, valor, atualizado_em")); },
      async salvarCustos(l) { return ok(await sb.rpc("salvar_custos", { p: l })); },
      async custoPneu(id, v) { return ok(await sb.rpc("custo_pneu", { p_pneu: id, p_valor: v })); },
      ouvir(cb) {
        return sb.channel("ap-pneus")
          .on("postgres_changes", { event: "*", schema: "public", table: "pedidos" }, cb)
          .on("postgres_changes", { event: "*", schema: "public", table: "pedido_pneus" }, cb)
          .subscribe();
      },
      ouvirPerfil(cb) { return sb.channel("ap-pneus-perfil").on("postgres_changes", { event: "UPDATE", schema: "public", table: "perfis" }, cb).subscribe(); }
    };
  }

  // ------------------------------------------------------------------ DEMONSTRAÇÃO
  // Dados de exemplo, só na memória do aparelho. Nada vai para o banco.
  function criarDemo() {
    const R = window.Regras; const hj = R.agoraSP().data;
    const util = (n) => { let d = hj; let k = Math.abs(n); while (k > 0) { d = R.addDias(d, n > 0 ? 1 : -1); if (R.ehUtil(d, [])) k--; } return d; };
    const cfg = { corte: 17, antecedencia: 1, dias_devolucao: 2, min_pneus: 2 };
    const locais = [
      { id: "l1", empresa_id: "e1", nome: "Garagem Nova Iguaçu", endereco: "Av. Exemplo, 100", bairro: "Centro", cidade: "Nova Iguaçu",
        responsavel: { nome: "Marcos Silva", funcao: "Controlador de pneus", whatsapp: "21999990001" }, frota: [{ tipo: "urbano", qtd: 38 }, { tipo: "micro", qtd: 6 }] },
      { id: "l2", empresa_id: "e1", nome: "Base Duque de Caxias", endereco: "Rod. Exemplo, km 5", bairro: "Pilar", cidade: "Duque de Caxias",
        responsavel: { nome: "José Ribeiro", funcao: "Borracheiro", whatsapp: "21999990002" }, frota: [{ tipo: "rodoviario", qtd: 14 }] },
      { id: "l3", empresa_id: "e1", nome: "Garagem Queimados", endereco: "Rua Exemplo, 45", bairro: "Centro", cidade: "Queimados",
        responsavel: { nome: "Paulo Costa", funcao: "Chefe de manutenção", whatsapp: "21999990003" }, frota: [] }];
    const emp = { id: "e1", nome: "Transportadora Exemplo (demonstração)", razao_social: "Transportadora Exemplo Ltda.", cnpj: "12.345.678/0001-90",
      endereco: "Av. Governador Roberto Silveira, 500", bairro: "Centro", cidade: "Nova Iguaçu", modo: "completo", id_veiculo: "carro", vendedor_nome: "Denilson",
      autorizacao: { nome: "Carlos Mendes", cargo: "Diretor", whatsapp: "21999990000", autorizado_em: R.addDias(hj, -20) + "T14:10:00-03:00" }, locais };
    const acessos = [
      { nome: "Carlos Mendes", funcao: "Diretor / sócio", email: "carlos@exemplo.com.br", local_id: null, ativo: true },
      { nome: "Marcos Silva", funcao: "Controlador de pneus", email: "marcos@exemplo.com.br", local_id: "l1", ativo: true },
      { nome: "Ana Souza", funcao: "Supervisor / gestor de frota", email: "ana@exemplo.com.br", local_id: "l1", ativo: true },
      { nome: "José Ribeiro", funcao: "Borracheiro", email: "jose@exemplo.com.br", local_id: "l2", ativo: true }];
    const QUEM = { l1: [["Marcos Silva", "Controlador de pneus"], ["Ana Souza", "Supervisor / gestor de frota"]], l2: [["José Ribeiro", "Borracheiro"]], l3: [["Paulo Costa", "Chefe de manutenção"]] };
    const S = { pedidos: [], pneus: {}, seq: 151 };
    const L = (marca, modelo, medida, banda, fogos, rep, dot) => fogos.map((f, i) => ({ fogo: f, marca, modelo, medida, banda, dot: Array.isArray(dot) ? dot[i % dot.length] : dot || "", reprovado: (rep || []).includes(f) }));
    function ped(num, status, coleta, extra, itens, fogos) {
      const devp = R.maisUteis(coleta, cfg.dias_devolucao, []);
      const p = Object.assign({ id: "p" + num, num, empresa_id: "e1", local_id: "l1", criado_em: new Date(R.addDias(coleta, -2) + "T10:00:00-03:00").toISOString(),
        coleta_prevista: coleta, devolucao_prevista: devp, status, pendente: false, alterado: false, coletado_em: null, devolvido_em: null, reprovados: 0,
        qtd_coletada: null, qtd_recebida: null, lancado_por: null, ocorrencia: null }, extra || {});
      p.itens = itens.map((i, k) => ({ id: p.id + "i" + k, medida: i[1], banda: i[2], qtd: i[0], medida_exata: null, banda_exata: null }));
      p.locais = locais.find((l) => l.id === p.local_id);
      const q = QUEM[p.local_id][num % QUEM[p.local_id].length]; p.quem = { nome: q[0], funcao: q[1] };
      gravar(p, fogos || []); S.pedidos.push(p); return p;
    }
    function gravar(p, lista) {
      p.pedido_pneus = lista.map((x, i) => {
        const f = String(x.fogo || "").toUpperCase().trim();
        if (f) {
          const pn = S.pneus[f] || (S.pneus[f] = { id: "pn-" + f, fogo: f, marca: x.marca || "", modelo: x.modelo || "", medida: x.medida || "", dot: "", criado_em: p.criado_em });
          if (x.marca) pn.marca = x.marca; if (x.modelo) pn.modelo = x.modelo; if (x.medida) pn.medida = x.medida; if (x.dot && !(x.dot === "ILEGIVEL" && pn.dot)) pn.dot = x.dot;
        }
        return { n: i + 1, medida: x.medida || "", banda: x.banda || "", marca: x.marca || "", modelo: x.modelo || "", dot: x.dot || "", sem_marcacao: !f, reprovado: !!x.reprovado, obs: x.obs || (x.reprovado ? MOT[f] || "" : ""), pneus: f ? { fogo: f } : null };
      });
    }
    const MOT = { "2004": "Carcaça com corte no flanco", "3012": "Carcaça com separação de lonas (já recapada 3 vezes)" };
    const MI = "Michelin", BR = "Bridgestone", GY = "Goodyear";
    // pedido antigo (1ª recapagem dos pneus que voltaram agora)
    ped(98, "Devolvido", util(-70), { coletado_em: util(-70), devolvido_em: util(-68), qtd_coletada: 6, qtd_recebida: 6 }, [[6, "295/80R22.5", "Tração"]],
      L(MI, "X Multi Z", "295/80R22.5", "Tração", ["1021", "1022", "1023", "1024", "1025", "1026"], [], ["1221", "1221", "1421", "1421", "3122", "3122"]));
    ped(112, "Devolvido", util(-40), { coletado_em: util(-40), devolvido_em: util(-37), qtd_coletada: 10, qtd_recebida: 10, reprovados: 1 }, [[6, "295/80R22.5", "Tração"], [4, "275/80R22.5", "Direcional"]],
      L(BR, "R268", "295/80R22.5", "Tração", ["2001", "2002", "2003", "2004", "2005", "2006"], ["2004"], ["0823", "0823", "0823", "4519", "2224", "2224"]).concat(L(GY, "G686", "275/80R22.5", "Direcional", ["3010", "3011", "3012", "3013"], [], ["1524", "1524", "ILEGIVEL", "1524"])));
    ped(126, "Devolvido", util(-12), { coletado_em: util(-12), devolvido_em: util(-10), qtd_coletada: 8, qtd_recebida: 8 }, [[8, "295/80R22.5", "Tração"]],
      L(MI, "X Multi Z", "295/80R22.5", "Tração", ["1021", "1022", "1023", "1024"]).concat(L(BR, "R268", "295/80R22.5", "Tração", ["2001", "2002", "2003", "2005"])));
    ped(131, "Cancelado", util(-6), {}, [[2, "215/75R17.5", "Mista"]], []);
    ped(138, "Em rota de devolução", util(-3), { coletado_em: util(-3), recebido_em: util(-3), qtd_coletada: 4, qtd_recebida: 4, reprovados: 1, local_id: "l2" }, [[4, "275/80R22.5", "Direcional"]],
      L(GY, "G686", "275/80R22.5", "Direcional", ["3010", "3011", "3012", "3013"], ["3012"]));
    ped(142, "Coletado", util(-1), { coletado_em: util(-1), recebido_em: util(-1), qtd_coletada: 6, qtd_recebida: 6 }, [[6, "295/80R22.5", "Tração"]],
      L(MI, "X Multi Z", "295/80R22.5", "Tração", ["1025", "1026"]).concat(L("Pirelli", "FR85", "295/80R22.5", "Tração", ["4101", "4102", "4103"], [], "0225"), [{ fogo: "", marca: "Pirelli", modelo: "FR85", medida: "295/80R22.5", banda: "Tração" }]));
    ped(145, "Coletado", util(0), { coletado_em: util(0), qtd_coletada: 4 }, [[4, "215/75R17.5", "Mista"]],
      L(BR, "R168", "215/75R17.5", "Mista", ["5001", "5002", "5003", "5004"], [], "3823"));
    ped(149, "Confirmado", util(1), {}, [[6, "295/80R22.5", "Tração"]], []);
    ped(150, "Solicitado", util(1), { local_id: "l3" }, [[4, "275/80R22.5", "Tração"]], []);
    S.pedidos.forEach((p) => { p.locais = locais.find((l) => l.id === p.local_id); });
    S.pedidos.sort((a, b) => b.num - a.num);
    // ---- frota de exemplo (Fase 3)
    const VS = [
      { id: "v1", empresa_id: "e1", local_id: "l1", tipo: "urbano", numero: "21045", placa: "KXP4H21", modelo: "Mercedes O-500U", km: 412350, ativo: true, criado_em: "2026-01-10T10:00:00Z" },
      { id: "v2", empresa_id: "e1", local_id: "l1", tipo: "urbano", numero: "21046", placa: "KXP4H22", modelo: "Mercedes O-500U", km: 398020, ativo: true, criado_em: "2026-01-10T10:01:00Z" },
      { id: "v3", empresa_id: "e1", local_id: "l1", tipo: "micro", numero: "30210", placa: "", modelo: "Volare W9", km: 155800, ativo: true, criado_em: "2026-01-10T10:02:00Z" },
      { id: "v4", empresa_id: "e1", local_id: "l2", tipo: "rodoviario", numero: "50101", placa: "LTA2B19", modelo: "Volvo B450R", km: 688400, ativo: true, criado_em: "2026-01-10T10:03:00Z" }];
    const MS = [];
    const pnNovo = (f, marca, modelo, medida, dot, vid, pos) => (S.pneus[f] = Object.assign(S.pneus[f] || { id: "pn-" + f, fogo: f, criado_em: new Date().toISOString() }, { marca, modelo, medida, dot, veiculo_id: vid || null, posicao: pos || null }));
    const monta = (vid, pos, f, marca, modelo, medida, dot, dias, km) => { pnNovo(f, marca, modelo, medida, dot, vid, pos);
      MS.push({ id: "m" + MS.length, empresa_id: "e1", local_id: VS.find((v) => v.id === vid).local_id, veiculo_id: vid, tipo: "instalacao", posicao: pos, pneu_entra: "pn-" + f, km, libras: 110, sulco_entra: 16, alinhamento: pos.endsWith("E") && pos[0] === "1" ? true : null,
        data: R.addDias(hj, -dias), criado_em: new Date(R.addDias(hj, -dias) + "T09:" + String(10 + MS.length).padStart(2, "0") + ":00-03:00").toISOString(), quem: "Marcos Silva" }); };
    [["1E", "100211"], ["1D", "100212"], ["2EE", "100213"], ["2EI", "100214"], ["2DI", "100215"], ["2DE", "100216"], ["EST", "100217"]].forEach(([p, f], i) => monta("v1", p, f, i < 2 ? "Bridgestone" : "Michelin", i < 2 ? "R268" : "X InCity", "275/80R22.5", i < 2 ? "1224" : "3523", 60, 380100));
    [["1E", "100301"], ["1D", "100302"], ["2EE", "100303"], ["2EI", "100304"]].forEach(([p, f]) => monta("v2", p, f, "Bridgestone", "R168", "275/80R22.5", "4124", 30, 390500));
    [["1E", "400101"], ["1D", "400102"], ["2EE", "400103"], ["2EI", "400104"], ["2DI", "400105"], ["2DE", "400106"], ["3E", "400107"], ["3D", "400108"]].forEach(([p, f]) => monta("v4", p, f, "Pirelli", "FR85", "295/80R22.5", "0225", 45, 650000));
    pnNovo("100410", "Bridgestone", "R268", "275/80R22.5", "2025"); pnNovo("100411", "Bridgestone", "R268", "275/80R22.5", "2025");
    MS.push({ id: "mx", empresa_id: "e1", local_id: "l1", veiculo_id: "v1", tipo: "rodizio", posicao: "1E", posicao_destino: "1D", pneu_sai: "pn-100211", pneu_entra: "pn-100212", km: 401000, data: R.addDias(hj, -12), criado_em: new Date(R.addDias(hj, -12) + "T15:00:00-03:00").toISOString(), quem: "Ana Souza" });
    S.pneus["100211"].posicao = "1D"; S.pneus["100212"].posicao = "1E";
    // ---- inspeções de exemplo (Fase 4): [veículo, dias atrás, km, {fogo: [ext, centro, int, libras]}]
    const IS = []; let ni = 0;
    const insp = (vid, dias, km, m) => Object.entries(m).forEach(([f, x]) => { const pn = S.pneus[f];
      IS.push({ id: "i" + ni++, empresa_id: "e1", local_id: VS.find((v) => v.id === vid).local_id, veiculo_id: vid, pneu_id: pn.id, posicao: pn.posicao, sulco_ext: x[0], sulco_cen: x[1], sulco_int: x[2], libras: x[3],
        km, data: R.addDias(hj, -dias), criado_em: new Date(R.addDias(hj, -dias) + "T08:00:00-03:00").toISOString(), quem: "Marcos Silva" }); });
    insp("v1", 32, 395800, { "100211": [12.5, 13, 12.8, 110], "100212": [13, 13.2, 11.2, 105], "100213": [8, 8.2, 8.1, 110], "100214": [11, 11.4, 11.2, 110], "100215": [11.5, 11.8, 11.6, 108], "100216": [12, 12.1, 12, 110] });
    insp("v1", 4, 410900, { "100211": [10.2, 10.6, 10.4, 112], "100212": [10.8, 11, 8.6, 100], "100213": [3.2, 2.8, 3.4, 110], "100214": [7.4, 7.8, 7.6, 110], "100215": [8.6, 8.8, 8.5, 106], "100216": [9.2, 9.4, 9.1, 110] });
    insp("v4", 20, 671000, { "400101": [12, 12.4, 12.1, 120], "400102": [12.2, 12.4, 12.3, 120], "400103": [5.4, 5.8, 5.6, 115], "400104": [9, 9.2, 9, 118], "400105": [9.1, 9.3, 9.2, 118], "400106": [9.4, 9.5, 9.3, 120] });
    VS[0].km = 412350; VS[3].km = 688400;
    // ---- custos de exemplo (Fase 5): o R168 fica sem custo para mostrar o aviso
    const CS = [["novo", "Bridgestone", "R268", "275/80R22.5", 2450], ["novo", "Michelin", "X InCity", "275/80R22.5", 2690], ["novo", "Pirelli", "FR85", "295/80R22.5", 2380],
      ["recap", "", "", "275/80R22.5", 690], ["recap", "", "", "295/80R22.5", 730]].map(([tipo, marca, modelo, medida, valor]) => ({ tipo, marca, modelo, medida, valor, atualizado_em: new Date().toISOString() }));
    const ouvintes = [];
    const avisa = () => ouvintes.forEach((cb) => { try { cb({ eventType: "UPDATE", new: {} }); } catch (e) {} });
    const espera = (v) => new Promise((r) => setTimeout(() => r(v), 120));
    const clone = (o) => JSON.parse(JSON.stringify(o));
    let logado = false; let perfil = null;
    return {
      demo: true,
      async sessao() { return logado ? { id: "u-demo" } : null; },
      async entrar() { logado = true; perfil = { id: "u-demo", email: "carlos@exemplo.com.br", papel: "cliente", ativo: true, empresa_id: "e1", local_id: null,
        cadastro: { nome: "Carlos Mendes", funcao: "Diretor / sócio", termo: { versao: "demo", aceito_em: new Date().toISOString() } } }; return { id: "u-demo" }; },
      verComo(lid) { const a = acessos.find((x) => x.local_id === lid) || acessos[0]; perfil.local_id = lid || null; perfil.email = a.email; perfil.cadastro.nome = a.nome; perfil.cadastro.funcao = a.funcao; },
      async salvarLocal(l) {
        if (!l.nome) throw new Error("Dê um nome ao local."); if (!l.responsavel || !l.responsavel.nome) throw new Error("Informe o responsável pelo local.");
        let x = l.id && locais.find((y) => y.id === l.id); if (!x) { x = { id: "l" + (locais.length + 1) + Date.now() % 1000, empresa_id: "e1" }; locais.push(x); }
        Object.assign(x, l, { id: x.id }); return espera(x.id);
      },
      async acessos() { return espera(clone(acessos)); },
      async vendedor() { return { nome: "Denilson", whatsapp: "" }; },
      async linkAutorizacao() { return Object.assign({ token: "demo-0000-0000-0000-000000000000", empresa: emp.razao_social }, emp.autorizacao); },
      async verAutorizacao() { return { empresa: emp.razao_social, cnpj: emp.cnpj, autorizador: "Carlos Mendes", cargo: "Diretor", pedido_por: "Marcos Silva", autorizado_em: null }; },
      async autorizar() { return { empresa: emp.razao_social, autorizador: "Carlos Mendes", autorizado_em: new Date().toISOString() }; },
      async cadastrar() { throw new Error("Na demonstração não dá para cadastrar. Saia da demonstração e use \"Cadastrar minha empresa\"."); },
      async esqueci() { throw new Error("Na demonstração não há senha."); },
      async novaSenha() {},
      async sair() { logado = false; },
      async meuPerfil() { return clone(perfil); },
      async aceitarTermo() { return null; },
      async config() { return clone(cfg); },
      async feriados() { return []; },
      async empresa() { return clone(emp); },
      async medidas() { return ["295/80R22.5", "275/80R22.5", "215/75R17.5", "1000-20", "11R22.5"]; },
      async pedidos() { return espera(clone(perfil && perfil.local_id ? S.pedidos.filter((p) => p.local_id === perfil.local_id) : S.pedidos)); },
      async pneus() {
        const m = {};
        S.pedidos.forEach((p) => (p.pedido_pneus || []).forEach((x) => {
          if (!x.pneus) return; const f = x.pneus.fogo; const pn = S.pneus[f];
          (m[f] = m[f] || Object.assign({}, pn, { pedido_pneus: [] })).pedido_pneus.push({ reprovado: x.reprovado, banda: x.banda, sem_marcacao: false,
            pedidos: { id: p.id, num: p.num, status: p.status, coletado_em: p.coletado_em, devolvido_em: p.devolvido_em, qtd_recebida: p.qtd_recebida, coleta_prevista: p.coleta_prevista, devolucao_prevista: p.devolucao_prevista } });
        }));
        Object.values(S.pneus).forEach((pn) => { if (m[pn.fogo]) Object.assign(m[pn.fogo], { veiculo_id: pn.veiculo_id || null, posicao: pn.posicao || null, custo: pn.custo || null }); else m[pn.fogo] = Object.assign({}, pn, { pedido_pneus: [] }); });
        const lid = perfil && perfil.local_id;
        return espera(clone(Object.values(m).filter((pn) => !lid || !pn.veiculo_id || (VS.find((v) => v.id === pn.veiculo_id) || {}).local_id === lid).sort((a, b) => a.fogo.localeCompare(b.fogo))));
      },
      async salvarPedido(id, local, coleta, itens, chave) {
        const prim = R.primeiraColeta(cfg, []);
        let p = id ? S.pedidos.find((x) => x.id === id) : chave && S.pedidos.find((x) => x.chave === chave);
        if (!R.ehUtil(coleta, [])) throw new Error("A coleta só pode ser de segunda a sexta, fora de feriados");
        if ((!p || p.coleta_prevista !== coleta) && coleta < prim) throw new Error("Prazo encerrado para essa data.");
        const tot = itens.reduce((s, i) => s + i.qtd, 0);
        if (!p) {
          S.seq++; p = { id: "p" + S.seq, num: S.seq, chave, empresa_id: "e1", criado_em: new Date().toISOString(), status: "Solicitado", alterado: false, quem: { nome: perfil.cadastro.nome, funcao: perfil.cadastro.funcao },
            coletado_em: null, devolvido_em: null, reprovados: 0, qtd_coletada: null, qtd_recebida: null, pedido_pneus: [] };
          S.pedidos.unshift(p);
        } else if (!["Solicitado", "Confirmado"].includes(p.status)) throw new Error("Este pedido não pode mais ser alterado");
        else p.alterado = p.status === "Confirmado";
        Object.assign(p, { local_id: local, locais: locais.find((l) => l.id === local), coleta_prevista: coleta, devolucao_prevista: R.maisUteis(coleta, cfg.dias_devolucao, []), pendente: p.status === "Solicitado" && tot < cfg.min_pneus });
        p.itens = itens.map((i, k) => ({ id: p.id + "i" + k, medida: i.medida, banda: i.banda, qtd: i.qtd, medida_exata: null, banda_exata: null }));
        setTimeout(avisa, 50); return espera(p.id);
      },
      async registrarFogos(id, lista) {
        const p = S.pedidos.find((x) => x.id === id); if (!p) throw new Error("Pedido não encontrado");
        if (!["Solicitado", "Confirmado"].includes(p.status)) throw new Error("Depois da coleta, quem lança o número de fogo é a Alta Performance");
        const vs = lista.map((x) => String(x.fogo || "").toUpperCase()).filter(Boolean); const r = vs.find((v, i) => vs.indexOf(v) !== i);
        if (r) throw new Error("Número de fogo repetido no pedido: " + r);
        const db = lista.find((x) => x.dot && x.dot !== "ILEGIVEL" && !(/^\d{3,4}$/.test(x.dot) && +x.dot.slice(0, 2) >= 1 && +x.dot.slice(0, 2) <= 53));
        if (db) throw new Error("DOT inválido: " + db.dot + ". Use semana e ano, ex.: 2524");
        gravar(p, lista); return espera(lista.length);
      },
      async cancelarPedido(id) { const p = S.pedidos.find((x) => x.id === id); if (p) p.status = "Cancelado"; setTimeout(avisa, 50); return espera(null); },
      async veiculos() { const lid = perfil && perfil.local_id; return espera(clone(VS.filter((v) => v.ativo && (!lid || v.local_id === lid)))); },
      async movimentos() { const lid = perfil && perfil.local_id; return espera(clone(MS.filter((x) => !lid || x.local_id === lid))); },
      async inspecoes() { const lid = perfil && perfil.local_id; return espera(clone(IS.filter((x) => !lid || x.local_id === lid))); },
      async registrarInspecao(p) {
        const v = VS.find((x) => x.id === p.veiculo_id); if (!v) throw new Error("Veículo não encontrado");
        const km = +String(p.km || "").replace(/\D/g, "") || null; if (!km) throw new Error("Informe o km do hodômetro.");
        if (v.km && km < v.km) throw new Error(`O km informado (${km}) é menor que o último registrado (${v.km}).`);
        (p.itens || []).forEach((x) => { const pn = Object.values(S.pneus).find((y) => y.veiculo_id === v.id && y.posicao === x.posicao); if (!pn) throw new Error("Não há pneu na " + x.posicao);
          IS.unshift({ id: "i" + ni++, empresa_id: "e1", local_id: v.local_id, veiculo_id: v.id, pneu_id: pn.id, posicao: x.posicao, sulco_ext: x.ext, sulco_cen: x.cen, sulco_int: x.int, libras: x.libras, km, data: p.data, obs: p.obs || null, criado_em: new Date().toISOString(), quem: perfil.cadastro.nome }); });
        v.km = km; return espera(p.itens.length);
      },
      async custos() { return espera(clone(CS)); },
      async salvarCustos(l) {
        if (perfil.local_id) throw new Error("Só a direção da empresa altera os custos.");
        l.forEach((x) => { const i = CS.findIndex((y) => y.tipo === x.tipo && y.marca === (x.marca || "") && y.modelo === (x.modelo || "") && y.medida === (x.medida || ""));
          const v = +String(x.valor || "").replace(",", "."); if (i >= 0) CS.splice(i, 1);
          if (v > 0) CS.push({ tipo: x.tipo, marca: x.marca || "", modelo: x.modelo || "", medida: x.medida || "", valor: Math.round(v * 100) / 100, atualizado_em: new Date().toISOString() }); });
        return espera(l.length);
      },
      async custoPneu(id, v) { if (perfil.local_id) throw new Error("Só a direção da empresa altera os custos."); const pn = Object.values(S.pneus).find((x) => x.id === id); if (!pn) throw new Error("Pneu não encontrado"); pn.custo = v; return espera(null); },
      async definirIdVeiculo(t) { if (perfil.local_id) throw new Error("Só a direção da empresa muda isso."); emp.id_veiculo = t; return espera(null); },
      async salvarVeiculo(v) {
        const lid = perfil.local_id || v.local_id; const pl = (v.placa || "").toUpperCase(), nu = (v.numero || "").toUpperCase();
        if (!pl && !nu) throw new Error("Informe a placa ou o número do carro.");
        if (VS.some((x) => x.id !== v.id && ((pl && x.placa === pl) || (nu && x.numero === nu)))) throw new Error("Já existe um veículo com essa placa ou número.");
        let x = v.id && VS.find((y) => y.id === v.id);
        if (!x) { x = { id: "v" + Date.now() % 100000, empresa_id: "e1", ativo: true, criado_em: new Date().toISOString() }; VS.push(x); }
        Object.assign(x, { local_id: lid, tipo: v.tipo, numero: nu, placa: pl, modelo: v.modelo, km: Math.max(+v.km || 0, x.km || 0) || null }); return espera(x.id);
      },
      async registrarMovimento(p) {
        const v = VS.find((x) => x.id === p.veiculo_id); if (!v) throw new Error("Veículo não encontrado");
        const km = +String(p.km || "").replace(/\D/g, "") || null;
        if (km && v.km && km < v.km) throw new Error(`O km informado (${km}) é menor que o último registrado (${v.km}).`);
        const em = (pos) => Object.values(S.pneus).find((x) => x.veiculo_id === v.id && x.posicao === pos);
        const sai = em(p.posicao); let entra = null;
        if (["troca", "retirada", "rodizio"].includes(p.tipo) && !sai) throw new Error("Não há pneu nessa posição.");
        if (p.tipo === "instalacao" && sai) throw new Error("Essa posição já tem pneu. Use Troca.");
        if (["instalacao", "troca"].includes(p.tipo)) {
          if (!/^\d{5,9}$/.test(p.fogo)) throw new Error("Número de fogo tem de ter de 5 a 9 dígitos.");
          const ex = S.pneus[p.fogo]; if (ex && ex.veiculo_id) throw new Error(`O pneu ${p.fogo} já está montado em outro lugar.`);
          entra = pnNovo(p.fogo, p.marca || (ex || {}).marca, p.modelo || (ex || {}).modelo, p.medida || (ex || {}).medida, p.dot || (ex || {}).dot || "", v.id, p.posicao);
          if (sai) { sai.veiculo_id = null; sai.posicao = null; }
        } else if (p.tipo === "retirada") { sai.veiculo_id = null; sai.posicao = null; }
        else { const o = em(p.posicao_destino); sai.posicao = p.posicao_destino; if (o) o.posicao = p.posicao; entra = o; }
        MS.unshift({ id: "m" + Date.now(), empresa_id: "e1", local_id: v.local_id, veiculo_id: v.id, tipo: p.tipo, posicao: p.posicao, posicao_destino: p.posicao_destino, pneu_sai: sai ? sai.id : null, pneu_entra: entra ? entra.id : null,
          motivo: p.motivo || null, destino: p.destino || null, sulco_sai: p.sulco, sulco_entra: p.sulco_entra, km, libras: +p.libras || null, alinhamento: p.alinhamento, balanceamento: p.balanceamento, obs: p.obs || null, data: p.data, criado_em: new Date().toISOString(), quem: perfil.cadastro.nome });
        if (km) v.km = km; return espera("ok");
      },
      ouvir(cb) { ouvintes.push(cb); },
      ouvirPerfil() {}
    };
  }

  window.API_REAL = window.supabase && C.SUPABASE_URL ? criarSupabase() : null;
  window.criarDemo = criarDemo;
})();
