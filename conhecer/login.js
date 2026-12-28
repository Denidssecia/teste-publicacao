/* CONHECER v11 · Login com e-mail e senha (substitui o login por link/Google na tela de entrada). */
(function () {
  var C = window.SUPABASE || {}, sb = null, etapa = 'entrar', email = '', aviso = '';
  function cli() { if (!sb && window.supabase && C.url) sb = window.supabase.createClient(C.url, C.chave, { auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }); return sb; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function urlApp() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
  function nomeSalvo() { try { var k = Object.keys(localStorage).filter(function (x) { return /conhecer/i.test(x); }); for (var i = 0; i < k.length; i++) { var o = JSON.parse(localStorage.getItem(k[i]) || 'null'); if (o && o.cad && o.cad.nome) return o.cad.nome; } } catch (e) {} return ''; }
  function html() {
    if (etapa === 'confirmar') return '<h2>Confirme seu e-mail</h2><p>Enviamos uma mensagem para <b>' + esc(email) + '</b>. Abra o e-mail e toque em <b>Confirmar</b>. As lições abrem depois disso.</p>' +
      '<p class="mut">Se depois do toque abrir uma página com erro, pode fechar: a sua conta já ficou confirmada. Volte aqui e entre com o seu e-mail e senha.</p>' +
      '<p class="mut">Não chegou? Olhe o spam e as promoções e espere uns minutos antes de pedir outro. Se pedir, só o mais novo vale.</p><p class="msg" id="lxmsg">' + esc(aviso) + '</p>' +
      '<button class="btn" data-lx="modo" data-m="entrar">Já confirmei · Entrar</button><button class="btn ghost" data-lx="reenviar">Enviar o e-mail de novo</button>';
    if (etapa === 'recuperar') return '<h2>Esqueci a senha</h2><p class="mut">Digite o e-mail da sua conta. Vamos mandar um link para você criar uma senha nova.</p>' +
      '<div class="f"><label for="lemail">E-mail</label><input id="lemail" type="email" autocomplete="email" placeholder="seu@email.com" value="' + esc(email) + '"></div>' +
      '<p class="msg" id="lxmsg">' + esc(aviso) + '</p><button class="btn" data-lx="recuperar">Enviar link</button><button class="btn ghost" data-lx="modo" data-m="entrar">Voltar</button>';
    var criar = etapa === 'criar', h = '';
    if (window.GOOGLE_ATIVO) h += '<button class="btn google" data-act="google"><span class="g">G</span> Entrar com Google</button><div class="ou"><span>ou</span></div>';
    return h + '<div class="abas"><button class="' + (criar ? '' : 'on') + '" data-lx="modo" data-m="entrar">Entrar</button><button class="' + (criar ? 'on' : '') + '" data-lx="modo" data-m="criar">Criar conta</button></div>' +
      (criar ? '<div class="f"><label for="lnome">Seu nome</label><input id="lnome" autocomplete="name" placeholder="Nome e sobrenome" value="' + esc(nomeSalvo()) + '"></div>' : '') +
      '<div class="f"><label for="lemail">E-mail</label><input id="lemail" type="email" autocomplete="email" placeholder="seu@email.com" value="' + esc(email) + '"></div>' +
      '<div class="f"><label for="lsenha">' + (criar ? 'Crie uma senha (mínimo 6 caracteres)' : 'Senha') + '</label><input id="lsenha" type="password" autocomplete="' + (criar ? 'new-password' : 'current-password') + '" placeholder="••••••"></div>' +
      '<label class="ver"><input type="checkbox" id="lver"> Mostrar senha</label><p class="msg" id="lxmsg"' + (/^Se este e-mail/.test(aviso) ? ' style="color:var(--ok)"' : '') + '>' + esc(aviso) + '</p>' +
      '<button class="btn" data-lx="' + (criar ? 'criar' : 'entrar') + '">' + (criar ? 'Criar minha conta' : 'Entrar') + '</button>' +
      (criar ? '<p class="mut" style="text-align:center">Já tem conta? Toque em <b>Entrar</b> acima.</p>'
             : '<p style="text-align:center;margin:4px 0"><button class="lx-link" data-lx="modo" data-m="recuperar">Esqueci a senha</button></p><p class="mut" style="text-align:center">Primeira vez? Toque em <b>Criar conta</b> acima.</p>') +
      '<p class="rodape-legal">Ao entrar, você concorda com a <a href="privacidade.html">Política de privacidade</a>.</p>';
  }
  var box = null;
  function monta() {
    var g = document.querySelector('[data-act="google"]:not([data-lxok])'); if (!g) return;
    var sec = g.closest('section'); if (!sec || sec.querySelector('#lxbox')) return;
    var conv = sec.querySelector('.convite-ok');
    sec.innerHTML = (conv ? conv.outerHTML : '') + '<div id="lxbox"></div>';
    box = sec.querySelector('#lxbox'); desenha();
  }
  function desenha() { if (!box) return; box.innerHTML = html(); box.querySelectorAll('[data-act="google"]').forEach(function (b) { b.setAttribute('data-lxok', '1'); }); }
  function msg(t) { var el = document.getElementById('lxmsg'); if (el) el.textContent = t; }
  function val(id) { var el = document.getElementById(id); return el ? el.value : ''; }
  function ok(em) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em); }
  function pronto() { aviso = ''; msg('Entrando…'); location.reload(); }
  /* O Supabase tem dois limites: alguns segundos entre pedidos da mesma pessoa, e poucos e-mails por hora para todo mundo. */
  function limite(m) { return /seconds/i.test(m) ? 'Espere um minuto antes de pedir de novo.' : /rate|limit/i.test(m) ? 'O limite de e-mails desta hora acabou. Tente de novo daqui a uma hora.' : ''; }
  function entrar() {
    email = val('lemail').trim().toLowerCase(); var s = val('lsenha');
    if (!ok(email)) return msg('Digite um e-mail válido.'); if (!s) return msg('Digite a sua senha.');
    if (!cli()) return msg('Sem conexão agora. Tente de novo.');
    msg('Entrando…');
    sb.auth.signInWithPassword({ email: email, password: s }).then(function (r) {
      if (!r.error) return pronto();
      var m = r.error.message || '';
      if (/confirm/i.test(m)) { aviso = 'Falta confirmar o e-mail. Toque no link que enviamos.'; etapa = 'confirmar'; return desenha(); }
      if (/invalid/i.test(m)) return msg('E-mail ou senha incorretos. Se é a primeira vez, toque em “Criar conta”.');
      msg('Não foi possível entrar agora. Confira a internet e tente de novo.');
    });
  }
  function criar() {
    var nome = val('lnome').trim(), s = val('lsenha'); email = val('lemail').trim().toLowerCase();
    if (nome.length < 3) return msg('Digite o seu nome.'); if (!ok(email)) return msg('Digite um e-mail válido.');
    if (s.length < 6) return msg('A senha precisa ter pelo menos 6 caracteres.');
    if (!cli()) return msg('Sem conexão agora. Tente de novo.');
    msg('Criando sua conta…');
    sb.auth.signUp({ email: email, password: s, options: { emailRedirectTo: urlApp(), data: { full_name: nome } } }).then(function (r) {
      if (r.error) {
        var m = r.error.message || '';
        if (/registered|exists/i.test(m)) { etapa = 'entrar'; aviso = 'Este e-mail já tem conta. Entre com a sua senha.'; return desenha(); }
        if (limite(m)) return msg(limite(m));
        if (/password/i.test(m)) return msg('Escolha uma senha mais forte (mínimo 6 caracteres).');
        return msg('Não foi possível criar agora. Confira a internet e tente de novo.');
      }
      var d = r.data || {};
      if (d.session) return pronto();
      if (d.user && d.user.identities && d.user.identities.length === 0) { etapa = 'entrar'; aviso = 'Este e-mail já tem conta. Entre com a sua senha.'; return desenha(); }
      aviso = ''; etapa = 'confirmar'; desenha();
    });
  }
  function reenviar() {
    if (!email || !cli()) { etapa = 'entrar'; return desenha(); }
    msg('Enviando…');
    sb.auth.resend({ type: 'signup', email: email, options: { emailRedirectTo: urlApp() } }).then(function (r) {
      msg(r.error ? (limite(r.error.message || '') || 'Não foi possível reenviar agora.') : 'Enviado de novo. Toque no link do e-mail mais novo: o anterior não vale mais.');
    });
  }
  function recuperar() {
    email = val('lemail').trim().toLowerCase();
    if (!ok(email)) return msg('Digite um e-mail válido.');
    if (!cli()) return msg('Sem conexão agora. Tente de novo.');
    msg('Enviando…');
    sb.auth.resetPasswordForEmail(email, { redirectTo: urlApp() }).then(function (r) {
      if (r.error) return msg(limite(r.error.message || '') || 'Não foi possível enviar agora. Tente de novo.');
      etapa = 'entrar'; aviso = 'Se este e-mail tiver conta, o link chega em instantes. Abra o e-mail, toque no link e crie a senha nova. Olhe também o spam.'; desenha();
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-lx]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    var a = b.dataset.lx;
    if (a === 'modo') { var em0 = val('lemail').trim().toLowerCase(); if (em0) email = em0; etapa = /^(criar|recuperar)$/.test(b.dataset.m) ? b.dataset.m : 'entrar'; aviso = ''; return desenha(); }
    if (a === 'recuperar') return recuperar();
    if (a === 'entrar') return entrar(); if (a === 'criar') return criar(); if (a === 'reenviar') return reenviar();
  }, true);
  document.addEventListener('change', function (e) { if (e.target.id === 'lver') { var p = document.getElementById('lsenha'); if (p) p.type = e.target.checked ? 'text' : 'password'; } }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !box || !box.isConnected) return;
    var b = box.querySelector('[data-lx="entrar"],[data-lx="criar"]'); if (b) { e.preventDefault(); b.click(); }
  }, true);
  /* Pastor e líder: botão do painel já na tela de cadastro (não precisam se cadastrar como discípulo). */
  var papel = null, pediu = false;
  function painelCedo() {
    var app = document.getElementById('app'); if (!app) return;
    var cad = app.querySelector('[data-act="abertura-ok"],[data-act="historia-ok"]'); if (!cad || app.querySelector('#lxpainel')) return;
    if (papel === null) {
      if (pediu || !cli()) return; pediu = true;
      sb.auth.getSession().then(function (r) {
        if (!(r.data && r.data.session)) { pediu = false; return; }
        return sb.rpc('conhecer_papel').then(function (x) { papel = (x && x.data) || ''; painelCedo(); });
      }).catch(function () { pediu = false; });
      return;
    }
    if (papel !== 'pastor' && papel !== 'lider') return;
    var d = document.createElement('div'); d.id = 'lxpainel';
    d.innerHTML = '<button class="btn gold painel-btn" data-act="painel">📋 Abrir o painel ' + (papel === 'pastor' ? 'do pastor' : 'do líder') + '</button>' +
      '<p class="mut" style="text-align:center;margin:-6px 0 14px">Como ' + (papel === 'pastor' ? 'pastor' : 'líder') + ', você não precisa fazer o cadastro. Se quiser fazer as lições também, preencha abaixo.</p>';
    app.insertBefore(d, app.firstChild);
  }
  function tudo() { monta(); painelCedo(); }
  function liga() { tudo(); new MutationObserver(tudo).observe(document.body, { childList: true, subtree: true }); }
  if (document.body) liga(); else document.addEventListener('DOMContentLoaded', liga);
})();
