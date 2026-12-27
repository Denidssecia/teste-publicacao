/* Sermão Estruturado: banco de dados (Supabase), login e instalação.
   Imita a interface de nuvem que o app já usa (claude.use('db'|'user')),
   então o resto do app não muda. */
(function(){
  var URL_SB='https://axhkmgomqbbigzmfpzqs.supabase.co', KEY_SB='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF4aGttZ29tcWJiaWd6bWZwenFzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUzNzk2MjMsImV4cCI6MjExMDk1NTYyM30.jHpcwGIkqgzi5pA46qLp5YuTOZvVMu39vb1ipkuyba4', TABELA='sermao_docs';
  var sb=null;
  try{sb=window.supabase.createClient(URL_SB,KEY_SB,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'sermao-auth'}})}catch(e){}

  /* ---------- estilo das telas de conta e instalação ---------- */
  var css=document.createElement('style');
  css.textContent=
   '#ctaBtn{flex:0 0 auto!important;min-width:0!important;padding:0 14px!important}'+
   '.nv-ov{position:fixed;inset:0;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;z-index:9999;padding:16px}'+
   '.nv-ov.on{display:flex}'+
   '.nv-box{background:var(--card);color:var(--ink);border:1px solid var(--line);border-top:4px solid var(--acc);border-radius:14px;max-width:420px;width:100%;padding:18px;font:16px/1.5 system-ui,sans-serif}'+
   '.nv-box h2{font-family:Georgia,serif;color:var(--acc);margin:0 0 6px;font-size:22px}'+
   '.nv-box p{margin:6px 0 12px;color:var(--mut);font-size:14px}'+
   '.nv-box input{width:100%;font-size:16px;padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin:4px 0 10px}'+
   '.nv-box button{min-height:44px;border-radius:10px;border:1px solid var(--line);background:transparent;color:var(--ink);font-size:15px;padding:0 14px;cursor:pointer}'+
   '.nv-box button.ouro{background:var(--acc);color:var(--on);border-color:var(--acc);font-weight:700}'+
   '.nv-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}'+
   '.nv-msg{min-height:20px;font-size:14px;color:var(--warn);margin:4px 0}'+
   '.nv-msg.ok{color:var(--ok)}'+
   '#instCard{position:fixed;left:10px;right:10px;bottom:10px;z-index:9000;max-width:520px;margin:0 auto;background:var(--card);border:1px solid var(--acc);border-radius:14px;padding:12px 14px;box-shadow:0 8px 30px rgba(0,0,0,.4);font:15px/1.45 system-ui,sans-serif;color:var(--ink);display:none}'+
   '#instCard b{color:var(--acc)}#instCard .nv-row{margin-top:8px}'+
   '#instCard button{min-height:40px;border-radius:10px;border:1px solid var(--line);background:transparent;color:var(--ink);padding:0 12px;font-size:14px}'+
   '#instCard button.ouro{background:var(--acc);color:var(--on);border-color:var(--acc);font-weight:700}'+
   '#instDiag{font-size:13px;margin-top:8px;display:none}#instDiag div{margin:2px 0}'+
   'body.modo-pregar #instCard{display:none!important}'+
   '@media (max-width:600px){#instCard{left:8px;right:8px;bottom:8px;padding:10px 12px;font-size:14px}#instCard .small{font-size:13px}#instCard button{min-height:36px;padding:0 10px;font-size:13px}}';
  document.head.appendChild(css);

  /* ---------- usuário ---------- */
  var resolveUser, userP=new Promise(function(r){resolveUser=r}), usuario=null;
  /* cada conta tem os seus sermões neste aparelho: ao trocar de conta, os da anterior ficam guardados e não se misturam */
  var DA_CONTA=['sermao-estruturado-v1','sermao-ilustracoes-v1','sermao-base','sermao-apagados','sermao-fila-pregar','pulpito-v1','pulpito-sync','pulpito-tempo','pulpito-v1-antes-nuvem'];
  function trocaConta(id){try{var d=localStorage.getItem('sermao-dono');if(d===id)return false;localStorage.setItem('sermao-dono',id);if(!d)return false;
    window.__trocando=true;DA_CONTA.forEach(function(k){var v=localStorage.getItem(k),g=localStorage.getItem(k+'@'+id);if(v!=null)localStorage.setItem(k+'@'+d,v);if(g!=null){localStorage.setItem(k,g);localStorage.removeItem(k+'@'+id)}else localStorage.removeItem(k)});
    location.reload();return true}catch(e){return false}}
  function aoEntrar(u){if(!u)return;if(!usuario&&trocaConta(u.id))return;window.__semSessao=false;var primeiro=!usuario;usuario=u;resolveUser(u);fechaLogin();atualizaConta();if(primeiro)try{localStorage.setItem('sermao-ja-entrou','1')}catch(e){}}

  /* ---------- coleção (doc/set/delete/onSnapshot) sobre a tabela ---------- */
  function colecao(uid){
    return {
      doc:function(id){return {
/* le devolve o conteúdo e a versão da linha; troca só grava se a linha ainda for aquela versão (dois aparelhos ao mesmo tempo não se atropelam) */
        le:async function(){var r=await sb.from(TABELA).select('id,data,updated_at').eq('user_id',uid).eq('id',String(id)).limit(1);if(r.error)throw r.error;var l=(r.data||[]).find(function(x){return x.id===String(id)});return l?{v:l.data,ver:l.updated_at}:{v:null,ver:null}},
        troca:async function(v,ver){var q=new Date().toISOString(),r;
          if(ver==null){r=await sb.from(TABELA).insert({user_id:uid,id:String(id),data:v,updated_at:q}).select('id');if(r.error&&r.error.code==='23505')return false}
          else r=await sb.from(TABELA).update({data:v,updated_at:q}).eq('user_id',uid).eq('id',String(id)).eq('updated_at',ver).select('id');
          if(r.error)throw r.error;return !!(r.data&&r.data.length)},
        set:async function(v){var r=await sb.from(TABELA).upsert({user_id:uid,id:String(id),data:v,updated_at:new Date().toISOString()});if(r.error)throw r.error},
        delete:async function(){var r=await sb.from(TABELA).delete().eq('user_id',uid).eq('id',String(id));if(r.error)throw r.error}
      }},
      onSnapshot:function(cb,erro){
        var mapa=new Map(),pronto=false,carregando=false,denovo=false;
        function emite(rem){cb({docs:Array.from(mapa,function(p){return {id:p[0],data:function(){return p[1]}}}),docChanges:function(){return rem.map(function(id){return {type:'removed',doc:{id:id}}})},metadata:{fromCache:false}})}
        async function carrega(){
          if(carregando){denovo=true;return}carregando=true;
          try{
            var r=await sb.from(TABELA).select('id,data').eq('user_id',uid).limit(5000);
            if(r.error){if(!pronto&&erro)erro(r.error);return}
            var novo=new Map();r.data.forEach(function(x){novo.set(x.id,x.data)});
            var rem=[];mapa.forEach(function(v,k){if(!novo.has(k))rem.push(k)});
            var mudou=!pronto||rem.length||r.data.some(function(x){return JSON.stringify(mapa.get(x.id))!==JSON.stringify(x.data)});
            mapa=novo;pronto=true;if(mudou)emite(rem);
          }catch(e){if(!pronto&&erro)erro(e)}
          finally{carregando=false;if(denovo){denovo=false;carrega()}}
        }
        carrega();
        try{
          sb.channel('sermao-'+uid).on('postgres_changes',{event:'*',schema:'public',table:TABELA,filter:'user_id=eq.'+uid},function(p){
            if(p.eventType==='DELETE'){var id=p.old&&p.old.id;if(id&&mapa.has(id)){mapa.delete(id);emite([id])}else carrega()}
            else if(p.new&&p.new.id){mapa.set(p.new.id,p.new.data);emite([])}
          }).subscribe(function(st){if(st==='SUBSCRIBED'&&pronto)carrega()});
        }catch(e){}
        setInterval(function(){if(!document.hidden)carrega()},45000);
        document.addEventListener('visibilitychange',function(){if(!document.hidden)carrega()});
        window.addEventListener('online',carrega);
        return function(){};
      }
    };
  }

  /* baixar arquivos (PDF, .txt, .md, backup) direto no aparelho */
  var baixador={save:async function(o){
    var pdf=/\.pdf$/i.test(o.filename),b=(o.data instanceof ArrayBuffer)?new Blob([o.data],{type:pdf?'application/pdf':'application/octet-stream'}):new Blob([String(o.data)],{type:'text/plain;charset=utf-8'});
    var u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=o.filename;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},5000)}};

  /* assistente: IA do próprio servidor (sermao-ia.js), só para quem entrou na conta */
  async function assistente(prompt,op){
    var s=(await sb.auth.getSession()).data.session,r;if(!s)throw {code:'sem_login'};
    try{r=await fetch('api/ia',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+s.access_token},body:JSON.stringify({prompt:prompt,json:!!(op&&op.json)}),signal:op&&op.signal})}
    catch(e){throw {code:e&&e.name==='AbortError'?'cancelled':'sem_internet'}}
    var d=await r.json().catch(function(){return {}});if(!r.ok||!d.texto)throw {code:d.codigo||'falha'};
    if(op&&op.onText)op.onText({text:d.texto});return {text:d.texto}}
  assistente.json=async function(prompt,op){
    var t=(await assistente(prompt,Object.assign({},op,{json:true}))).text;
    try{return JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1))}catch(e){throw {code:'invalid_json'}}};
  assistente.limits=async function(){return {images:false}};

  window.claude={use:async function(n){
    if(n==='downloads')return baixador;
    if(!sb)return null;
    if(n==='db'){var u=await userP;return {collection:function(){return colecao(u.id)}}}
    if(n==='user'){var u2=await userP;return {id:async function(){return u2.id},email:u2.email}}
    if(n==='sample'){await userP;return assistente}
    return null;
  }};

  /* ---------- tela de login ---------- */
  var ov=document.createElement('div');ov.className='nv-ov';ov.id='nvLogin';
  ov.innerHTML='<div class="nv-box" role="dialog" aria-modal="true" aria-labelledby="nvT">'+
   '<h2 id="nvT">Entrar</h2><p id="nvP">Entre para guardar seus sermões no banco de dados. Eles ficam salvos mesmo que o celular apague, e aparecem no tablet.</p>'+
   '<label class="small">E-mail<input id="nvEmail" type="email" autocomplete="email" inputmode="email"></label>'+
   '<label class="small">Senha<input id="nvSenha" type="password" autocomplete="current-password"></label>'+
   '<div class="nv-msg" id="nvMsg"></div>'+
   '<div class="nv-row"><button class="ouro" id="nvEntrar">Entrar</button><button id="nvCriar">Criar conta</button><button id="nvAgora">Agora não</button></div>'+
   '<div class="nv-row" style="margin-top:10px;align-items:center"><button id="nvEsqueci" style="border:0;padding:0;color:var(--mut);font-size:13px;min-height:32px">Esqueci a senha</button><a href="privacidade.html" target="_blank" rel="noopener" style="color:var(--mut);font-size:13px;margin-left:auto">Privacidade</a></div>'+
   '</div>';
  var conta=document.createElement('div');conta.className='nv-ov';conta.id='nvConta';
  conta.innerHTML='<div class="nv-box" role="dialog" aria-modal="true"><h2>Sua conta</h2><p id="nvCEm"></p>'+
   '<div class="nv-row"><button id="nvSair">Sair desta conta</button><button class="ouro" id="nvFecha">Fechar</button></div>'+
   '<div class="nv-row" style="margin-top:14px;border-top:1px solid var(--line);padding-top:12px"><button id="nvExcluir" style="color:var(--warn);border-color:var(--warn)">Excluir minha conta e meus sermões</button></div>'+
   '<div class="nv-msg" id="nvExMsg"></div><p style="font-size:12px;margin:4px 0 0"><a href="privacidade.html" target="_blank" rel="noopener" style="color:var(--mut)">Política de privacidade</a></p></div>';
  function $(id){return document.getElementById(id)}
  function msg(t,ok){var m=$('nvMsg');m.textContent=t||'';m.className='nv-msg'+(ok?' ok':'')}
  function abreLogin(){if(!sb)return;msg('');ov.classList.add('on');setTimeout(function(){try{$('nvEmail').focus()}catch(e){}},50)}
  function fechaLogin(){ov.classList.remove('on')}
  function traduz(e){var t=String(e&&e.message||e||'');
    if(/Invalid login/i.test(t))return 'E-mail ou senha incorretos.';
    if(/Email not confirmed/i.test(t))return 'Confirme o e-mail: abra a mensagem que chegou e toque no link. Depois entre aqui.';
    if(/already registered|already exists/i.test(t))return 'Esse e-mail já tem conta. Toque em Entrar.';
    if(/Password should be/i.test(t))return 'A senha precisa ter pelo menos 6 caracteres.';
    if(/fetch|network/i.test(t))return 'Sem internet agora. O app continua funcionando no aparelho.';
    return 'Não deu certo: '+t}
  function dados(){var e=$('nvEmail').value.trim(),s=$('nvSenha').value;if(!e||!s){msg('Preencha e-mail e senha.');return null}return {email:e,password:s}}
  async function entrar(){var d=dados();if(!d)return;msg('Entrando…',true);
    var r=await sb.auth.signInWithPassword(d);if(r.error){msg(traduz(r.error));return}aoEntrar(r.data.user)}
  async function criar(){var d=dados();if(!d)return;msg('Criando a conta…',true);
    var r=await sb.auth.signUp({email:d.email,password:d.password,options:{data:{app:'sermao'},emailRedirectTo:location.origin+location.pathname}});
    if(r.error){msg(traduz(r.error));return}
    if(r.data.session){aoEntrar(r.data.user);return}
    msg('Conta criada. Abra o e-mail que chegou, toque no link de confirmação e depois entre aqui.',true)}
  async function esqueci(){var e=$('nvEmail').value.trim();if(!e){msg('Digite o e-mail primeiro.');return}
    var r=await sb.auth.resetPasswordForEmail(e,{redirectTo:location.origin+location.pathname});msg(r.error?traduz(r.error):'Enviamos um link para trocar a senha.',!r.error)}
  function atualizaConta(){var b=$('ctaBtn');if(b)b.textContent=usuario?'Conta':'Entrar';var c=$('nvCEm');if(c&&usuario)c.textContent='Conectado como '+usuario.email+'. Seus sermões ficam salvos no banco de dados.'}

  /* ---------- cartão de instalação (padrão dos apps do Denilson) ---------- */
  var card=document.createElement('div');card.id='instCard';
  card.innerHTML='<b>Instale o app</b><div id="instTxt" class="small"></div>'+
   '<div class="nv-row"><button class="ouro" id="instBtn" style="display:none">Instalar</button><button id="instDiagB">Não aparece a opção? Ver diagnóstico</button><button id="instX">Depois</button></div><div id="instDiag"></div>';
  var promptEv=null;
  function instalado(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}
  function textoInst(){var ua=navigator.userAgent;
    if(/FBAN|FBAV|Instagram|WhatsApp|wv\)/i.test(ua))return 'Você abriu por dentro do WhatsApp/Instagram. Toque nos 3 pontinhos e escolha "Abrir no Chrome". Lá aparece a opção de instalar.';
    if(/iPhone|iPad/i.test(ua))return 'No Safari: toque em Compartilhar e depois em "Adicionar à Tela de Início".';
    if(promptEv)return 'Toque em Instalar para colocar o app na tela inicial, com ícone próprio.';
    return 'No Chrome: toque nos 3 pontinhos e escolha "Instalar app" (ou "Adicionar à tela inicial").'}
  function mostraCard(){if(instalado()){card.style.display='none';return}
    var adiado=0;try{adiado=+localStorage.getItem('sermao-inst-depois')||0}catch(e){}
    if(Date.now()-adiado<3*864e5){card.style.display='none';return}
    $('instTxt').textContent=textoInst();$('instBtn').style.display=promptEv?'':'none';card.style.display='block'}
  async function diag(){var d=$('instDiag'),L=[],ok=function(c,t){L.push((c?'✅ ':'❌ ')+t)};
    ok(location.protocol==='https:','Endereço seguro (https)');
    ok(!/FBAN|FBAV|Instagram|WhatsApp|wv\)/i.test(navigator.userAgent),'Aberto no navegador (não dentro do WhatsApp)');
    ok(/Chrome|CriOS|Safari/i.test(navigator.userAgent),'Chrome ou Safari');
    var man=null;try{man=await (await fetch('manifest.json',{cache:'no-store'})).json()}catch(e){}
    ok(!!man,'Manifesto do app');ok(!!(man&&man.icons&&man.icons.some(function(i){return /512/.test(i.sizes)})),'Ícone 512');
    var reg=null;try{reg=await navigator.serviceWorker.getRegistration()}catch(e){}
    ok(!!reg,'Service worker registrado');ok(!!(reg&&reg.active),'Service worker ativo');
    ok(!!promptEv||instalado(),'Chrome liberou a instalação');
    d.innerHTML='';L.forEach(function(t){var x=document.createElement('div');x.textContent=t;d.appendChild(x)});d.style.display='block'}

  function monta(){
    document.body.appendChild(ov);document.body.appendChild(conta);document.body.appendChild(card);
    var nav=document.querySelector('nav.tabs');
    if(nav&&sb){var b=document.createElement('button');b.id='ctaBtn';b.type='button';b.textContent='Entrar';b.setAttribute('aria-label','Conta');nav.appendChild(b);
      b.onclick=function(){if(usuario){atualizaConta();conta.classList.add('on')}else abreLogin()}}
    $('nvEntrar').onclick=entrar;$('nvCriar').onclick=criar;$('nvEsqueci').onclick=esqueci;
    $('nvAgora').onclick=function(){fechaLogin();try{sessionStorage.setItem('sermao-agora-nao','1')}catch(e){}};
    $('nvSenha').addEventListener('keydown',function(e){if(e.key==='Enter')entrar()});
    $('nvFecha').onclick=function(){conta.classList.remove('on')};
    $('nvSair').onclick=async function(){var b=this;b.disabled=true;b.textContent='Enviando o que falta…';var foi=true;try{foi=!window.sermaoEnvia||await window.sermaoEnvia()}catch(e){foi=false}
      if(!foi&&!b.dataset.arm){b.dataset.arm='1';b.disabled=false;b.textContent='Sem internet: sair mesmo assim? (fica salvo neste aparelho)';return}
      try{await sb.auth.signOut()}catch(e){}location.reload()};
    $('nvExcluir').onclick=async function(){var b=this,m=$('nvExMsg');
      if(!b.dataset.arm){b.dataset.arm='1';b.textContent='Toque de novo para APAGAR TUDO (não tem volta)';m.textContent='Antes, se quiser, copie um backup na tela inicial.';setTimeout(function(){b.dataset.arm='';b.textContent='Excluir minha conta e meus sermões'},8000);return}
      b.disabled=true;m.textContent='Apagando…';
      try{var r=await sb.from(TABELA).delete().eq('user_id',usuario.id);if(r.error)throw r.error;
        try{window.__trocando=true;DA_CONTA.concat('sermao-dono').forEach(function(k){localStorage.removeItem(k)})}catch(e){}
        try{await sb.auth.signOut()}catch(e){}
        alert('Pronto: seus sermões foram apagados da nuvem e deste aparelho. Para apagar também o e-mail de cadastro, peça pelo contato da Política de privacidade.');location.reload()}
      catch(e){b.disabled=false;m.textContent=traduz(e)}};
    $('instBtn').onclick=async function(){if(!promptEv)return;promptEv.prompt();try{await promptEv.userChoice}catch(e){}promptEv=null;mostraCard()};
    $('instDiagB').onclick=diag;
    $('instX').onclick=function(){try{localStorage.setItem('sermao-inst-depois',String(Date.now()))}catch(e){}card.style.display='none'};
    mostraCard();
    if(!sb)return;
    sb.auth.getSession().then(function(r){var s=r&&r.data&&r.data.session;
      if(s&&s.user)aoEntrar(s.user);
      else{var agora=false;try{agora=sessionStorage.getItem('sermao-agora-nao')==='1'}catch(e){}var jaFoi=false;try{jaFoi=localStorage.getItem('sermao-ja-entrou')==='1'}catch(e){}
        /* quem já usa o app não perde a tela (nem o púlpito) para o login: o aviso fica no topo */
        if(jaFoi){window.__semSessao=true;var bt=$('ctaBtn');if(bt)bt.textContent='⚠ Entrar';var st=document.getElementById('st');if(st)st.textContent='⚠ entre na conta para salvar na nuvem'}else if(!agora&&location.hash!=='#pregar')abreLogin()}});
    sb.auth.onAuthStateChange(function(ev,s){if(s&&s.user)aoEntrar(s.user);if(ev==='PASSWORD_RECOVERY'){abreLogin();msg('Digite a nova senha no campo Senha e toque em Entrar.',true);$('nvEntrar').onclick=async function(){var p=$('nvSenha').value;if(p.length<6){msg('A senha precisa ter pelo menos 6 caracteres.');return}var r=await sb.auth.updateUser({password:p});if(r.error)msg(traduz(r.error));else{fechaLogin();$('nvEntrar').onclick=entrar}}}});
  }
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();promptEv=e;mostraCard()});
  window.addEventListener('appinstalled',function(){promptEv=null;card.style.display='none'});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',monta);else monta();
  if('serviceWorker' in navigator)window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(function(){})});
})();
