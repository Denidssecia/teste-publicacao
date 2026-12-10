// Camada de dados: conversa com o Supabase (ou com dados de demonstração).
(function () {
  const C = window.APP_CONFIG || {};
  const SEL_PED = "*, itens(id, medida, banda, qtd, medida_exata, banda_exata), locais(*), empresas(id, nome)";
  const TIPOS_OK = ["Direcional", "Tração", "Mista", "Arrasto", "Definir pela Alta Performance"];

  function erroAmigavel(e) {
    const m = (e && (e.message || e.error_description || e.msg)) || String(e || "Erro");
    if (/Invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
    if (/Email not confirmed/i.test(m)) return "E-mail ainda não confirmado. Avise a equipe.";
    if (/already registered|already been registered/i.test(m)) return "Este e-mail já tem cadastro. Use \"Entrar\".";
    if (/Password should|weak.?password/i.test(m)) return "A senha precisa ter pelo menos 8 caracteres, com letras e números.";
    if (/rate limit/i.test(m)) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Sem conexão com a internet. Tente de novo.";
    return m;
  }

  // ------------------------------------------------------------------ SUPABASE
  function criarSupabase() {
    const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "ap-coleta-auth" }
    });
    const ok = (r) => { if (r.error) throw new Error(erroAmigavel(r.error)); return r.data; };

    async function todas(q) { // paginação de 1000 em 1000 (limite do plano Free)
      const out = []; let i = 0;
      for (;;) {
        const r = await q().range(i, i + 999);
        const d = ok(r); out.push(...d);
        if (d.length < 1000) return out;
        i += 1000;
      }
    }
    let uid = null;

    return {
      demo: false,
      async sessao() { const { data } = await sb.auth.getSession(); uid = data.session ? data.session.user.id : null; return data.session ? data.session.user : null; },
      async entrar(email, senha) { const d = ok(await sb.auth.signInWithPassword({ email, password: senha })); uid = d.user.id; return d.user; },
      async cadastrar(email, senha, dados) {
        const d = ok(await sb.auth.signUp({ email, password: senha, options: { data: dados } }));
        if (!d.session) return { confirmar: true };
        uid = d.user.id; return { user: d.user };
      },
      async sair() { try { await sb.removeAllChannels(); } catch (e) {} await sb.auth.signOut(); uid = null; },
      async meuPerfil() { return ok(await sb.from("perfis").select("*").eq("id", uid).maybeSingle()); },
      async config() {
        const d = ok(await sb.from("config").select("chave, valor"));
        const c = {}; d.forEach((x) => (c[x.chave] = x.valor));
        return { corte: +c.corte || 17, dias_devolucao: +c.dias_devolucao || 2, min_pneus: +c.min_pneus || 2, ultimo_backup: c.ultimo_backup || "" };
      },
      async feriados() { return ok(await sb.from("feriados").select("data").order("data")).map((x) => x.data); },
      async empresa(id) { return ok(await sb.from("empresas").select("*, locais(*)").eq("id", id).maybeSingle()); },
      async pedidos(opts) {
        return todas(() => {
          let q = sb.from("pedidos").select(SEL_PED).order("num", { ascending: false });
          if (opts && opts.desde) q = q.gte("criado_em", opts.desde);
          return q;
        });
      },
      async salvarPedido(id, local, coleta, itens) { return ok(await sb.rpc("salvar_pedido", { p_id: id || null, p_local: local, p_coleta: coleta, p_itens: itens })); },
      async cancelarPedido(id) { return ok(await sb.rpc("cancelar_pedido", { p_id: id })); },
      async catalogo() {
        const [m, b, mb] = await Promise.all([
          sb.from("medidas").select("*").order("ordem").order("codigo"),
          sb.from("bandas").select("*").order("tipo").order("ordem").order("codigo"),
          todas(() => sb.from("medida_bandas").select("medida, banda").order("medida"))]);
        return { medidas: ok(m), bandas: ok(b), mb };
      },
      async definirItens(id, itens) { return ok(await sb.rpc("definir_itens", { p_pedido: id, p_itens: itens })); },
      async salvarMedida(m, novo) {
        const r = novo ? await sb.from("medidas").insert(m).select("codigo") : await sb.from("medidas").update({ cliente: m.cliente, ativo: m.ativo, ordem: m.ordem }).eq("codigo", m.codigo).select("codigo");
        const d = ok(r); if (!d || !d.length) throw new Error("Sem permissão para alterar o cadastro"); return d;
      },
      async salvarBanda(b, novo) {
        const r = novo ? await sb.from("bandas").insert(b).select("codigo") : await sb.from("bandas").update({ tipo: b.tipo, descricao: b.descricao, ativo: b.ativo }).eq("codigo", b.codigo).select("codigo");
        const d = ok(r); if (!d || !d.length) throw new Error("Sem permissão para alterar o cadastro"); return d;
      },
      async ligacoes(add, del) { // add/del = [[medida, banda], ...]
        if (add.length) ok(await sb.from("medida_bandas").insert(add.map(([medida, banda]) => ({ medida, banda }))));
        for (const [medida, banda] of del) ok(await sb.from("medida_bandas").delete().eq("medida", medida).eq("banda", banda));
      },
      async avancar(id, status, reprovados) {
        const upd = { status }; if (reprovados != null) upd.reprovados = reprovados;
        const d = ok(await sb.from("pedidos").update(upd).eq("id", id).select("id"));
        if (!d || !d.length) throw new Error("Sem permissão para alterar este pedido");
        return d;
      },
      // Motorista: Coletei (qtd > 0) ou Não consegui coletar (qtd 0 + motivo). Regras no servidor (registrar_coleta).
      async coletar(id, qtd, ocorrencia, obs) {
        const oc = [ocorrencia, obs].filter(Boolean).join(" · ").slice(0, 300) || null;
        return ok(await sb.rpc("registrar_coleta", { p_pedido: id, p_qtd: +qtd || 0, p_ocorrencia: oc }));
      },
      // Tarefa avulsa (pneu novo etc.) e conferência do recebimento — regras no servidor (atualização 007)
      async tarefas() {
        const desde = window.Regras.addDias(window.Regras.agoraSP().data, -30);
        return todas(() => sb.from("tarefas").select("*").or(`status.eq.Pendente,data.gte.${desde}`).order("data").order("num"));
      },
      async salvarTarefa(id, t) { return ok(await sb.rpc("salvar_tarefa", { p_id: id || null, p: t })); },
      async concluirTarefa(id, feita, oc) { return ok(await sb.rpc("concluir_tarefa", { p_id: id, p_feita: !!feita, p_ocorrencia: oc || null })); },
      async cancelarTarefa(id) { return ok(await sb.rpc("cancelar_tarefa", { p_id: id })); },
      async receber(id, qtd, obs) { return ok(await sb.rpc("registrar_recebimento", { p_pedido: id, p_qtd: +qtd || 0, p_obs: obs || null })); },
      async cadastrosPendentes() { return ok(await sb.from("perfis").select("*").eq("ativo", false).eq("papel", "cliente").is("empresa_id", null)); },
      async vendedores() { return ok(await sb.from("perfis").select("id, email, cadastro").eq("papel", "vendedor").eq("ativo", true)); },
      async usuarios() { return todas(() => sb.from("perfis").select("id, email, papel, ativo, empresa_id, cadastro").order("email")); },
      async aprovar(p, vend, emp) {
        const arg = { p, p_vendedor: vend || null }; if (emp) arg.p_empresa = emp;
        return ok(await sb.rpc("aprovar", arg));
      },
      async pedidoPeloVendedor(local, coleta, itens) { return ok(await sb.rpc("pedido_pelo_vendedor", { p_local: local, p_coleta: coleta, p_itens: itens })); },
      async clientePeloVendedor(d) { return ok(await sb.rpc("cliente_pelo_vendedor", { p_nome: d.nome, p_cnpj: d.cnpj || "", p_local: d.local, p_endereco: d.endereco, p_bairro: d.bairro || "", p_cidade: d.cidade })); },
      async empresas() { return todas(() => sb.from("empresas").select("*, locais(*)").order("nome")); },
      async definirVendedor(emp, vend) { return ok(await sb.rpc("definir_vendedor", { p_empresa: emp, p_vendedor: vend || null })); },
      async definirUsuario(id, papel, ativo) { return ok(await sb.rpc("definir_usuario", { p_usuario: id, p_papel: papel, p_ativo: !!ativo })); },
      async salvarConfig(chave, valor) {
        const d = ok(await sb.from("config").update({ valor: String(valor) }).eq("chave", chave).select("chave"));
        if (!d || !d.length) throw new Error("Sem permissão para alterar a configuração");
        return d;
      },
      async addFeriado(d) { return ok(await sb.from("feriados").insert({ data: d })); },
      async delFeriado(d) { return ok(await sb.from("feriados").delete().eq("data", d)); },
      async backup() {
        const t = {};
        t.pedidos = await todas(() => sb.from("pedidos").select("*").order("num"));
        t.itens = await todas(() => sb.from("itens").select("*").order("pedido_id"));
        t.empresas = await todas(() => sb.from("empresas").select("*").order("nome"));
        t.locais = await todas(() => sb.from("locais").select("*").order("empresa_id"));
        t.usuarios = await todas(() => sb.from("perfis").select("*").order("email"));
        t.historico = await todas(() => sb.from("historico").select("*").order("id"));
        t.feriados = await todas(() => sb.from("feriados").select("*").order("data"));
        t.config = await todas(() => sb.from("config").select("*").order("chave"));
        t.medidas = await todas(() => sb.from("medidas").select("*").order("ordem"));
        t.bandas = await todas(() => sb.from("bandas").select("*").order("tipo"));
        t.medida_bandas = await todas(() => sb.from("medida_bandas").select("*").order("medida"));
        try { t.tarefas = await todas(() => sb.from("tarefas").select("*").order("num")); } catch (e) { t.tarefas = []; }
        return t;
      },
      ouvir(cb) {
        return sb.channel("ap-pedidos")
          .on("postgres_changes", { event: "*", schema: "public", table: "pedidos" }, (p) => cb(p))
          .on("postgres_changes", { event: "*", schema: "public", table: "tarefas" }, (p) => cb(p))
          .subscribe();
      },
      ouvirPerfis(cb) {
        return sb.channel("ap-perfis")
          .on("postgres_changes", { event: "*", schema: "public", table: "perfis" }, (p) => cb(p))
          .subscribe();
      }
    };
  }

  // ------------------------------------------------------------------ DEMONSTRAÇÃO
  function criarDemo() {
    const R = window.Regras;
    const hoje = R.agoraSP().data;
    let seq = 0; const nid = () => "d" + (++seq);
    const S = {
      config: { corte: 17, dias_devolucao: 2, min_pneus: 2, ultimo_backup: "" },
      feriados: [],
      empresas: [], locais: [], perfis: [], pedidos: [], itens: [], medidas: [], bandas: [], mb: []
    };
    // ---- cadastro de medidas e bandas (igual ao da atualização 003 do banco)
    [["275/80R22.5", "275/80R22.5"], ["295/80R22.5", "295/80R22.5"], ["215/75R17.5", "215/75R17.5"], ["235/75R17.5", "235/75R17.5"], ["750X16", "750-16"],
      ["900R20", "900-20"], ["900X20", "900-20"], ["1000R20", "1000-20"], ["1000X20", "1000-20"], ["1100R22", "1100-22"], ["1100X22", "1100-22"]]
      .forEach(([codigo, cliente], i) => S.medidas.push({ codigo, cliente, ordem: i + 1, ativo: true }));
    [["Direcional", "BTL-9 BDV2 B440 BTL-2B B163 B269 BRLT2 LIGHT_S"], ["Tração", "LIGHT_D BDL2 BDMS1 B736 CT CNT-MB D4300 CB"], ["Mista", "BRMS BRMS2 BRMS3 BZY"], ["Arrasto", "BTL3 BTL-SA2 BTLA"]]
      .forEach(([tipo, l]) => l.split(" ").forEach((c, i) => S.bandas.push({ codigo: c.replace("_", " "), tipo, descricao: tipo === "Arrasto" ? "com aba" : c === "BZY" ? "Misto 2 (15 mm)" : null, ordem: i + 1, ativo: true })));
    const GA = "BTL3 BTL-SA2 BTLA BTL-9 BDV2 B440 BTL-2B B163 B269 BRMS2 BRMS3 BZY LIGHT_D BDL2 BDMS1 B736 CT CNT-MB D4300".split(" ");
    ["275/80R22.5", "295/80R22.5", "1000R20", "1100R22"].forEach((m) => GA.forEach((b) => S.mb.push([m, b.replace("_", " ")])));
    [["215/75R17.5", "BRLT2 LIGHT_D CNT-MB"], ["235/75R17.5", "B440 BRLT2 BRMS LIGHT_D CNT-MB"], ["900R20", "BRLT2 BZY LIGHT_D CNT-MB"], ["750X16", "BRLT2 LIGHT_S LIGHT_D CT"],
      ["900X20", "LIGHT_S LIGHT_D CB CNT-MB"], ["1000X20", "LIGHT_S LIGHT_D CB"], ["1100X22", "LIGHT_S LIGHT_D CB"]].forEach(([m, l]) => l.split(" ").forEach((b) => S.mb.push([m, b.replace("_", " ")])));
    const exataUnica = (cli) => { const l = S.medidas.filter((m) => m.ativo && m.cliente === cli); return l.length === 1 ? l[0].codigo : null; };
    const bandaPara = (me, tipo) => { const ok = S.mb.filter((x) => x[0] === me).map((x) => S.bandas.find((b) => b.codigo === x[1])).filter((b) => b.ativo);
      const l = ok.filter((b) => b.tipo === tipo); return (l.length ? l : ok)[0]; };
    // ---- dados de exemplo (só no modo demonstração; o site real nunca tem isso)
    const vend = { id: "u-vend", email: "vendedor@demo", papel: "vendedor", ativo: true, empresa_id: null, cadastro: { nome: "Denilson" } };
    const vend2 = { id: "u-vend2", email: "marcos@demo", papel: "vendedor", ativo: true, empresa_id: null, cadastro: { nome: "Marcos" } };
    const EMP = [
      ["e1", "Transportes Exemplo Ltda", "u-vend", [["l1", "Garagem Nova Iguaçu", "Centro", "Nova Iguaçu"], ["l2", "Base Belford Roxo", "", "Belford Roxo"]]],
      ["e2", "Logística Modelo", null, [["l3", "Pátio Duque de Caxias", "", "Duque de Caxias"]]],
      ["e3", "Viação Baixada", "u-vend", [["l4", "Garagem Queimados", "Centro", "Queimados"]]],
      ["e4", "Rodo Fluminense", "u-vend2", [["l5", "Pátio São João", "Vilar dos Teles", "São João de Meriti"]]],
      ["e5", "TransCarga Rio", "u-vend2", [["l6", "Base Campo Grande", "Campo Grande", "Rio de Janeiro"]]],
      ["e6", "Expresso Mesquita", "u-vend", [["l7", "Garagem Mesquita", "Centro", "Mesquita"]]],
      ["e7", "Mineração Serra Azul", null, [["l8", "Pátio Seropédica", "", "Seropédica"]]]
    ];
    EMP.forEach(([id, nome, v, ls]) => {
      S.empresas.push({ id, nome, cnpj: "", vendedor_id: v });
      ls.forEach(([lid, ln, b, c], k) => S.locais.push({ id: lid, empresa_id: id, nome: ln, endereco: `Rua de Exemplo, ${100 + k * 25 + id.charCodeAt(1) * 7}`, bairro: b, cidade: c }));
    });
    S.empresas[0].cnpj = "00.000.000/0001-00";
    S.perfis.push(
      { id: "u-cli", email: "cliente@demo", papel: "cliente", ativo: true, empresa_id: "e1", cadastro: { nome: "Cliente Demo" } },
      { id: "u-log", email: "logistica@demo", papel: "logistica", ativo: true, empresa_id: null, cadastro: { nome: "Logística" } },
      { id: "u-adm", email: "adm@demo", papel: "adm", ativo: true, empresa_id: null, cadastro: { nome: "ADM" } },
      { id: "u-ges", email: "gestor@demo", papel: "gestor", ativo: true, empresa_id: null, cadastro: { nome: "Gestor" } },
      vend, vend2,
      { id: "u-mot", email: "motorista@demo", papel: "motorista", ativo: true, empresa_id: null, cadastro: { nome: "Motorista" } },
      { id: "u-novoeq", email: "joao@altaperformancerj.com.br", papel: "cliente", ativo: false, empresa_id: null, cadastro: { nome: "João (equipe)", telefone: "(21) 98888-0000", tipo: "equipe" } },
      { id: "u-novo", email: "novo@demo", papel: "cliente", ativo: false, empresa_id: null,
        cadastro: { nome: "Carlos", telefone: "(21) 99999-0000", empresa: "Viação Nova", cnpj: "11.111.111/0001-11", endereco: "Rua A, 100", local: "Garagem Central", bairro: "Austin", cidade: "Nova Iguaçu" } }
    );
    let semente = 7; const rnd = () => { semente = (semente * 16807) % 2147483647; return (semente - 1) / 2147483646; };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const MED = [["295/80R22.5", 5], ["275/80R22.5", 3], ["215/75R17.5", 1], ["1000-20", 1], ["900-20", 1]];
    const medida = () => { const t = MED.reduce((s, m) => s + m[1], 0); let r = rnd() * t; for (const m of MED) { r -= m[1]; if (r <= 0) return m[0]; } return MED[0][0]; };
    const brut = [];
    function addPed(emp, loc, coleta, status, itens, extra) {
      const cri = R.addDias(coleta, -1 - Math.floor(rnd() * 2));
      const p = Object.assign({ id: nid(), empresa_id: emp, local_id: loc, criado_em: `${cri}T${String(12 + Math.floor(rnd() * 7)).padStart(2, "0")}:15:00Z`,
        coleta_prevista: coleta, devolucao_prevista: R.maisUteis(coleta, S.config.dias_devolucao, S.feriados), status, pendente: false, alterado: false,
        coletado_em: null, devolvido_em: null, reprovados: 0 }, extra || {});
      brut.push([p, itens]);
    }
    const util = (n) => { let d = hoje; while (n > 0) { d = R.addDias(d, -1); if (R.ehUtil(d, S.feriados)) n--; } return d; };
    const d1 = R.primeiraColeta(S.config, S.feriados);
    // histórico de ~90 dias (e7 e e2 sem pedido recente, para aparecer em "inativos")
    for (let k = 64; k >= 3; k--) {
      const ems = k > 30 ? ["e1", "e3", "e4", "e5", "e6", "e7", "e2"] : ["e1", "e1", "e3", "e4", "e5", "e6"];
      const qts = rnd() < 0.55 ? 1 : 2;
      for (let j = 0; j < qts; j++) {
        const e = pick(ems); const loc = pick(S.locais.filter((l) => l.empresa_id === e)).id;
        const col = util(k);
        const its = []; const n = 1 + Math.floor(rnd() * 2);
        for (let x = 0; x < n; x++) its.push([2 + Math.floor(rnd() * 9), medida(), pick(["Tração", "Tração", "Direcional", "Mista"])]);
        if (rnd() < 0.05) { addPed(e, loc, col, "Cancelado", its); continue; }
        const colEm = rnd() < 0.08 ? R.maisUteis(col, 1, S.feriados) : col;
        const devPrev = R.maisUteis(col, S.config.dias_devolucao, S.feriados);
        const devEm = rnd() < 0.12 ? R.maisUteis(devPrev, 1, S.feriados) : devPrev;
        const tot = its.reduce((s, i) => s + i[0], 0);
        addPed(e, loc, col, "Devolvido", its, { coletado_em: colEm, devolvido_em: devEm, reprovados: rnd() < 0.35 ? Math.min(tot, 1 + Math.floor(rnd() * 2)) : 0 });
      }
    }
    addPed("e1", "l1", util(2), "Coletado", [[4, "295/80R22.5", "Tração"], [2, "275/80R22.5", "Direcional"]], { coletado_em: util(2) }); // devolução atrasada? depende do dia
    addPed("e4", "l5", util(1), "Em rota de devolução", [[6, "295/80R22.5", "Tração"]], { coletado_em: util(1) });
    addPed("e3", "l4", util(1), "Confirmado", [[4, "275/80R22.5", "Tração"]], { ocorrencia: "Cliente ausente ou local fechado" }); // coleta atrasada, motorista já tentou
    addPed("e7", "l8", util(2), "Em rota de devolução", [[4, "295/80R22.5", "Tração"]], { coletado_em: util(2), qtd_coletada: 4 }); // entrega prevista para hoje
    addPed("e5", "l6", hoje, "Confirmado", [[10, "295/80R22.5", "Tração"], [4, "295/80R22.5", "Direcional"]]);
    addPed("e1", "l1", hoje, "Confirmado", [[3, "295/80R22.5", "Tração"]]);
    addPed("e1", "l2", hoje, "Confirmado", [[5, "275/80R22.5", "Direcional"]]);
    addPed("e4", "l5", hoje, "Solicitado", [[2, "215/75R17.5", "Mista"]]);
    addPed("e2", "l3", d1, "Solicitado", [[1, "215/75R17.5", "Mista"]], { pendente: true, criado_em: new Date().toISOString() });
    addPed("e6", "l7", d1, "Solicitado", [[6, "275/80R22.5", "Tração"]], { criado_em: new Date(Date.now() - 3600e3).toISOString(), lancado_por: "u-vend" });
    addPed("e1", "l2", d1, "Solicitado", [[8, "295/80R22.5", "Tração"], [4, "295/80R22.5", "Direcional"]], { criado_em: new Date().toISOString() });
    brut.sort((a, b) => a[0].criado_em.localeCompare(b[0].criado_em)).forEach(([p, itens], i) => {
      p.num = i + 1; S.pedidos.push(p);
      itens.forEach((it) => {
        const i = { id: nid(), pedido_id: p.id, medida: it[1], banda: it[2], qtd: it[0], medida_exata: exataUnica(it[1]), banda_exata: null };
        if (["Coletado", "Em rota de devolução", "Devolvido"].includes(p.status)) {
          if (!i.medida_exata) i.medida_exata = S.medidas.find((m) => m.cliente === it[1]).codigo;
          const b = bandaPara(i.medida_exata, it[2]); i.banda_exata = b.codigo; i.banda = b.tipo;
        }
        S.itens.push(i);
      });
    });
    // um pedido confirmado já com a banda definida pelo vendedor (exemplo)
    S.itens.filter((i) => i.pedido_id === S.pedidos.find((p) => p.status === "Confirmado" && p.empresa_id === "e5").id).forEach((i) => { const b = bandaPara(i.medida_exata, i.banda); i.banda_exata = b.codigo; });

    // pedidos coletados: um já conferido pelo recebimento (exemplo)
    S.perfis.push({ id: "u-rec", email: "recebimento@demo", papel: "recebimento", ativo: true, empresa_id: null, cadastro: { nome: "Recebimento" } });
    addExtra();
    function addExtra() {
      const c = S.pedidos.filter((p) => p.status === "Coletado");
      if (c[1]) Object.assign(c[1], { qtd_recebida: S.itens.filter((i) => i.pedido_id === c[1].id).reduce((s, i) => s + i.qtd, 0), recebido_em: new Date().toISOString() });
    }
    // tarefas avulsas de exemplo (pneu novo)
    S.tarefas = [];
    const tar = (o) => S.tarefas.push(Object.assign({ id: nid(), num: S.tarefas.length + 1, tipo: "Entregar", status: "Pendente", ocorrencia: null, criado_em: new Date().toISOString(), feita_em: null, empresa_id: null, local_id: null, contato: null, bairro: null }, o));
    tar({ descricao: "4 pneus novos 295/80R22.5 (nota 1234)", empresa_id: "e5", local_id: "l6", cliente: "TransCarga Rio", endereco: S.locais.find((l) => l.id === "l6").endereco, bairro: "Campo Grande", cidade: "Rio de Janeiro", data: hoje });
    tar({ descricao: "2 pneus novos 215/75R17.5", cliente: "Auto Peças Exemplo", endereco: "Av. de Exemplo, 500", bairro: "Centro", cidade: "Nilópolis", contato: "Paulo (21) 97777-0000", data: hoje });
    tar({ tipo: "Coletar", descricao: "Buscar 1 pneu em garantia", cliente: "Transportadora Teste", endereco: "Estrada de Exemplo, 80", bairro: "", cidade: "Itaguaí", data: R.maisUteis(hoje, 1, S.feriados) });

    let eu = null; const ouvintes = [];
    const avisar = (ev) => setTimeout(() => ouvintes.forEach((f) => f(ev)), 50);
    // ADM vale como gestor nas permissões (igual à função papel() do banco)
    const per = () => { const u = S.perfis.find((p) => p.id === eu); return u && u.papel === "adm" ? Object.assign({}, u, { papel: "gestor" }) : u; };
    const clone = (x) => JSON.parse(JSON.stringify(x));
    const falha = (m) => { throw new Error(m); };
    const montar = (p) => Object.assign(clone(p), {
      itens: S.itens.filter((i) => i.pedido_id === p.id).map(clone),
      locais: clone(S.locais.find((l) => l.id === p.local_id)),
      empresas: { id: p.empresa_id, nome: (S.empresas.find((e) => e.id === p.empresa_id) || {}).nome }
    });
    const visivel = (p) => {
      const u = per(); if (!u) return false;
      if (["logistica", "gestor", "recebimento", "motorista"].includes(u.papel)) return true;
      if (u.papel === "cliente") return p.empresa_id === u.empresa_id;
      if (u.papel === "vendedor") return (S.empresas.find((e) => e.id === p.empresa_id) || {}).vendedor_id === u.id;
      return false;
    };
    const espera = (v) => new Promise((r) => setTimeout(() => r(v), 120));
    const confere = (itens) => {
      if (!itens.length) falha("Informe ao menos um item");
      itens.forEach((i) => {
        if (!S.medidas.some((m) => m.ativo && m.cliente === i.medida)) falha(`Medida ${i.medida} não está na lista. Peça ao gestor para cadastrar.`);
        if (!TIPOS_OK.includes(i.banda)) falha("Banda inválida");
        if (!(+i.qtd >= 1)) falha("Quantidade inválida");
      });
      return itens.reduce((s, i) => s + (+i.qtd || 0), 0);
    };
    const grava = (pid, itens) => itens.forEach((i) => S.itens.push({ id: nid(), pedido_id: pid, medida: i.medida, banda: i.banda, qtd: +i.qtd, medida_exata: exataUnica(i.medida), banda_exata: null }));

    return {
      demo: true,
      usuariosDemo: [["Cliente", "cliente@demo"], ["Logística", "logistica@demo"], ["ADM", "adm@demo"], ["Gestor", "gestor@demo"], ["Vendedor", "vendedor@demo"], ["Motorista", "motorista@demo"], ["Recebimento", "recebimento@demo"]],
      async sessao() { return eu ? { id: eu } : null; },
      async entrar(email) { const u = S.perfis.find((p) => p.email === email.trim().toLowerCase()); if (!u) falha("E-mail ou senha incorretos."); eu = u.id; return espera({ id: u.id }); },
      async cadastrar(email, senha, dados) {
        if (S.perfis.some((p) => p.email === email)) falha("Este e-mail já tem cadastro. Use \"Entrar\".");
        const id = nid(); S.perfis.push({ id, email, papel: "cliente", ativo: false, empresa_id: null, cadastro: dados }); eu = id; return { user: { id } };
      },
      async sair() { eu = null; },
      async meuPerfil() { return clone(S.perfis.find((p) => p.id === eu)); },
      async config() { return clone(S.config); },
      async feriados() { return S.feriados.slice().sort(); },
      async empresa(id) { const e = S.empresas.find((x) => x.id === id); return Object.assign(clone(e), { locais: clone(S.locais.filter((l) => l.empresa_id === id)) }); },
      async pedidos() { return espera(S.pedidos.filter(visivel).sort((a, b) => b.num - a.num).map(montar)); },
      async salvarPedido(id, local, coleta, itens) {
        const u = per(); if (!u || u.papel !== "cliente") falha("Sem permissão");
        if (!R.ehUtil(coleta, S.feriados)) falha("A coleta só pode ser de segunda a sexta, fora de feriados");
        const total = confere(itens);
        const minimo = R.primeiraColeta(S.config, S.feriados);
        let p;
        if (!id) {
          if (coleta < minimo) falha("Prazo encerrado para essa data.");
          p = { id: nid(), num: S.pedidos.length + 1, empresa_id: u.empresa_id, local_id: local, criado_em: new Date().toISOString(), status: "Solicitado", alterado: false, coletado_em: null, devolvido_em: null, reprovados: 0 };
          S.pedidos.push(p);
        } else {
          p = S.pedidos.find((x) => x.id === id);
          if (!R.podeAlterar(p, S.config, S.feriados)) falha("Prazo de alteração encerrado");
          S.itens = S.itens.filter((i) => i.pedido_id !== id);
          p.alterado = p.status === "Confirmado";
        }
        Object.assign(p, { local_id: local, coleta_prevista: coleta, devolucao_prevista: R.maisUteis(coleta, S.config.dias_devolucao, S.feriados), pendente: p.status === "Solicitado" && total < S.config.min_pneus });
        grava(p.id, itens);
        avisar({ eventType: id ? "UPDATE" : "INSERT", new: clone(p) }); return p.id;
      },
      async cancelarPedido(id) {
        const p = S.pedidos.find((x) => x.id === id);
        if (!R.podeAlterar(p, S.config, S.feriados)) falha("Prazo de cancelamento encerrado");
        p.status = "Cancelado"; avisar({ eventType: "UPDATE", new: clone(p) });
      },
      async avancar(id, status, reprovados) {
        const p = S.pedidos.find((x) => x.id === id);
        if (R.STATUS.indexOf(status) !== R.STATUS.indexOf(p.status) + 1) falha("Mudança de status não permitida");
        if (status === "Coletado" && S.itens.some((i) => i.pedido_id === id && (!i.medida_exata || !i.banda_exata))) falha("Defina a medida exata e a banda de todos os pneus antes de marcar como Coletado");
        p.status = status; p.alterado = false;
        if (status === "Confirmado") p.pendente = false;
        if (status === "Coletado") p.coletado_em = R.agoraSP().data;
        if (status === "Devolvido") { p.devolvido_em = R.agoraSP().data; p.reprovados = +reprovados || 0; }
        avisar({ eventType: "UPDATE", new: clone(p) });
      },
      // Motorista registra a coleta (quantos pneus recolheu) ou a tentativa que não deu certo (qtd 0 + motivo)
      async coletar(id, qtd, ocorrencia, obs) {
        const u = per(); if (!u || !["motorista", "logistica", "gestor"].includes(u.papel)) falha("Sem permissão");
        const p = S.pedidos.find((x) => x.id === id); if (!p) falha("Pedido não encontrado");
        if (p.status !== "Confirmado") falha("Só dá para registrar coleta de pedido confirmado");
        qtd = +qtd || 0;
        if (qtd < 0 || qtd > 999) falha("Quantidade inválida");
        if (qtd === 0 && !ocorrencia) falha("Informe o motivo de não ter coletado");
        const tot = S.itens.filter((i) => i.pedido_id === id).reduce((s, i) => s + i.qtd, 0);
        if (qtd > 0 && qtd !== tot && !ocorrencia) falha("A quantidade é diferente do pedido: informe a ocorrência");
        p.ocorrencia = [ocorrencia, obs].filter(Boolean).join(" · ") || null;
        if (qtd > 0) {
          if (S.itens.some((i) => i.pedido_id === id && (!i.medida_exata || !i.banda_exata))) falha("Falta definir a banda exata deste pedido. Avise a logística.");
          p.qtd_coletada = qtd; p.status = "Coletado"; p.coletado_em = R.agoraSP().data; p.alterado = false;
        }
        avisar({ eventType: "UPDATE", new: clone(p) });
      },
      async catalogo() { return { medidas: clone(S.medidas), bandas: clone(S.bandas), mb: S.mb.map(([medida, banda]) => ({ medida, banda })) }; },
      async definirItens(id, itens) {
        const u = per(); const p = S.pedidos.find((x) => x.id === id); if (!p) falha("Pedido não encontrado");
        const e = S.empresas.find((x) => x.id === p.empresa_id);
        if (!(["logistica", "gestor"].includes(u.papel) || (u.papel === "vendedor" && e.vendedor_id === u.id))) falha("Sem permissão");
        if (!["Solicitado", "Confirmado", "Coletado"].includes(p.status)) falha("A banda só pode ser definida até o pedido ser coletado");
        if (!itens.length) falha("Informe ao menos um item");
        itens.forEach((i) => {
          if (!S.medidas.some((m) => m.ativo && m.codigo === i.medida_exata)) falha("Escolha a medida exata de todos os itens");
          if (!S.bandas.some((b) => b.ativo && b.codigo === i.banda_exata)) falha("Escolha a banda exata de todos os itens");
          if (!S.mb.some((x) => x[0] === i.medida_exata && x[1] === i.banda_exata)) falha(`A banda ${i.banda_exata} não existe na medida ${i.medida_exata}`);
          if (!(+i.qtd >= 1)) falha("Quantidade inválida");
        });
        S.itens = S.itens.filter((i) => i.pedido_id !== id);
        itens.forEach((i) => { const m = S.medidas.find((x) => x.codigo === i.medida_exata), b = S.bandas.find((x) => x.codigo === i.banda_exata);
          S.itens.push({ id: nid(), pedido_id: id, medida: m.cliente, banda: b.tipo, qtd: +i.qtd, medida_exata: m.codigo, banda_exata: b.codigo }); });
        avisar({ eventType: "UPDATE", new: clone(p) });
      },
      async salvarMedida(m, novo) {
        if (novo) { if (S.medidas.some((x) => x.codigo === m.codigo)) falha("Essa medida já está cadastrada"); S.medidas.push(clone(m)); }
        else Object.assign(S.medidas.find((x) => x.codigo === m.codigo), { cliente: m.cliente, ativo: m.ativo, ordem: m.ordem });
      },
      async salvarBanda(b, novo) {
        if (novo) { if (S.bandas.some((x) => x.codigo === b.codigo)) falha("Essa banda já está cadastrada"); S.bandas.push(clone(b)); }
        else Object.assign(S.bandas.find((x) => x.codigo === b.codigo), { tipo: b.tipo, descricao: b.descricao, ativo: b.ativo });
      },
      async ligacoes(add, del) {
        S.mb = S.mb.filter((x) => !del.some((d) => d[0] === x[0] && d[1] === x[1])); add.forEach((a) => { if (!S.mb.some((x) => x[0] === a[0] && x[1] === a[1])) S.mb.push(a); });
      },
      async cadastrosPendentes() { return clone(S.perfis.filter((p) => !p.ativo && p.papel === "cliente" && !p.empresa_id)); },
      async vendedores() { return clone(S.perfis.filter((p) => p.papel === "vendedor" && p.ativo)); },
      async usuarios() { return clone(S.perfis); },
      async definirUsuario(id, papel, ativo) {
        const eu0 = S.perfis.find((p) => p.id === eu); if (!eu0 || eu0.papel !== "adm") falha("Sem permissão");
        if (id === eu) falha("Você não pode mudar a sua própria conta");
        if (!["cliente", "vendedor", "logistica", "recebimento", "gestor", "motorista"].includes(papel)) falha("Cargo inválido");
        const r = S.perfis.find((p) => p.id === id); if (!r) falha("Usuário não encontrado");
        if (r.papel === "adm") falha("Conta de ADM só pode ser mudada pelo Supabase");
        if (r.papel === "cliente") {
          if (papel === "cliente") { if (!r.empresa_id && ativo) falha("Cliente novo é liberado em Cadastros (aprovar)"); }
          else if (r.empresa_id) falha("Cliente ligado a uma empresa não pode virar funcionário");
        } else if (papel === "cliente") falha("Funcionário não pode virar cliente");
        r.papel = papel; r.ativo = !!ativo; avisar({ eventType: "UPDATE", new: {} });
      },
      async aprovar(pid, v, emp) {
        const r = S.perfis.find((p) => p.id === pid); const c = r.cadastro || {};
        if (emp) { r.empresa_id = emp; r.ativo = true; if (v) S.empresas.find((e) => e.id === emp).vendedor_id = v; return; }
        const e = { id: nid(), nome: c.empresa, cnpj: c.cnpj, vendedor_id: v || null }; S.empresas.push(e);
        S.locais.push({ id: nid(), empresa_id: e.id, nome: c.local, endereco: c.endereco, bairro: c.bairro, cidade: c.cidade });
        r.empresa_id = e.id; r.ativo = true;
      },
      async pedidoPeloVendedor(local, coleta, itens) {
        const u = per(); if (!u || u.papel !== "vendedor") falha("Sem permissão");
        const l = S.locais.find((x) => x.id === local); const e = l && S.empresas.find((x) => x.id === l.empresa_id);
        if (!e || e.vendedor_id !== u.id) falha("Este cliente não é da sua carteira");
        if (!R.ehUtil(coleta, S.feriados)) falha("A coleta só pode ser de segunda a sexta, fora de feriados");
        if (coleta < R.primeiraColeta(S.config, S.feriados)) falha("Prazo encerrado para essa data.");
        const total = confere(itens);
        const p = { id: nid(), num: S.pedidos.length + 1, empresa_id: e.id, local_id: local, criado_em: new Date().toISOString(), status: "Solicitado", alterado: false,
          coletado_em: null, devolvido_em: null, reprovados: 0, coleta_prevista: coleta, devolucao_prevista: R.maisUteis(coleta, S.config.dias_devolucao, S.feriados),
          pendente: total < S.config.min_pneus, lancado_por: u.id };
        S.pedidos.push(p); grava(p.id, itens);
        avisar({ eventType: "INSERT", new: clone(p) }); return p.id;
      },
      async clientePeloVendedor(d) {
        const u = per(); if (!u || u.papel !== "vendedor") falha("Sem permissão");
        const e = { id: nid(), nome: d.nome, cnpj: d.cnpj || "", vendedor_id: u.id }; S.empresas.push(e);
        const l = { id: nid(), empresa_id: e.id, nome: d.local, endereco: d.endereco, bairro: d.bairro, cidade: d.cidade }; S.locais.push(l); return l.id;
      },
      async empresas() { const u = per(); return clone(S.empresas.filter((e) => u.papel !== "vendedor" || e.vendedor_id === u.id).map((e) => Object.assign({}, e, { locais: S.locais.filter((l) => l.empresa_id === e.id) }))).sort((a, b) => a.nome.localeCompare(b.nome)); },
      async definirVendedor(emp, v) { S.empresas.find((e) => e.id === emp).vendedor_id = v || null; },
      async salvarConfig(k, v) { S.config[k] = k === "ultimo_backup" ? v : +v; },
      async addFeriado(d) { if (!S.feriados.includes(d)) S.feriados.push(d); },
      async delFeriado(d) { S.feriados = S.feriados.filter((x) => x !== d); },
      async backup() { return { pedidos: clone(S.pedidos), itens: clone(S.itens), empresas: clone(S.empresas), locais: clone(S.locais), usuarios: clone(S.perfis), historico: [], feriados: S.feriados.map((d) => ({ data: d })), config: Object.entries(S.config).map(([chave, valor]) => ({ chave, valor })),
        medidas: clone(S.medidas), bandas: clone(S.bandas), medida_bandas: S.mb.map(([medida, banda]) => ({ medida, banda })) }; },
      async tarefas() {
        const u = per(); if (!u || !["logistica", "gestor", "recebimento", "motorista"].includes(u.papel)) return [];
        return espera(clone(S.tarefas).sort((a, b) => a.data.localeCompare(b.data) || a.num - b.num));
      },
      async salvarTarefa(id, t) {
        const u = per(); if (!u || !["logistica", "gestor"].includes(u.papel)) falha("Só a logística ou o gestor criam tarefa avulsa");
        if (!t.data || t.data < hoje) falha("Escolha a data da tarefa (hoje ou depois)");
        if (!R.ehUtil(t.data, S.feriados)) falha("A tarefa só pode ser em dia útil");
        const l = t.local_id ? S.locais.find((x) => x.id === t.local_id) : null; const e = l ? S.empresas.find((x) => x.id === l.empresa_id) : null;
        const d = { tipo: t.tipo || "Entregar", descricao: (t.descricao || "").trim(), empresa_id: e ? e.id : null, local_id: l ? l.id : null,
          cliente: e ? e.nome : (t.cliente || "").trim(), endereco: l ? l.endereco : (t.endereco || "").trim(), bairro: l ? l.bairro : (t.bairro || "").trim() || null,
          cidade: l ? l.cidade : (t.cidade || "").trim(), contato: (t.contato || "").trim() || null, data: t.data };
        if (d.descricao.length < 3) falha("Descreva a tarefa");
        if (d.cliente.length < 2 || d.endereco.length < 5 || d.cidade.length < 2) falha("Informe cliente, endereço e cidade");
        if (id) { const x = S.tarefas.find((y) => y.id === id); if (x.status !== "Pendente") falha("Tarefa encerrada não pode mais ser alterada"); Object.assign(x, d); }
        else { id = nid(); S.tarefas.push(Object.assign({ id, num: S.tarefas.length + 1, status: "Pendente", ocorrencia: null, criado_em: new Date().toISOString(), feita_em: null }, d)); }
        avisar({ table: "tarefas", eventType: "INSERT", new: {} }); return id;
      },
      async concluirTarefa(id, feita, oc) {
        const u = per(); if (!u || !["motorista", "logistica", "gestor"].includes(u.papel)) falha("Sem permissão");
        const x = S.tarefas.find((y) => y.id === id); if (x.status !== "Pendente") falha("Esta tarefa já foi encerrada");
        if (feita) Object.assign(x, { status: "Feita", feita_em: new Date().toISOString(), ocorrencia: oc || null });
        else { if (!oc) falha("Informe o motivo de não ter feito"); x.ocorrencia = oc; }
        avisar({ table: "tarefas", eventType: "UPDATE", new: {} });
      },
      async cancelarTarefa(id) {
        const u = per(); if (!u || !["logistica", "gestor"].includes(u.papel)) falha("Sem permissão");
        const x = S.tarefas.find((y) => y.id === id); if (x.status !== "Pendente") falha("Só dá para cancelar tarefa pendente"); x.status = "Cancelada";
        avisar({ table: "tarefas", eventType: "UPDATE", new: {} });
      },
      async receber(id, qtd, obs) {
        const u = per(); if (!u || !["recebimento", "logistica", "gestor"].includes(u.papel)) falha("Sem permissão");
        const p = S.pedidos.find((x) => x.id === id); if (p.status !== "Coletado") falha("Só dá para conferir pedido que já foi coletado e ainda não saiu para entrega");
        qtd = +qtd; if (!(qtd >= 0 && qtd <= 999)) falha("Quantidade inválida");
        const ref = p.qtd_coletada != null ? p.qtd_coletada : S.itens.filter((i) => i.pedido_id === id).reduce((s, i) => s + i.qtd, 0);
        if (qtd !== ref && !obs) falha(`A quantidade é diferente da coletada (${ref}): escreva o motivo na observação`);
        Object.assign(p, { qtd_recebida: qtd, recebido_em: new Date().toISOString(), obs_recebimento: obs || null });
        avisar({ table: "pedidos", eventType: "UPDATE", new: clone(p) });
      },
      ouvir(cb) { ouvintes.push(cb); },
      ouvirPerfis() {}
    };
  }

  // Sem a biblioteca do Supabase (sem internet na 1ª abertura), o app avisa em vez de mostrar dados falsos.
  window.API = C.DEMO ? criarDemo() : (window.supabase ? criarSupabase() : null);
  window.erroAmigavel = erroAmigavel;
})();
