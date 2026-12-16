/* CONHECER v10 · Peças para a Play Store:
   - janelas de confirmação no visual do app (no lugar da caixinha do navegador)
   - tela "Crie uma nova senha" quando a pessoa volta pelo link de recuperação do e-mail */
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- janela de confirmação ---------- */
  function janela(html, aoMontar) {
    var fundo = document.createElement('div');
    fundo.className = 'jan-fundo';
    fundo.innerHTML = '<div class="jan" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(fundo);
    var foco = document.activeElement;
    function fecha() { if (fundo.parentNode) fundo.parentNode.removeChild(fundo); try { foco && foco.focus && foco.focus(); } catch (e) {} }
    aoMontar(fundo.querySelector('.jan'), fecha);
    var b = fundo.querySelector('input, button'); if (b) b.focus();
    return fecha;
  }

  /* confirmaApp('Pergunta', 'Texto explicativo', { sim: 'Sair', nao: 'Cancelar', perigo: true }) -> Promise<boolean> */
  window.confirmaApp = function (titulo, texto, o) {
    o = o || {};
    return new Promise(function (ok) {
      janela('<h2>' + esc(titulo) + '</h2>' + (texto ? '<p>' + esc(texto) + '</p>' : '') +
        '<div class="jan-bt">' + (o.so ? '' : '<button class="btn ghost" data-j="nao">' + esc(o.nao || 'Cancelar') + '</button>') +
        '<button class="btn' + (o.perigo ? ' perigo' : '') + '" data-j="sim">' + esc(o.sim || 'Confirmar') + '</button></div>',
        function (el, fecha) {
          el.parentNode.addEventListener('click', function (e) {
            var b = e.target.closest('[data-j]');
            if (!b && e.target !== el.parentNode) return;
            fecha(); ok(!!b && b.dataset.j === 'sim');
          });
          el.parentNode.addEventListener('keydown', function (e) { if (e.key === 'Escape') { fecha(); ok(false); } });
        });
    });
  };

  /* ---------- nova senha (link "esqueci a senha") ---------- */
  var recuperando = /type=recovery/.test(location.hash || '');
  if (!recuperando) return;
  var C = window.SUPABASE || {};
  function cliente() { return window.supabase && C.url ? window.supabase.createClient(C.url, C.chave, { auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }) : null; }
  var tentativas = 0;
  function espera() {
    var sb = cliente(); if (!sb) return;
    sb.auth.getSession().then(function (r) {
      if (r.data && r.data.session) return pedeSenha(sb);
      if (++tentativas < 20) setTimeout(espera, 500);
    });
  }
  function pedeSenha(sb) {
    janela('<h2>Crie uma nova senha</h2><p>Digite a senha nova que você vai usar para entrar no CONHECER.</p>' +
      '<div class="f"><label for="jsenha">Nova senha (mínimo 6 caracteres)</label><input id="jsenha" type="password" autocomplete="new-password"></div>' +
      '<p class="msg" id="jmsg"></p><div class="jan-bt"><button class="btn" data-j="salvar">Salvar nova senha</button></div>',
      function (el, fecha) {
        el.addEventListener('click', function (e) {
          if (!e.target.closest('[data-j="salvar"]')) return;
          var s = el.querySelector('#jsenha').value, m = el.querySelector('#jmsg');
          if (s.length < 6) { m.textContent = 'A senha precisa ter pelo menos 6 caracteres.'; return; }
          m.textContent = 'Salvando…';
          sb.auth.updateUser({ password: s }).then(function (r) {
            if (r.error) { m.textContent = 'Não foi possível salvar agora. Peça um novo link em “Esqueci a senha”.'; return; }
            el.innerHTML = '<h2>Senha trocada ✅</h2><p>Pronto. Da próxima vez, entre com o seu e-mail e a senha nova.</p><div class="jan-bt"><button class="btn" data-j="ok">Continuar</button></div>';
            el.querySelector('[data-j="ok"]').addEventListener('click', fecha);
          });
        });
      });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(espera, 600); });
  else setTimeout(espera, 600);
})();
