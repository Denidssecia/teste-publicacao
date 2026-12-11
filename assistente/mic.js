// Assistente Comercial AP — microfone no app instalado (tela cheia).
// O Android não mostra o pedido de permissão quando só o reconhecimento de voz pede o microfone.
// Aqui o app pede o microfone do jeito certo (getUserMedia, no toque do vendedor), solta e só então liga o ditado.
(function(){
 var pronto=false;
 var AJUDA="Ligue o microfone deste app: segure o ícone do Assistente › Informações do app › Permissões › Microfone › Permitir. No Chrome: 3 pontinhos › Configurações do site › Microfone. Enquanto isso, use o microfone do teclado.";
 function el(id){return document.getElementById(id)}
 function teclado(){var x=el("nTx");if(!x)return;x.focus();try{x.setSelectionRange(x.value.length,x.value.length)}catch(e){}}
 function ajuda(msg){var t=el("nMicTx");if(!t)return;t.textContent=msg;
  var row=document.createElement("span");row.className="row";row.style.cssText="margin-top:6px;gap:6px;flex-wrap:wrap;display:flex";
  [["⌨️ Ditar pelo teclado",teclado],["🔁 Tentar de novo",function(){var m=el("nMic");if(m)m.click()}]].forEach(function(b){
   var bt=document.createElement("button");bt.type="button";bt.className="b";bt.style.cssText="padding:6px 10px;font-size:14px";bt.textContent=b[0];bt.onclick=b[1];row.appendChild(bt)});
  t.appendChild(row)}
 function pede(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return Promise.resolve("ok");
  return navigator.mediaDevices.getUserMedia({audio:true}).then(function(s){s.getTracks().forEach(function(t){t.stop()});
   return new Promise(function(r){setTimeout(function(){r("ok")},250)})}).catch(function(e){var n=e&&e.name;
   if(n==="NotAllowedError"||n==="SecurityError")return "negado";if(n==="NotFoundError"||n==="NotReadableError")return "ocupado";return "ok"})}
 document.addEventListener("click",function(ev){
  var b=ev.target&&ev.target.closest?ev.target.closest("#nMic"):null;if(!b)return;
  if(pronto||b.classList.contains("rec"))return;
  ev.preventDefault();ev.stopImmediatePropagation();
  if(b.dataset.pedindo)return;b.dataset.pedindo="1";var t=el("nMicTx");if(t)t.textContent="Ligando o microfone…";
  pede().then(function(r){delete b.dataset.pedindo;
   if(r==="ok"){pronto=true;b.click();return}
   if(r==="ocupado")return ajuda("O microfone está sendo usado por outro app (ligação ou gravador). Feche e tente de novo, ou use o microfone do teclado.");
   ajuda(AJUDA)})},true);
 // Se o ditado ainda recusar, troca o aviso de rodapé (que não faz nada) pela ajuda com botões
 new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){
  if(n.nodeType===1&&n.classList&&n.classList.contains("toast")&&n.textContent==="Permita o uso do microfone para ditar."){n.remove();pronto=false;
   ajuda("O Android ainda não liberou o microfone para o ditado. Toque em Tentar de novo. Se continuar: "+AJUDA)}})})}).observe(document.body,{childList:true});
})();
