/* Sermão Estruturado v3: boas-vindas, Ajustes, enviar/receber sermão, novidades, aviso sem internet.
   Usa as funções do app principal (h, S, render, toast, uid, gravar, guardaLocal, agenda, texto, METODOS). */
const APP_VERSAO='3.4';
const NOVIDADES=[
 'Celular e tablet: se o mesmo sermão mudar nos dois, nenhuma versão se perde; a outra vira cópia',
 'Remover ponto, excluir sermão e distribuir ideias agora têm “Desfazer”',
 'O assistente funciona no método Temático e não repete o que já está nos passos',
 'Toda referência bíblica vira um botão 📖 do YouVersion, em qualquer passo e no Pregar',
 'Preparar: os campos ficam no alto da tela. Pregar no celular: mais texto e menos botões',
 'Dá para trocar o método de um sermão e trazer para o Preparar o que só existia no Pregar'
];
const LINK_APP='https://publicacao.denilson-prosseguir.workers.dev/sermao/';

/* ---------- preferências ---------- */
function prefs(){try{return JSON.parse(localStorage.getItem('sermao-prefs')||'{}')||{}}catch(e){return {}}}
function setPref(k,v){const p=prefs();p[k]=v;try{localStorage.setItem('sermao-prefs',JSON.stringify(p))}catch(e){}}
function aplicaLetra(){const z={normal:1,grande:1.12,maior:1.25}[prefs().letra||'normal']||1;const a=document.getElementById('app');if(a)a.style.zoom=z}
function temaAtual(){try{return (JSON.parse(localStorage.getItem('pulpito-v1')||'{}')||{}).theme==='light'?'light':'dark'}catch(e){return 'dark'}}
function mudaTema(t){
 const f=document.getElementById('pregar');
 try{if(f&&f.contentWindow)f.contentWindow.postMessage({tipo:'se-tema',theme:t},'*')}catch(e){}
 try{const o=JSON.parse(localStorage.getItem('pulpito-v1')||'{}')||{};o.theme=t;localStorage.setItem('pulpito-v1',JSON.stringify(o))}catch(e){}
 document.documentElement.classList.toggle('light',t==='light');
 const mt=document.querySelector('meta[name=theme-color]');if(mt)mt.content=t==='light'?'#f6f3ea':'#101826';
 setTimeout(aplicaTema,400)}
function instaladoApp(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}

/* ---------- compartilhar ---------- */
async function compartilha(o){
 if(navigator.share){try{await navigator.share(o);return true}catch(e){if(e&&e.name==='AbortError')return true}}
 return false}
function enviarApp(){
 const t='Estou usando o Sermão Estruturado para preparar e pregar sermões com método (Robinson, Lowry, Chapell e Stott). Funciona no celular e no tablet, até sem internet:';
 compartilha({title:'Sermão Estruturado',text:t,url:LINK_APP}).then(ok=>{if(!ok)window.open('https://wa.me/?text='+encodeURIComponent(t+' '+LINK_APP),'_blank','noopener')})}
function pacoteSermao(s){const c=JSON.parse(JSON.stringify(s));delete c.hist;delete c.ensaios;
 return JSON.stringify({tipo:'sermao-estruturado',versao:1,de:prefs().nome||'',enviado:new Date().toISOString().slice(0,10),sermoes:[c]})}
function nomeArq(s){return 'sermao-'+String(s.titulo||'sem-titulo').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)+'.txt'}
function textoEnvio(s){const n=prefs().nome;return texto(s)+'\n\n—\n'+(n?'Enviado por '+n+' · ':'')+'Feito no app Sermão Estruturado: '+LINK_APP}
function dlgEnviar(s){
 const box=h('div',{class:'nv-box',role:'dialog','aria-modal':'true'},
  h('h2',{},'Enviar sermão'),
  h('p',{},'“'+(s.titulo||'Sem título')+'”. Escolha como seu amigo vai receber:'),
  h('div',{class:'opt'},h('button',{class:'ouro',onclick:async()=>{fecha();const t=textoEnvio(s);if(!await compartilha({title:s.titulo||'Sermão',text:t}))window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank','noopener')}},'💬 Como texto, para ler'),
   h('small',{},'Vai pelo WhatsApp como mensagem. Bom para quem não tem o app.')),
  h('div',{class:'opt'},h('button',{onclick:async()=>{fecha();const dado=pacoteSermao(s),nm=nomeArq(s);let ok=false;
     try{const f=new File([dado],nm,{type:'text/plain'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:s.titulo||'Sermão',text:'Sermão para importar no app Sermão Estruturado ('+LINK_APP+'). Abra o app, vá em Ajustes > Receber sermão.'});ok=true}}catch(e){if(e&&e.name==='AbortError')ok=true}
     if(!ok){baixar(nm,dado);toast('Arquivo salvo. Envie para o amigo pelo WhatsApp.')}}},'📎 Como arquivo, para importar'),
   h('small',{},'O amigo abre no app dele e o sermão chega completo, com todos os passos.')),
  h('div',{class:'nv-row',style:'justify-content:flex-end;margin-top:10px'},h('button',{onclick:()=>fecha()},'Cancelar')));
 const ov=h('div',{class:'nv-ov on'},box);
 function fecha(){ov.remove()}
 ov.addEventListener('click',e=>{if(e.target===ov)fecha()});
 document.body.appendChild(ov)}
function importaPacote(txt){
 let d;try{d=JSON.parse(String(txt||'').trim())}catch(e){toast('Não reconheci esse arquivo');return 0}
 const arr=Array.isArray(d)?d:(d&&d.sermoes);if(!Array.isArray(arr)){toast('Não reconheci esse arquivo');return 0}
 const de=d&&d.de?String(d.de).slice(0,40):'';let n=0;
 arr.forEach(x=>{if(!ehObj(x))return;const c=saneia(Object.assign(JSON.parse(JSON.stringify(x)),{id:uid()}));if(!c)return;
  delete c.copiaDe;c.status='rascunho';c.recebido={de:de,em:Date.now()};c.atualizado=c.criado=Date.now();delete c.rv;delete c.exemplo;
  if(de)c.titulo=(c.titulo||'Sem título')+' (de '+de+')';
  S.lista.push(c);agenda(c.id);n++});
 if(n){guardaLocal();toast(n===1?'Sermão recebido: está na sua biblioteca':n+' sermões recebidos')}else toast('Não encontrei um sermão válido nesse arquivo');
 return n}

/* ---------- tela de Ajustes ---------- */
function vAjustes(){
 const p=prefs(),tema=temaAtual(),letra=p.letra||'normal';
 const seg=(op,atual,fn)=>h('div',{class:'seg2'},op.map(([v,l])=>h('button',{class:v===atual?'on':'','aria-pressed':String(v===atual),onclick:()=>{fn(v);render()}},l)));
 const nome=h('input',{value:p.nome||'',placeholder:'Ex.: Pr. Denilson Santos',autocomplete:'name',oninput:e=>setPref('nome',e.target.value.trim())});
 const ta=h('textarea',{placeholder:'Ou cole aqui o texto do arquivo recebido',style:'min-height:70px'});
 const arq=h('input',{type:'file',accept:'.txt,.json,text/plain,application/json',style:'display:none',onchange:async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;const t=await f.text();if(importaPacote(t)){S.view='lista';render()}}});
 const logado=(document.getElementById('ctaBtn')||{}).textContent==='Conta';
 const item=(ic,tit,sub,acao)=>h('button',{class:'it',onclick:acao},h('span',{class:'ic'},ic),h('span',{},h('b',{},tit),sub?h('small',{},sub):null),h('span',{class:'ch'},'›'));
 return h('div',{},
  h('div',{class:'row'},h('button',{onclick:()=>{S.view='lista';render()}},'← Biblioteca'),h('span',{class:'sp'}),h('span',{id:'st',class:'small mut'})),
  h('h1',{style:'margin-top:10px'},'Ajustes'),
  h('div',{class:'grp'},h('div',{class:'gt'},'Você'),
   h('label',{},'Seu nome (vai junto quando você envia um sermão)'),nome,
   item('👤',logado?'Sua conta':'Entrar na conta',logado?'Sincronizada entre celular e tablet':'Opcional: guarda os sermões na nuvem e liga seus aparelhos',()=>{const b=document.getElementById('ctaBtn');if(b)b.click();else toast('Conta indisponível agora')})),
  h('div',{class:'grp'},h('div',{class:'gt'},'Aparência'),
   h('label',{},'Tema'),seg([['dark','🌙 Escuro'],['light','☀️ Claro']],tema,mudaTema),
   h('label',{},'Tamanho da letra no Preparar'),seg([['normal','Normal'],['grande','Grande'],['maior','Maior']],letra,v=>{setPref('letra',v);aplicaLetra()}),
   h('p',{class:'mut small'},'No Pregar, use A− e A+ na hora de pregar.')),
  h('div',{class:'grp'},h('div',{class:'gt'},'Receber sermão de um amigo'),
   h('p',{class:'mut small'},'Quando alguém enviar um sermão como arquivo pelo WhatsApp, salve o arquivo e escolha aqui. Ele chega como rascunho na sua biblioteca, sem mexer nos seus.'),
   arq,h('div',{class:'row'},h('button',{class:'pri',onclick:()=>arq.click()},'📎 Escolher arquivo')),
   h('div',{style:'height:8px'}),ta,h('div',{class:'row',style:'margin-top:8px'},h('button',{onclick:()=>{if(importaPacote(ta.value)){S.view='lista';render()}}},'Importar texto colado'))),
  h('div',{class:'grp'},h('div',{class:'gt'},'Seus dados'),vBackup()),
  h('div',{class:'grp'},h('div',{class:'gt'},'Compartilhar'),
   item('📲','Enviar o app para um amigo','Manda o link pelo WhatsApp',enviarApp),
   !instaladoApp()&&item('⬇️','Instalar na tela inicial','Abre como um aplicativo, com ícone e tela cheia',()=>{const c=document.getElementById('instCard');if(c){c.style.display='';c.scrollIntoView({behavior:'smooth'})}else toast('No Chrome: 3 pontinhos > Instalar app')})),
  h('div',{class:'grp'},h('div',{class:'gt'},'Sobre'),
   item('❓','Ajuda','Como usar e os 4 métodos',()=>{S.view='ajuda';render()}),
   item('✨','Novidades da versão '+APP_VERSAO,null,()=>dlgNovidades(true)),
   item('👋','Ver as boas-vindas de novo',null,()=>boasVindas(true)),
   item('🔒','Política de privacidade',null,()=>window.open('privacidade.html','_blank','noopener')),
   h('p',{class:'mut small',style:'text-align:center;margin-top:14px'},'Sermão Estruturado · versão '+APP_VERSAO+(instaladoApp()?' · instalado':''),h('br'),'Feito com carinho para quem prega a Palavra.')))}

/* ---------- boas-vindas (primeira abertura) ---------- */
const TELAS=[
 {ic:'icon-192.png',t:'Bem-vindo ao Sermão Estruturado',d:'Do texto bíblico ao púlpito, passo a passo. Um caderno de preparo e um púlpito digital no mesmo app.'},
 {e:'🧭',t:'Prepare com método',d:'Escolha entre 4 caminhos inspirados em grandes mestres da pregação: Robinson, Lowry, Chapell e Stott. O app faz as perguntas certas em cada passo.'},
 {e:'🎤',t:'Pregue com segurança',d:'Na aba Pregar, o esboço vira telas com letra grande, cronômetro e a Bíblia a um toque. A tela não apaga enquanto você prega.'},
 {e:'🔒',t:'Seus sermões são seus',d:'Tudo fica salvo no aparelho e funciona sem internet. Se quiser, crie uma conta para ver os sermões no celular e no tablet.'}];
function boasVindas(forcar){
 if(!forcar){try{if(localStorage.getItem('sermao-boasvindas')==='1')return}catch(e){}}
 let i=0;const ov=h('div',{class:'bv',role:'dialog','aria-modal':'true','aria-label':'Boas-vindas'});
 const fim=()=>{try{localStorage.setItem('sermao-boasvindas','1');localStorage.setItem('sermao-viu-novidades',APP_VERSAO)}catch(e){}ov.remove()};
 const desenha=()=>{const T=TELAS[i];ov.innerHTML='';
  ov.append(h('div',{class:'bv-top'},h('button',{class:'bv-pula',onclick:fim},i<TELAS.length-1?'Pular':'')),
   h('div',{class:'bv-c'},T.ic?h('img',{src:T.ic,alt:'',class:'bv-ic'}):h('div',{class:'bv-e'},T.e),h('h2',{},T.t),h('p',{},T.d)),
   h('div',{class:'bv-dots'},TELAS.map((x,k)=>h('i',{class:k===i?'on':''}))),
   h('div',{class:'bv-bt'},i>0?h('button',{onclick:()=>{i--;desenha()}},'Voltar'):h('span'),
    h('button',{class:'ouro',onclick:()=>{if(i<TELAS.length-1){i++;desenha()}else fim()}},i<TELAS.length-1?'Próximo':'Começar')))};
 let x0=null;ov.addEventListener('touchstart',e=>{x0=e.touches[0].clientX},{passive:true});
 ov.addEventListener('touchend',e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(dx<-50&&i<TELAS.length-1){i++;desenha()}else if(dx>50&&i>0){i--;desenha()}});
 desenha();document.body.appendChild(ov)}

/* ---------- novidades depois de atualizar ---------- */
function dlgNovidades(forcar){
 if(!forcar){let v=null;try{v=localStorage.getItem('sermao-viu-novidades')}catch(e){}if(v===APP_VERSAO)return;try{localStorage.setItem('sermao-viu-novidades',APP_VERSAO)}catch(e){}}
 const ov=h('div',{class:'nv-ov on'},h('div',{class:'nv-box',role:'dialog','aria-modal':'true'},
  h('h2',{},'✨ Novidades da versão '+APP_VERSAO),h('ul',{class:'nov'},NOVIDADES.map(n=>h('li',{},n))),
  h('div',{class:'nv-row',style:'justify-content:flex-end'},h('button',{class:'ouro',onclick:()=>ov.remove()},'Entendi'))));
 ov.addEventListener('click',e=>{if(e.target===ov)ov.remove()});document.body.appendChild(ov)}

/* ---------- aviso sem internet ---------- */
function avisoRede(){let p=document.getElementById('offPill');
 if(!p){p=h('div',{id:'offPill',role:'status'},'Sem internet · salvando no aparelho');document.body.appendChild(p)}
 p.classList.toggle('on',!navigator.onLine)}


/* ---------- lembrete de backup (quem usa sem conta) ---------- */
const DIA=86400000;
function lsN(k){try{return +localStorage.getItem(k)||0}catch(e){return 0}}
function lsSet(k,v){try{localStorage.setItem(k,String(v))}catch(e){}}
(function(){const orig=backupJSON;backupJSON=function(){lsSet('sermao-ultimo-backup',Date.now());return orig.apply(this,arguments)}})();
function lembreteBackup(){
 const logado=(document.getElementById('ctaBtn')||{}).textContent==='Conta';
 if(logado||!S.lista||!S.lista.some(x=>!x.exemplo))return;
 const agora=Date.now();if(!lsN('sermao-uso-desde'))lsSet('sermao-uso-desde',agora);
 const base=Math.max(lsN('sermao-ultimo-backup'),lsN('sermao-uso-desde'),lsN('sermao-backup-adiado'));
 if(agora-base<30*DIA)return;
 const ov=h('div',{class:'nv-ov on'},h('div',{class:'nv-box',role:'dialog','aria-modal':'true'},
  h('h2',{},'💾 Hora do backup'),
  h('p',{},'Seus sermões estão salvos só neste aparelho. Se o celular for trocado ou o navegador for limpo, eles se perdem. Guarde uma cópia agora (leva 5 segundos) ou entre na conta para salvar na nuvem.'),
  h('div',{class:'nv-row'},
   h('button',{class:'ouro',onclick:()=>{ov.remove();baixar('sermoes-backup.json',backupJSON(true));toast('Backup salvo nos Downloads. Guarde no Drive ou envie para você no WhatsApp.')}},'Baixar backup'),
   h('button',{onclick:()=>{ov.remove();const b=document.getElementById('ctaBtn');if(b)b.click()}},'Entrar na conta'),
   h('button',{onclick:()=>{ov.remove();lsSet('sermao-backup-adiado',agora-23*DIA)}},'Depois'))));
 document.body.appendChild(ov)}

/* ---------- atalhos do ícone (?acao=novo) ---------- */
function atalhoInicial(){let a=null;try{a=new URLSearchParams(location.search).get('acao')}catch(e){}
 if(a==='novo'){const k=Object.keys(METODOS)[0],s={id:uid(),titulo:'',metodo:k,status:'rascunho',dados:{},criado:Date.now(),atualizado:Date.now()};S.lista.push(s);S.id=s.id;gravar(s.id);S.passo=0;S.view='editor';render()}
 try{if(a)history.replaceState(null,'',location.pathname+location.hash)}catch(e){}}

(function(){
 const css=document.createElement('style');css.textContent=`
.grp{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;margin:12px 0}
.grp .gt{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--acc);font-weight:700;margin:8px 0 6px}
.grp .card{border:0;background:transparent;padding:0;margin:0;box-shadow:none}
.grp .card h3{display:none}
.grp label{display:block;margin:10px 0 4px}
.seg2{display:flex;gap:6px;flex-wrap:wrap}.seg2 button{flex:1;min-width:90px}
.seg2 button.on{background:var(--acc);color:var(--on);border-color:var(--acc);font-weight:700}
button.it{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:0;border-top:1px solid var(--line);border-radius:0;background:transparent;padding:12px 2px;min-height:56px}
button.it .ic{font-size:22px;width:30px;text-align:center}button.it b{display:block;font-weight:600}button.it small{display:block;color:var(--mut);font-size:13px;font-weight:400}
button.it .ch{margin-left:auto;color:var(--mut);font-size:22px}
.opt{margin:10px 0}.opt button{width:100%;min-height:48px}.opt small{display:block;color:var(--mut);font-size:13px;margin-top:4px}
ul.nov{padding-left:20px;margin:6px 0 14px}ul.nov li{margin:6px 0}
.bv{position:fixed;inset:0;z-index:10000;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;padding:calc(10px + env(safe-area-inset-top)) 20px calc(20px + env(safe-area-inset-bottom))}
.bv-top{display:flex;justify-content:flex-end;min-height:44px}.bv-pula{border:0;background:transparent;color:var(--mut);font-size:15px}
.bv-c{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;max-width:460px;margin:0 auto}
.bv-ic{width:120px;height:120px;border-radius:28px;box-shadow:0 10px 30px rgba(0,0,0,.35)}.bv-e{font-size:84px;line-height:1}
.bv-c h2{font-family:Georgia,serif;color:var(--acc);font-size:26px;margin:24px 0 10px}.bv-c p{font-size:17px;color:var(--ink);opacity:.9;margin:0}
.bv-dots{display:flex;gap:8px;justify-content:center;margin:18px 0}.bv-dots i{width:8px;height:8px;border-radius:8px;background:var(--line);transition:.2s}.bv-dots i.on{width:24px;background:var(--acc)}
.bv-bt{display:flex;justify-content:space-between;gap:10px;max-width:460px;width:100%;margin:0 auto}
.bv-bt button{min-height:50px;border-radius:12px;border:1px solid var(--line);background:transparent;color:var(--ink);font-size:16px;padding:0 22px}
.bv-bt button.ouro{background:var(--acc);color:var(--on);border-color:var(--acc);font-weight:700;flex:1;max-width:240px}
#offPill{position:fixed;left:50%;transform:translate(-50%,80px);bottom:calc(14px + env(safe-area-inset-bottom));white-space:nowrap;z-index:9500;background:#7a4b00;color:#fff;font-size:13px;padding:6px 14px;border-radius:20px;transition:transform .3s;pointer-events:none}
#offPill.on{transform:translate(-50%,0)}
.hdr-ic{min-width:44px;padding:0 10px!important;font-size:18px}
.row.hdr{flex-wrap:nowrap;gap:6px}.row.hdr h1{font-size:clamp(20px,6.4vw,30px);white-space:nowrap;margin:0}
.grp input:not([type=file]){width:100%;font-size:16px;padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);box-sizing:border-box}`;
 document.head.appendChild(css);
 VIEWS.ajustes=vAjustes;
 aplicaLetra();
 window.addEventListener('online',avisoRede);window.addEventListener('offline',avisoRede);avisoRede();
 atalhoInicial();
 let novo=true;try{novo=localStorage.getItem('sermao-boasvindas')!=='1'}catch(e){}
 const temDados=S.lista&&S.lista.length>0;
 if(novo&&!temDados)boasVindas();
 else{try{localStorage.setItem('sermao-boasvindas','1')}catch(e){}setTimeout(()=>{if(!document.querySelector('.nv-ov.on'))dlgNovidades(false)},900);setTimeout(()=>{if(!document.querySelector('.nv-ov.on'))lembreteBackup()},4000)}
 render();
})();
