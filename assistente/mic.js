// Assistente Comercial AP — ditado do registro de visita (v2).
// No Android o ditado contínuo do Chrome costuma abrir o microfone e não devolver texto.
// Aqui: ditado em frases curtas que reinicia sozinho, texto aparecendo ao vivo e o motivo exato quando falha.
(function(){
 var SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;
 var AND=/Android/i.test(navigator.userAgent);
 var AJUDA="Ligue o microfone deste app: segure o ícone do Assistente › Informações do app › Permissões › Microfone › Permitir. Enquanto isso, use o microfone do teclado.";
 var S=null; // sessão de ditado em andamento
 function el(id){return document.getElementById(id)}
 function teclado(){var x=el("nTx");if(!x)return;x.focus();try{x.setSelectionRange(x.value.length,x.value.length)}catch(e){}}
 function msg(t,btns){var p=el("nMicTx");if(!p)return;p.textContent=t;if(!btns)return;
  var row=document.createElement("span");row.style.cssText="margin-top:6px;gap:6px;flex-wrap:wrap;display:flex";
  [["⌨️ Ditar pelo teclado",teclado],["🔁 Tentar de novo",function(){var m=el("nMic");if(m)m.click()}]].forEach(function(b){
   var bt=document.createElement("button");bt.type="button";bt.className="b";bt.style.cssText="padding:6px 10px;font-size:14px";bt.textContent=b[0];bt.onclick=b[1];row.appendChild(bt)});
  p.appendChild(row)}
 function permissao(){
  var q=navigator.permissions&&navigator.permissions.query?navigator.permissions.query({name:"microphone"}).then(function(s){return s.state},function(){return "?"}):Promise.resolve("?");
  return q.then(function(st){
   if(st==="granted")return "ok";
   if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return "ok";
   return navigator.mediaDevices.getUserMedia({audio:true}).then(function(s){s.getTracks().forEach(function(t){t.stop()});
    return new Promise(function(r){setTimeout(function(){r("ok")},500)})},function(e){var n=e&&e.name;
    if(n==="NotAllowedError"||n==="SecurityError")return "negado";if(n==="NotFoundError"||n==="NotReadableError")return "ocupado";return "ok"})})}
 var FATAL={"not-allowed":AJUDA,"service-not-allowed":"O serviço de voz do Google recusou o ditado neste modo. Use o microfone do teclado (botão abaixo) ou atualize o app Google na Play Store.","audio-capture":"O microfone abriu, mas não chegou som. Outro app pode estar usando (ligação, gravador, WhatsApp). Feche e tente de novo.","network":"Sem internet para reconhecer a voz. Use o microfone do teclado, que funciona sem sinal.","language-not-supported":"O reconhecimento em português não está disponível neste aparelho. Use o microfone do teclado."};
 function liga(){
  var tx=el("nTx");S={on:true,base:tx&&tx.value.trim()?tx.value.trim()+" ":"",fin:"",vazio:0,erro:"",ouviu:false};
  var m=el("nMic");if(m)m.classList.add("rec");msg("Ouvindo… fale normalmente. Toque no 🎤 de novo para parar.");
  rodada()}
 function rodada(){
  if(!S||!S.on)return;var s=S,r=new SR(),pegou=false;s.r=r;r.lang="pt-BR";r.continuous=!AND;r.interimResults=true;r.maxAlternatives=1;
  r.onaudiostart=function(){if(!s.fin&&!s.ouviu)msg("Microfone aberto. Pode falar…")};
  r.onspeechstart=function(){s.ouviu=true;if(!s.fin)msg("Ouvindo sua voz…")};
  r.onresult=function(ev){var fin="",tmp="";for(var i=ev.resultIndex;i<ev.results.length;i++){var t=ev.results[i][0].transcript;if(ev.results[i].isFinal)fin+=t;else tmp+=t}
   if(fin)s.fin=(s.fin+" "+fin).replace(/\s+/g," ").trim();var x=el("nTx");if(!x){para(false);return}
   pegou=true;x.value=(s.base+s.fin+(tmp?" "+tmp:"")).trim();s.vazio=0;msg("Ouvindo… toque no 🎤 para parar. ("+x.value.split(/\s+/).length+" palavras)")};
  r.onerror=function(e){s.erro=e.error||"erro"};
  r.onend=function(){if(S!==s)return;
   if(!el("nMic")){S=null;return}
   if(FATAL[s.erro]){var e=s.erro;fim();msg(FATAL[e]+" (código: "+e+")",1);return}
   if(!pegou)s.vazio++;
   if(s.on&&s.vazio<3){s.erro="";setTimeout(rodada,150);return}
   if(s.on&&!s.fin){fim();msg("Não ouvi nada. O microfone abriu, mas nenhuma palavra foi reconhecida"+(s.erro?" (código: "+s.erro+")":"")+". Fale perto do celular ou use o microfone do teclado.",1);return}
   para(true)};
  try{r.start()}catch(e){fim();msg("Não consegui ligar o ditado ("+(e&&e.name||"erro")+"). Use o microfone do teclado.",1)}}
 function fim(){var m=el("nMic");if(m)m.classList.remove("rec");if(S){S.on=false;try{S.r&&S.r.abort()}catch(e){}}S=null}
 function para(preenche){if(!S)return;var tinha=!!S.fin;S.on=false;try{S.r&&S.r.stop()}catch(e){}
  var m=el("nMic");if(m)m.classList.remove("rec");S=null;
  if(tinha&&preenche){var a=el("nAuto");if(a)a.click();msg("Pronto. Confira o texto e os campos e toque em Salvar.")}
  else if(!tinha)msg("Nenhuma palavra reconhecida. Tente de novo ou use o microfone do teclado.",1)}
 document.addEventListener("click",function(ev){
  var b=ev.target&&ev.target.closest?ev.target.closest("#nMic"):null;if(!b)return;
  ev.preventDefault();ev.stopImmediatePropagation();
  if(S){S.on=false;try{S.r&&S.r.stop()}catch(e){}setTimeout(function(){if(S)para(true)},700);msg("Finalizando…");return}
  if(b.dataset.pedindo)return;b.dataset.pedindo="1";msg("Ligando o microfone…");
  permissao().then(function(r){delete b.dataset.pedindo;
   if(r==="ok")return liga();
   if(r==="ocupado")return msg("O microfone está sendo usado por outro app (ligação ou gravador). Feche e tente de novo.",1);
   msg(AJUDA,1)})},true);
 // Botão Salvar/Cancelar com ditado ligado: desliga o microfone
 document.addEventListener("click",function(ev){var b=ev.target&&ev.target.closest?ev.target.closest("#nOk,#nCanc"):null;if(b&&S){S.on=false;try{S.r&&S.r.stop()}catch(e){}S=null}},true);
})();
