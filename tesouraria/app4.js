"use strict";
/* ============ Supabase (login, banco, comprovantes) ============ */
const SB_URL='https://axhkmgomqbbigzmfpzqs.supabase.co';
const SB_KEY=window.TES_CHAVE;
let sb=null;
const BASE=location.origin+location.pathname;
const uuid=()=>{try{return crypto.randomUUID()}catch(e){return rid()+rid()}};
function erroSb(e){
  const m=(e&&e.message)||'';const x=new Error(m);
  if((e&&e.code==='42501')||/row-level security|permitid|não pode|é do pastor|Líder só pode/i.test(m)){x.code='invalid_argument';x.msg=/row-level security/i.test(m)?'':m}
  else x.code=e&&e.code;
  return x;
}
const dbSb={
  doc(path){const i=path.indexOf('/');const t=path.slice(0,i),id=path.slice(i+1);return{
    /* só grava por cima se ninguém mudou o registro desde que ele foi aberto */
    async set(data,ver){
      const v=ver||(t==='lancamentos'||t==='pedidos'?null:(S.ver[t]||{})[id]);const agora=new Date().toISOString();
      const q=v?sb.from(t).update({data,atualizado_em:agora}).eq('id',id).eq('atualizado_em',v):sb.from(t).insert({id,data,atualizado_em:agora});
      const {data:d,error}=await q.select('atualizado_em');
      if(error){if(error.code==='23505'){const e=new Error('conflito');e.code='conflito';throw e}throw erroSb(error)}
      if(!d||!d.length){const e=new Error('conflito');e.code='conflito';throw e}
      (S.ver[t]=S.ver[t]||{})[id]=d[0].atualizado_em;recarregar(t);return d[0].atualizado_em},
    async delete(ver){let q=sb.from(t).delete().eq('id',id);if(ver)q=q.eq('atualizado_em',ver);const {data:d,error}=await q.select('id');if(error)throw erroSb(error);
      if(!d||!d.length){const e=new Error('conflito');e.code='conflito';throw e}recarregar(t)}}},
  collection(t){return{doc:()=>({id:uuid()}),async add(row){const {error}=await sb.from(t).insert({data:row});if(error)throw erroSb(error);recarregar(t)}}}
};
const assetsSb={async upload(file){
  const ext=((file.name||'').split('.').pop()||'bin').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,5)||'bin';
  const path=`${S.uid}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
  const {error}=await sb.storage.from('comprovantes').upload(path,file,{contentType:file.type||undefined,upsert:false});
  if(error)throw error;return {id:path,url:'sb:'+path,contentType:file.type};
}};
const dlSb={async save({filename,data}){
  const blob=data instanceof Blob?data:new Blob([data],{type:/\.csv$/i.test(filename)?'text/csv;charset=utf-8':'application/octet-stream'});
  const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
}};
/* links de comprovante privados: troca "sb:caminho" por um link temporário */
const urlCache={};
async function hidratar(){
  if(!sb)return;
  for(const el of document.querySelectorAll('[src^="sb:"],[href^="sb:"]')){
    const attr=(el.getAttribute('src')||'').startsWith('sb:')?'src':'href';
    const path=el.getAttribute(attr).slice(3);el.setAttribute(attr,attr==='src'?'data:image/gif;base64,R0lGODlhAQABAAAAACw=':'#');
    const c=urlCache[path];
    if(c&&c.ate>Date.now()){el.setAttribute(attr,c.url);continue}
    try{const {data,error}=await sb.storage.from('comprovantes').createSignedUrl(path,3600);if(error)throw error;urlCache[path]={url:data.signedUrl,ate:Date.now()+3300000};el.setAttribute(attr,data.signedUrl)}
    catch(e){console.warn('comprovante',e)}
  }
}
new MutationObserver(()=>{if(sb)hidratar()}).observe(document.documentElement,{childList:true,subtree:true});

async function todas(t){let out=[],de=0;const n=1000;for(;;){const {data,error}=await sb.from(t).select('id,data,atualizado_em').order('id').range(de,de+n-1);if(error)throw error;out=out.concat(data||[]);if(!data||data.length<n)break;de+=n}return out}
async function carregarTabela(t){
  if(t==='membros'){
    const {data,error}=await sb.from('membros').select('*').order('criado_em');if(error)throw error;
    const antes=S.meuPapel+'|'+S.meuDepSb;
    S.membros=data||[];S.papeis={};S.names={};
    for(const m of S.membros){S.names[m.user_id]=m.nome||m.email||'';if(m.papel)S.papeis[m.user_id]={papel:m.papel,departamento:m.departamento||'',em:m.liberado_em}}
    const eu=S.membros.find(m=>m.user_id===S.uid);
    S.meuPapel=eu?eu.papel:null;S.meuDepSb=eu?eu.departamento:'';
    if(eu&&S.me)S.me.name=eu.nome||S.me.name;
    S.isOwner=S.meuPapel==='admin';if(!S.isOwner)S.sim=null;
    decidirPapel();
    if(S.ready&&antes!==S.meuPapel+'|'+S.meuDepSb)await Promise.all(['config','lancamentos','meses','pedidos','auditoria'].map(x=>carregarTabela(x).catch(()=>{})));
    return;
  }
  if(t==='auditoria'){
    if(!['admin','tesoureiro','fiscal'].includes(S.meuPapel)){S.audit=[];return}
    const {data,error}=await sb.from('auditoria').select('id,data').order('em',{ascending:false}).limit(200);if(error)throw error;
    S.audit=(data||[]).map(r=>({id:r.id,...r.data}));return;
  }
  const rows=await todas(t);S.ver[t]=Object.fromEntries(rows.map(r=>[r.id,r.atualizado_em]));
  if(t==='config'){const c=rows.find(r=>r.id==='igreja');S.temCfg=!!c;S.cfg={...DEFAULT_CFG,...(c?c.data:{})};return}
  if(t==='meses'){const m={};rows.forEach(r=>m[r.id]=r.data);S.meses=m;return}
  const docs=rows.map(r=>({...r.data,id:r.id,_v:r.atualizado_em}));
  if(t==='lancamentos')S.lanc=docs.filter(l=>l&&l.mes&&typeof l.valor==='number');
  if(t==='pedidos')S.pedidos=docs.filter(p=>p&&p.status&&typeof p.solicitado==='number');
}
const recPend={};const TABS=['membros','config','lancamentos','meses','pedidos','auditoria'];
/* última foto dos dados, para consultar sem internet */
let snapT;
function guardarFoto(){clearTimeout(snapT);snapT=setTimeout(()=>{if(!S.role||S.offline||S.sim)return;
  lsSet(KEY_SNAP,JSON.stringify({v:1,em:new Date().toISOString(),uid:S.uid,me:S.me,papel:S.meuPapel,membros:S.membros,cfg:S.cfg,lanc:S.lanc,meses:S.meses,pedidos:S.pedidos,audit:S.audit.slice(0,60)}))},800)}
function abrirFoto(){
  let f=null;try{f=JSON.parse(lsGet(KEY_SNAP)||'null')}catch(e){}
  if(!f||f.v!==1||!f.papel)return false;
  try{if(!localStorage.getItem('tes-auth'))return false}catch(e){return false}
  Object.assign(S,{sb:true,offline:true,canWrite:false,login:false,uid:f.uid,me:f.me,meuPapel:f.papel,isOwner:f.papel==='admin',membros:f.membros||[],cfg:{...DEFAULT_CFG,...f.cfg},lanc:f.lanc||[],meses:f.meses||{},pedidos:f.pedidos||[],audit:f.audit||[],snapEm:f.em,downloads:dlSb,papeis:{},names:{}});
  for(const m of S.membros){S.names[m.user_id]=m.nome||m.email||'';if(m.papel)S.papeis[m.user_id]={papel:m.papel,departamento:m.departamento||''}}
  decidirPapel();S.ready=true;render();return true;
}
addEventListener('online',()=>{if(S.offline)location.reload()});
function recarregar(t){
  if(!sb||!S.uid||S.offline||!TABS.includes(t))return;
  clearTimeout(recPend[t]);
  recPend[t]=setTimeout(async()=>{try{await carregarTabela(t);S.stale=false;guardarFoto()}catch(e){console.warn(t,e);S.stale=true}if(S.ready)renderSeguro()},250);
}
async function bootSb(session){
  const u=session.user;
  S.sb=true;S.uid=u.id;S.me={id:u.id,name:(u.user_metadata||{}).nome||'',email:u.email,avatarUrl:null};
  S.db=dbSb;S.assets=assetsSb;S.downloads=dlSb;S.user=null;S.canWrite=true;S.login=false;
  try{await carregarTabela('membros');
    if(!S.membros.some(m=>m.user_id===S.uid)){const {error}=await sb.rpc('pedir_acesso',{p_nome:S.me.name||''});if(error)console.warn('acesso',error.code);await carregarTabela('membros')}
    await Promise.all(['config','lancamentos','meses','pedidos','auditoria'].map(carregarTabela))}
  catch(e){console.warn(e);if(abrirFoto())return;S.stale=true}
  S.ready=true;render();guardarFoto();
  sb.channel('tesouraria').on('postgres_changes',{event:'*',schema:'public'},pl=>recarregar(pl.table)).subscribe();
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')['membros','config','lancamentos','meses','pedidos','auditoria'].forEach(recarregar)});
}

/* ---------- telas de login ---------- */
function telaLogin(){
  const cr=S.lgModo==='criar';
  return `<div class="center"><div class="card" style="width:100%">
    <div class="brand"><div class="brand-mark">${IC.mark}</div><div><div class="brand-name" style="color:var(--ink)">Igreja Prosseguir</div><div class="hint">Tesouraria</div></div></div>
    <div class="seg" role="group" aria-label="Acesso"><button type="button" data-act="lg-modo:entrar" aria-pressed="${!cr}">Entrar</button><button type="button" data-act="lg-modo:criar" aria-pressed="${cr}">Criar conta</button></div>
    <form id="lg-form" style="display:flex;flex-direction:column;gap:12px" novalidate>
      ${cr?'<label class="f" for="lg-nome">Seu nome<input type="text" id="lg-nome" autocomplete="name" maxlength="60" required></label>':''}
      <label class="f" for="lg-email">E-mail<input type="text" id="lg-email" inputmode="email" autocomplete="email" autocapitalize="off" required></label>
      <label class="f" for="lg-senha">Senha${cr?' (mínimo 8 caracteres)':''}<input type="password" id="lg-senha" autocomplete="${cr?'new-password':'current-password'}" required style="width:100%;border:1px solid var(--line);background:var(--surface);border-radius:10px;padding:10px 12px;font-size:15px;min-height:44px;color:var(--ink)"></label>
      <button class="btn primary" type="submit" id="lg-ok">${cr?'Criar minha conta':'Entrar'}</button>
    </form>
    <p class="hint" id="lg-msg" role="status"${S.lgErro?' style="color:var(--out)"':''}>${S.lgErro?esc(S.lgErro):cr?'Depois de criar a conta, o pastor libera o seu acesso e escolhe o seu papel.':''}</p>
    ${cr?'':'<button class="btn sm" data-act="lg-esqueci" style="align-self:flex-start">Esqueci minha senha</button>'}
  </div>${cardInstalar()}</div>`;
}
function msgLogin(t,erro){const m=$('#lg-msg');if(m){m.textContent=t;m.style.color=erro?'var(--out)':'var(--muted)'}}
function traduzErro(m){
  if(/Invalid login credentials/i.test(m))return 'E-mail ou senha incorretos.';
  if(/Email not confirmed/i.test(m))return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if(/already registered|already been registered/i.test(m))return 'Este e-mail já tem conta. Use a aba Entrar.';
  if(/Password should be at least/i.test(m))return 'A senha precisa ter pelo menos 8 caracteres.';
  if(/rate limit|security purposes/i.test(m))return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.';
  if(/valid email|invalid format/i.test(m))return 'Confira o e-mail digitado.';
  return 'Não foi possível concluir agora. Verifique a internet e tente de novo.';
}
document.addEventListener('submit',async e=>{
  if(e.target.id!=='lg-form')return;e.preventDefault();
  const email=$('#lg-email').value.trim().toLowerCase(),senha=$('#lg-senha').value;const bt=$('#lg-ok');
  if(!email||!senha){msgLogin('Preencha e-mail e senha.',true);return}
  bt.disabled=true;msgLogin('Aguarde…');
  if(S.lgModo==='criar'){
    const nome=$('#lg-nome').value.trim();if(!nome){msgLogin('Informe seu nome.',true);bt.disabled=false;return}
    if(senha.length<8){msgLogin('A senha precisa ter pelo menos 8 caracteres.',true);bt.disabled=false;return}
    const {data,error}=await sb.auth.signUp({email,password:senha,options:{data:{nome,app:'tesouraria'},emailRedirectTo:BASE}});
    if(error){msgLogin(traduzErro(error.message),true);bt.disabled=false;return}
    if(data.session){await bootSb(data.session);return}
    S.lgModo='entrar';render();msgLogin('Conta criada. Enviamos um link de confirmação para '+email+'. Confirme e depois entre aqui.');return;
  }
  const {data,error}=await sb.auth.signInWithPassword({email,password:senha});
  if(error){msgLogin(traduzErro(error.message),true);bt.disabled=false;return}
  await bootSb(data.session);
});
function abrirNovaSenha(){
  abrirFolha(`<div class="sheet-h"><h2>Criar nova senha</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    <label class="f" for="ns-s">Nova senha (mínimo 8 caracteres)<input type="password" id="ns-s" autocomplete="new-password" autofocus style="width:100%;border:1px solid var(--line);background:var(--surface);border-radius:10px;padding:10px 12px;font-size:15px;min-height:44px;color:var(--ink)"></label>
    <div class="sheet-actions"><button class="btn primary" id="ns-ok">Salvar nova senha</button></div>`,
  sh=>{sh.querySelector('#ns-ok').onclick=async()=>{const s=sh.querySelector('#ns-s').value;if(s.length<8){toast('A senha precisa ter pelo menos 8 caracteres.',true);return}
    const {error}=await sb.auth.updateUser({password:s});if(error){toast(traduzErro(error.message),true);return}fecharFolha();toast('Senha alterada.')}});
}

/* ---------- pessoas (Supabase) ---------- */
function cardPessoasSb(){
  const T=[...(S.membros||[])].sort((a,b)=>(a.nome||'').localeCompare(b.nome||''));
  const fila=T.filter(m=>!m.papel&&!m.excluido_em),com=T.filter(m=>m.papel),fora=T.filter(m=>m.excluido_em);
  const linha=(m,selo,bts)=>`<div class="pes"><b>${esc(m.nome||m.email)}${m.user_id===S.uid?' (você)':''}</b><small>${esc(m.email||'')}</small><div>${selo}</div>${bts?`<div class="pes-b">${bts}</div>`:''}</div>`;
  const id=m=>esc(m.user_id);
  return `<section class="card"><h2>Pessoas e níveis de acesso</h2>
    ${fila.length?`<h3>Aguardando sua resposta (${fila.length})</h3><div>${fila.map(m=>linha(m,'<span class="st warn">Sem acesso</span>',`<button class="btn sm primary" data-act="pessoa-edit:${id(m)}">Liberar</button><button class="btn sm danger" data-act="pessoa-excluir:${id(m)}">Excluir</button>`)).join('')}</div>`:'<p class="hint">Ninguém aguardando liberação.</p>'}
    <h3>Com acesso liberado (${com.length})</h3><div>${com.map(m=>linha(m,`<span class="st in">Liberado</span> <small>${esc(PAPEIS[m.papel].nome)}${m.papel==='lider'?' · '+esc(m.departamento):''}</small>`,m.user_id===S.uid?'':`<button class="btn sm" data-act="pessoa-edit:${id(m)}">Alterar papel</button><button class="btn sm danger" data-act="pessoa-excluir:${id(m)}">Excluir</button>`)).join('')}</div>
    ${fora.length?`<details><summary>Excluídos (${fora.length})</summary>${fora.map(m=>linha(m,'<span class="st muted">Excluído, sem acesso</span>',`<button class="btn sm" data-act="pessoa-voltar:${id(m)}">Trazer de volta</button>`)).join('')}</details>`:''}
    <p class="hint">Só aparece aqui quem criou conta ou entrou pela Tesouraria. Ninguém vê nada antes de você liberar.</p></section>`;
}
function abrirPessoaSb(id){
  const m=(S.membros||[]).find(x=>x.user_id===id);if(!m)return;
  let papel=m.papel||'tesoureiro';
  abrirFolha(`<div class="sheet-h"><h2>${m.papel?'Alterar acesso':'Liberar acesso'}</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    <p style="margin:0"><b>${esc(m.nome||'')}</b><br><small>${esc(m.email||'')}</small></p>
    <div class="f" style="gap:8px"><span>Papel</span>${Object.entries(PAPEIS).map(([k,v])=>`<label style="display:flex;gap:10px;align-items:flex-start;padding:10px;border:1px solid var(--line);border-radius:10px;color:var(--ink);font-weight:500"><input type="radio" name="p-papel" value="${k}" ${papel===k?'checked':''} style="margin-top:3px"><span><b style="font-weight:700">${esc(v.nome)}</b><br><small>${esc(v.desc)}</small></span></label>`).join('')}</div>
    <label class="f" for="p-dep" id="p-depw">Departamento do líder<select id="p-dep">${S.cfg.departamentos.map(d=>`<option ${m.departamento===d?'selected':''}>${esc(d)}</option>`).join('')}</select></label>
    <div class="sheet-actions">${m.papel?'<button class="btn danger" id="p-rem">Remover acesso</button>':`<button class="btn danger" data-act="pessoa-excluir:${esc(m.user_id)}">Excluir</button>`}<button class="btn primary" id="p-ok">Salvar</button></div>`,
  sh=>{
    const depw=sh.querySelector('#p-depw');const upd=()=>{papel=sh.querySelector('input[name=p-papel]:checked').value;depw.hidden=papel!=='lider'};
    sh.querySelectorAll('input[name=p-papel]').forEach(r=>r.onchange=upd);upd();
    const salvar=async(dados,log)=>{const {error}=await sb.from('membros').update(dados).eq('user_id',id);if(error){toast(erroSb(error).msg||'Não foi possível salvar agora.',true);return}
      registrar(log[0],log[1],'');fecharFolha();toast('Acesso salvo.');recarregar('membros')};
    sh.querySelector('#p-ok').onclick=()=>salvar({papel,departamento:papel==='lider'?sh.querySelector('#p-dep').value:'',liberado_em:new Date().toISOString()},['Liberou acesso',`${m.nome||m.email} como ${PAPEIS[papel].nome}`]);
    const rem=sh.querySelector('#p-rem');if(rem)rem.onclick=()=>salvar({papel:null,departamento:''},['Removeu acesso',m.nome||m.email]);
  });
}

async function excluirPessoa(id){
  const m=(S.membros||[]).find(x=>x.user_id===id);if(!m)return;
  const r=await confirmar({titulo:'Excluir da Tesouraria?',texto:`<b>${esc(m.nome||m.email||'')}</b> sai da lista${m.papel?' e perde o acesso na hora. O que ela já lançou continua no histórico':''}. Se tentar entrar de novo, continua sem ver nada e não volta para a fila. A conta dela nos outros apps não muda.`,botao:'Excluir',perigo:true});if(!r.ok)return;
  const {data,error}=await sb.from('membros').update({excluido_em:new Date().toISOString()}).eq('user_id',id).select('user_id');if(error||!data||!data.length){toast((error&&erroSb(error).msg)||'Não consegui excluir agora. Verifique a internet e tente de novo.',true);return}
  registrar('Excluiu pessoa',m.nome||m.email||'','');toast('Pessoa excluída.');recarregar('membros');
}
async function voltarPessoa(id){
  const m=(S.membros||[]).find(x=>x.user_id===id);if(!m)return;
  const {data,error}=await sb.from('membros').update({excluido_em:null}).eq('user_id',id).select('user_id');if(error||!data||!data.length){toast('Não consegui agora. Tente de novo.',true);return}
  registrar('Trouxe pessoa de volta',m.nome||m.email||'','');toast('Voltou para a fila. Agora escolha o papel.');recarregar('membros');
}

/* ============ inicialização ============ */
async function boot(){
  S.mes=mesAtual();
  if(!ehPrevia()&&location.hash!=='#demo'&&!window.supabase&&abrirFoto())return;
  if(!ehPrevia()&&location.hash!=='#demo'&&window.supabase&&window.supabase.createClient){
    sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{storageKey:'tes-auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    sb.auth.onAuthStateChange(ev=>{if(ev==='PASSWORD_RECOVERY')setTimeout(abrirNovaSenha,400);if(ev==='SIGNED_OUT'&&S.uid)location.reload()});
    const h=new URLSearchParams(location.hash.slice(1));const erroUrl=h.get('error_description');
    if(navigator.onLine===false&&abrirFoto())return;
    let session=null;try{session=(await Promise.race([sb.auth.getSession(),new Promise((_,x)=>setTimeout(()=>x(new Error('tempo')),12000))])).data.session}catch(e){console.warn(e);if(abrirFoto())return}
    if(!session){S.login=true;S.lgModo='entrar';S.ready=true;if(erroUrl){S.lgErro=/expired|invalid/i.test(erroUrl)?'O link expirou ou já foi usado. Entre com e-mail e senha ou peça um novo link.':'Não consegui usar este link. Entre com e-mail e senha.';history.replaceState(null,'',location.pathname)}render();return}
    if(location.hash&&/access_token|type=/.test(location.hash))history.replaceState(null,'',location.pathname);
    await bootSb(session);return;
  }
  const [db,user,assets,downloads]=await Promise.all([use('db'),use('user'),use('assets'),use('downloads')]);
  S.db=db;S.user=user;S.assets=assets;S.downloads=downloads;
  if(user){
    try{S.me=await user.me();S.uid=S.me.id;S.isOwner=!!S.me.isOwner;const cw=await user.can('data.write');S.canWrite=(cw===null||cw===undefined)?true:!!cw}catch(e){}
  }
  if(!db){
    S.demo=true;if(!downloads&&!ehPrevia())S.downloads=dlSb;S.role='admin';S.canWrite=true;S.ready=true;
    S.cfg={...DEFAULT_CFG,saldoInicial:1250000,saldoInicialMes:addMes(mesAtual(),-3)};
    const pe=montarPedidosExemplo();
    S.lanc=[...montarExemplos(),...pe.lancs];S.pedidos=pe.pedidos;
    render();return;
  }
  const timer=setTimeout(()=>{S.stale=true;if(!S.ready){S.ready=true;decidirPapel()}render()},10000);
  const pronto=()=>{if(S.ready)return;if(S.loaded.papeis&&S.loaded.cfg&&S.loaded.lanc){S.ready=true;clearTimeout(timer);decidirPapel();render()}};
  const onErr=(e)=>{console.warn(e);S.stale=true;if(!S.ready){S.ready=true;decidirPapel()}clearTimeout(timer);render()};
  db.doc('config/igreja').onSnapshot(s=>{S.cfg={...DEFAULT_CFG,...(s.exists?s.data():{})};S.loaded.cfg=true;if(!s.metadata.fromCache)S.stale=false;pronto();if(S.ready)renderSeguro()},onErr);
  db.doc('config/papeis').onSnapshot(s=>{S.papeis=(s.exists&&s.data().membros)||{};S.loaded.papeis=true;decidirPapel();pronto();if(S.ready)renderSeguro()},onErr);
  db.collection('lancamentos').onSnapshot(s=>{S.lanc=s.docs.map(d=>({id:d.id,...d.data()})).filter(l=>l&&l.mes&&typeof l.valor==='number');S.loaded.lanc=true;if(!s.metadata.fromCache)S.stale=false;pronto();if(S.ready)renderSeguro()},onErr);
  db.collection('meses').onSnapshot(s=>{const m={};s.docs.forEach(d=>m[d.id]=d.data());S.meses=m;S.loaded.meses=true;if(S.ready)renderSeguro()},onErr);
  db.collection('pedidos').onSnapshot(s=>{S.pedidos=s.docs.map(d=>({id:d.id,...d.data()})).filter(p=>p&&p.status&&typeof p.solicitado==='number');if(S.ready)renderSeguro()},e=>console.warn('pedidos',e));
  db.collection('auditoria').orderBy('em','desc').limit(200).onSnapshot(s=>{S.audit=s.docs.map(d=>({id:d.id,...d.data()}));if(S.ready&&(S.view==='mes'))renderSeguro()},()=>{});
}
function decidirPapel(){
  if(S.isOwner||S.demo){S.role=S.sim?S.sim.papel:'admin';return}
  else{const p=S.papeis[S.uid];S.role=p&&PAPEIS[p.papel]?p.papel:null}
}
/* não re-renderiza enquanto o usuário digita num campo da página (só a lista) */
function renderSeguro(){
  const a=document.activeElement;
  if(a&&a.closest&&a.closest('#main')&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)){if(a.id==='f-busca'){const l=$('#lista');if(l)l.innerHTML=listaHTML()}return}
  render();
}
window.addEventListener('load',()=>{if(S.ready)renderSeguro();if(!ehPrevia()&&'serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(e=>console.warn('sw',e))});
boot();
