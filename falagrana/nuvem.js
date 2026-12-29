/* FalaGrana — conta e nuvem.
   O app grava primeiro no aparelho (funciona sem internet) e depois troca só as mudanças com o banco. */
window.FGNuvem = function (A) {
  'use strict';
  const { $, esc, toast, dialogo } = A;
  const CFG = window.FG_CONFIG.nuvem, REST = '/rest/v1/falagrana_itens';
  const K_SESSAO = 'falagrana:sessao', K_NUVEM = 'falagrana:nuvem';
  const ler = (k) => { try { return JSON.parse(A.lerChave(k)); } catch (e) { return null; } };
  const apagarChave = (k) => { try { localStorage.removeItem(k); } catch (e) {} };
  const PRE = { cartao: 'cartoes', categoria: 'categorias', lancamento: 'lancamentos', venda: 'vendas' };
  const ORDEM = ['config', 'categoria', 'cartao', 'lancamento', 'venda']; // o que é citado sobe antes de quem cita
  const grupo = (k) => k.slice(0, k.indexOf(':'));

  let sessao = ler(K_SESSAO);
  // nv: de quem são os dados deste aparelho, até onde já baixou e a marca de cada item na última troca
  let nv = ler(K_NUVEM);
  let estado = '', erroMsg = '', timer = 0, rodando = false, denovo = false, modo = 'entrar', chaveLink = '';

  // ---------- servidor ----------
  async function http(caminho, { metodo = 'POST', corpo, token, extra } = {}) {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
    let r, t;
    try {
      r = await fetch(CFG.url + caminho, { method: metodo, signal: ctl.signal, headers: Object.assign({ apikey: CFG.chave, 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}, extra), body: corpo ? JSON.stringify(corpo) : undefined });
      t = await r.text();
    } catch (e) { throw Object.assign(new Error('rede'), { rede: true }); } finally { clearTimeout(to); }
    let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
    if (!r.ok) throw Object.assign(new Error((j && (j.msg || j.message || j.error_description || j.error)) || 'erro ' + r.status), { status: r.status, codigo: (j && (j.error_code || j.code)) || '' });
    return j;
  }
  function guardarSessao(j) {
    sessao = { access_token: j.access_token, refresh_token: j.refresh_token, vence: Date.now() + (j.expires_in || 3600) * 1000, id: j.user.id, email: j.user.email };
    A.guardar(K_SESSAO, JSON.stringify(sessao));
  }
  async function token() {
    const salva = ler(K_SESSAO); // outra janela do app pode ter renovado
    if (salva && sessao && salva.id === sessao.id) sessao = salva;
    if (sessao.vence - Date.now() > 60000) return sessao.access_token;
    try { guardarSessao(await http('/auth/v1/token?grant_type=refresh_token', { corpo: { refresh_token: sessao.refresh_token } })); } catch (e) {
      if (e.rede || e.status >= 500 || e.status === 429) throw e;
      throw Object.assign(new Error('sessao'), { sessao: true });
    }
    return sessao.access_token;
  }

  // ---------- comparação ----------
  // texto com as chaves em ordem: o banco devolve os campos fora de ordem
  const canon = (v) => Array.isArray(v) ? '[' + v.map((x) => canon(x === undefined ? null : x)).join(',') + ']'
    : v && typeof v === 'object' ? '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}'
      : JSON.stringify(v);
  function marca(v) { // cyrb53
    const s = canon(v); let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  function itens() {
    const d = A.conferir(A.db()), m = new Map();
    m.set('config:geral', { nome: d.nome, comissao: d.comissao });
    Object.keys(PRE).forEach((p) => d[PRE[p]].forEach((x) => { if (x.id !== 'outros-t') m.set(p + ':' + x.id, x); }));
    return m;
  }
  function pendentes(loc) {
    const p = [];
    loc.forEach((v, k) => { const h = marca(v); if (nv.base[k] !== h) p.push({ k, v, h }); });
    Object.keys(nv.base).forEach((k) => { if (!loc.has(k)) p.push({ k, apagado: true }); });
    return p.sort((a, b) => ORDEM.indexOf(grupo(a.k)) - ORDEM.indexOf(grupo(b.k)));
  }
  const gravarNv = () => A.guardar(K_NUVEM, JSON.stringify(nv));

  // ---------- troca ----------
  async function baixar() {
    // volta 2 minutos para não perder o que estava sendo gravado na última leitura
    const desde = nv.cursor ? new Date(new Date(nv.cursor).getTime() - 120000).toISOString() : '';
    const linhas = []; let ultima = '';
    for (;;) {
      const q = new URLSearchParams({ select: 'chave,dados,apagado,atualizado', order: 'chave.asc', limit: '1000' });
      if (desde) q.set('atualizado', 'gte.' + desde);
      if (ultima) q.set('chave', 'gt.' + ultima);
      const l = await http(REST + '?' + q, { metodo: 'GET', token: await token() });
      if (!l.length) return linhas;
      linhas.push(...l); ultima = l[l.length - 1].chave;
    }
  }
  function aplicar(linhas) {
    const primeira = !nv.cursor, loc = itens(), d = JSON.parse(JSON.stringify(A.db())), mudou = [];
    let maior = nv.cursor || '';
    linhas.forEach((r) => {
      if (!maior || new Date(r.atualizado) > new Date(maior)) maior = r.atualizado;
      const k = r.chave, g = grupo(k), aqui = loc.get(k), hR = r.apagado ? undefined : marca(r.dados), hL = aqui && marca(aqui), base = nv.base[k];
      if (g !== 'config' && !PRE[g]) return;
      if (hR === hL) { if (hR) nv.base[k] = hR; else delete nv.base[k]; return; }
      if (hR === base && !(primeira && r.apagado)) return; // não mudou lá: vale o que está aqui
      if (hL !== base || primeira) { // mudou aqui também
        const novoAqui = aqui && aqui.atualizadoEm > ((r.dados || {}).atualizadoEm || 0);
        const ficaAqui = primeira ? novoAqui && !r.apagado : aqui && (r.apagado || !(((r.dados || {}).atualizadoEm || 0) > (aqui.atualizadoEm || 0)));
        if (ficaAqui) return;
      }
      mudou.push([k, hR]);
      if (g === 'config') { if (hR) { d.nome = r.dados.nome; d.comissao = r.dados.comissao; } return; }
      const lista = d[PRE[g]], id = k.slice(g.length + 1), i = lista.findIndex((x) => x.id === id);
      if (r.apagado) { if (i >= 0) lista.splice(i, 1); } else if (i >= 0) lista[i] = r.dados; else lista.push(r.dados);
    });
    // aparelho novo: categoria de fábrica que a pessoa já tinha apagado na conta não volta
    if (primeira && linhas.some((r) => grupo(r.chave) === 'categoria')) {
      const naConta = new Set(linhas.map((r) => r.chave)), usadas = new Set(d.lancamentos.map((l) => l.categoria));
      const antes = d.categorias.length;
      d.categorias = d.categorias.filter((c) => /^outros-/.test(c.id) || naConta.has('categoria:' + c.id) || usadas.has(c.id) || !window.CATEGORIAS_PADRAO.some((p) => p.id === c.id));
      if (d.categorias.length !== antes) mudou.push(['', undefined]);
    }
    if (mudou.length) {
      d.categorias.sort((a, b) => /^outros-/.test(a.id) - /^outros-/.test(b.id)); // "Outros" sempre no fim
      A.trocar(A.conferir(d));
      const novo = itens();
      mudou.forEach(([k, hR]) => { if (!k) return; if (novo.has(k)) nv.base[k] = marca(novo.get(k)); else if (!hR) delete nv.base[k]; });
    }
    nv.cursor = maior || new Date(0).toISOString();
    gravarNv();
    return mudou.length;
  }
  async function enviar() {
    const p = pendentes(itens());
    for (let i = 0; i < p.length; i += 400) {
      const lote = p.slice(i, i + 400);
      await http(REST + '?on_conflict=user_id,chave', { token: await token(), extra: { Prefer: 'resolution=merge-duplicates,return=minimal' }, corpo: lote.map((x) => ({ chave: x.k, dados: x.apagado ? {} : x.v, apagado: !!x.apagado })) });
      if (!nv) return; // saiu da conta no meio
      lote.forEach((x) => { if (x.apagado) delete nv.base[x.k]; else nv.base[x.k] = x.h; });
      gravarNv();
    }
  }
  async function sincronizar() {
    if (!sessao || !nv || nv.id !== sessao.id) return false;
    if (rodando) { denovo = true; return false; }
    rodando = true; clearTimeout(timer);
    pintar('sinc');
    let ok = false;
    try {
      const linhas = await baixar();
      // com ficha, pergunta ou "Desfazer" na tela, espera: não troca os dados debaixo do dedo
      for (let i = 0; A.ocupado() && i < 120; i++) await new Promise((r) => setTimeout(r, 500));
      if (!nv) return false;
      if (A.ocupado()) denovo = true; else { aplicar(linhas); await enviar(); if (nv) { nv.em = Date.now(); gravarNv(); } ok = true; }
      pintar(ok ? 'ok' : 'espera');
    } catch (e) {
      if (e.sessao) pintar('sessao'); else { erroMsg = e.rede ? '' : e.message; pintar(e.rede ? 'offline' : 'erro'); }
    } finally {
      rodando = false;
      if (denovo) { denovo = false; agendar(1500); }
    }
    return ok;
  }
  function agendar(ms) { if (!sessao || !nv) return; clearTimeout(timer); timer = setTimeout(sincronizar, ms); }

  // ---------- telas ----------
  function pintar(e) {
    if (e) estado = e;
    if (!sessao) estado = '';
    const hora = nv && nv.em ? new Date(nv.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    const T = {
      '': ['', 'Entrar ou criar conta', 'Para abrir em outro celular ou no computador'],
      sinc: ['ok', sessao && sessao.email, 'Sincronizando…'],
      espera: ['ok', sessao && sessao.email, 'Sincroniza quando você fechar a tela aberta'],
      ok: ['ok', sessao && sessao.email, 'Tudo salvo na nuvem' + (hora ? ' · ' + hora : '')],
      offline: ['alerta', sessao && sessao.email, 'Sem conexão. Está salvo aqui e sobe quando a internet voltar'],
      erro: ['alerta', sessao && sessao.email, 'Não consegui sincronizar. ' + erroMsg],
      sessao: ['alerta', sessao && sessao.email, 'Sua entrada venceu. Toque para entrar de novo'],
    }[estado];
    $('#btn-nuvem').className = 'icon-btn nuvem ' + T[0];
    $('#btn-nuvem').setAttribute('aria-label', 'Conta e nuvem: ' + T[2]);
    $('#aj-conta-t1').textContent = T[1]; $('#aj-conta-t2').textContent = T[2];
    $('#rodape-dados').textContent = sessao ? 'Seus lançamentos ficam neste aparelho e na sua conta.' : 'Sem conta, seus lançamentos ficam só neste aparelho.';
    $('#nv-status').textContent = T[2];
    $('#nv-status').classList.toggle('erro', T[0] === 'alerta');
  }
  const MODOS = {
    entrar: ['Entrar na sua conta', 'Seus lançamentos aparecem em qualquer celular ou computador em que você entrar.', 'Entrar'],
    criar: ['Criar conta', 'Grátis. Com ela, seus lançamentos ficam guardados na nuvem e abrem em qualquer aparelho.', 'Criar conta'],
    esqueci: ['Trocar a senha', 'Mandamos um link para o seu e-mail.', 'Enviar link'],
    nova: ['Crie a nova senha', 'Use pelo menos 8 caracteres.', 'Salvar senha'],
    conta: ['Sua conta', '', ''],
  };
  function aviso(t, bom) { $('#nv-aviso').textContent = t || ''; $('#nv-aviso').className = 'nota' + (t ? '' : ' hidden') + (bom ? ' boa' : ' erro'); }
  function pintarFicha(m) {
    modo = m; aviso('');
    const c = MODOS[m], tem = (...l) => l.includes(m);
    $('#nv-titulo').textContent = c[0]; $('#nv-texto').textContent = c[1]; $('#nv-ok').textContent = c[2];
    $('#nv-form').classList.toggle('hidden', m === 'conta'); $('#nv-conta').classList.toggle('hidden', m !== 'conta');
    $('#nv-sair').classList.toggle('hidden', !sessao || m === 'nova');
    $('#nv-c-email').classList.toggle('hidden', m === 'nova'); $('#nv-c-senha').classList.toggle('hidden', m === 'esqueci');
    $('#nv-senha').autocomplete = m === 'entrar' ? 'current-password' : 'new-password';
    $('#nv-ir-criar').classList.toggle('hidden', !tem('entrar')); $('#nv-ir-entrar').classList.toggle('hidden', !tem('criar', 'esqueci')); $('#nv-ir-esqueci').classList.toggle('hidden', !tem('entrar'));
    if (m === 'conta') $('#nv-email-v').textContent = sessao.email;
  }
  function abrir(m) {
    pintarFicha(m || (sessao && estado !== 'sessao' ? 'conta' : 'entrar'));
    if (sessao && !$('#nv-email').value) $('#nv-email').value = sessao.email;
    if ($('#sheet-conta').classList.contains('on')) return;
    A.abrirCamada(() => { $('#sheet-conta').classList.remove('on'); $('#scrim').classList.remove('on'); $('#nv-senha').value = ''; document.activeElement && document.activeElement.blur(); });
    $('#scrim').classList.add('on'); $('#sheet-conta').classList.add('on');
  }
  const fechar = () => { if ($('#sheet-conta').classList.contains('on')) A.fecharCamada(); };
  function traduzir(e) {
    if (e.rede) return 'Sem internet agora. Tente de novo quando a conexão voltar.';
    const m = e.codigo + ' ' + e.message;
    if (/invalid_credentials|Invalid login/i.test(m)) return 'E-mail ou senha não conferem.';
    if (/email_not_confirmed|not confirmed/i.test(m)) return 'Falta confirmar o e-mail. Toque no link que mandamos e depois entre aqui.';
    if (/already|user_exists/i.test(m)) return 'Este e-mail já tem cadastro. Entre com a senha dele ou toque em "Esqueci a senha".';
    if (/weak_password|at least/i.test(m)) return 'Senha fraca. Use pelo menos 8 caracteres, com letras e números.';
    if (/same_password/i.test(m)) return 'A nova senha precisa ser diferente da atual.';
    if (/rate_limit|429|security purposes/i.test(m) || e.status === 429) return 'Muitos pedidos seguidos. Espere alguns minutos e tente de novo.';
    if (/email_address|validate email/i.test(m)) return 'Confira o e-mail digitado.';
    return 'Não deu certo agora. Tente de novo em alguns minutos.';
  }
  async function aoEntrar(j) {
    if (nv && nv.id !== j.user.id) return aviso(`Este aparelho está com os dados de ${nv.email}. Entre com essa conta ou toque em "Sair" dela antes.`);
    guardarSessao(j);
    if (!nv) nv = { id: sessao.id, email: sessao.email, cursor: '', base: {}, em: 0 };
    gravarNv();
    A.aoEntrar(); fechar(); pintar('sinc');
    toast('<b>Você entrou</b>Buscando seus dados…', [], 2500);
    const ok = await sincronizar();
    if (ok) toast('<b>Tudo sincronizado</b>Entre com o mesmo e-mail nos outros aparelhos.', [], 5000);
    else if (estado !== 'espera') toast('<b>Ainda não sincronizei</b>Seus dados estão salvos aqui e vou tentar de novo.', [], 5000, true);
  }
  const volta = () => '?redirect_to=' + encodeURIComponent(location.origin + location.pathname);
  $('#nv-form').onsubmit = async (e) => {
    e.preventDefault();
    const email = $('#nv-email').value.trim().toLowerCase(), senha = $('#nv-senha').value;
    if (modo !== 'nova' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('#nv-email').focus(); return aviso('Digite um e-mail válido.'); }
    if (modo !== 'esqueci' && senha.length < (modo === 'entrar' ? 1 : 8)) { $('#nv-senha').focus(); return aviso(modo === 'entrar' ? 'Digite a senha.' : 'A senha precisa ter pelo menos 8 caracteres.'); }
    const b = $('#nv-ok'), m = modo; b.disabled = true; b.textContent = 'Aguarde…'; aviso('');
    try {
      if (m === 'entrar') await aoEntrar(await http('/auth/v1/token?grant_type=password', { corpo: { email, password: senha } }));
      else if (m === 'criar') {
        const j = await http('/auth/v1/signup' + volta(), { corpo: { email, password: senha, data: { app: 'falagrana', nome: A.db().nome } } });
        const u = j.user || j;
        if (j.access_token) await aoEntrar(j);
        else if (Array.isArray(u.identities) && !u.identities.length) { pintarFicha('entrar'); aviso('Este e-mail já tem cadastro. Entre com a senha dele ou toque em "Esqueci a senha".'); }
        else { pintarFicha('entrar'); aviso('Conta criada. Abra o e-mail que mandamos, toque no link para confirmar e depois entre aqui.', true); }
      } else if (m === 'esqueci') {
        await http('/auth/v1/recover' + volta(), { corpo: { email } });
        aviso('Se o e-mail tiver conta, o link chega em alguns minutos. Veja também o spam.', true);
      } else {
        await http('/auth/v1/user', { metodo: 'PUT', token: chaveLink, corpo: { password: senha } });
        chaveLink = ''; $('#nv-senha').value = ''; pintarFicha('entrar'); aviso('Senha trocada. Agora entre com ela.', true);
      }
    } catch (x) { aviso(traduzir(x)); } finally { b.disabled = false; b.textContent = MODOS[modo][2]; }
  };
  $('#nv-ir-criar').onclick = () => pintarFicha('criar');
  $('#nv-ir-entrar').onclick = () => pintarFicha('entrar');
  $('#nv-ir-esqueci').onclick = () => pintarFicha('esqueci');
  $('#nv-ver').onclick = () => { const i = $('#nv-senha'), v = i.type === 'password'; i.type = v ? 'text' : 'password'; $('#nv-ver').textContent = v ? 'Ocultar' : 'Mostrar'; };
  $('#nv-sinc').onclick = async () => { fechar(); await new Promise((r) => setTimeout(r, 300)); if (await sincronizar()) toast('<b>Tudo salvo na nuvem</b>', [], 2500); else if (estado !== 'sinc') toast('<b>Não sincronizou agora</b>' + esc($('#nv-status').textContent), [], 4000, true); };
  $('#nv-sair').onclick = async () => {
    fechar(); await new Promise((r) => setTimeout(r, 300));
    if (!rodando) await sincronizar();
    const falta = pendentes(itens()).length;
    if (!await dialogo({ t: 'Sair da conta?', p: falta ? `Atenção: ${falta} ${falta > 1 ? 'mudanças ainda não subiram' : 'mudança ainda não subiu'} para a nuvem. Se sair agora, elas se perdem.` : 'Os lançamentos saem deste aparelho e continuam na sua conta. Para ver de novo, é só entrar.', sim: falta ? 'Sair e perder' : 'Sair', perigo: !!falta })) return;
    const t = sessao.access_token;
    clearTimeout(timer); sessao = nv = null; apagarChave(K_SESSAO); apagarChave(K_NUVEM);
    http('/auth/v1/logout?scope=local', { token: t }).catch(() => {});
    A.esvaziar(); pintar(''); toast('<b>Você saiu da conta</b>', [], 3000);
  };
  $('#btn-nuvem').onclick = $('#aj-conta').onclick = () => abrir();
  $('#bv-entrar').onclick = () => abrir('entrar');

  // ---------- início ----------
  // dados do aparelho perdidos ou recuperados de cópia: junta com a nuvem, sem apagar nada lá
  if (nv && A.semDados) { nv.base = {}; nv.cursor = ''; gravarNv(); }
  if (nv && !sessao) { sessao = { id: nv.id, email: nv.email, vence: 0, refresh_token: '' }; }
  // link do e-mail: nunca entra sozinho, para um link de outra pessoa não puxar os dados deste aparelho para a conta dela
  function voltarDoEmail() {
    const h = new URLSearchParams(location.hash.slice(1));
    if (!h.get('access_token') && !h.get('error_description')) return;
    history.replaceState(history.state, '', location.pathname + location.search);
    if (h.get('type') === 'recovery' && h.get('access_token')) { chaveLink = h.get('access_token'); return abrir('nova'); }
    abrir('entrar');
    if (h.get('access_token')) aviso('E-mail confirmado. Agora é só entrar.', true); else aviso('O link venceu ou já foi usado. Se já confirmou o e-mail, é só entrar.');
  }
  pintar(sessao ? 'sinc' : '');
  voltarDoEmail();
  sincronizar();
  window.addEventListener('online', () => agendar(500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden || (nv && timer)) agendar(document.hidden ? 0 : 300); });
  setInterval(() => { if (!document.hidden) agendar(0); }, 60000);
  return { token, mudou: () => agendar(1500), abrir, logado: () => !!sessao, recarregar: () => { sessao = ler(K_SESSAO); nv = ler(K_NUVEM); pintar(sessao ? 'ok' : ''); } };
};
