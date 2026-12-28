/* FalaGrana — instalação como aplicativo (mesmo padrão do app Conhecer) */
window.FGInstalar = function ({ $, esc, toast, vibrar, abrirCamada, fecharCamada, NO_CLAUDE, noInicio }) {
  let promptInstalar = null;
  const ua = navigator.userAgent;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let instalado = standalone();
  const ehIOS = /iphone|ipad|ipod/i.test(ua);
  const ehWebViewApp = /FBAN|FBAV|Instagram|WhatsApp|; wv\)/i.test(ua);
  const ehChrome = /Chrome\//.test(ua) && !/SamsungBrowser|MiuiBrowser|EdgA|OPR/.test(ua);
  function textoInstalar() {
    if (promptInstalar) return 'Ele abre em tela cheia, como um aplicativo, com ícone na tela inicial.';
    if (ehWebViewApp) return 'Você abriu pelo WhatsApp ou Instagram. Toque nos <b>3 pontinhos</b> e escolha <b>"Abrir no Chrome"</b> (ou no navegador). Lá aparece a opção de instalar.';
    if (ehIOS) return 'No Safari, toque em <b>Compartilhar</b> (quadrado com seta para cima) e depois em <b>"Adicionar à Tela de Início"</b>.';
    return 'No Chrome, toque nos <b>3 pontinhos</b> (canto de cima) e escolha <b>"Instalar app"</b> ou <b>"Adicionar à tela inicial"</b>.';
  }
  function pintarInstalar() {
    const escondido = (() => { try { return +localStorage.getItem('falagrana:inst-adiado') > Date.now(); } catch (e) { return false; } })();
    $('#card-instalar').classList.toggle('hidden', instalado || NO_CLAUDE || escondido);
    $('#inst-t2').textContent = promptInstalar ? 'Abre em tela cheia, como aplicativo' : ehWebViewApp ? 'Abra no Chrome para instalar' : 'Toque para ver como instalar';
    $('#btn-instalar').textContent = promptInstalar ? 'Instalar' : 'Como?';
    $('#aj-inst-sec').classList.toggle('hidden', NO_CLAUDE);
    $('#aj-inst-t1').textContent = instalado ? 'App instalado ✓' : 'Instalar o app no celular';
    $('#aj-inst-t2').textContent = instalado ? 'Você está usando o app instalado' : 'Ícone na tela inicial e tela cheia';
    requestAnimationFrame(noInicio);
  }
  async function instalarAgora() {
    if (!promptInstalar) return abrirInstrucoes();
    promptInstalar.prompt();
    try { await promptInstalar.userChoice; } catch (e) {}
    promptInstalar = null; pintarInstalar();
  }
  function abrirInstrucoes() {
    $('#inst-corpo').innerHTML = `<p style="color:var(--text-2);margin:0 0 16px">${textoInstalar()}</p>` +
      (promptInstalar ? '<button class="btn pri" id="inst-agora">Instalar agora</button>' : '') +
      (ehIOS ? '<div class="insight card" style="box-shadow:none;background:var(--surface-2);margin:0 0 12px"><div class="ico">🍎</div><div class="t">No iPhone, a instalação só funciona pelo <b>Safari</b>.</div></div>' : '');
    $('#inst-diag').classList.toggle('hidden', !!promptInstalar || ehIOS);
    $('#inst-diag').open = false;
    const b = $('#inst-agora'); if (b) b.onclick = () => { fecharCamada(); setTimeout(instalarAgora, 150); };
    abrirCamada(() => { $('#sheet-inst').classList.remove('on'); $('#scrim').classList.remove('on'); });
    $('#scrim').classList.add('on'); $('#sheet-inst').classList.add('on');
  }
  function diagnostico() {
    const el = $('#diag'); const L = []; const ok = (b) => (b ? '✅' : '❌');
    L.push(ok(location.protocol === 'https:') + ' Endereço seguro (https)');
    L.push(ok(!ehWebViewApp) + ' Aberto num navegador (não dentro do WhatsApp/Instagram)');
    L.push(ok(ehChrome) + ' Navegador Chrome');
    const swOk = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
    Promise.all([
      fetch('manifest.webmanifest', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      navigator.serviceWorker ? navigator.serviceWorker.getRegistration('./').catch(() => null) : Promise.resolve(null),
      fetch('icons/icon-512.png', { cache: 'no-store' }).then((r) => r.ok).catch(() => false),
    ]).then((v) => {
      L.push(ok(!!v[0]) + ' Manifesto do app carregado');
      L.push(ok(!!v[2]) + ' Ícone do app encontrado');
      L.push(ok(!!v[1]) + ' Serviço do app registrado');
      L.push(ok(swOk) + ' Serviço do app ativo nesta página' + (swOk ? '' : ' (recarregue a página)'));
      L.push(ok(!!promptInstalar) + ' Chrome liberou a instalação');
      L.push('<small>' + esc(ua) + '</small>');
      el.innerHTML = L.join('<br>');
    });
  }
  $('#inst-diag').addEventListener('toggle', () => { if ($('#inst-diag').open) diagnostico(); });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptInstalar = e; pintarInstalar(); });
  window.addEventListener('appinstalled', () => { instalado = true; promptInstalar = null; pintarInstalar(); toast('<b>App instalado</b>Procure o ícone FalaGrana no celular.'); });
  $('#btn-instalar').onclick = () => { vibrar(); instalarAgora(); };
  $('#aj-instalar').onclick = () => { vibrar(); if (instalado) { toast('<b>Tudo certo</b>O FalaGrana já está instalado.'); return; } promptInstalar ? instalarAgora() : abrirInstrucoes(); };
  $('#inst-fechar').onclick = () => { try { localStorage.setItem('falagrana:inst-adiado', String(Date.now() + 3 * 864e5)); } catch (e) {} vibrar(); pintarInstalar(); toast('<b>Tudo bem</b>Você pode instalar depois em Ajustes.', [], 3000); };
  setTimeout(pintarInstalar, 0);

  return { ehIOS, ehWebViewApp };
};
