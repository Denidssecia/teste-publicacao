// Assistente Comercial AP — registro de visita por voz pelo teclado (v3).
// O ditado do Chrome não é confiável no Android nem no iPhone instalado. O 🎤 do teclado funciona em qualquer aparelho, até sem internet.
// O botão 🎤 do app abre a caixa de texto com o teclado; o vendedor toca no 🎤 do teclado e fala; ao sair da caixa, o app preenche os campos.
(function(){
 var DICA="Toque no 🎤 abaixo, depois no microfone do teclado, e conte a visita: com quem falou, o que ele disse, concorrente, preço e quando voltar. Ao terminar, o app preenche os campos.";
 var antes=null;
 function el(id){return document.getElementById(id)}
 function prepara(){var m=el("nMic");if(!m||m.dataset.tec)return;m.dataset.tec="1";m.hidden=false;m.setAttribute("aria-label","Falar pelo teclado");
  var p=el("nMicTx");if(p)p.textContent=DICA}
 new MutationObserver(prepara).observe(document.body,{childList:true,subtree:true});prepara();
 document.addEventListener("click",function(ev){
  var b=ev.target&&ev.target.closest?ev.target.closest("#nMic"):null;if(!b)return;
  ev.preventDefault();ev.stopImmediatePropagation();
  var x=el("nTx");if(!x)return;
  if(x.value.trim()&&!/\s$/.test(x.value))x.value+=" ";
  x.focus();try{x.setSelectionRange(x.value.length,x.value.length)}catch(e){}
  try{x.scrollIntoView({block:"center",behavior:"smooth"})}catch(e){}
  var p=el("nMicTx");if(p)p.innerHTML="<b>Agora toque no 🎤 do teclado</b> e fale. Quando terminar, toque fora da caixa de texto.";
 },true);
 document.addEventListener("focusin",function(ev){if(ev.target&&ev.target.id==="nTx")antes=ev.target.value.trim()},true);
 document.addEventListener("focusout",function(ev){var x=ev.target;if(!x||x.id!=="nTx")return;
  var agora=x.value.trim();if(antes===null||agora===antes||!agora){antes=null;return}antes=null;
  var a=el("nAuto");if(a)a.click();
  var p=el("nMicTx");if(p)p.textContent="Pronto. Confira o texto e os campos e toque em Salvar. Para falar mais, toque no 🎤 de novo."},true);
})();
