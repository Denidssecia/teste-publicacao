// Meus Pneus · Alta Performance — camada de dados (Supabase real ou demonstração).
// Usa o MESMO banco do Assistente e do app de Coleta. Só a chave pública vai aqui.
(function () {
  const C = window.APP_CONFIG || {};
  const SEL_PED = "*, quem, itens(id, medida, banda, qtd, medida_exata, banda_exata), locais(*), pedido_pneus(n, medida, banda, marca, modelo, dot, sem_marcacao, reprovado, obs, pneus(fogo))";
  const SEL_PNEU = "id, fogo, marca, modelo, medida, dot, criado_em, pedido_pneus(reprovado, banda, sem_marcacao, pedidos(id, num, status, coletado_em, devolvido_em, qtd_recebida, coleta_prevista, devolucao_prevista))";

  function erroAmigavel(e) {
    const m = (e && (e.message || e.error_description || e.msg)) || String(e || "Erro");
    if (/Invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
    if (/Email not confirmed/i.test(m)) return "E-mail ainda não confirmado. Abra o link que chegou no seu e-mail.";
    if (/already registered|already been registered/i.test(m)) return "Este e-mail já tem cadastro. Use \"Entrar\".";
    if (/Password should|weak.?password/i.test(m)) return "A senha precisa ter pelo menos 8 caracteres, com letras e números.";
    if (/rate limit/i.test(m)) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Sem conexão com a internet. Tente de novo.";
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
      async sessao() { const { data } = await sb.auth.getSession(); uid = data.session ? data.session.user.id : null; return data.session ? data.session.user : null; },
      async entrar(email, senha) { const d = ok(await sb.auth.signInWithPassword({ email, password: senha })); uid = d.user.id; return d.user; },
      async cadastrar(email, senha, dados) {
        const d = ok(await sb.auth.signUp({ email, password: senha, options: { data: dados, emailRedirectTo: location.origin + location.pathname } }));
        if (!d.session) return { confirmar: true };
        uid = d.user.id; return { user: d.user };
      },
      async sair() { try { await sb.removeAllChannels(); } catch (e) {} await sb.auth.signOut(); uid = null; },
      async meuPerfil() { return ok(await sb.from("perfis").select("*").eq("id", uid).maybeSingle()); },
      async aceitarTermo(v) { return ok(await sb.rpc("aceitar_termo", { p_versao: v })); },
      async config() {
        const d = ok(await sb.from("config").select("chave, valor")); const c = {}; d.forEach((x) => (c[x.chave] = x.valor));
        return { corte: +c.corte || 17, dias_devolucao: +c.dias_devolucao || 2, min_pneus: +c.min_pneus || 2 };
      },
      async feriados() { return ok(await sb.from("feriados").select("data").order("data")).map((x) => x.data); },
      async empresa(id) { return ok(await sb.from("empresas").select("id, nome, razao_social, cnpj, endereco, bairro, cidade, modo, autorizacao, vendedor_nome, locais(*)").eq("id", id).maybeSingle()); },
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
      async salvarPedido(id, local, coleta, itens) { return ok(await sb.rpc("salvar_pedido", { p_id: id || null, p_local: local, p_coleta: coleta, p_itens: itens })); },
      async registrarFogos(id, lista) { return ok(await sb.rpc("registrar_fogos", { p_pedido: id, p_pneus: lista })); },
      async cancelarPedido(id) { return ok(await sb.rpc("cancelar_pedido", { p_id: id })); },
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
    const cfg = { corte: 17, dias_devolucao: 2, min_pneus: 2 };
    const locais = [
      { id: "l1", empresa_id: "e1", nome: "Garagem Nova Iguaçu", endereco: "Av. Exemplo, 100", bairro: "Centro", cidade: "Nova Iguaçu",
        responsavel: { nome: "Marcos Silva", funcao: "Controlador de pneus", whatsapp: "21999990001" }, frota: [{ tipo: "urbano", qtd: 38 }, { tipo: "micro", qtd: 6 }] },
      { id: "l2", empresa_id: "e1", nome: "Base Duque de Caxias", endereco: "Rod. Exemplo, km 5", bairro: "Pilar", cidade: "Duque de Caxias",
        responsavel: { nome: "José Ribeiro", funcao: "Borracheiro", whatsapp: "21999990002" }, frota: [{ tipo: "rodoviario", qtd: 14 }] },
      { id: "l3", empresa_id: "e1", nome: "Garagem Queimados", endereco: "Rua Exemplo, 45", bairro: "Centro", cidade: "Queimados",
        responsavel: { nome: "Paulo Costa", funcao: "Chefe de manutenção", whatsapp: "21999990003" }, frota: [] }];
    const emp = { id: "e1", nome: "Transportadora Exemplo (demonstração)", razao_social: "Transportadora Exemplo Ltda.", cnpj: "12.345.678/0001-90",
      endereco: "Av. Governador Roberto Silveira, 500", bairro: "Centro", cidade: "Nova Iguaçu", modo: "coleta", vendedor_nome: "Denilson",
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
        return espera(clone(Object.values(m).sort((a, b) => a.fogo.localeCompare(b.fogo))));
      },
      async salvarPedido(id, local, coleta, itens) {
        const prim = R.primeiraColeta(cfg, []);
        let p = id && S.pedidos.find((x) => x.id === id);
        if (!R.ehUtil(coleta, [])) throw new Error("A coleta só pode ser de segunda a sexta, fora de feriados");
        if ((!p || p.coleta_prevista !== coleta) && coleta < prim) throw new Error("Prazo encerrado para essa data.");
        const tot = itens.reduce((s, i) => s + i.qtd, 0);
        if (!p) {
          S.seq++; p = { id: "p" + S.seq, num: S.seq, empresa_id: "e1", criado_em: new Date().toISOString(), status: "Solicitado", alterado: false, quem: { nome: perfil.cadastro.nome, funcao: perfil.cadastro.funcao },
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
      ouvir(cb) { ouvintes.push(cb); },
      ouvirPerfil() {}
    };
  }

  window.API_REAL = window.supabase && C.SUPABASE_URL ? criarSupabase() : null;
  window.criarDemo = criarDemo;
})();
