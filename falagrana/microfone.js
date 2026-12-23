/* FalaGrana — ajuda para liberar o microfone na própria tela.
   1) Chrome 152 ou mais novo: botão do próprio Chrome, que reabre a permissão mesmo depois de negada.
   2) Outros navegadores: pede de novo e, se continuar bloqueado, mostra o caminho.
   3) Aberto dentro do WhatsApp ou Instagram: botão que leva para o Chrome. */
window.FGMic = (function () {
  'use strict';
  let vigia = null, aoLiberar = null;
  const parar = (s) => { try { (s.getTracks ? s.getTracks() : [s]).forEach((t) => t.stop()); } catch (e) {} };
  function liberado() { const f = aoLiberar; aoLiberar = null; if (f) f(); }

  // percebe sozinho quando a permissão muda, inclusive ao voltar das configurações
  async function vigiar() {
    try {
      if (!vigia) { vigia = await navigator.permissions.query({ name: 'microphone' }); vigia.onchange = () => { if (vigia.state === 'granted') liberado(); }; }
      return vigia.state;
    } catch (e) { return ''; }
  }
  document.addEventListener('visibilitychange', async () => { if (!document.hidden && aoLiberar && (await vigiar()) === 'granted') liberado(); });

  const passos = (o) => o.ios
    ? '<ol><li>Abra os <b>Ajustes</b> do iPhone.</li><li>Toque em <b>Apps</b> e depois em <b>Safari</b>.</li><li>Em <b>Microfone</b>, escolha <b>Permitir</b>.</li></ol>'
    : `<ol><li>Abra o <b>Chrome</b> e toque nos <b>3 pontinhos</b>.</li><li>Toque em <b>Configurações</b>, <b>Configurações do site</b> e <b>Microfone</b>.</li><li>Em <b>Bloqueado</b>, toque em <b>${location.host}</b> e em <b>Permitir</b>.</li></ol><p>Se não estiver na lista, libere o microfone do Chrome no celular: <b>Configurações</b> › <b>Apps</b> › <b>Chrome</b> › <b>Permissões</b> › <b>Microfone</b>.</p>`;

  // o = { el, ios, dentroDeApp, ok() }
  function mostrar(o) {
    aoLiberar = o.ok;
    vigiar();
    const el = o.el;
    if (o.dentroDeApp && !o.ios) {
      const u = location.host + location.pathname;
      el.innerHTML = `<div class="mic-ajuda"><b>Abra no Chrome para falar</b><p>Você abriu o FalaGrana dentro do WhatsApp ou do Instagram, e lá o microfone não funciona.</p><a class="btn pri" href="intent://${u}#Intent;scheme=https;package=com.android.chrome;end">Abrir no Chrome</a><p class="peq">Se não abrir, toque nos 3 pontinhos e em "Abrir no navegador".</p></div>`;
      return;
    }
    const nativo = 'HTMLMicrophoneElement' in window;
    el.innerHTML = `<div class="mic-ajuda"><b>O microfone está bloqueado</b><p>Toque no botão e escolha <b>Permitir</b>.</p>
      ${nativo ? '<microphone id="mic-nativo" lang="pt-BR"></microphone>' : '<button class="btn pri" id="mic-pedir">Liberar o microfone</button>'}
      <details id="mic-passos"><summary>Não funcionou? Ver o caminho</summary>${passos(o)}</details></div>`;
    const abrirPassos = () => { const d = el.querySelector('#mic-passos'); if (d) d.open = true; };
    if (nativo) {
      const m = el.querySelector('#mic-nativo');
      const pronto = () => { parar(m.track || m.stream || {}); liberado(); };
      m.addEventListener('stream', pronto); m.addEventListener('track', pronto);
      m.addEventListener('error', abrirPassos);
    } else {
      el.querySelector('#mic-pedir').onclick = async () => {
        try { parar(await navigator.mediaDevices.getUserMedia({ audio: true })); liberado(); } catch (e) { abrirPassos(); }
      };
    }
  }
  return { mostrar, esquecer: () => { aoLiberar = null; } };
})();
