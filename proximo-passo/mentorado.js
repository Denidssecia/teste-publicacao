/* Próximo Passo · telas do mentorado */
'use strict';
const S = {}, A = {};
const E = () => mt(), EN = () => esc(nomeDe(E()));
const ENAV = [['e-painel', 'home', 'Início'], ['e-desafios', 'target', 'Desafios'], ['e-conversa', 'msg', 'Conversa'], ['e-encontros', 'cal', 'Encontros'], ['e-evolucao', 'chart', 'Evolução']];
function shellE(active, hero, body) {
  const novo = id => (id === 'e-desafios' && pend().length) || (id === 'e-conversa' && semLer(M, 'mentor'));
  const nav = ENAV.map(([id, , t]) => `<button class="${id === active ? 'on' : ''}" data-go="${id}" ${id === active ? 'aria-current="page"' : ''}>${t}</button>`).join('');
  const tabb = ENAV.map(([id, ic, t]) => `<button class="${id === active ? 'on' : ''}" data-go="${id}" aria-label="${t}">${I(ic)}${novo(id) ? '<span class="dot"></span>' : ''}</button>`).join('');
  return `<div class="eapp"><header class="eh"><div class="bar">${LOGO()}<nav class="enav" aria-label="Menu">${nav}</nav>${st.ver ? '' : `<button class="ib" data-act="avisos" aria-label="Avisos">${I('bell')}${D.avisos.some(a => !a.lido_em) ? '<span class="dot"></span>' : ''}</button>`}<button class="av" data-go="e-ajustes" aria-label="Meus ajustes">${esc((nomeDe(E())[0] || '').toUpperCase())}</button></div>${hero || ''}</header><main class="eb">${body}</main><nav class="tabbar" aria-label="Menu">${tabb}</nav></div>`;
}
/* ---------- entrada ---------- */
const olho = '<button type="button" class="btn ghost sm" style="justify-self:start;color:var(--brass2)" data-act="ver-senha">Mostrar senha</button>';
S.entrar = () => `<div class="ob">${TOPO('Mentoria e Performance')}<div class="ob-wide split" style="margin-top:6vh"><div style="display:grid;gap:20px"><h1 style="font-size:clamp(44px,8vw,84px)">Clareza para decidir. Direção para avançar.</h1><p class="lead">O nosso ponto de encontro entre uma sessão e outra.</p></div>
 <form class="card" data-sub="entrar" style="display:grid;gap:16px;max-width:440px;width:100%"><h2 style="font-size:30px">Entrar</h2><label class="f">E-mail<input type="email" name="email" autocomplete="username" required value="${esc(le('email') || '')}"></label><label class="f">Senha<input type="password" name="senha" autocomplete="current-password" required></label>${olho}<p class="erro" role="alert"></p><button class="btn gold full">Entrar</button>
 <details><summary class="sm" style="cursor:pointer;min-height:40px;display:flex;align-items:center">Esqueci minha senha</summary><p class="mut sm">Se você é mentorado, peça ao seu mentor um link de senha nova. Ele chega pelo WhatsApp e vale por 24 horas.</p></details></form>
 <div style="grid-column:1/-1">${route(-1, { draw: true, tip: '', labels: false, c: {} })}</div></div></div>`;
S.convite = tk => telaLink(tk, 'convite');
S.senha = tk => telaLink(tk, 'senha');
function telaLink(tk, tipo) {
  const c = st.conv;
  if (!c || c.tk !== tk) { st.conv = { tk, espera: 1 }; servico('ver', { token: tk, tipo }).then(r => st.conv = { tk, ...r }, e => st.conv = { tk, erro: msgErro(e) }).then(() => render()); }
  const v = st.conv;
  if (v.espera) return `<div class="ob">${TOPO()}<div class="carrega">Abrindo seu convite…</div></div>`;
  if (v.erro) return `<div class="ob">${TOPO()}<div class="ob-in" style="margin-top:12vh"><h1 style="font-size:44px">Este link não abriu.</h1><p class="lead">${esc(v.erro)}</p><div class="rowx"><button class="btn gold" data-act="link-de-novo">Tentar de novo</button><button class="btn line" data-go="entrar">Já tenho acesso</button></div></div></div>`;
  const topo = `<div class="rowx"><div class="av lg">${v.foto ? `<img src="${esc(v.foto)}" alt="">` : esc(ini(v.mentor))}</div><div><b>${esc(v.mentor)}</b><div class="mut sm">${tipo === 'senha' ? 'mandou este link' : 'convidou você'}</div></div></div>`;
  const sair = U ? `<div class="card sm">Este aparelho está conectado em outra conta. Ao continuar, ela será desconectada daqui.</div>` : '';
  if (v.existe) return `<div class="ob">${TOPO()}<form class="ob-in" data-sub="vincular" style="max-width:480px">${topo}<h1 style="font-size:42px">Você já tem uma conta.</h1><p class="lead">O e-mail ${esc(v.email)} já é usado em outro app nosso. Entre com a mesma senha para aceitar o convite.</p><label class="f">Senha<input type="password" name="senha" autocomplete="current-password" required></label>${olho}<p class="erro" role="alert"></p><button class="btn gold full">Entrar e aceitar</button></form></div>`;
  if (tipo === 'convite' && !v.passo) return `<div class="ob">${TOPO('Clareza para decidir. Direção para avançar.')}<div class="ob-in" style="margin-top:12vh">${topo}<h1>${esc(pn(v.nome))}, sua mentoria começa aqui.</h1><p class="lead">Preparei um espaço só seu, para a gente trabalhar entre os encontros.</p><ol class="passos"><li>Crie sua senha.</li><li>Conte de onde você está partindo.</li><li>Receba o caminho que vamos seguir juntos.</li></ol><p class="mut sm">Convite pessoal, válido até ${br(v.expira)}.</p>${sair}<div class="rowx"><button class="btn gold" data-act="aceita-convite">Aceitar convite</button><button class="btn line" data-go="entrar">Já tenho acesso</button></div></div></div>`;
  return `<div class="ob">${TOPO()}<form class="ob-in" data-sub="${tipo === 'senha' ? 'nova-senha' : 'criar'}" style="max-width:480px">${tipo === 'senha' ? topo : `<button type="button" class="back" style="color:#aab6c8" data-act="volta-convite">${I('left', 's')} Voltar</button>`}<h1 style="font-size:44px">${tipo === 'senha' ? 'Crie uma senha nova' : 'Crie seu acesso'}</h1>${sair}
  <label class="f">E-mail<input type="email" name="email" autocomplete="username" inputmode="email" autocapitalize="none" maxlength="200" required><span>O mesmo que você passou ao seu mentor.</span></label><label class="f">${tipo === 'senha' ? 'Senha nova' : 'Crie uma senha'}<input type="password" name="senha" autocomplete="new-password" minlength="8" maxlength="72" required placeholder="Mínimo de 8 caracteres"></label>${olho}<p class="erro" role="alert"></p><button class="btn gold full">${tipo === 'senha' ? 'Salvar e entrar' : 'Criar meu acesso'}</button></form></div>`;
}
/* ---------- chegada ---------- */
S['e-nome'] = () => `<div class="ob">${TOPO()}<form class="ob-in" data-sub="nome" style="max-width:520px;margin-top:12vh"><div class="rowx">${avM()}<span class="mut">${esc(MN())}</span></div><h1 style="font-size:46px">Como você gosta de ser chamado?</h1><input type="text" name="apelido" maxlength="80" placeholder="Escreva aqui" required autocomplete="off" aria-label="Como você gosta de ser chamado" style="font:500 24px var(--serif);min-height:60px"><button class="btn gold">Continuar</button></form></div>`;
S['e-boas'] = () => `<div class="ob">${TOPO()}<div class="ob-wide split"><div style="display:grid;gap:22px"><p class="k" style="color:var(--brass2)">Seja bem-vindo à sua jornada.</p><h1 style="font-size:clamp(48px,11vw,112px);line-height:.95;overflow-wrap:anywhere">${EN()}<span style="color:var(--brass)">.</span></h1><div class="letter">${BOAS.map(p => `<p>${p}</p>`).join('')}<p style="margin-top:20px">${esc(MN())}<br><span class="mut" style="font-family:var(--sans);font-size:14px">Seu mentor</span></p></div><button class="btn gold" style="justify-self:start" data-go="e-como">Conhecer meu ponto de partida</button></div>${retrato()}<div style="grid-column:1/-1">${route(-1, { draw: true, tip: '', labels: false })}</div></div></div>`;
function retrato() {
  const v = U.videoUrl, f = U.fotoUrl;
  return `<div class="portrait" style="justify-self:center">${v ? `<video id="boas-v" src="${esc(v)}" ${f ? `poster="${esc(f)}"` : ''} playsinline preload="metadata"></video>` : f ? `<img src="${esc(f)}" alt="Foto de ${esc(MN())}">` : `<div class="mono">${esc(ini(U.mentor?.nome))}</div>`}<div class="cap">${v ? `<button class="play" data-act="video" aria-label="Ver o vídeo">${PLAY}</button>` : ''}<div><b>${v ? 'Uma palavra antes de começar' : esc(U.mentor?.nome || '')}</b><span>${v ? 'Vídeo de ' + esc(MN()) : esc(U.mentor?.cargo || 'Seu mentor')}</span></div></div></div>`;
}
const modoHTML = () => `<div class="chips" role="radiogroup" aria-label="Como você prefere participar">${[['falar', 'Quero falar e ouvir'], ['ler', 'Prefiro ler e escrever']].map(([v, t]) => `<label class="chip"><input type="radio" name="modo" value="${v}" ${E().modo === v ? 'checked' : ''} data-ch="modo">${t}</label>`).join('')}</div>`;
S['e-como'] = () => `<div class="ob">${TOPO()}<div class="ob-in"><h1 style="font-size:46px">Como vamos trabalhar</h1><div class="card"><p class="k">Por que Próximo Passo</p><p style="margin-top:8px">Ninguém muda tudo de uma vez. Em cada encontro a gente define um passo concreto. Você dá esse passo, me mostra o resultado, e juntos definimos o próximo. É assim que a performance cresce: um passo de cada vez, com direção.</p></div><div class="card">${COMO.map(([i, t, d]) => `<div class="row"><div class="ic">${I(i)}</div><div><b>${t}</b><small>${d}</small></div></div>`).join('')}</div><div><b>Como você prefere participar?</b><p class="mut sm" style="margin:4px 0 10px">Dá para mudar depois.</p>${modoHTML()}</div><button class="btn gold" data-act="comeca-ponto">Começar meu Ponto de Partida</button></div></div>`;
/* ---------- Ponto de Partida ---------- */
const ponto = () => T('ponto')[0];
function abrePonto() {
  const p = ponto();
  abreF('ponto', { r: p?.respostas || {}, au: p?.audios || {} }, async f => { const bloco = st.pp || 0, eu = E().id; ok(await sb.rpc('pp_salvar_ponto', { p_respostas: f.r, p_audios: f.au, p_bloco: bloco })); poeD('ponto', { mentorado_id: eu, respostas: f.r, audios: f.au, bloco }, x => x.mentorado_id === eu); },
    async () => { const x = ok(await sb.from('pp_ponto').select('respostas,audios').eq('mentorado_id', E().id).maybeSingle()); return { r: x?.respostas || {}, au: x?.audios || {} }; });
}
function qc(it, key) {
  const t = `${numP(...key.split('_').map(Number))}. ${it.p}`; if (it.open) return q(t, key);
  const v = F.r[key] || [];
  return `<fieldset class="q"><legend style="padding:0;font-weight:600">${esc(t)}</legend><span class="mut sm">Pode marcar mais de uma.</span><div style="display:grid;gap:2px">${it.o.map(o => `<label class="check"><input type="checkbox" data-ck="${key}" value="${esc(o)}" ${v.includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>${it.me === false ? '' : q('Me conta (opcional)', key + '_t', { ph: 'Só se quiser' })}</fieldset>`;
}
const mapaHTML = () => `<p class="q"><b>${numP(st.pp, 0)}. Em cada área, isso hoje te dá força ou te trava?</b></p><div class="card" style="padding:8px 18px">${AREAS_M.map((a, i) => `<div class="row" style="flex-wrap:wrap" role="radiogroup" aria-label="${a}"><b style="min-width:9em">${a}</b><div class="rowx sp">${['força', 'trava'].map(o => `<label class="check"><input type="radio" name="m${i}" data-mapa="${a}" value="${o}" ${F.r.mapa?.[a] === o ? 'checked' : ''}> ${o === 'força' ? 'Me dá força' : 'Me trava'}</label>`).join('')}</div></div>`).join('')}</div>${q(numP(st.pp, 1) + '. Se alguma área trava, me conta o que está acontecendo (opcional)', 'mapa_t', { rows: 3, ph: 'Só se quiser' })}`;
S['e-ponto'] = () => {
  if (ponto()?.concluido_em) return S['e-painel']();
  abrePonto(); if (st.pp == null) st.pp = Math.min(ponto()?.bloco || 0, PP_N - 1);
  const k = st.pp, B = window.PPQ[k], ouve = 'speechSynthesis' in window;
  return `<div class="ob">${TOPO()}<div class="ob-in" style="max-width:720px"><div class="rowx sm"><b>Meu Ponto de Partida</b><span class="sp mut">${k + 1} de ${PP_N}</span></div><div class="pbar"><i style="width:${(k + 1) / PP_N * 100}%"></i></div>
  ${k === 0 ? '<p class="mut">Estas perguntas são para você e eu enxergarmos de onde estamos saindo e medirmos juntos o quanto você avançou. Quase tudo é de marcar, e nenhuma é obrigatória.</p><p class="rowx sm sigilo">' + I('lock', 's') + `<span style="flex:1">Só você e ${esc(MN())} leem o que você responde aqui. Nenhum outro mentorado tem acesso.</span></p>` : ''}
  ${E().modo === 'falar' ? `<div class="card sm rowx">${I('mic')}<span style="flex:1 1 200px">Você escolheu falar. Toque em <b>Responder falando</b> em cada pergunta aberta.</span>${ouve ? '<button class="btn soft sm" data-act="ouvir">Ouvir as perguntas</button>' : ''}</div>` : ''}
  <h1 style="font-size:40px">${B.t}</h1><div class="stack">${B.mapa ? mapaHTML() : B.items.map((x, i) => qc(x, k + '_' + i)).join('')}</div>
  <div class="rowx">${SALVO()}<button class="btn ghost sp" style="color:#aab6c8" data-act="pp-depois">Continuar depois</button></div>
  <div class="rowx">${k > 0 ? '<button class="btn soft" data-act="pp" data-d="-1">Voltar</button>' : ''}<button class="btn gold" style="flex:1" data-act="pp" data-d="1">${k === PP_N - 1 ? 'Concluir meu Ponto de Partida' : 'Continuar'}</button></div></div></div>`;
};
/* ---------- caminho ---------- */
function caminhoView(c, quem, preview) {
  const x = c.conteudo, l = a => (a || []).length ? `<ul style="margin:8px 0 0;padding-left:18px">${a.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : '';
  return `<div class="rowx">${avM()}<div><b>${esc(MN())}</b><div class="mut sm">Proposta de caminho · versão ${c.versao}</div></div></div><h1>Seu caminho, ${esc(quem)}.</h1>
 ${x.msg?.length ? `<div class="letter">${x.msg.map(p => `<p>${esc(p)}</p>`).join('')}</div>` : ''}${route(.02, { draw: !preview, c: x })}
 <div class="g3"><div class="card"><p class="k">A · Onde estou hoje</p><p class="pre" style="margin-top:8px">${esc(x.A)}</p></div>${['B', 'C'].map(m => `<div class="card"><p class="k">${m} · ${m === 'B' ? 'Primeiro marco' : 'Onde quero chegar'}${x[m]?.data ? ' · ' + mesDe(x[m].data) : ''}</p>${x[m]?.t ? `<p class="mut sm" style="margin-top:8px">${esc(x[m].t)}</p>` : ''}${l(x[m]?.itens)}</div>`).join('')}</div>
 ${x.etapas?.length ? `<h2 style="font-size:32px">Como vamos fazer</h2><div class="g3">${x.etapas.map(([t, d], i) => `<div class="card"><p class="k">Etapa ${i + 1}</p><h3 style="margin:6px 0">${esc(t)}</h3><p class="mut pre">${esc(d)}</p></div>`).join('')}</div>` : ''}
 <div class="g2"><div class="card"><p class="k">O que você recebe</p>${l(['Encontro semanal de 60 a 90 minutos, conforme a sua agenda e a minha', 'Desafios práticos entre os encontros', 'Retorno em cada entrega', 'Evolução registrada mês a mês'])}</div><div class="card"><p class="k">O que se espera de você</p>${l(['Tempo semanal para os desafios', 'Relato toda semana', 'Cumprir os combinados ou avisar antes'])}</div></div>
 ${x.ind?.length ? `<div class="card"><p class="k">Como vamos medir</p>${l(x.ind)}</div>` : ''}${x.confirmar ? '<p class="mut sm">As datas dos marcos ainda serão confirmadas entre nós.</p>' : ''}`;
}
S['e-caminho'] = () => {
  const c = cam(); if (!c) return S['e-painel']();
  return `<div class="ob">${TOPO()}<div class="ob-wide" style="max-width:980px">${c.resposta === 'aceito' ? `<button class="back" style="color:#aab6c8" data-go="e-painel">${I('left', 's')} Início</button>` : ''}${caminhoView(c, nomeDe(E()))}
  ${c.resposta === 'aceito' ? `<p class="pill dk" style="justify-self:start">Aceito em ${brA(c.respondido_em)}, versão ${c.versao}</p>` : st.ver ? '' : `<div class="rowx"><button class="btn gold" data-act="caminho" data-v="aceito" data-id="${c.id}">Topo esse caminho</button>${c.resposta === 'conversar' ? '<button class="btn line" data-go="e-conversa">Abrir a conversa</button>' : `<button class="btn line" data-act="caminho" data-v="conversar" data-id="${c.id}">Quero conversar antes</button>`}</div>`}</div></div>`;
};
/* ---------- instalar e avisos ---------- */
function instalar() {
  if (APP || st.ver) return '';
  const zap = /FBAN|FBAV|Instagram|WhatsApp/i.test(UA), and = /Android/i.test(UA), chrome = /Chrome\//.test(UA) && !/; wv\)/.test(UA);
  const como = st.instalar ? '' : zap ? 'Você abriu por dentro de outro app. Toque nos três pontinhos e escolha “Abrir no Chrome” (ou no Safari, se for iPhone).' : IOS ? 'No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.' : and ? 'No Chrome, toque nos três pontinhos e depois em “Instalar app”.' : 'No Chrome ou Edge, clique no ícone de instalar no fim da barra de endereço.';
  return `<div class="card"><div class="rowx" style="flex-wrap:nowrap">${MK(40)}<div><b>Instale o Próximo Passo</b><div class="mut sm">${como || 'Fica na tela do celular, como app da loja.'}</div></div></div>${st.instalar ? '<button class="btn gold sm" style="margin-top:12px" data-act="instalar">Instalar</button>' : ''}
  <details style="margin-top:8px" data-diag><summary class="sm" style="cursor:pointer;min-height:40px;display:flex;align-items:center;font-weight:600">Não aparece a opção? Ver diagnóstico</summary><div class="sm" id="diag" style="display:grid;gap:6px;margin-top:8px">${[['Endereço seguro (https)', location.protocol === 'https:'], ['Aberto no navegador, não dentro de outro app', !zap], [IOS ? 'Safari ou navegador do iPhone' : 'Chrome ou Edge', IOS || chrome]].map(diagL).join('')}<div id="diag2"></div></div></details></div>`;
}
const diagL = ([t, o]) => `<div class="rowx" style="flex-wrap:nowrap">${ck(o)}<span>${t}</span></div>`;
const TEMPUSH = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function cartaoAvisos() {
  if (st.ver || st.push || (TEMPUSH && Notification.permission === 'denied' && !location.hash.includes('ajustes'))) return '';
  if (!TEMPUSH) return IOS && !APP ? '<div class="card"><b>Avisos no iPhone</b><p class="mut sm">Primeiro adicione o app à Tela de Início. Depois abra por lá para ativar os avisos.</p></div>' : '';
  return `<div class="card"><div class="rowx" style="flex-wrap:nowrap"><span style="color:var(--brass)">${I('bell')}</span><div><b>Receba avisos neste aparelho</b><div class="mut sm">${Notification.permission === 'denied' ? 'Os avisos estão bloqueados. Libere nas permissões do navegador.' : 'Para saber na hora quando chegar algo novo.'}</div></div></div>${Notification.permission === 'denied' ? '' : '<button class="btn dark sm" style="margin-top:12px" data-act="push">Ativar avisos</button>'}</div>`;
}
/* ---------- dia a dia ---------- */
const saud = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
function encCard(e, tit) {
  return `<div class="card dk"><div class="rowx" style="flex-wrap:nowrap"><div class="cal"><small>${diaS(e.quando)}</small><b>${d2(dt(e.quando).getDate())}</b></div><div style="flex:1">${tit ? `<p class="k">${tit}</p>` : ''}<b style="font:500 21px var(--serif)">Encontro ${e.numero}</b><div style="color:#b9c5d6" class="sm">${br(e.quando)} às ${hora(e.quando)} · ${esc(e.titulo)} · ${e.duracao} min</div></div></div><div class="rowx" style="margin-top:14px">${e.link ? `<a class="btn gold sm" href="${esc(urlOk(e.link) || '#')}" target="_blank" rel="noopener noreferrer">${I('video', 's')} Entrar na chamada</a>` : '<span class="sm" style="color:#b9c5d6">O link da chamada aparece aqui.</span>'}${btnA('agenda', I('cal', 's') + ' Pôr na agenda', 'line sm', `data-id="${e.id}"`)}</div></div>`;
}
const mesAuto = () => hoje().slice(0, 7);
const autoFeita = () => comps().length && comps().every(c => D.notas_comp.some(n => n.competencia_id === c.id && n.origem === 'auto' && n.periodo === mesAuto()));
const mapaVelho = () => { const m = T('mapas').at(-1); return m && dias(m.criado_em) <= -85; };
const RETORNO = a => /avaliado|comentado/.test(a.titulo);
/* abriu a tela do retorno: o cartão do Início e o ponto do sino saem */
function leuRetorno(rota) {
  if (st.ver || document.hidden) return; const n = D.avisos.filter(a => !a.lido_em && a.rota === rota && RETORNO(a)); if (!n.length) return;
  const em = new Date().toISOString(); n.forEach(a => a.lido_em = em);
  sb.from('pp_avisos').update({ lido_em: em }).in('id', n.map(a => a.id)).then(() => {}, () => {});
}
const relatoS = () => T('relatos').find(r => r.semana === segunda());
function tarefaRow(t, podeMarcar = true) {
  const v = !t.feita_em && dias(t.prazo) < 0, e = pega('encontros', t.encontro_id);
  return `<div class="row">${podeMarcar ? `<label class="check" style="min-width:44px;justify-content:center"><input type="checkbox" data-ch="tarefa" data-id="${t.id}" ${t.feita_em ? 'checked' : ''} aria-label="Marcar como feito: ${esc(t.titulo)}"></label>` : ck(!!t.feita_em)}<div><b>${esc(t.titulo)}</b><small>${t.responsavel === 'mentor' ? esc(MN()) : esc(nomeDe(mt(t.mentorado_id)))}${e ? ' · encontro ' + e.numero : ''}</small></div><span class="end" ${v ? 'style="color:var(--bad)"' : ''}>${t.feita_em ? 'feito' : v ? 'atrasado' : 'até ' + quando(t.prazo)}</span></div>`;
}
S['e-painel'] = () => {
  const c = cam(), p = ponto(), e = proximo(), fim = p?.concluido_em, pd = pend(), en = entregues(), av1 = avaliadas();
  const lado = `${e ? encCard(e) : ''}${cartaoAvisos()}${instalar()}`;
  if (!fim || c?.resposta !== 'aceito') {
    const cart = !fim ? `<div class="card feat"><div class="days"><b>${(p?.bloco || 0) + 1}</b><span>de ${PP_N}</span></div><div><p class="k">Primeiro passo</p><h3 style="font-size:23px;margin:6px 0 12px">${p ? 'Continue seu Ponto de Partida' : 'Comece pelo Ponto de Partida'}</h3>${btnGo('e-ponto', p ? 'Continuar de onde parei' : 'Começar')}</div></div>`
      : c ? `<div class="card"><p class="k">Versão ${c.versao}</p><h3 style="margin:6px 0 8px">Seu caminho está pronto</h3><p class="mut" style="margin-bottom:12px">${c.resposta === 'conversar' ? `Você pediu para conversar antes de aceitar. Depois da conversa, é só voltar aqui.` : `${esc(MN())} montou a partir do que você contou. Leia com calma.`}</p>${btnGo('e-caminho', 'Ver meu caminho', 'gold sm')}</div>`
        : `<div class="card"><p class="k">Ponto de Partida enviado em ${br(fim)}</p><h3 style="margin:6px 0 8px">Agora é com ${esc(MN())}</h3><p class="mut">Suas respostas viram a proposta do seu caminho. Você recebe um aviso aqui quando estiver pronta.</p></div>`;
    return shellE('e-painel', `<div class="ehero split"><div><p class="hi">${saud()}, ${EN()}</p><h1>Seu <em>próximo passo</em></h1></div>${route(.02, { draw: true, labels: false })}</div>`, `<div class="two"><div class="stack">${cart}<div class="card" style="padding:6px 22px"><button class="row" data-go="e-conversa"><div class="ic">${I('msg')}</div><div><b>Conversar com ${esc(MN())}</b><small>Conversa privada da mentoria</small></div></button></div></div><div class="stack">${lado}</div></div>`);
  }
  const atv = T('atividades'), tm = T('tarefas').filter(t => t.responsavel === 'mentorado'), feitos = atv.filter(a => ['entregue', 'avaliada'].includes(a.status)).length + tm.filter(t => t.feita_em).length, tot = atv.length + tm.length;
  const notas = av1.map(a => avalDe(a.id)?.nota).filter(Boolean), media = notas.length ? (notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(1).replace('.', ',') : null;
  const [n, tt] = semanaDe(), cq = T('conquistas').length, abertas = tm.filter(t => !t.feita_em), ult = av1.map(a => avalDe(a.id)).filter(v => v?.dados?.msg).sort((a, b) => a.criado_em < b.criado_em ? 1 : -1)[0];
  const dia1 = !atv.length && !T('encontros').some(x => x.status === 'realizado');
  /* próxima ação: desafio aberto, depois combinado, depois relato (de sexta a domingo); só então o que já foi entregue */
  const tp = pd[0] ? null : [...abertas].sort((a, b) => a.prazo < b.prazo ? -1 : 1)[0], rl = !pd[0] && !tp && !dia1 && !relatoS() && [5, 6, 0].includes(new Date().getDay()), f = pd[0] || (tp || rl ? null : en[0]);
  const falta = p => { const n = dias(p); return n < 0 ? `<div class="days"><b style="color:#ffb4a6">${-n}</b><span>${n === -1 ? 'dia' : 'dias'} de atraso</span></div>` : n === 0 ? '<div class="days"><b style="font-size:26px">hoje</b><span>é o prazo</span></div>' : `<div class="days"><b>${n}</b><span>${n === 1 ? 'dia' : 'dias'}</span></div>`; };
  const nv = st.ver ? null : D.avisos.filter(a => !a.lido_em && RETORNO(a)).at(-1);
  const linha = (go, ic, t, s, fim) => `<button class="row" data-go="${go}"><div class="ic">${I(ic)}</div><div><b>${t}</b><small>${s}</small></div><span class="end">${fim}</span></button>`;
  return shellE('e-painel', `<div class="ehero split"><div><p class="hi">${saud()}, ${EN()}</p>${dia1 ? `<h1>Dia <em>um</em></h1><p style="color:#b9c5d6;margin-top:14px;max-width:34ch">Caminho aceito em ${brA(c.respondido_em)}, versão ${c.versao}. Agora é só seguir um passo de cada vez.</p>` : `<h1>Semana ${n}${tt ? ` <em>de ${tt}</em>` : ''}</h1><div class="stats">${tot ? `<div><b>${feitos} de ${tot}</b>compromissos cumpridos</div>` : ''}${media ? `<div><b>${media}</b>nota média</div>` : ''}${cq ? `<div><b>${cq}</b>conquista${cq > 1 ? 's' : ''}</div>` : ''}</div>`}</div>${route(frac(), { draw: dia1 })}</div>`,
  `<h2>${dia1 ? 'O que acontece agora' : 'Esta semana'}</h2><div class="two"><div class="stack">
   ${nv ? `<div class="card"><p class="k">Chegou para você</p><h3 style="margin:6px 0 4px">${esc(MN())} ${/comentado/.test(nv.titulo) ? 'comentou o seu relato' : 'enviou um retorno'}</h3><p class="mut" style="margin-bottom:12px">${esc(nv.texto)}</p>${btnGo(nv.rota, 'Ler agora', 'gold sm')}</div>` : ''}
   ${tp ? `<div class="card feat">${falta(tp.prazo)}<div><p class="k">Seu próximo combinado</p><h3 style="font-size:23px;margin:6px 0 8px">${esc(tp.titulo)}</h3>${st.ver ? '' : `<label class="check"><input type="checkbox" data-ch="tarefa" data-id="${tp.id}"> Já fiz</label>`}</div></div>` : rl ? `<div class="card feat"><div class="days"><b style="font-size:26px">dom</b><span>é o prazo</span></div><div><p class="k">Seu próximo passo</p><h3 style="font-size:23px;margin:6px 0 12px">Contar como foi a semana</h3>${btnGo('e-relato', 'Fazer meu relato')}</div></div>` : f ? `<div class="card feat">${f.status !== 'entregue' ? falta(f.prazo) : `<div class="days"><b>${CHECKI}</b><span>entregue</span></div>`}<div><p class="k">${f.status === 'entregue' ? 'Entregue · aguardando retorno' : f.status === 'refazer' ? 'Nova tentativa pedida por ' + esc(MN()) : 'Desafio de ' + esc(MN())} ${f.status === 'enviada' && !f.vista_em ? '<span class="pill new">novo</span>' : ''}</p><h3 style="font-size:23px;margin:6px 0 12px">${esc(f.titulo)}</h3>${btnGo('e-desafio/' + f.id, f.status === 'entregue' ? 'Ver minha entrega' : 'Abrir desafio')}</div></div>` : `<div class="card"><p class="k">Desafio</p><h3 style="margin:6px 0">${dia1 ? 'Seu primeiro desafio chega depois do primeiro encontro' : 'Nada pendente com você agora'}</h3><p class="mut">${e && !dia1 ? `Seu próximo passo é o Encontro ${e.numero}, ${quando(e.quando)} às ${hora(e.quando)}. ` : ''}Quando ${esc(MN())} enviar um desafio, ele aparece aqui.</p></div>`}
   <div class="card" style="padding:6px 22px">${linha('e-relato', 'pen', 'Relato da semana', relatoS() ? 'Enviado em ' + br(relatoS().enviado_em) : 'Quatro perguntas rápidas', relatoS() ? '<span class="pill ok">enviado</span>' : 'até domingo')}${comps().length ? linha('e-auto', 'star', `Autoavaliação de ${MESES[new Date().getMonth()]}`, `${comps().length} competência${comps().length > 1 ? 's' : ''}`, autoFeita() ? '<span class="pill ok">feita</span>' : '5 min') : ''}${mapaVelho() ? linha('e-mapa', 'compass', 'O que pesa hoje', 'Três meses depois: o que mudou?', '2 min') : ''}${abertas.filter(t => t !== tp).map(t => tarefaRow(t)).join('')}</div></div>
   <div class="stack">${e ? encCard(e) : ''}${ult ? `<div class="card quote"><p>${fala(ult.dados.msg)}</p><div class="who">${avM()}<div><b>${esc(MN())}</b>${br(ult.criado_em)}</div></div></div>` : ''}<div class="card" style="padding:6px 22px">${linha('e-caminho', 'flag', 'Meu caminho', 'De A até C, versão ' + c.versao, '')}</div>${cartaoAvisos()}${instalar()}</div></div>`);
};
const stPill = a => a.status === 'avaliada' ? `<span class="pill ok">nota ${avalDe(a.id)?.nota ?? ''}</span>` : a.status === 'entregue' ? '<span class="pill go">aguardando retorno</span>' : a.status === 'refazer' ? '<span class="pill go">nova tentativa</span>' : dias(a.prazo) < 0 ? '<span class="pill bad">atrasado</span>' : `<span class="pill ${a.vista_em ? '' : 'new'}">${a.vista_em ? 'pendente' : 'novo'}</span>`;
S['e-desafios'] = () => {
  const g = (t, a) => a.length ? `<div class="card" style="padding:6px 22px"><p class="k" style="padding-top:14px">${t}</p>${a.map(x => `<button class="row" data-go="e-desafio/${x.id}"><div class="ic">${I('target')}</div><div><b>${esc(x.titulo)}</b><small>Enviado em ${br(x.enviada_em)} · prazo ${br(x.prazo)}</small></div><span class="end">${stPill(x)}</span></button>`).join('')}</div>` : '';
  return shellE('e-desafios', '', `<h2>Desafios</h2>${g('Para fazer', pend())}${g('Entregues', entregues())}${g('Com retorno', avaliadas().reverse())}${!pend().length ? vazio('Nada para fazer agora', `Quando ${esc(MN())} enviar um desafio novo, ele aparece aqui.`) : ''}`);
};
function respostasHTML(perg, r) {
  return perg.map((p, i) => `<div class="q"><b>${esc(p)}</b><p class="pre ${r?.respostas?.[i] ? '' : 'mut'}">${esc(r?.respostas?.[i] || (r?.audios?.[i] ? 'Respondeu em áudio' : 'Sem resposta'))}</p>${r?.audios?.[i] ? player(r.audios[i].path, r.audios[i].dur) : ''}</div>`).join('') + (r?.anexos?.length ? `<div class="q"><b>Anexos</b><div class="anexos">${r.anexos.map(a => anexo(a)).join('')}</div></div>` : '');
}
function desafioView(a, preview) {
  const s = a.conteudo, aberto = ['enviada', 'refazer'].includes(a.status), vs = preview ? [] : D.avaliacoes.filter(v => v.atividade_id === a.id).reverse(), or = [a.foco, a.orientacao].filter(Boolean).join('\n');
  if (aberto && !preview) { const r = respDe(a.id); abreF('atv-' + a.id, { r: r?.respostas || {}, au: r?.audios || {}, anx: r?.anexos || [] }, async f => { ok(await sb.rpc('pp_salvar_resposta', { p_id: a.id, p_respostas: f.r, p_audios: f.au, p_anexos: f.anx })); poeD('respostas', { atividade_id: a.id, mentorado_id: a.mentorado_id, respostas: f.r, audios: f.au, anexos: f.anx }, x => x.atividade_id === a.id); },
    async () => { const x = ok(await sb.from('pp_respostas').select('respostas,audios,anexos').eq('atividade_id', a.id).maybeSingle()); return { r: x?.respostas || {}, au: x?.audios || {}, anx: x?.anexos || [] }; }); }
  return `<div class="stack"><div><p class="k">Desafio · prazo ${br(a.prazo)}${preview ? ' · prévia' : ''}</p><h1 style="font-size:clamp(30px,5vw,44px);margin-top:6px">${esc(a.titulo)}</h1></div>
  ${a.status === 'refazer' ? vs.map(devolutiva).join('') : ''}
  ${s.obj || s.ctx ? `<div class="g2">${s.obj ? `<div class="card"><p class="k">Objetivo</p><p class="pre" style="margin-top:6px">${esc(s.obj)}</p></div>` : ''}${s.ctx ? `<div class="card"><p class="k">Por que isso importa</p><p class="pre" style="margin-top:6px">${esc(s.ctx)}</p></div>` : ''}</div>` : ''}
  ${or ? `<div class="card dk"><div class="who" style="margin:0">${avM()}<div><b>Orientação de ${esc(MN())} para você</b></div></div><p class="pre" style="margin-top:10px;font:italic 500 19px/1.5 var(--serif)">${esc(or)}</p></div>` : ''}
  <div class="card">${s.inst ? `<p class="k">Instruções</p><p class="pre" style="margin:6px 0 14px">${esc(s.inst)}</p>` : ''}${s.mat?.length ? `<div class="anexos" style="margin-bottom:16px">${s.mat.map(m => anexo(m)).join('')}</div>` : ''}
  <div class="stack">${aberto ? s.perg.map((p, i) => preview ? `<div class="q"><b>${esc(p)}</b><textarea rows="2" disabled placeholder="Espaço para a resposta"></textarea></div>` : q(p, String(i))).join('') : respostasHTML(s.perg, respDe(a.id))}</div>
  ${aberto && !preview && !st.ver ? `<p class="k" style="margin-top:18px">Anexar prova (opcional)</p><div class="anexos" id="anx" style="margin-top:8px">${F.anx.map((x, i) => anexo(x, ['tira-anexo', i])).join('')}</div><div class="rowx" style="margin-top:8px">${btnA('anexo', I('img', 's') + ' Foto', 'soft sm', 'data-t="foto"')}${btnA('anexo', I('file', 's') + ' Arquivo', 'soft sm', 'data-t="arq"')}${btnA('anexo', I('link', 's') + ' Link', 'soft sm', 'data-t="link"')}</div><div class="rowx" style="margin-top:20px"><button class="btn gold" data-act="entregar" data-id="${a.id}">Enviar para ${esc(MN())}</button>${SALVO()}</div>` : ''}
  ${a.status === 'entregue' ? `<p class="pill go" style="margin-top:14px;white-space:normal">Entregue em ${br(a.entregue_em)} · aguardando retorno</p>` : ''}</div>${a.status === 'avaliada' ? vs.map(devolutiva).join('') : ''}</div>`;
}
S['e-desafio'] = id => {
  const a = pega('atividades', id); if (!a) return S['e-desafios']();
  if (!a.vista_em && !st.ver) { a.vista_em = new Date().toISOString(); sb.rpc('pp_ver_atividade', { p_id: id }).then(() => {}, () => {}); }
  leuRetorno('e-desafio/' + id);
  return shellE('e-desafios', '', back('e-desafios', 'Desafios') + desafioView(a));
};
S['e-relato'] = sem => {
  leuRetorno('e-relato');
  const s = sem || segunda(), r = T('relatos').find(x => x.semana === s), trava = r?.comentado_em || st.ver, ant = T('relatos').filter(x => x.semana !== s).reverse(), passada = mais(segunda(), -7);
  const doRel = x => ({ r: x ? { ...x.respostas, c: x.compromisso } : {}, au: x?.audios || {} });
  if (!trava) abreF('relato-' + s, doRel(r), null, async () => doRel(ok(await sb.from('pp_relatos').select('respostas,audios,compromisso').eq('mentorado_id', E().id).eq('semana', s).maybeSingle())));
  const dele = x => `<div class="card"><div class="rowx"><b>${semanaTxt(x.semana)}</b><span class="pill ${x.comentado_em ? 'ok' : ''} sp">${x.comentado_em ? 'comentado' : 'enviado'}</span></div><details ${x.semana === s ? 'open' : ''}><summary class="sm" style="cursor:pointer;min-height:40px;display:flex;align-items:center">Ver respostas</summary><div class="stack">${respostasHTML(RELATO_Q, x)}</div></details>${x.compromisso ? `<p class="sm" style="margin-top:8px"><b>Compromisso:</b> ${esc(x.compromisso)}</p>` : ''}${x.comentario ? `<p class="pre" style="margin-top:10px;font:italic 500 18px var(--serif)">${esc(MN())}: ${fala(x.comentario)}</p>` : ''}</div>`;
  return shellE('e-painel', '', `${back('e-painel', 'Início')}<p class="k">Semana de ${semanaTxt(s)}</p><h2 style="font-size:36px">Relato semanal</h2>${!sem && !T('relatos').some(x => x.semana === passada) && dias(E().inicio) <= -7 && !st.ver ? `<button class="btn soft sm" style="justify-self:start" data-go="e-relato/${passada}">Preencher o da semana passada</button>` : ''}
  ${trava ? (r ? dele(r) : '<p class="mut">Ainda não enviado.</p>') : `<div class="card stack">${RELATO_Q.map((x, i) => q(x, String(i))).join('')}<label class="q"><b>Qual é o seu compromisso para a próxima semana?</b><input type="text" data-k="c" maxlength="900" placeholder="Uma frase, com prazo" value="${esc(F.r.c || '')}"></label><div class="rowx"><button class="btn gold" data-act="relato" data-s="${s}">${r ? 'Enviar de novo' : 'Enviar relato'}</button>${SALVO()}</div></div>`}
  ${ant.length ? `<h3 style="font-size:24px">Relatos anteriores</h3>${ant.map(dele).join('')}` : ''}`);
};
const escala = (n, v) => `<div class="scale" role="radiogroup">${[1, 2, 3, 4, 5].map(i => `<label title="${ESC[i]}"><input type="radio" name="${n}" value="${i}" data-esc="${n}" ${+v === i ? 'checked' : ''} aria-label="${i}: ${ESC[i]}">${i}</label>`).join('')}</div><p class="scale-l" id="sl-${n}">${v ? ESC[v] : '1 = ainda não sei fazer · 5 = faço com segurança e demonstro resultados'}</p>`;
S['e-auto'] = () => {
  const cs = comps(), mes = mesAuto(); if (!cs.length) return shellE('e-evolucao', '', back('e-painel', 'Início') + vazio('Ainda não há competências', 'Elas chegam junto com o seu caminho.'));
  const doAuto = L => { const base = { r: {}, au: {} }; cs.forEach(c => { const n = L.find(x => x.competencia_id === c.id && x.origem === 'auto' && x.periodo === mes); if (n) { base.r['n' + c.id] = n.valor; base.r['e' + c.id] = n.exemplo; base.r['p' + c.id] = n.melhoria; if (n.audio) base.au['e' + c.id] = { path: n.audio, dur: 0 }; } }); return base; };
  abreF('auto-' + mes, doAuto(D.notas_comp), null, async () => doAuto(ok(await sb.from('pp_notas_comp').select('*').eq('mentorado_id', E().id).eq('periodo', mes))));
  return shellE('e-evolucao', '', `${back('e-painel', 'Início')}<p class="k">Mensal · ${MESES[new Date().getMonth()]}</p><h2 style="font-size:36px">Autoavaliação</h2><p class="mut">Para cada competência, uma nota, um exemplo real e o que quer melhorar.</p>${cs.map(c => `<div class="card stack"><h3>${esc(c.nome)}</h3>${escala('n' + c.id, F.r['n' + c.id])}${q('Um exemplo real', 'e' + c.id)}${q('Próxima melhoria', 'p' + c.id, { rows: 1, nomic: 1, ph: 'O que você quer melhorar' })}</div>`).join('')}<div class="rowx"><button class="btn gold" data-act="auto">Enviar autoavaliação</button>${SALVO()}</div>`);
};
S['e-mapa'] = () => { abreF('mapa', { r: {}, au: {} }); return shellE('e-evolucao', '', `${back('e-painel', 'Início')}<h2 style="font-size:36px">O que pesa hoje</h2>${mapaHTML()}<button class="btn gold" style="justify-self:start" data-act="mapa">Enviar</button>`); };
function encReg(e) {
  const g = e.registro || {}, tf = T('tarefas').filter(t => t.encontro_id === e.id);
  return `<div class="card"><div class="rowx"><b style="font:500 21px var(--serif)">Encontro ${e.numero} · ${esc(e.titulo)}</b><span class="mut sm sp">${br(e.quando)}</span></div>${REG.filter(([k]) => g[k]).map(([k, t]) => `<p class="sm pre" style="margin-top:8px"><b>${t}:</b> ${esc(g[k])}</p>`).join('')}${tf.length ? `<p class="k" style="margin-top:12px">Combinados</p>${tf.map(t => tarefaRow(t, U.papel === 'mentor' && !st.ver || t.responsavel === 'mentorado')).join('')}` : ''}</div>`;
}
S['e-encontros'] = () => {
  const L = T('encontros'), p = proximo(), r = L.filter(e => e.status === 'realizado').reverse(), out = L.filter(e => e.status === 'agendado' && e !== p && dt(e.quando) > Date.now());
  return shellE('e-encontros', '', `<h2>Encontros</h2>${p ? encCard(p, 'Próximo encontro') : ''}${out.map(e => encCard(e)).join('')}${r.map(encReg).join('')}${!L.length ? vazio('Nenhum encontro marcado', `Quando ${esc(MN())} marcar, a data, a hora e o link aparecem aqui.`) : ''}`);
};
S['e-conversa'] = () => shellE('e-conversa', '', `<div class="rowx">${avM('lg')}<div><h2 style="font-size:28px">${esc(MN())}</h2><span class="mut sm">Conversa privada da mentoria</span></div></div><div class="thread" id="th" aria-live="polite">${threadHTML('mentorado')}</div>${compose()}`);
S['e-evolucao'] = () => shellE('e-evolucao', `<div class="ehero"><p class="hi">Sua evolução</p><h1>${frac() > .02 ? 'Você saiu do' : 'Você está no'} <em>ponto A.</em></h1><div style="margin-top:20px">${route(frac())}</div></div>`, evolucao(1) + (comps().length && !st.ver ? btnGo('e-auto', `${autoFeita() ? 'Rever' : 'Fazer'} a autoavaliação de ${MESES[new Date().getMonth()]}`, 'soft') : ''));
const senhaForm = () => `<form class="card stack" data-sub="troca-senha"><h3>Trocar minha senha</h3><input type="email" autocomplete="username" value="${esc(U.email)}" hidden><label class="f">Senha nova<input type="password" name="senha" autocomplete="new-password" minlength="8" maxlength="72" required placeholder="Mínimo de 8 caracteres">${U.papel === 'mentor' ? '<span>É a mesma senha dos apps da Igreja. Trocar aqui troca lá também.</span>' : ''}</label><button class="btn soft sm" style="justify-self:start">Salvar senha</button></form>`;
S['e-ajustes'] = () => shellE('', '', `${back('e-painel', 'Início')}<h2>Meus ajustes</h2><div class="two"><div class="stack">${cartaoLetra()}<form class="card stack" data-sub="meu-nome">${campo('Como você gosta de ser chamado', 'apelido', E().apelido || '', { req: 1, max: 80 })}<button class="btn dark sm" style="justify-self:start">Salvar</button><p class="mut sm">E-mail de acesso: ${esc(E().email)}</p></form><div class="card stack"><h3>Como você prefere participar?</h3>${modoHTML()}</div>${st.ver ? '' : senhaForm()}</div><div class="stack">${cartaoAvisos() || (st.push ? `<div class="card rowx">${ck(1)}<b>Avisos ativos neste aparelho</b>${btnA('push-tira', 'Desligar', 'soft sm sp')}</div>` : '')}${instalar()}<div class="card stack"><h3>Seus dados</h3><p class="mut sm">Só você e ${esc(MN())} veem o que está aqui. Nenhum outro mentorado tem acesso.</p>${st.ver ? '' : btnA('sair', 'Sair deste aparelho', 'soft sm')}</div><p class="mut xs">Versão ${PP.versao}</p></div></div>`);

/* ---------- ações ---------- */
Object.assign(A, {
  letra: el => { guarda('letra', LETRAS[Math.max(0, Math.min(LETRAS.length - 1, LETRAS.indexOf(letra()) + +el.dataset.d))]); poeLetra(); drawRoutes(); },
  'ver-senha': el => { const i = $('[name=senha]', el.closest('form')), v = i.type === 'password'; i.type = v ? 'text' : 'password'; el.textContent = v ? 'Esconder senha' : 'Mostrar senha'; },
  'link-de-novo': () => { st.conv = null; render(); },
  'aceita-convite': () => { st.conv.passo = 1; render(); }, 'volta-convite': () => { st.conv.passo = 0; render(); },
  video: () => { const v = $('#boas-v'); v.controls = true; $('.portrait .cap').remove(); return v.play(); },
  'comeca-ponto': async () => { await rpc('salvar_perfil', { p_modo: E().modo, p_boas: true }); await carrega('mentorados'); go('e-ponto'); },
  pp: async el => {
    if (REC) await REC.para(); const n = st.pp + +el.dataset.d; bloqueia();
    if (n < PP_N) { st.pp = Math.max(0, n); F.sujo = true; agenda(); render(); return; }
    if (await audiosPendentes()) throw new Aviso('Um áudio ainda não subiu. Espere a internet melhorar e toque de novo.');
    if (!await confirma('Concluir o Ponto de Partida?', `Suas respostas vão para ${MN()} e não mudam mais.`, 'Concluir', { bad: false })) return;
    await prontoF(); await rpc('salvar_ponto', { p_respostas: F.r, p_audios: F.au, p_bloco: st.pp, p_concluir: true }, 1); limpaF(); await carrega('ponto', 'mapas', 'historico'); go('e-painel'); toast(`Ponto de Partida enviado para ${esc(MN())}`);
  },
  'pp-depois': async () => { if (REC) await REC.para(); F.sujo = true; await sincF().catch(() => {}); await carrega('ponto').catch(() => {}); go('e-painel'); toast('Tudo salvo. Você continua de onde parou.'); },
  ouvir: () => { const B = window.PPQ[st.pp], u = new SpeechSynthesisUtterance(B.t + '. ' + (B.mapa ? 'Em cada área, isso hoje te dá força ou te trava? ' + AREAS_M.join(', ') : B.items.map(x => x.p + (x.o ? ' ' + x.o.join('. ') : '')).join(' '))); u.lang = 'pt-BR'; speechSynthesis.cancel(); speechSynthesis.speak(u); },
  mic: el => { bloqueia(); const k = el.dataset.k, f = F, m = el.dataset.m; if (window.speechSynthesis) speechSynthesis.cancel(); const de = el.innerHTML;
    return gravar(k + m, m, {
      pinta: t => { const b = $(`.mic[data-k="${k}"][data-m="${m}"]`); if (!b) return; b.classList.toggle('rec', !!t); b.innerHTML = t ? '<i></i> ' + t : de; },
      texto: t => { const g = vivo(f); g.r[k] = [g.r[k], t].filter(Boolean).join(' '); const a = g === F && $(`textarea[data-k="${k}"]`); if (a) a.value = g.r[k]; mudou(g); },
      fim: async (b, s, tipo) => { toast('Guardando seu áudio…'); const au = { path: await mandaAudio(b, tipo, U.eu.id), dur: s }, g = vivo(f); g.au[k] = au; mudou(g); const x = g === F && $(`[data-au="${k}"]`); if (x) x.innerHTML = auHTML(k); toast(g.r[k] ? 'Áudio guardado. Você pode corrigir o texto.' : 'Áudio guardado'); } }); },
  'tira-audio': el => { delete F.au[el.dataset.k]; $(`[data-au="${el.dataset.k}"]`).innerHTML = ''; mudou(); },
  tocar: el => tocar(el),
  'abrir-arq': async el => { const u = await link('pp-arquivos', el.dataset.p), a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.click(); },
  caminho: async el => { const v = el.dataset.v; await rpc('responder_caminho', { p_id: el.dataset.id, p_resposta: v }, 1); await carrega('caminhos', 'mensagens', 'historico'); go(v === 'aceito' ? 'e-painel' : 'e-conversa'); toast(v === 'aceito' ? `Aceite registrado: ${brA(hoje())}, versão ${cam().versao}` : `Mensagem enviada para ${esc(MN())}`); },
  anexo: async el => { const f = F, t = el.dataset.t; bloqueia(); if (f.anx.length >= 10) throw new Aviso('O limite é de 10 anexos.'); let x;
    if (t === 'link') { const u = prompt2(); x = await u; } else x = await anexa(U.eu.id, t === 'foto');
    if (x) { const g = vivo(f); g.anx.push(x); mudou(g); if (g === F && $('#anx')) $('#anx').innerHTML = g.anx.map((a, i) => anexo(a, ['tira-anexo', i])).join(''); } },
  'tira-anexo': el => { F.anx.splice(+el.dataset.i, 1); mudou(); $('#anx').innerHTML = F.anx.map((a, i) => anexo(a, ['tira-anexo', i])).join(''); },
  entregar: async el => { if (REC) await REC.para(); if (!Object.values(F.r).some(v => String(v).trim()) && !Object.keys(F.au).length && !F.anx.length) throw new Aviso('Responda pelo menos uma pergunta, por texto ou falando.');
    if (await audiosPendentes()) throw new Aviso('Um áudio ainda não subiu. Espere a internet melhorar e toque de novo.');
    await prontoF(); await rpc('salvar_resposta', { p_id: el.dataset.id, p_respostas: F.r, p_audios: F.au, p_anexos: F.anx, p_enviar: true }, 1); limpaF(); await carrega('atividades', 'respostas', 'historico'); render(); scrollTo(0, 0); toast(`Enviado para ${esc(MN())}`); },
  relato: async el => { if (REC) await REC.para(); await prontoF(); const { c = '', ...r } = F.r; if (![...Object.values(r), c].some(v => v.trim()) && !Object.keys(F.au).length) throw new Aviso('Responda pelo menos uma pergunta.');
    if (await audiosPendentes()) throw new Aviso('Um áudio ainda não subiu. Tente de novo com sinal melhor.');
    await rpc('enviar_relato', { p_semana: el.dataset.s, p_respostas: r, p_audios: F.au, p_compromisso: c }, 1); poeD('relatos', { mentorado_id: E().id, semana: el.dataset.s, respostas: r, audios: F.au, compromisso: c }, x => x.mentorado_id === E().id && x.semana === el.dataset.s); limpaF(); await carrega('relatos', 'historico'); go('e-painel'); toast('Relato enviado'); },
  auto: async () => { if (REC) await REC.para(); await prontoF(); const it = comps().filter(c => F.r['n' + c.id]).map(c => ({ id: c.id, valor: +F.r['n' + c.id], exemplo: F.r['e' + c.id] || '', melhoria: F.r['p' + c.id] || '', ...(F.au['e' + c.id] && { audio: { path: F.au['e' + c.id].path } }) })); if (!it.length) throw new Aviso('Dê pelo menos uma nota.');
    if (await audiosPendentes()) throw new Aviso('Um áudio ainda não subiu. Tente de novo com sinal melhor.');
    await rpc('enviar_auto', { p_itens: it }, 1); limpaF(); await carrega('notas_comp', 'historico'); go('e-evolucao'); toast('Autoavaliação registrada'); },
  mapa: async () => { if (!Object.keys(F.r.mapa || {}).length) throw new Aviso('Marque pelo menos uma área.'); await rpc('refazer_mapa', { p_areas: F.r.mapa, p_texto: F.r.mapa_t || '' }, 1); limpaF(); await carrega('mapas', 'historico'); go('e-evolucao'); toast('Registrado. Compare com o início aqui embaixo.'); },
  agenda: el => { st.ag = el.dataset.id; renderLayer(); },
  ics: () => { const e = pega('encontros', st.ag), f = new Date(+dt(e.quando) + e.duracao * 6e4); baixa(`encontro-${e.numero}.ics`, ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Proximo Passo//PT', 'BEGIN:VEVENT', `UID:${e.id}@proximo-passo`, `DTSTAMP:${utc(Date.now())}`, `DTSTART:${utc(e.quando)}`, `DTEND:${utc(f)}`, `SUMMARY:${icsTxt('Mentoria: encontro ' + e.numero)}`, `DESCRIPTION:${icsTxt(e.titulo + (e.link ? '\n' + e.link : ''))}`, 'BEGIN:VALARM', 'TRIGGER:-PT60M', 'ACTION:DISPLAY', 'DESCRIPTION:Encontro da mentoria', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), 'text/calendar'); st.ag = null; renderLayer(); }
});
/* pede um link numa janelinha própria */
function prompt2() {
  return new Promise(r => { const m = $('#modal'); m.innerHTML = `<div class="modal"><form class="in" role="dialog" aria-modal="true" aria-label="Colar link"><h2>Colar link</h2>${campo('Endereço', 'u', '', { t: 'url', ph: 'https://', max: 1000, req: 1 })}${campo('Nome (opcional)', 'n', '', { max: 120 })}<p class="erro" role="alert"></p><div class="rowx"><button type="button" class="btn soft" id="md-n">Cancelar</button><button class="btn gold sp">Adicionar</button></div></form></div>`;
    const fim = v => { m.innerHTML = ''; r(v); }; $('#md-n').onclick = () => fim(null); $('form', m).onsubmit = e => { e.preventDefault(); const v = FORM(e.target), u = urlOk(v.u); if (!u) { $('.erro', m).textContent = 'O link precisa começar com https://'; return; } fim({ n: v.n || new URL(u).hostname, u }); }; $('[name=u]', m).focus(); });
}
