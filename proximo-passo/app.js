/* Próximo Passo · navegação, entrada, avisos e atualização */
'use strict';
const PUB = ['convite', 'senha'], PEDE_ID = ['m-ficha', 'm-caminho', 'm-convite', 'm-agendar', 'm-encontro', 'm-preparar'];
const go = r => { if (location.hash.slice(1) === r) render(); else location.hash = r; };
let ultR = null;
function rota() {
  let [s, ...a] = decodeURIComponent(location.hash.slice(1)).split('/');
  if (PUB.includes(s)) return [s, a];
  if (!U) return ['entrar', []];
  if (U.papel === 'sem') return ['sem', []];
  if (U.papel === 'mentor' && !(st.ver && s.startsWith('e-'))) {
    if (st.ver) { st.ver = null; F = null; }
    if (!S[s] || !s.startsWith('m-')) return ['m-hoje', []];
    if (s === 'm-avaliar') { const at = pega('atividades', a[0]); if (at) M = st.mid = at.mentorado_id; }
    else if (mt(a[0])) M = st.mid = a[0];
    else if (PEDE_ID.includes(s)) return ['m-mentorados', []];
    if (s === 'm-ficha' && !cam(a[0]) && (a[1] || abaFicha(mt(a[0]))) === 'cam') return ['m-caminho', [a[0]]]; // sem caminho enviado, a aba é a própria montagem
    return [s, a];
  }
  M = st.ver || U.eu.id; const m = mt();
  if (!s.startsWith('e-') || !S[s]) s = 'e-painel';
  if (!st.ver) {
    if (!m.apelido) return ['e-nome', []];
    if (!m.boas_em && !['e-boas', 'e-como'].includes(s)) return ['e-boas', []];
    if (s === 'e-nome') s = 'e-painel';
  }
  return [s, a];
}
S.sem = () => `<div class="ob">${TOPO()}<div class="ob-in" style="margin-top:12vh"><h1 style="font-size:42px">Esta conta não tem acesso à mentoria.</h1><p class="lead">Se você recebeu um convite, abra o link que chegou no seu WhatsApp. Se sua mentoria foi encerrada, fale com o seu mentor.</p><button class="btn gold" data-act="sair" style="justify-self:start">Entrar com outra conta</button></div></div>`;
function render(fica) {
  const [s, a] = rota(), y = scrollY, chave = s + '/' + a.join('/'), nova = chave !== ultR; if (REC && nova) REC.para();
  if (nova && s === 'm-enviar' && a.some(Boolean)) st.env = null;
  if (nova) { st.camP = false; calaLV(); } if (nova && s !== SCR && s !== 'm-caminho') st.mod = null; if (nova && F && !st.ver) sincF().catch(() => {});
  if (nova && AU) { AU.a.pause(); AU = null; }
  SCR = s; ultR = chave; const aberto = $$('details[open]').length && !nova ? $$('details').map(d => d.open) : null;
  $('#root').innerHTML = S[s](...a); document.body.classList.toggle('ver', !!st.ver); faixa(); restaura(); abre(); if (s === 'm-caminho') modoCam(st.camP); drawRoutes(); const ab = $('.tabs .on'); if (ab) ab.parentNode.scrollLeft = ab.offsetLeft - ab.parentNode.offsetLeft - 32;
  if (aberto) $$('details').forEach((d, i) => { if (aberto[i]) d.open = true; });
  if (fica) scrollTo(0, y); else if (nova && !st.troca) scrollTo(0, 0); st.troca = false;
  if (nova) { document.title = 'Próximo Passo · Mentoria e Performance'; const h = $('main h1, main h2, .ob h1'); if (h && st.andou) { h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); } st.andou = true; }
  if (nova && s === 'm-caminho') abreRasc(a[0]);
  if (s === 'e-conversa' || (s === 'm-conversas' && mt(a[0]))) { if (nova) fundo(); lidas(); }
}
const fundo = () => scrollTo(0, document.documentElement.scrollHeight);
function lidas() {
  if (st.ver || document.hidden) return; const de = U.papel === 'mentor' ? 'mentorado' : 'mentor', l = T('mensagens').filter(x => x.de === de && !x.lida_em); if (!l.length) return;
  l.forEach(x => x.lida_em = new Date().toISOString()); sb.rpc('pp_marcar_lidas', { p_mentorado: M }).then(() => {}, () => {});
}
function faixa() {
  $('#faixa').innerHTML = st.ver ? `<div class="faixa">Você está vendo como ${esc(nomeDe(mt(st.ver)) || 'o mentorado')}<button data-act="sai-ver">Voltar para a ficha</button></div>` : st.offline && U ? '<div class="faixa off">Sem internet. Você está vendo os últimos dados salvos.<button data-act="tenta">Tentar de novo</button></div>' : '';
}
const abre = () => $$('[data-abre]').forEach(c => $('#' + c.dataset.abre)?.classList.toggle('hide', !c.checked));
function renderLayer() {
  const l = $('#layer'), sh = (t, b) => `<div class="sheet" data-act="fechar"><div class="in" role="dialog" aria-modal="true" aria-label="${t}" data-stop><div class="rowx" style="margin-bottom:12px"><h2 style="font-size:28px">${t}</h2><button class="ib cl sp" data-act="fechar" aria-label="Fechar">${I('x')}</button></div>${b}</div></div>`;
  if (st.avisos) l.innerHTML = sh('Avisos', `<div class="card" style="padding:6px 20px">${D.avisos.slice(-40).reverse().map(a => `<button class="row" data-act="ir-aviso" data-r="${esc(a.rota)}"><div><b>${esc(a.titulo)}</b><small>${esc(a.texto)}</small></div><span class="end">${a.lido_em ? '' : '<span class="pill new">novo</span> '}${quando(a.criado_em)}</span></button>`).join('') || '<p class="mut" style="padding:14px 0">Nenhum aviso por aqui.</p>'}</div>`);
  else if (st.prev) l.innerHTML = st.prev.t ? sh(st.prev.t, st.prev.h) : sh('Prévia', st.prev);
  else if (st.ag) { const e = pega('encontros', st.ag), f = +dt(e.quando) + e.duracao * 6e4; l.innerHTML = sh('Pôr na agenda', `<div class="stack"><a class="btn dark full" target="_blank" rel="noopener noreferrer" data-act="fechar-link" href="https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Mentoria: encontro ' + e.numero)}&dates=${utc(e.quando)}/${utc(f)}&details=${encodeURIComponent(e.titulo + (e.link ? '\n' + e.link : ''))}">Google Agenda</a>${btnA('ics', 'Agenda do iPhone ou Outlook', 'soft full')}</div>`); }
  else l.innerHTML = '';
  if (AU && !AU.el.isConnected) { AU.a.pause(); AU = null; }
  document.body.style.overflow = l.innerHTML ? 'hidden' : ''; if (l.innerHTML) { drawRoutes(); $('.ib.cl', l)?.focus(); }
}
/* ---------- quem entrou ---------- */
async function entra(sess) {
  const u = sess.user, antes = le('foto:' + u.id);
  try {
    // Conta já conhecida neste aparelho: lê tudo de uma vez e só confere o papel depois.
    let certo = false; if (U?.id === u.id && U.papel !== 'sem') { await carrega(); certo = U.papel === 'mentor' ? D.mentores.some(m => m.id === u.id) : D.mentorados[0]?.user_id === u.id; }
    if (!certo) {
      const a = ok(await sb.from('pp_mentores').select('*').eq('id', u.id).maybeSingle());
      if (a) U = { id: u.id, email: u.email, papel: 'mentor', mentor: a };
      else { const m = ok(await sb.from('pp_mentorados').select('*').eq('user_id', u.id).maybeSingle()); U = { id: u.id, email: u.email, papel: m ? 'mentorado' : 'sem', eu: m }; }
      if (U.papel === 'sem') { D = {}; guarda('foto:' + u.id); return; }
      await carrega();
    }
    guarda('uid', u.id); guarda('email', u.email);
    if (U.papel === 'mentorado') audiosPendentes();
  } catch (e) { if (!antes || !semRede(e)) throw e; const a = le('foto:' + u.id) || antes; U = a.U; D = a.D; U.fotoUrl = U.videoUrl = null; st.offline = true; }
  if (TEMPUSH && Notification.permission === 'granted') navigator.serviceWorker.ready.then(r => r.pushManager.getSubscription()).then(s => { if (!!s !== !!st.push) { st.push = !!s; quieto() || render(true); } }).catch(() => {});
}
async function senhaEntra(email, senha) {
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha });
  if (error) throw semRede(error) ? error : new Aviso(error.status === 429 ? 'Muitas tentativas. Espere alguns minutos.' : 'E-mail ou senha não conferem.');
  return data.session;
}
async function limpaAparelho() {
  try { if (st.push) { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) { await sb.rpc('pp_push_apagar', { p_endpoint: s.endpoint }); await s.unsubscribe(); } } } catch (_) {}
  clearTimeout(tf); F = null; const id = U?.id; await sb.auth.signOut({ scope: 'local' }).catch(() => {});
  Object.keys(localStorage).filter(k => /^pp-(foto:|rasc:|form:|ed:|uid|auth)/.test(k)).forEach(k => localStorage.removeItem(k));
  await idb('readwrite', s => s.clear()).catch(() => {}); await window.caches?.delete('pp-recebido').catch(() => {}); Object.assign(st, { ver: null, mid: null, links: {}, env: null, ed: null, pp: null, push: false, offline: false, txt: {} }); U = null; D = {};
}
/* ---------- formulários ---------- */
const comErro = async (f, fn) => { try { await fn(); } catch (e) { const p = $('.erro', f); if (p) p.textContent = msgErro(e); else throw e; } };
const SUB = {
  entrar: (f, v) => comErro(f, async () => { await entra(await senhaEntra(v.email, $('[name=senha]', f).value)); location.hash = ''; render(); recebido().catch(() => {}); }),
  criar: (f, v) => comErro(f, async () => { const s = $('[name=senha]', f).value, em = v.email.trim().toLowerCase(), r = await servico('criar', { token: st.conv.tk, senha: s, email: em }); if (r.existe) { st.conv.existe = true; st.conv.email = em; render(); return; } await chega(em, s); }),
  'nova-senha': (f, v) => comErro(f, async () => { const s = $('[name=senha]', f).value, em = v.email.trim().toLowerCase(); await servico('senha', { token: st.conv.tk, senha: s, email: em }); await chega(em, s); }),
  vincular: f => comErro(f, async () => { if (U) await limpaAparelho(); const s = await senhaEntra(st.conv.email, $('[name=senha]', f).value); ok(await sb.rpc('pp_aceitar_convite', { p_token: st.conv.tk })); empurra(); await entra(s); st.conv = null; location.hash = ''; render(); }),
  nome: async (f, v) => { await rpc('salvar_perfil', { p_apelido: v.apelido }); await carrega('mentorados'); go(E().boas_em ? 'e-painel' : 'e-boas'); },
  'meu-nome': async (f, v) => { await rpc('salvar_perfil', { p_apelido: v.apelido }); await carrega('mentorados'); render(true); toast('Salvo'); },
  'troca-senha': async f => { bloqueia(); const { error } = await sb.auth.updateUser({ password: $('[name=senha]', f).value }); if (error) throw semRede(error) ? error : new Aviso(error.code === 'same_password' ? 'Esta já é a sua senha atual.' : error.code === 'weak_password' ? 'Escolha uma senha mais forte, com letras e números.' : 'Não consegui trocar. Saia, entre de novo e tente outra vez.'); f.reset(); toast('Senha trocada'); },
  msg: async () => { const i = $('#msg-in'), t = i.value.trim(); if (!t) return; await rpc('enviar_mensagem', { p_mentorado: M, p_texto: t }, 1); i.value = ''; if (st.txt) st.txt[M] = ''; await novaMsg(); i.focus(); },
  convidar: (f, v) => comErro(f, async () => { const id = f.dataset.id; if (v.email.toLowerCase() !== (mt(id).email || '')) await rpc('definir_email', { p_mentorado: id, p_email: v.email }); st.links[id] = { tipo: 'convite', tk: await rpc('criar_convite', { p_mentorado: id, p_tipo: 'convite' }) }; await carrega('mentorados', 'convites'); render(); scrollTo(0, 0); }),
  mentorado: async (f, v) => {
    const id = f.dataset.id, d = { nome: v.nome, telefone: v.telefone || null, inicio: v.inicio, objetivo: v.objetivo, agenda: v.agenda }; let m;
    const em = (v.email || '').toLowerCase(), troca = id && !mt(id).user_id && em !== (mt(id).email || ''); if (troca) { await rpc('definir_email', { p_mentorado: id, p_email: em }); delete st.links[id]; }
    if (id) m = um(await tab('mentorados').update({ ...d, foco_de: v.foco_de, foco_para: v.foco_para }).eq('id', id).select('id'));
    else { const r = await tab('mentorados').insert({ ...d, email: em || null, mentor_id: U.id }).select('id'); if (r.error?.code === '23505') throw new Aviso('Já existe um mentorado com este e-mail.'); m = um(r); }
    const n = id && T('notas_privadas', id).find(x => !x.encontro_id); if (n) um(await tab('notas_privadas').update({ texto: v.obs, atualizado_em: new Date().toISOString() }).eq('id', n.id).select('id')); else if (v.obs) ok(await tab('notas_privadas').insert({ mentorado_id: m.id, texto: v.obs }));
    limpaForm(f.dataset.rasc); await carrega('mentorados', 'notas_privadas', 'convites'); go('m-ficha/' + m.id); toast(id ? 'Salvo' : 'Cadastro salvo'); },
  comenta: async (f, v) => { await rpc('comentar_relato', { p_id: f.dataset.id, p_texto: v.texto }, 1); limpaForm(f.dataset.rasc); await carrega('relatos'); render(true); toast('Comentário enviado'); },
  caminho: async f => { const id = f.dataset.id, { v, c } = leCaminho(f), cp = [...new Set(linhas(v.comp))]; if (c.B.data && c.C.data && c.C.data <= c.B.data) throw new Aviso('O prazo de C precisa ser depois do prazo de B.');
    clearTimeout(espR); const rs = await sincRasc(id); if (rs === 'briga') return escolheRasc(id); if (rs === 'trocou') throw new Aviso('Entrou na tela o rascunho guardado em outro aparelho. Confira antes de enviar.');
    if (!await confirma(cam(id) ? `Enviar a versão ${cam(id).versao + 1}?` : 'Enviar o caminho?', `${nomeDe(mt(id))} recebe um aviso e pode aceitar ou pedir para conversar.`, 'Enviar', { bad: false })) return;
    const ve = await rpc('enviar_caminho', { p_mentorado: id, p_conteudo: c, p_competencias: cp }, 1), old = mt(id).marcos || [], mk = ['B', 'C'].flatMap(m => c[m].itens.map(t => ({ m, t, ok: old.find(x => x.m === m && x.t === t)?.ok || null })));
    um(await tab('mentorados').update({ marcos: mk, foco_de: v.foco_de, foco_para: v.foco_para }).eq('id', id).select('id')); limpaForm(f.dataset.rasc); limpaForm('cams-' + id); st.mod = null; await carrega('mentorados', 'caminhos', 'competencias', 'historico', 'rascunhos'); go(`m-ficha/${id}/cam`); toast(`Versão ${ve} enviada`); },
  modelo: async (f, v, b) => { leEd(); const e = st.ed, c = { ...e.c }; if (c.perg) c.perg = c.perg.map(x => x.trim()).filter(Boolean); if (['Desafio', 'Autoavaliação', 'Roteiro de encontro'].includes(e.tipo) && !c.perg?.length) throw new Aviso('Adicione pelo menos um item na lista.');
    const d = { titulo: e.titulo, categoria: e.categoria, conteudo: c }, r = um(e.id ? await tab('modelos').update(d).eq('id', e.id).select('id,versao') : await tab('modelos').insert({ ...d, tipo: e.tipo, mentor_id: U.id }).select('id,versao')); guarda('ed:' + (e.id || 'novo')); st.ed = null; await carrega('modelos'); if (b?.name === 'envia') go('m-enviar//' + r.id); else { st.bcat = 'Todos'; go('m-biblioteca'); } toast(`Versão ${r.versao} salva`); },
  avaliar: async (f, v) => { if (!v.nota) throw new Aviso('Escolha a nota de 1 a 5.'); if (v.temcomp && !v.nivel) throw new Aviso('Escolha o nível da competência.'); if (v.temconq && !v.conq) throw new Aviso('Dê um nome para a conquista.'); if (v.temres && !v.res) throw new Aviso('Descreva a evidência do resultado.');
    const a = pega('atividades', f.dataset.id), dd = Object.fromEntries(['crit', 'evid', 'bem', 'dev', 'ori', 'prox', 'msg'].map(k => [k, v[k] || ''])); await rpc('avaliar', { p_atividade: a.id, p_nota: +v.nota, p_dados: dd, p_refazer: v.refazer, p_prazo: v.refazer ? v.nprazo || null : null, p_competencia: v.temcomp ? v.comp : null, p_nivel: v.temcomp ? +v.nivel : null, p_conquista: v.temconq ? v.conq : null, p_resultado: v.temres ? v.res : null }, 1);
    limpaForm(f.dataset.rasc); await carrega('atividades', 'respostas', 'avaliacoes', 'notas_comp', 'conquistas', 'resultados', 'historico'); go(`m-ficha/${a.mentorado_id}/evo`); toast('Retorno enviado'); },
  agendar: async (f, v) => { const id = f.dataset.id, l = v.link ? urlOk(v.link) : ''; if (l === null) throw new Aviso('O link da chamada precisa começar com https://'); const q = new Date(`${v.data}T${v.hora}`); if (!(q > Date.now() - 864e5 * 60)) throw new Aviso('Confira a data do encontro.');
    const d = { titulo: v.titulo || 'Acompanhamento', quando: q.toISOString(), duracao: +v.duracao, link: l, roteiro_id: v.roteiro_id || null }; if (f.dataset.e) um(await tab('encontros').update(d).eq('id', f.dataset.e).select('id')); else ok(await tab('encontros').insert({ ...d, mentorado_id: id, numero: proxNum(id) })); empurra(); await carrega('encontros'); go(`m-ficha/${id}/enc`); toast(`Encontro ${f.dataset.e ? 'atualizado' : 'marcado'} para ${br(q)}, ${hora(q)}`); },
  encontro: async (f, v) => { const id = f.dataset.id, e = pega('encontros', f.dataset.e), reg = Object.fromEntries(REG.map(([k]) => [k, v[k]])); if (!Object.values(reg).some(Boolean)) throw new Aviso('Escreva pelo menos um campo do registro.');
    um(await tab('encontros').update({ titulo: v.titulo || e.titulo, registro: reg, status: 'realizado' }).eq('id', e.id).select('id')); const n = T('notas_privadas').find(x => x.encontro_id === e.id); if (n) um(await tab('notas_privadas').update({ texto: v.priv, atualizado_em: new Date().toISOString() }).eq('id', n.id).select('id')); else if (v.priv) ok(await tab('notas_privadas').insert({ mentorado_id: id, encontro_id: e.id, texto: v.priv }));
    if (v.prox7) { const q = dt(e.quando); do q.setDate(q.getDate() + 7); while (q < Date.now()); ok(await tab('encontros').insert({ mentorado_id: id, numero: proxNum(id), titulo: 'Acompanhamento', quando: q.toISOString(), duracao: e.duracao, link: e.link })); empurra(); }
    limpaForm(f.dataset.rasc); await carrega('encontros', 'notas_privadas', 'historico'); go(`m-ficha/${id}/enc`); toast('Encontro registrado'); },
  combinado: async (f, v) => { ok(await tab('tarefas').insert({ mentorado_id: f.dataset.id, encontro_id: f.dataset.e, titulo: v.titulo, responsavel: v.resp, prazo: v.prazo })); empurra(); await carrega('tarefas'); render(true); toast('Virou tarefa, com aviso para o responsável'); },
  mentor: async (f, v) => { um(await tab('mentores').update({ nome: v.nome, cargo: v.cargo, telefone: v.telefone || null }).eq('id', U.id).select('id')); await carrega('mentores'); render(true); toast('Salvo'); }
};
async function chega(email, senha) { if (U) await limpaAparelho(); const s = await senhaEntra(email, senha); st.conv = null; await entra(s); location.hash = ''; render(); }
const listaConv = () => { const l = $('#conv-l'); if (l) l.innerHTML = conversasL(ativos().slice().sort((a, b) => (ultima(b.id)?.id || 0) - (ultima(a.id)?.id || 0)), location.hash.split('/')[1]); };
async function novaMsg() { await carrega('mensagens'); const t = $('#th'); if (t) { t.innerHTML = threadHTML(U.papel); listaConv(); fundo(); } }
Object.assign(A, {
  avisos: async () => { st.avisos = true; renderLayer(); const n = D.avisos.filter(a => !a.lido_em); if (n.length) { const em = new Date().toISOString(); await sb.from('pp_avisos').update({ lido_em: em }).in('id', n.slice(-200).map(a => a.id)); n.forEach(a => a.lido_em = em); $$('[data-act=avisos] .dot').forEach(d => d.remove()); } },
  'ir-aviso': el => { st.avisos = false; renderLayer(); if (el.dataset.r) go(el.dataset.r); },
  fechar: (el, ev) => { if (el.classList.contains('sheet') && ev.target.closest('[data-stop]')) return; calaLV(); st.avisos = false; st.prev = st.ag = null; renderLayer(); },
  ler: el => { const a = el.dataset.alvo; lerTela(a[0] === '^' ? el.closest(a.slice(1)) : $(a)); }, 'ler-pausa': () => pausaLV(), 'ler-ritmo': () => ritmoLV(), 'ler-para': () => calaLV(),
  'fechar-link': () => { setTimeout(() => { st.ag = null; renderLayer(); }, 100); },
  tenta: () => atualiza(true),
  sair: async () => { const falta = F?.sujo || await rascPend() || (await idb('readonly', s => s.count()).catch(() => 0)); if (falta && !await confirma('Sair agora?', 'Há rascunhos neste aparelho que ainda não foram enviados. Eles serão apagados.', 'Sair mesmo assim')) return; await limpaAparelho(); location.hash = 'entrar'; render(); },
  instalar: async () => { const e = st.instalar; if (!e) return; e.prompt(); await e.userChoice; st.instalar = null; render(true); },
  push: async () => { if (await Notification.requestPermission() !== 'granted') { render(true); throw new Aviso('Avisos não liberados. Você pode mudar nas permissões do navegador.'); }
    const r = await navigator.serviceWorker.ready, { chave } = await servico('chave'), b = Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    let s = await r.pushManager.getSubscription(); if (s) await s.unsubscribe(); try { s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b }); } catch (_) { throw new Aviso('Este navegador não liberou os avisos. Tente pelo Chrome, com o app instalado.'); }
    ok(await sb.rpc('pp_push_salvar', { p_endpoint: s.endpoint, p_chaves: s.toJSON().keys })); st.push = true; render(true); toast('Avisos ativados neste aparelho'); },
  'push-tira': async () => { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) { ok(await sb.rpc('pp_push_apagar', { p_endpoint: s.endpoint })); await s.unsubscribe(); } st.push = false; render(true); },
  'msg-anexo': async () => { const m = M, x = await anexa(m); if (!x) return; await rpc('enviar_mensagem', { p_mentorado: m, p_texto: '', p_anexo: x }, 1); await novaMsg(); },
  'msg-audio': el => { const m = M, de = I('mic'); let t = ''; return gravar('msg', 'audio', { pinta: x => { const b = $('[data-act="msg-audio"]'); if (b) { b.classList.toggle('rec', !!x); b.innerHTML = x ? `${x.split(' ')[0]} Parar e enviar` : de; } }, texto: x => t = (t + ' ' + x).trim(), fim: async (b, s, tipo) => { toast('Enviando áudio…'); const path = await sobe('pp-arquivos', novoNome(m, tipo), b, tipo).catch(e => { guardaMsg(b, s, tipo, m, t); throw e; }); await rpc('enviar_mensagem', { p_mentorado: m, p_texto: t, p_audio: path, p_duracao: s }, 1); await novaMsg(); toast('Áudio enviado'); } }); },
  'reenvia-audio': async () => { const x = st.audioM; const path = await sobe('pp-arquivos', novoNome(x.m, x.tipo), x.b, x.tipo); await rpc('enviar_mensagem', { p_mentorado: x.m, p_texto: x.t, p_audio: path, p_duracao: x.s }, 1); st.audioM = null; $('#reenvia')?.remove(); await novaMsg(); }
});
/* o áudio que não subiu fica à mão para tentar de novo */
function guardaMsg(b, s, tipo, m, t) { st.audioM = { b, s, tipo, m, t }; $('#reenvia')?.remove(); $('.compose')?.insertAdjacentHTML('beforebegin', `<div id="reenvia" class="card rowx"><span style="flex:1">O áudio de ${seg(s)} não foi enviado.</span>${btnA('reenvia-audio', 'Enviar de novo')}</div>`); }

/* ---------- eventos ---------- */
async function age(fn, el, ...x) { if (el?.dataset.ocup) return; const rec = /^mic$|msg-audio/.test(el?.dataset.act || ''); if (el && !rec) { el.dataset.ocup = 1; el.classList.add('vai'); } try { await fn(...x); } catch (e) { toast(esc(msgErro(e))); } finally { if (el && !rec) { delete el.dataset.ocup; el.classList.remove('vai'); } } }
document.addEventListener('click', ev => {
  if (!ev.target.closest('.srch')) $('#busca-r') && ($('#busca-r').innerHTML = '');
  const t = ev.target.closest('[data-act],[data-go]'); if (!t) return;
  if (t.dataset.act) { const fn = A[t.dataset.act]; if (fn) age(fn, t, t, ev); return; }
  st.troca = 'troca' in t.dataset; go(t.dataset.go);
});
document.addEventListener('submit', ev => { const f = ev.target, n = f.dataset.sub; if (!n) return; ev.preventDefault(); const e = $('.erro', f); if (e) e.textContent = ''; age(SUB[n], f, f, FORM(f), ev.submitter); });
document.addEventListener('input', ev => {
  const t = ev.target, k = t.dataset, f = t.closest('form[data-rasc]');
  if (k.k && F) { F.r[k.k] = t.value; mudou(); }
  if (t.id === 'msg-in') (st.txt ||= {})[M] = t.value;
  if (t.id === 'bq') { st.bq = t.value; $('#lib').innerHTML = libHTML(); }
  if (t.id === 'busca') busca(t.value.trim().toLowerCase());
  if (f && t.type !== 'password') { guarda('form:' + f.dataset.rasc, FORM(f)); if (f.dataset.sub === 'caminho') mexeuRasc(f.dataset.id); }
  if (t.closest('#fed') && t.name !== 'tipo') leEd();
});
document.addEventListener('change', ev => {
  const t = ev.target, k = t.dataset;
  if (k.ck && F) { const s = new Set(F.r[k.ck] || []); t.checked ? s.add(t.value) : s.delete(t.value); F.r[k.ck] = [...s]; mudou(); }
  if (k.mapa && F) { (F.r.mapa ||= {})[k.mapa] = t.value; mudou(); }
  if (k.esc) { $('#sl-' + k.esc).textContent = ESC[t.value]; if (F && k.esc !== 'nota' && k.esc !== 'nivel') { F.r[k.esc] = t.value; mudou(); } }
  if (k.abre) abre();
  if (t.name === 'tipo' && t.closest('#fed')) { leEd(); render(true); }
  if (k.ch) age(CH[k.ch], null, t);
});
const CH = {
  modo: async t => { if (st.ver) return bloqueia(); E().modo = t.value; await rpc('salvar_perfil', { p_modo: t.value }); },
  tarefa: async t => { const v = t.checked; t.disabled = true; try { await rpc('marcar_tarefa', { p_id: t.dataset.id, p_feita: v }, 1); await carrega('tarefas', 'historico'); if (v) toast('Combinado cumprido'); render(true); } catch (e) { t.checked = !v; t.disabled = false; throw e; } },
  marco: async t => { const v = t.checked, mk = mt().marcos.map((x, i) => i === +t.dataset.i ? { ...x, ok: v ? hoje() : null } : x); try { um(await tab('mentorados').update({ marcos: mk }).eq('id', M).select('id')); await carrega('mentorados'); render(true); } catch (e) { t.checked = !v; throw e; } },
  'pick-mod': t => { escMod(t.value); render(true); }
};
function busca(t) {
  const r = $('#busca-r'); if (!t) { r.innerHTML = ''; return; }
  const a = D.mentorados.filter(m => (m.nome + ' ' + (m.apelido || '')).toLowerCase().includes(t)).slice(0, 5), b = D.modelos.filter(m => !m.arquivado && m.titulo.toLowerCase().includes(t)).slice(0, 6);
  r.innerHTML = `<div class="res-busca">${a.map(m => `<button data-go="m-ficha/${m.id}">${esc(m.nome)}<small>Mentorado</small></button>`).join('')}${b.map(m => `<button data-go="m-editor/${m.id}">${esc(m.titulo)}<small>${m.tipo}</small></button>`).join('')}${a.length + b.length ? '' : '<p class="mut sm" style="padding:10px 12px">Nada encontrado.</p>'}</div>`;
}
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && (st.avisos || st.prev || st.ag)) { calaLV(); st.avisos = false; st.prev = st.ag = null; renderLayer(); } if (ev.key === 'Enter' && ev.target.matches('tr[data-go]')) go(ev.target.dataset.go); });
document.addEventListener('toggle', async ev => { const d = ev.target; if (!d.matches?.('[data-diag]') || !d.open) return; const box = $('#diag2'), L = [];
  const mf = await fetch('manifest.webmanifest').then(r => r.json()).catch(() => null); L.push(['Manifesto do app', !!mf], ['Ícone de 512', !!(mf && await fetch('icon-512.png').then(r => r.ok).catch(() => 0))]); const r = await navigator.serviceWorker?.getRegistration().catch(() => null); L.push(['Funciona sem internet (service worker ativo)', !!r?.active]); if (!IOS) L.push(['O navegador liberou a instalação', !!st.instalar]); if (box) box.innerHTML = `<div style="display:grid;gap:6px">${L.map(diagL).join('')}</div>${IOS || st.instalar ? '' : '<p class="mut" style="margin-top:6px">Se só o último item faltar, o app pode já estar instalado ou o Chrome ainda está liberando. Use o menu do navegador.</p>'}`; }, true);
addEventListener('hashchange', () => { st.avisos = false; st.prev = st.ag = null; CAM?.(); $('#modal').innerHTML = ''; renderLayer(); render(); aplica(true); });
addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(drawRoutes, 120); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); st.instalar = e; if (U && !quieto()) render(true); });
addEventListener('appinstalled', () => { st.instalar = null; toast('App instalado. Abra pelo ícone na tela.'); });

/* ---------- novidades ---------- */
const quieto = () => !!(REC || (AU && !AU.a.paused) || $('#modal').innerHTML || $('#layer').innerHTML || document.activeElement?.matches('input,textarea,select'));
let poll;
async function atualiza(forca) {
  clearTimeout(poll);
  try {
    if (U && U.papel !== 'sem' && !document.hidden && (navigator.onLine || forca)) {
      const [a, m] = await Promise.all(['avisos', 'mensagens'].map(async t => ok(await sb.from('pp_' + t).select('id').order('id', { ascending: false }).limit(1))[0]?.id || 0));
      const na = a !== (D.avisos.at(-1)?.id || 0), nm = m !== (D.mensagens.at(-1)?.id || 0), off = st.offline;
      if (na || nm || forca || off) {
        await carrega(...(na || forca || off ? [] : ['mensagens'])); if (off && F) sincF().catch(() => {});
        const th = $('#th'); if (th) { if (nm) { const perto = innerHeight + scrollY > document.documentElement.scrollHeight - 200; th.innerHTML = threadHTML(st.ver ? 'mentorado' : U.papel); if (perto) fundo(); lidas(); listaConv(); } faixa(); } else if (!quieto()) render(true); else faixa();
      }
    }
  } catch (e) { if (forca) toast(esc(msgErro(e))); if (semRede(e) && !st.offline) { st.offline = true; faixa(); } }
  poll = setTimeout(atualiza, /conversa/.test(SCR) ? 8000 : 20000);
}
document.addEventListener('visibilitychange', () => { const c = SCR === 'm-caminho' && $('form[data-sub=caminho]')?.dataset.id; if (document.hidden) { if (F) sincF().catch(() => {}); if (c && metaR(c).sujo) sincRasc(c).catch(() => {}); } else { atualiza(); if (c) abreRasc(c); } });
addEventListener('online', () => { rascPend(); if (F) sincF().catch(() => {}); audiosPendentes(); atualiza(true); });
addEventListener('offline', () => { st.offline = true; faixa(); });
navigator.serviceWorker?.addEventListener('message', e => { if (typeof e.data?.rota === 'string' && e.data.rota) atualiza(true).then(() => go(e.data.rota)); });

/* ---------- abertura ---------- */
// Versão nova já baixada: troca antes de mostrar a tela. É local, leva um instante.
async function trocaVersao() {
  if (!('serviceWorker' in navigator)) return false;
  const r = await Promise.race([navigator.serviceWorker.getRegistration(), new Promise(k => setTimeout(k, 800))]).catch(() => null);
  if (!r?.waiting) return false;
  const foi = await new Promise(k => { navigator.serviceWorker.addEventListener('controllerchange', () => k(true), { once: true }); setTimeout(() => k(false), 3000); r.waiting.postMessage('troca'); });
  if (foi) location.reload(); else trocando = true; return foi;
}
// Versão nova que chegou com o app aberto: entra sozinha, sem fechar o app, e só quando não há nada sendo preenchido, gravado ou enviado.
let REG_SW = null, trocando = false, olhou = Date.now();
const ocupado = tela => quieto() || !!F || (!tela && !!$('form'));
function aplica(tela) { if (!trocando && REG_SW?.waiting && REG_SW.active && !ocupado(tela)) { trocando = true; REG_SW.waiting.postMessage('troca'); } }
function vigiaVersao(r) {
  REG_SW = r; const ve = w => w?.addEventListener('statechange', () => { if (w.state === 'installed') aplica(); });
  ve(r.installing); r.addEventListener('updatefound', () => ve(r.installing)); aplica();
}
navigator.serviceWorker?.addEventListener('controllerchange', () => { if (trocando && !ocupado(true)) location.reload(); });
// O app pode ficar dias aberto em segundo plano: ao voltar, confere se saiu versão nova.
document.addEventListener('visibilitychange', () => { if (!document.hidden && REG_SW && Date.now() - olhou > 600000) { olhou = Date.now(); REG_SW.update().catch(() => {}); } });
const linha = v => { st.sinc = v; $('#sinc').classList.toggle('on', v); };
function fimSplash() { const s = $('#splash'); if (!s || s.classList.contains('out')) return; s.classList.add('out'); setTimeout(() => s.remove(), 320); }
/* A tela já está aberta com o último retrato do aparelho; aqui os dados novos chegam por trás. */
async function sincroniza() {
  const id = U.id; linha(true); if (!navigator.onLine) { st.offline = true; faixa(); }
  try {
    const { data, error } = await sb.auth.getSession();
    if (error && semRede(error)) throw error;
    if (U?.id !== id) return;
    if (!data?.session) { guarda('foto:' + id); U = null; D = {}; F = null; st.ver = null; toast('Sua sessão terminou. Entre de novo.'); return render(); }
    await entra(data.session); if (U && !quieto()) render(true); else faixa();
  } catch (e) { if (semRede(e)) { st.offline = true; faixa(); } else if (U) toast(esc(msgErro(e))); }
  finally { linha(false); }
}
(async function comeca() {
  if (await trocaVersao()) return;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(vigiaVersao).catch(() => {});
  const id = le('uid'), antes = id && le('auth') && le('foto:' + id); let erro, pronto = false;
  if (antes?.U && antes.D) try { U = antes.U; D = antes.D; U.fotoUrl = U.videoUrl = null; render(); pronto = true; } catch (_) { U = null; D = {}; ultR = null; }
  if (!pronto) {
    const p = $('#splash p'), t1 = setTimeout(() => { p.textContent = 'Buscando seus dados. A internet está lenta.'; }, 4000), t2 = setTimeout(() => { p.innerHTML = 'Está demorando mais que o normal.<br><button class="btn gold sm" id="sp-novo">Tentar de novo</button>'; $('#sp-novo').onclick = () => location.reload(); }, 20000);
    try {
      const { data, error } = await sb.auth.getSession();
      if (data?.session) await entra(data.session); else if (error && semRede(error) && id) await entra({ user: { id } });
    } catch (e) { erro = e; }
    clearTimeout(t1); clearTimeout(t2);
  }
  if (erro) $('#root').innerHTML = `<div class="ob">${TOPO()}<div class="ob-in" style="margin-top:14vh"><h1 style="font-size:42px">Não consegui abrir seus dados.</h1><p class="lead">${esc(msgErro(erro))}</p><button class="btn gold" id="de-novo" style="justify-self:start">Tentar de novo</button></div></div>`, $('#de-novo').onclick = () => location.reload(); else if (!pronto) render();
  const esc0 = le('escolha'); guarda('escolha');
  if (esc0 && Date.now() - esc0.em < 600000 && U) { guarda('fechou', 1); janela('O celular fechou o app', `Ao abrir a galeria, o Android fechou o Próximo Passo e o arquivo não chegou. ${CAMERA ? 'Tente de novo e use a câmera do próprio app. Para uma foto que já existe, ' : 'Para enviar, '}${VIA_ENVIAR}.`, 'Entendi'); }
  if (location.hash === '#recebido') history.replaceState(null, '', location.pathname);
  fimSplash(); recebido().catch(() => {}); if (pronto) await sincroniza(); clearTimeout(poll); poll = setTimeout(atualiza, 20000);
})();
