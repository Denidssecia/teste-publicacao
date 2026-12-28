(function () {
  'use strict';
  var LICOES = window.LICOES, TESTE = window.TESTE;
  var NOTA = window.NOTA_MINIMA || 70;
  var IGREJA = window.IGREJA || 'Igreja Prosseguir';
  var app = document.getElementById('app');
  var topbar = document.getElementById('topbar');
  var KEY = 'consolidacao_prosseguir_v1';

  /* ---------- estado ---------- */
  var S = { cad: {}, hist: {}, prog: {}, teste: null, desafio: '', zoom: 1, game: null };
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) { var o = JSON.parse(raw); for (var k in o) S[k] = o[k]; }
  } catch (e) { /* sem armazenamento: segue em memória */ }
  function save() { S._t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} agendaNuvem(); }

  function getv(path) { var p = path.split('.'); return p.length < 2 ? S[p[0]] : (S[p[0]] || {})[p[1]]; }
  function setv(path, v) { var p = path.split('.'); if (p.length < 2) { S[p[0]] = v; return; } if (!S[p[0]]) S[p[0]] = {}; S[p[0]][p[1]] = v; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function prog(id) { if (!S.prog[id]) S.prog[id] = { step: 0, done: false, score: null, tent: 0 }; return S.prog[id]; }

  /* ---------- pontuação, coroa e medalhas ---------- */
  var PEDRAS = [
    { nome: 'Rubi', cor: '#c0392b', luz: '#ff8a7a' },
    { nome: 'Safira', cor: '#2e5fb8', luz: '#8fb4ff' },
    { nome: 'Esmeralda', cor: '#1e8a4f', luz: '#7fe0a8' },
    { nome: 'Ametista', cor: '#7b3fa6', luz: '#d3a6f5' },
    { nome: 'Pedra de ouro', cor: '#d4a017', luz: '#fff1a8' }
  ];
  var MEDALHAS = [
    { id: 'primeiro', ic: '👣', nome: 'Primeiro passo', desc: 'Fez o cadastro e começou a caminhada.' },
    { id: 'nota100', ic: '💯', nome: 'Nota 100', desc: 'Acertou todas as perguntas de um quiz.' },
    { id: 'persistente', ic: '🔁', nome: 'Persistente', desc: 'Refez um quiz para aprender mais.' },
    { id: 'consolidado', ic: '👑', nome: 'Consolidado', desc: 'Concluiu as 4 lições e o teste do propósito.' }
  ];
  function G() { if (!S.game) S.game = { pts: 0, k: {}, med: {} }; return S.game; }
  function pedras() { var n = []; LICOES.forEach(function (L, i) { n.push(!!(S.prog[L.id] && S.prog[L.id].done)); }); n.push(!!S.teste); return n; }
  var fila = [];
  function ganha(key, pts, silencioso) {
    var g = G(); if (g.k[key]) return 0;
    g.k[key] = pts; g.pts += pts; save();
    if (!silencioso) toast('+' + pts + ' pontos');
    return pts;
  }
  function medalha(id, silencioso) {
    var g = G(); if (g.med[id]) return;
    g.med[id] = new Date().toISOString().slice(0, 10); save();
    if (!silencioso) { var m = MEDALHAS.filter(function (x) { return x.id === id; })[0]; fila.push({ tipo: 'med', m: m }); }
  }
  function confereConsolidado(sil) { if (pedras().every(Boolean)) medalha('consolidado', sil); }
  /* quem já tinha avançado antes desta versão recebe pontos e pedras sem festa */
  function migra() {
    var g = G();
    if (cadOk()) { ganha('cad', 20, true); medalha('primeiro', true); }
    LICOES.forEach(function (L) {
      var P = S.prog[L.id]; if (!P || !P.done) return;
      if (!g.k['L' + L.id]) {
        var st = steps(L); st.forEach(function (x, i) { if (x.t === 'q') ganha('q' + L.id + '-' + i, 10, true); });
        var certas = Math.round((P.score || 0) / 100 * L.quiz.length);
        for (var n = 0; n < certas; n++) ganha('z' + L.id + '-' + n, 20, true);
        ganha('L' + L.id, 50, true);
        if (P.score === 100) medalha('nota100', true);
        if ((P.tent || 0) > 1) medalha('persistente', true);
      }
    });
    if (S.teste) ganha('T', 50, true);
    confereConsolidado(true);
  }
  function gema(x, y, r, P, on, nova) {
    var d = 'M' + x + ' ' + (y - r) + ' L' + (x + r * .8) + ' ' + y + ' L' + x + ' ' + (y + r) + ' L' + (x - r * .8) + ' ' + y + ' Z';
    if (!on) return '<path d="' + d + '" fill="none" stroke="#c8a24a" stroke-opacity=".45" stroke-width="1.5"/>';
    return '<g class="gem' + (nova ? ' nova' : '') + '"><path d="' + d + '" fill="' + P.cor + '"/>' +
      '<path d="M' + x + ' ' + (y - r) + ' L' + (x - r * .8) + ' ' + y + ' L' + x + ' ' + y + ' Z" fill="' + P.luz + '" opacity=".55"/>' +
      '<path d="M' + (x - r * .8) + ' ' + y + ' L' + (x + r * .8) + ' ' + y + '" stroke="#fff" stroke-opacity=".35" stroke-width="1"/></g>';
  }
  function coroaSVG(nova, w) {
    var on = pedras(), ordem = [0, 1, 4, 2, 3], g = '';
    ordem.forEach(function (pi) {
      var P = PEDRAS[pi], r = pi === 4 ? 13 : 11, x = 14, y = 14;
      g += '<svg class="pd' + (nova === pi ? ' nova' : '') + (on[pi] ? ' on' : '') + '" viewBox="0 0 28 28" width="' + (pi === 4 ? 34 : 28) + '" aria-hidden="true">' + gema(x, y, r, P, on[pi], false) + '</svg>';
    });
    var tam = Math.round((w || 220) / 220 * 76);
    return '<div class="coroa" role="img" aria-label="Coroa com ' + on.filter(Boolean).length + ' de 5 pedras"><div class="cr" style="font-size:' + tam + 'px">👑</div><div class="slots">' + g + '</div></div>';
  }
  var ICONES = {
    primeiro: '<path d="M14 30 V10 M14 11 H28 L25 16 L28 21 H14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>',
    nota100: '<path d="M20 8 L23.5 15.5 L31.5 16.3 L25.5 21.6 L27.3 29.5 L20 25.4 L12.7 29.5 L14.5 21.6 L8.5 16.3 L16.5 15.5 Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>',
    persistente: '<path d="M29 15 A10 10 0 1 0 30 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M30 8 V15 H23" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    consolidado: '<path d="M9 28 L10 14 L16 20 L20 11 L24 20 L30 14 L31 28 Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>',
    lock: '<rect x="12" y="18" width="16" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15 18 V14 A5 5 0 0 1 25 14 V18" fill="none" stroke="currentColor" stroke-width="2"/>'
  };
  function icoMed(id, tem, tam) { return '<svg class="mi" viewBox="0 0 40 40" width="' + (tam || 44) + '" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="' + (tem ? '#1b2a49' : '#efe9da') + '"/><g style="color:' + (tem ? '#c8a24a' : '#b4aa92') + '">' + ICONES[tem ? id : 'lock'] + '</g></svg>'; }
  function cardConquistas() {
    var g = G(), on = pedras(), n = on.filter(Boolean).length;
    var h = '<section class="card conq"><div class="conq-top"><div><p class="kick">Suas conquistas</p><div class="pts">' + g.pts + ' <small>pontos</small></div></div>' +
      '<div class="pedras-n">' + n + '/5<small>pedras</small></div></div>' + coroaSVG(null, 230) +
      '<div class="gemas">' + PEDRAS.map(function (P, i) { return '<span class="' + (on[i] ? 'on' : '') + '"><i style="background:' + (on[i] ? P.cor : '#e9e2cf') + '"></i>' + (i < 4 ? 'Lição ' + (i + 1) : 'Propósito') + '</span>'; }).join('') + '</div>' +
      '<div class="meds">' + MEDALHAS.map(function (m) { var tem = !!g.med[m.id]; return '<div class="med' + (tem ? ' on' : '') + '">' + icoMed(m.id, tem) + '<b>' + esc(m.nome) + '</b><small>' + esc(m.desc) + '</small></div>'; }).join('') + '</div></section>';
    return h;
  }
  /* ---- festa e avisos ---- */
  var toastEl = null, toastT = null;
  function toast(t) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; document.body.appendChild(toastEl); }
    toastEl.textContent = t; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 1800);
  }
  function mostraFila() {
    if (!fila.length || document.querySelector('.festa')) return;
    var f = fila.shift(), h;
    if (f.tipo === 'pedra') {
      var P = PEDRAS[f.i];
      h = '<p class="kick">Nova pedra na sua coroa</p>' + coroaSVG(f.i, 240) + '<h2>' + esc(P.nome) + '</h2><p>' + esc(f.txt) + '</p>' + (f.pts ? '<p class="ganhou">+' + f.pts + ' pontos</p>' : '');
    } else {
      h = '<p class="kick">Nova medalha</p><div class="big-med">' + icoMed(f.m.id, true, 84) + '</div><h2>' + esc(f.m.nome) + '</h2><p>' + esc(f.m.desc) + '</p>';
    }
    var d = document.createElement('div'); d.className = 'festa';
    d.innerHTML = '<div class="festa-box">' + confete() + h + '<button class="btn" data-fecha="1">Continuar</button></div>';
    document.body.appendChild(d);
    requestAnimationFrame(function () { d.classList.add('on'); });
    d.addEventListener('click', function (e) { if (e.target.closest('[data-fecha]') || e.target === d) { d.remove(); setTimeout(mostraFila, 150); } });
  }
  function blocoPedra(i, pts, txt) {
    var P = PEDRAS[i], n = pedras().filter(Boolean).length;
    return '<section class="card ganho">' + confete() + '<p class="kick">Nova pedra na sua coroa</p>' + coroaSVG(i, 240) +
      '<h2>' + esc(P.nome) + '</h2><p>' + esc(txt) + ' Sua coroa tem agora <b>' + n + ' de 5</b> pedras.</p><p class="ganhou">+' + pts + ' pontos</p></section>';
  }
  function confete() {
    var c = ['#c8a24a', '#e3cf95', '#b89040'], h = '<div class="conf">';
    for (var i = 0; i < 18; i++) h += '<i style="left:' + (Math.random() * 100) + '%;background:' + c[i % 3] + ';animation-delay:' + (Math.random() * .6).toFixed(2) + 's;transform:rotate(' + (Math.random() * 360 | 0) + 'deg)"></i>';
    return h + '</div>';
  }

  /* ---------- datas ---------- */
  function parseISO(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; }
  function idade(iso) {
    var p = parseISO(iso); if (!p) return null;
    var t = new Date(), a = t.getFullYear() - p.y;
    if (t.getMonth() + 1 < p.m || (t.getMonth() + 1 === p.m && t.getDate() < p.d)) a--;
    return a;
  }
  function brData(iso) { var p = parseISO(iso); return p ? ('0' + p.d).slice(-2) + '/' + ('0' + p.m).slice(-2) + '/' + p.y : ''; }
  function brAniv(iso) { var p = parseISO(iso); return p ? ('0' + p.d).slice(-2) + '/' + ('0' + p.m).slice(-2) : ''; }
  function dataValida(iso) { var p = parseISO(iso); if (!p) return false; var a = idade(iso); return p.y > 1900 && a !== null && a >= 0 && a < 120; }

  /* ---------- navegação ---------- */
  var importou = false;
  var view = 'abertura', curLic = 1, cq = null, qz = null, tq = null, tentou = {};
  function cadOk() { return !!(S.cad.nome && dataValida(S.cad.nascimento) && S.cad.consent); }
  function go(v, extra) {
    view = v; if (extra) { for (var k in extra) { if (k === 'lic') curLic = extra[k]; } }
    cq = null; if (v !== 'licao') qz = null; if (v !== 'teste') tq = null;
    render(); window.scrollTo(0, 0);
  }

  /* ---------- campos ---------- */
  function field(key, label, type, o) {
    o = o || {}; var v = getv(key);
    var h = '<div class="f"><label' + (type === 'radio' ? '' : ' for="' + key + '"') + '>' + label + (o.req ? ' <span class="req">*</span>' : '') + '</label>';
    if (type === 'textarea') h += '<textarea id="' + key + '" data-k="' + key + '" rows="3" placeholder="' + esc(o.ph || '') + '">' + esc(v || '') + '</textarea>';
    else if (type === 'select') {
      h += '<select id="' + key + '" data-k="' + key + '"' + (o.re ? ' data-re="1"' : '') + '><option value="">Selecione…</option>' +
        o.opts.map(function (x) { return '<option' + (v === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>';
    } else if (type === 'radio') {
      h += '<div class="radios">' + o.opts.map(function (x) {
        return '<label class="rd' + (v === x ? ' on' : '') + '"><input type="radio" name="' + key + '" data-k="' + key + '" value="' + esc(x) + '"' + (v === x ? ' checked' : '') + (o.re ? ' data-re="1"' : '') + '>' + esc(x) + '</label>';
      }).join('') + '</div>';
    } else h += '<input id="' + key + '" data-k="' + key + '" type="' + type + '" value="' + esc(v || '') + '" placeholder="' + esc(o.ph || '') + '"' + (type === 'tel' ? ' inputmode="tel"' : '') + (type === 'date' ? ' max="' + new Date().toISOString().slice(0, 10) + '"' : '') + ' autocomplete="off">';
    return h + '</div>';
  }
  function onField(e) {
    var t = e.target, k = t.dataset && t.dataset.k; if (!k) return;
    if (e.type === 'input' && t.dataset.re) return;
    var v = t.type === 'checkbox' ? t.checked : t.value;
    if (t.type === 'radio' && !t.checked) return;
    setv(k, v); save();
    if (t.dataset.re && e.type === 'change') render();
    if (k === 'cad.nascimento') { var el = document.getElementById('idadeInfo'); if (el) el.textContent = infoIdade(); }
  }
  app.addEventListener('input', onField);
  app.addEventListener('change', onField);
  function infoIdade() { var a = idade(S.cad.nascimento); return (a !== null && dataValida(S.cad.nascimento)) ? 'Idade: ' + a + ' anos · Aniversário: ' + brAniv(S.cad.nascimento) : ''; }

  /* ---------- barra superior ---------- */
  function totalUnidades() { return LICOES.length + 1; }
  function feitas() { var n = 0; LICOES.forEach(function (L) { if (prog(L.id).done) n++; }); if (S.teste) n++; return n; }
  function renderTop(back, titulo) {
    var pct = Math.round(feitas() / totalUnidades() * 100);
    topbar.innerHTML = '<div class="tb">' + (back ? '<button class="back" data-act="trilha" aria-label="Voltar">‹</button>' : '<span class="logo">✝</span>') +
      '<div class="tt"><b>' + esc(titulo || 'CONHECER') + '</b><small>' + esc(IGREJA) + '</small></div>' +
      '<div class="zm"><button data-act="zoom" data-dir="-1" aria-label="A− diminuir letra">A−</button><button data-act="zoom" data-dir="1" aria-label="A+ aumentar letra">A+</button></div></div>' +
      (view === 'abertura' || view === 'historia' ? '' : '<div class="bar"><i style="width:' + pct + '%"></i></div>');
  }

  /* ---------- instalar app ---------- */
  var promptInst = null;
  var instalado = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var ehIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  var ehWebViewApp = /FBAN|FBAV|Instagram|WhatsApp|; wv\)/i.test(navigator.userAgent);
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); promptInst = e; render(); });
  window.addEventListener('appinstalled', function () { instalado = true; promptInst = null; render(); });
  function cardInstalar() {
    if (instalado) return '';
    var h = '<section class="card inst"><b>📲 Instale o app no seu celular</b>';
    if (promptInst) h += '<p class="mut">Ele abre em tela cheia, como um aplicativo.</p><button class="btn gold" data-act="instalar">Instalar app</button>';
    else if (ehWebViewApp) h += '<p class="mut">Você abriu pelo WhatsApp. Toque nos <b>3 pontinhos</b> e escolha <b>“Abrir no Chrome”</b> (ou no navegador). Lá aparece a opção de instalar.</p>';
    else if (ehIOS) h += '<p class="mut">No Safari, toque em <b>Compartilhar</b> (quadrado com seta para cima) e depois em <b>“Adicionar à Tela de Início”</b>.</p>';
    else h += '<p class="mut">No Chrome, toque nos <b>3 pontinhos</b> (canto de cima) e escolha <b>“Instalar app”</b> ou <b>“Adicionar à tela inicial”</b>.</p>';
    if (!promptInst && !ehIOS) h += '<details class="diag"><summary>Não aparece a opção? Ver diagnóstico</summary><div id="diag">Verificando…</div></details>';
    return h + '</section>';
  }

  function diagnostico() {
    var el = document.getElementById('diag'); if (!el) return;
    var L = [], ok = function (b) { return b ? '✅' : '❌'; };
    L.push(ok(location.protocol === 'https:') + ' Endereço seguro (https)');
    L.push(ok(!ehWebViewApp) + ' Aberto num navegador (não dentro do WhatsApp/Instagram)');
    L.push(ok(/Chrome\//.test(navigator.userAgent) && !/SamsungBrowser|MiuiBrowser|EdgA|OPR/.test(navigator.userAgent)) + ' Navegador Chrome');
    var swOk = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
    Promise.all([
      fetch('manifest.webmanifest', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      navigator.serviceWorker ? navigator.serviceWorker.getRegistration('./').catch(function () { return null; }) : Promise.resolve(null),
      fetch('icon-512.png', { cache: 'no-store' }).then(function (r) { return r.ok; }).catch(function () { return false; })
    ]).then(function (v) {
      L.push(ok(!!v[0]) + ' Manifesto do app carregado');
      L.push(ok(!!v[2]) + ' Ícone do app (512) encontrado');
      L.push(ok(!!v[1]) + ' Serviço do app registrado');
      L.push(ok(swOk) + ' Serviço do app ativo nesta página' + (swOk ? '' : ' (recarregue a página)'));
      L.push(ok(!!promptInst) + ' Chrome liberou a instalação');
      L.push('<small>' + esc(navigator.userAgent) + '</small>');
      el.innerHTML = L.join('<br>');
    });
  }

  /* ---------- telas ---------- */
  function vAbertura() {
    renderTop(false);
    return '<section class="card hero"><div class="cruz">✝</div><h1>CONHECER</h1><p class="sub">Consolidação · ' + esc(IGREJA) + '</p>' +
      '<p>“Conheçamos e prossigamos em conhecer o Senhor!” <b>Oséias 6:3</b></p><p>Seja bem-vindo! Vamos começar com um cadastro rápido.</p></section>' +
      '<section class="card"><h2>Seu cadastro</h2>' +
      field('cad.nome', 'Nome completo', 'text', { req: 1, ph: 'Seu nome' }) +
      field('cad.nascimento', 'Data de nascimento', 'date', { req: 1 }) + '<p class="info" id="idadeInfo">' + infoIdade() + '</p>' +
      field('cad.whatsapp', 'WhatsApp (com DDD)', 'tel', { ph: '(21) 99999-9999' }) +
      field('cad.estadoCivil', 'Estado civil', 'select', { re: 1, opts: ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'] }) +
      field('cad.bairro', 'Bairro / cidade', 'text', { ph: 'Onde você mora' }) +
      '<label class="chk"><input type="checkbox" data-k="cad.consent"' + (S.cad.consent ? ' checked' : '') + '> Autorizo o uso destas informações pela ' + esc(IGREJA) + ' apenas para o meu acompanhamento e cuidado pastoral, conforme a <a href="privacidade.html">Política de privacidade</a>.</label>' +
      '<p class="msg" id="msg"></p><button class="btn" data-act="abertura-ok">Continuar</button></section>' + cardInstalar();
  }
  function vHistoria() {
    renderTop(false, 'Conte sua história');
    var h = S.hist, casado = /Casado|União/.test(S.cad.estadoCivil || '');
    return '<section class="card"><h2>Conte sua história</h2><p class="mut">Responda com calma. Nada aqui é certo ou errado: é só para conhecermos você melhor.</p>' +
      field('hist.batizado', 'Você é batizado(a)?', 'radio', { re: 1, opts: ['Sim', 'Não', 'Ainda não, mas quero me batizar'] }) +
      (h.batizado === 'Sim' ? field('hist.batismoOndeQuando', 'Onde e quando foi batizado(a)?', 'text', { ph: 'Ex.: Igreja X, 2019' }) : '') +
      field('hist.conversao', 'Quando você se converteu?', 'text', { ph: 'Ex.: março de 2024' }) +
      field('hist.conheceu', 'Como conheceu a Igreja Prosseguir?', 'select', { re: 1, opts: ['Convite de amigo(a)', 'Convite de familiar', 'Redes sociais', 'Passei em frente', 'Evento ou ação da igreja', 'Outro'] }) +
      (h.conheceu ? field('hist.conheceuDetalhe', 'Conte um pouco mais (quem convidou, como foi…)', 'text') : '') +
      field('hist.igrejaAnterior', 'Frequentava outra igreja antes?', 'text', { ph: 'Qual? (ou “nenhuma”)' }) +
      '<h3 class="sec">Sua família</h3>' +
      (casado ? field('hist.conjuge', 'Nome do(a) cônjuge', 'text') : '') +
      field('hist.filhos', 'Filhos (nomes e idades)', 'text', { ph: 'Ex.: Ana, 8; João, 5' }) +
      field('hist.familiaSobre', 'Fale um pouco sobre sua família', 'textarea') +
      field('hist.familiaCrentes', 'Você tem familiares que são crentes?', 'radio', { re: 1, opts: ['Sim', 'Não'] }) +
      (h.familiaCrentes === 'Sim' ? field('hist.familiaCrentesQuem', 'Quem? (e em qual igreja, se souber)', 'text') : '') +
      field('hist.unico', 'Você é o(a) único(a) da família que está na fé?', 'radio', { opts: ['Sim', 'Não'] }) +
      '<h3 class="sec">Para a igreja cuidar de você</h3>' +
      field('hist.oracao', 'Tem algum pedido de oração?', 'textarea') +
      field('hist.servir', 'Em qual área gostaria de servir? (opcional)', 'text', { ph: 'Ex.: louvor, crianças, recepção, mídia…' }) +
      '<button class="btn gold" data-act="enviar">Enviar ficha ao líder</button><button class="btn" data-act="historia-ok">Ir para o conteúdo</button> <button class="btn ghost" data-act="abertura">Voltar ao cadastro</button></section>';
  }
  function vIntro() {
    renderTop(true, 'Sua jornada');
    var nome = (S.cad.nome || '').split(' ')[0];
    return '<section class="card intro"><p class="kick">Antes de começar</p><h2>' + (nome ? esc(nome) + ', s' : 'S') + 'eu progresso vai ficar marcado</h2>' +
      '<p>Para você acompanhar a sua caminhada, cada passo dado aqui fica registrado. É simples:</p>' +
      coroaSVG(null, 200) +
      '<ul class="lista"><li><b>Uma coroa com cinco pedras.</b> Cada lição concluída acrescenta uma pedra. A última vem quando você descobrir o seu propósito.</li>' +
      '<li><b>Pontos</b> a cada resposta certa, um pouco mais quando acerta de primeira.</li>' +
      '<li><b>Medalhas</b> em alguns marcos da caminhada.</li></ul>' +
      '<p class="mut">Não é competição. É só uma forma de você enxergar o quanto já avançou e ter ânimo para ir até o fim.</p>' +
      '<blockquote class="vers">“Prossigo para o alvo, pelo prêmio da soberana vocação de Deus em Cristo Jesus.”<cite>Filipenses 3:14</cite></blockquote>' +
      '<button class="btn" data-act="introok">Vamos começar</button></section>';
  }
  function unlocked(id) { return id === 1 || prog(id - 1).done; }
  function vTrilha() {
    renderTop(false);
    var nome = (S.cad.nome || '').split(' ')[0];
    var h = (importou ? '<section class="card ganho"><b>✅ Seu progresso foi trazido do endereço antigo.</b><p class="mut">Agora use sempre este app. Se o antigo estiver instalado, pode desinstalar.</p></section>' : '') + '<section class="card"><h2>Paz' + (nome ? ', ' + esc(nome) : '') + '!</h2><p class="mut">Avance no seu ritmo. Cada lição tem perguntas rápidas e um quiz final (nota mínima de ' + NOTA + '%).</p>';
    h = cardInstalar() + h;
    h += '<div class="prog"><b>' + feitas() + ' de ' + totalUnidades() + '</b> etapas concluídas</div></section>' + (G().intro || pedras().some(Boolean) ? cardConquistas() : '');
    LICOES.forEach(function (L) {
      var P = prog(L.id), ok = unlocked(L.id);
      var st = P.done ? '✅ Concluída' + (P.score != null ? ' · ' + P.score + '%' : '') + ' · toque para consultar' : (ok ? (P.step > 0 ? '▶ Continuar' : '▶ Começar') : '🔒 Conclua a lição anterior');
      h += '<button class="lic' + (ok ? '' : ' lock') + (P.done ? ' done' : '') + '" ' + (ok ? 'data-act="lic" data-id="' + L.id + '"' : 'disabled') + '><span class="n">' + L.id + '</span><span class="tx"><b>' + esc(L.titulo) + '</b><small>' + esc(L.resumo) + '</small><em>' + st + '</em></span></button>';
    });
    var tok = prog(LICOES.length).done;
    h += '<button class="lic' + (tok ? '' : ' lock') + (S.teste ? ' done' : '') + '" ' + (tok ? 'data-act="teste"' : 'disabled') + '><span class="n">★</span><span class="tx"><b>Descubra o seu propósito</b><small>Teste de 5 perguntas sobre seus dons no corpo de Cristo.</small><em>' + (S.teste ? '✅ Resultado: ' + esc(S.teste.nomes.join(' / ')) : (tok ? '▶ Fazer o teste' : '🔒 Conclua a Lição 4')) + '</em></span></button>';
    h += '<p class="mut" style="text-align:center"><a href="#" data-act="historia" style="color:var(--navy2)">Editar meus dados</a>' +
      (NUV.user ? ' · <a href="#" data-act="sair" style="color:var(--navy2)">Sair</a><br><small>Conectado como ' + esc(NUV.user.email || '') + '</small>' : '') + '</p>' +
      '<p class="rodape-legal"><a href="privacidade.html">Política de privacidade</a>' + (NUV.user ? ' · <a href="#" data-act="excluir" class="zona-perigo">Excluir minha conta</a>' : '') + '</p>';
    if (NUV.perfil && (NUV.perfil.papel === 'lider' || NUV.perfil.papel === 'pastor'))
      h = '<button class="btn gold painel-btn" data-act="painel">📋 Painel ' + (NUV.perfil.papel === 'pastor' ? 'do pastor' : 'do líder') + '</button>' + h;
    else if (NUV.perfil && NUV.perfil.lider) h += '<p class="mut" style="text-align:center">Seu líder: <b>' + esc(NUV.perfil.lider) + '</b></p>';
    return h;
  }

  /* ----- lição ----- */
  function steps(L) {
    var s = [];
    L.blocos.forEach(function (b, i) { s.push({ t: 'txt', b: i }); (b.q || []).forEach(function (q, j) { s.push({ t: 'q', b: i, j: j }); }); });
    s.push({ t: 'quiz' }); return s;
  }
  function novaQ(q, key) {
    var order = window.ordemFixa(q);
    return { key: key, q: q, order: order, pick: null, ok: null };
  }
  function optsHTML(c, act, revela) {
    return '<div class="opts">' + c.order.map(function (oi, di) {
      var cls = 'opt';
      if (c.pick !== null) { if (oi === 0 && (revela || c.ok)) cls += ' ok'; else if (di === c.pick) cls += ' bad'; }
      return '<button class="' + cls + '" data-act="' + act + '" data-i="' + di + '"' + (c.pick !== null ? ' disabled' : '') + '><b class="le">' + 'ABCDE'[di] + '</b> ' + esc(c.q.o[oi]) + '</button>';
    }).join('') + '</div>';
  }
  function novoQz(L, redo) { return { list: shuffle(L.quiz.map(function (q, n) { return { q: q, n: n }; })), i: 0, ok: 0, fim: false, ans: [], redo: !!redo }; }
  function revQ(q) { var o = window.ordemFixa(q); return { q: q, order: o, pick: o.indexOf(0), ok: true }; }

  /* ----- lição concluída: modo consulta (navega livre, sem responder de novo) ----- */
  function vConsulta(L, st, P) {
    var i = Math.min(P.step, st.length - 1), s = st[i], ult = st.length - 1;
    renderTop(true, 'Lição ' + L.id);
    var pct = Math.round(i / ult * 100);
    var head = '<div class="lhead"><small>Lição ' + L.id + '</small> <span class="selo">✓ Concluída · modo consulta</span><h2>' + esc(L.titulo) + '</h2><div class="mini"><i style="width:' + pct + '%"></i></div></div>';
    var ant = i > 0 ? '<button class="btn ghost" data-act="prev">◀ Anterior</button>'
      : (L.id > 1 ? '<button class="btn ghost" data-act="antlic">◀ Lição ' + (L.id - 1) + '</button>' : '<button class="btn ghost" data-act="trilha">◀ Trilha</button>');
    if (s.t === 'txt' || s.t === 'q') {
      var nav = '<div class="nav">' + ant + '<button class="btn" data-act="next">Próximo ▶</button></div>' +
        '<p class="atalho"><a href="#" data-act="irquiz">Ir direto ao quiz da lição ▸</a></p>';
      if (s.t === 'txt') {
        var b = L.blocos[s.b];
        return head + '<section class="card read">' + ouvir('L' + L.id + '-B' + (s.b + 1)) + '<h3 class="bt">' + esc(b.titulo) + '</h3>' + b.html + nav + '</section>';
      }
      var q = L.blocos[s.b].q[s.j];
      return head + '<section class="card"><p class="kick">Pergunta rápida · resposta</p>' + ouvir('L' + L.id + '-B' + (s.b + 1) + '-P' + (s.j + 1)) + '<h3>' + esc(q.p) + '</h3>' + optsHTML(revQ(q), 'x', true) + '<div class="fb good">' + esc(q.dica) + '</div>' + nav + '</section>';
    }
    // resumo do quiz final
    var resp = {}; (P.resp || []).forEach(function (r) { resp[r.n] = r.oi; });
    var h = head + (qz && qz.pedra ? blocoPedra(L.id - 1, qz.pedra, 'Você concluiu a Lição ' + L.id + '.') : '') + '<section class="card res pass"><p class="kick">Quiz da lição</p><div class="big">' + (P.score != null ? P.score : 100) + '%</div><p>Sua melhor nota' + (P.tent > 1 ? ' em ' + P.tent + ' tentativas' : '') + '.</p></section>';
    h += '<section class="card"><h3>Perguntas e respostas</h3>' + (P.resp ? '<p class="mut">Em verde, a resposta certa. Em vermelho, o que você marcou quando errou (última tentativa).</p>' : '<p class="mut">Em verde, a resposta certa.</p>');
    L.quiz.forEach(function (q, n) {
      var c = revQ(q);
      if (resp[n] != null && resp[n] !== 0) c.pick = c.order.indexOf(resp[n]);
      h += '<div class="rev"><b>' + (n + 1) + '. ' + esc(q.p) + '</b>' + optsHTML(c, 'x', true) + '</div>';
    });
    h += '<button class="btn ghost" data-act="limparquiz">🔄 Limpar e refazer o quiz</button></section>';
    var prox = L.id < LICOES.length ? '<button class="btn" data-act="proxlic">Lição ' + (L.id + 1) + ' ▶</button>' : '<button class="btn" data-act="teste">Seu propósito ▶</button>';
    return h + '<div class="nav">' + ant + prox + '</div><button class="btn ghost" data-act="trilha">Voltar à trilha</button>';
  }

  function vLicao() {
    var L = LICOES[curLic - 1], st = steps(L), P = prog(curLic);
    if (P.done && !(qz && qz.redo)) return vConsulta(L, st, P);
    var i = Math.min(P.step, st.length - 1), s = st[i];
    renderTop(true, 'Lição ' + L.id);
    var pct = Math.round(i / (st.length - 1) * 100);
    var head = '<div class="lhead"><small>Lição ' + L.id + '</small><h2>' + esc(L.titulo) + '</h2><div class="mini"><i style="width:' + pct + '%"></i></div></div>';
    var prev = i > 0 ? '<button class="btn ghost" data-act="prev">Voltar</button>' : '';
    if (s.t === 'txt') {
      var b = L.blocos[s.b];
      return head + '<section class="card read">' + ouvir('L' + L.id + '-B' + (s.b + 1)) + '<h3 class="bt">' + esc(b.titulo) + '</h3>' + b.html + '<div class="nav">' + prev + '<button class="btn" data-act="next">Continuar</button></div></section>';
    }
    if (s.t === 'q') {
      var q = L.blocos[s.b].q[s.j], key = L.id + '-' + i;
      if (!cq || cq.key !== key) cq = novaQ(q, key);
      var fb = '';
      if (cq.pick !== null) fb = cq.ok ? '<div class="fb good"><b>Isso mesmo!</b> ' + esc(q.dica) + '</div><button class="btn" data-act="next">Continuar</button>'
        : '<div class="fb bad"><b>Ainda não.</b> Releia o texto com atenção e tente de novo.</div><div class="nav"><button class="btn ghost" data-act="prev">Reler o texto</button><button class="btn" data-act="retry">Tentar de novo</button></div>';
      return head + '<section class="card"><p class="kick">Pergunta rápida</p>' + ouvir('L' + L.id + '-B' + (s.b + 1) + '-P' + (s.j + 1)) + '<h3>' + esc(q.p) + '</h3>' + optsHTML(cq, 'opt', false) + fb + (cq.pick === null ? '<div class="nav">' + prev + '</div>' : '') + '</section>';
    }
    // quiz final
    if (!qz) qz = novoQz(L, false);
    if (qz.fim) {
      var pc = Math.round(qz.ok / qz.list.length * 100), pass = pc >= NOTA;
      if (qz.redo) return head + '<section class="card res ' + (pass ? 'pass' : 'fail') + '"><div class="big">' + pc + '%</div><h3>' + (pass ? 'Muito bem!' : 'Dá para melhorar!') + '</h3><p>Você acertou ' + qz.ok + ' de ' + qz.list.length + '. Sua lição continua concluída. Melhor nota: <b>' + P.score + '%</b>.</p>' +
        '<button class="btn" data-act="verlicao">Ver a lição e as respostas</button> <button class="btn ghost" data-act="refazer">Refazer o quiz</button> <button class="btn ghost" data-act="trilha">Voltar à trilha</button></section>';
      return head + (qz.pedra ? blocoPedra(L.id - 1, qz.pedra, 'Você concluiu a Lição ' + L.id + '.') : '') + '<section class="card res ' + (pass ? 'pass' : 'fail') + '"><div class="big">' + pc + '%</div><h3>' + (pass ? 'Lição concluída!' : 'Quase lá!') + '</h3><p>Você acertou ' + qz.ok + ' de ' + qz.list.length + '. ' + (pass ? 'Bom trabalho! A próxima etapa foi liberada. Você pode voltar a esta lição quando quiser para consultar, sem responder de novo.' : 'A nota mínima é ' + NOTA + '%. Releia a lição com calma e tente de novo.') + '</p>' +
        (pass ? '<button class="btn" data-act="trilha">Voltar à trilha</button>' : '<button class="btn" data-act="refazer">Refazer o quiz</button> <button class="btn ghost" data-act="rever">Rever a lição</button>') + '</section>';
    }
    var qq = qz.list[qz.i].q, qn = qz.list[qz.i].n, k2 = 'quiz-' + qz.i;
    if (!cq || cq.key !== k2) cq = novaQ(qq, k2);
    var fb2 = '';
    if (cq.pick !== null) fb2 = '<div class="fb ' + (cq.ok ? 'good' : 'bad') + '"><b>' + (cq.ok ? 'Correto!' : 'Não foi dessa vez.') + '</b> ' + esc(qq.dica) + '</div><button class="btn" data-act="qznext">' + (qz.i + 1 < qz.list.length ? 'Próxima pergunta' : 'Ver resultado') + '</button>';
    return head + '<section class="card"><p class="kick">' + (qz.redo ? 'Refazendo o quiz · ' : 'Quiz final · ') + (qz.i + 1) + ' de ' + qz.list.length + '</p>' + ouvir('L' + L.id + '-Q' + (qn + 1)) + '<h3>' + esc(qq.p) + '</h3>' + optsHTML(cq, 'opt', true) + fb2 + '</section>';
  }

  /* ----- teste de propósito ----- */
  function contagem() { var c = { A: 0, B: 0, C: 0, D: 0, E: 0 }; (tq ? tq.ans : []).forEach(function (l) { c[l]++; }); return c; }
  function vTeste() {
    renderTop(true, 'Seu propósito');
    if (!tq) tq = { i: 0, ans: [], sel: null, fim: !!S.teste };
    if (tq.fim && S.teste) {
      var T = S.teste, h = (tq.pedra ? blocoPedra(4, tq.pedra, 'Você descobriu o seu propósito.') : '') + '<section class="card res pass"><p class="kick">Seu resultado</p>';
      T.nomes.forEach(function (n) {
        var r = TESTE.resultados.filter(function (x) { return x.nome === n; })[0];
        h += ouvir('T-R' + r.letra) + '<h2>' + esc(r.nome) + '</h2><p class="lema">' + esc(r.lema) + '</p><p>' + esc(r.desc) + '</p>';
      });
      h += '<div class="cont">' + TESTE.resultados.map(function (r) { return '<span class="' + (T.nomes.indexOf(r.nome) >= 0 ? 'top' : '') + '">' + r.letra + ' · ' + r.nome + ': <b>' + T.cont[r.letra] + '</b></span>'; }).join('') + '</div></section>';
      h += '<section class="card"><h3>Pergunta de desafio</h3><p>' + esc(TESTE.desafio) + '</p><textarea data-k="desafio" rows="3" placeholder="Escreva aqui…">' + esc(S.desafio || '') + '</textarea></section>';
      h += '<div class="nav"><button class="btn" data-act="trilha">Voltar à trilha</button> <button class="btn ghost" data-act="refazerTeste">Refazer o teste</button></div>';
      return h;
    }
    var P = TESTE.perguntas[tq.i], L = 'ABCDE';
    return '<section class="card"><p class="kick">Pergunta ' + (tq.i + 1) + ' de ' + TESTE.perguntas.length + '</p>' + (tq.i === 0 ? ouvir('T-INTRO', 'Ouvir a introdução') + '<p class="mut">' + esc(TESTE.intro) + '</p>' : '') + ouvir('T-P' + (tq.i + 1)) + '<h3>' + esc(P.p) + '</h3><div class="opts">' +
      P.o.map(function (t, i) { return '<button class="opt' + (tq.sel === i ? ' sel' : '') + '" data-act="topt" data-i="' + i + '"><b>' + L[i] + '</b> ' + esc(t) + '</button>'; }).join('') +
      '</div><button class="btn" data-act="tnext"' + (tq.sel === null ? ' disabled' : '') + '>' + (tq.i + 1 < TESTE.perguntas.length ? 'Próxima' : 'Ver resultado') + '</button></section>';
  }

  /* ----- ficha e envio ----- */
  function ficha() {
    var c = S.cad, h = S.hist, a = idade(c.nascimento);
    var secs = [
      { h: 'Dados pessoais', rows: [
        ['Nome', c.nome], ['Data de nascimento', brData(c.nascimento)], ['Idade', a != null ? a + ' anos' : ''], ['Aniversário', brAniv(c.nascimento)],
        ['Estado civil', c.estadoCivil], ['WhatsApp', c.whatsapp], ['Bairro / cidade', c.bairro]] },
      { h: 'Vida espiritual', rows: [
        ['Batizado(a)?', h.batizado], ['Onde e quando', h.batizado === 'Sim' ? h.batismoOndeQuando : ''], ['Quando se converteu', h.conversao],
        ['Como conheceu a igreja', [h.conheceu, h.conheceuDetalhe].filter(Boolean).join(' — ')], ['Igreja anterior', h.igrejaAnterior],
        ['Área em que quer servir', h.servir], ['Pedido de oração', h.oracao]] },
      { h: 'Família', rows: [
        ['Cônjuge', h.conjuge], ['Filhos', h.filhos], ['Sobre a família', h.familiaSobre],
        ['Tem familiares crentes?', h.familiaCrentes], ['Quem', h.familiaCrentes === 'Sim' ? h.familiaCrentesQuem : ''],
        ['É o(a) único(a) na fé?', h.unico]] }
    ];
    var pr = LICOES.map(function (L) { var P = prog(L.id); return ['Lição ' + L.id + ' – ' + L.titulo, P.done ? 'Concluída · nota ' + P.score + '%' : (P.step > 0 ? 'Em andamento' : 'Não iniciada')]; });
    pr.push(['Teste de propósito', S.teste ? S.teste.nomes.join(' / ') + ' (' + TESTE.resultados.map(function (r) { return r.letra + ':' + S.teste.cont[r.letra]; }).join(' ') + ')' : 'Não feito']);
    if (S.desafio) pr.push(['Primeiro passo para servir', S.desafio]);
    var gg = G(), ped = pedras(); pr.push(['Pontuação', gg.pts + ' pontos']);
    pr.push(['Coroa', ped.filter(Boolean).length + ' de 5 pedras' + (ped.some(Boolean) ? ' (' + PEDRAS.filter(function (x, i) { return ped[i]; }).map(function (x) { return x.nome; }).join(', ') + ')' : '')]);
    var ms = MEDALHAS.filter(function (m) { return gg.med[m.id]; }).map(function (m) { return m.nome; }); pr.push(['Medalhas', ms.length ? ms.join(', ') : 'Nenhuma ainda']);
    secs.push({ h: 'Progresso na consolidação', rows: pr });
    return secs;
  }
  function slug(s) { return (s || 'ficha').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'ficha'; }
  function makePDF() {
    var d = new Date(), pad = function (n) { return ('0' + n).slice(-2); };
    var bytes = buildPDF({ titulo: 'Ficha de Consolidação · CONHECER', subtitulo: IGREJA + '  ·  gerada em ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' às ' + pad(d.getHours()) + ':' + pad(d.getMinutes()),
      secoes: ficha(), rodape: IGREJA + ' — Consolidação', nota: 'Documento com dados pessoais, de uso restrito ao cuidado pastoral.' });
    return { blob: new Blob([bytes], { type: 'application/pdf' }), name: 'Ficha-Consolidacao-' + slug(S.cad.nome) + '.pdf' };
  }
  function msgTexto() { return 'Paz! Sou ' + (S.cad.nome || '') + '. Segue minha ficha da Consolidação (CONHECER) em PDF.'; }
  function status(t, cls) { var el = document.getElementById('status'); if (el) { el.textContent = t; el.className = 'status ' + (cls || ''); } }
  function baixar(r) {
    var u = URL.createObjectURL(r.blob), a = document.createElement('a');
    a.href = u; a.download = r.name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 4000);
  }
  function enviarPDF() {
    status('Gerando o PDF…');
    var r = makePDF(), file;
    try { file = new File([r.blob], r.name, { type: 'application/pdf' }); } catch (e) { file = null; }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Ficha de Consolidação', text: msgTexto() }).then(function () {
        status('Pronto! Confira se foi para o seu líder.', 'ok');
      }).catch(function (e) {
        if (e && e.name === 'AbortError') status('Envio cancelado.'); else { baixar(r); status('Não foi possível compartilhar direto. O PDF foi baixado: abra o WhatsApp, entre na conversa com o seu líder e anexe o arquivo.', 'err'); }
      });
    } else {
      baixar(r);
      status('Seu aparelho não compartilha arquivos direto. O PDF foi baixado: abra o WhatsApp, entre na conversa com o seu líder e anexe o arquivo.', 'err');
    }
  }
  function vEnviar() {
    renderTop(true, 'Enviar ficha');
    var h = '<section class="card"><h2>Enviar ficha ao líder</h2><p class="mut">Confira sua ficha. Depois toque em enviar, escolha o WhatsApp e o contato do seu líder.</p>';
    ficha().forEach(function (sec) {
      h += '<h3 class="sec">' + esc(sec.h) + '</h3><dl class="fi">' + sec.rows.filter(function (r) { return r[1]; }).map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>';
    });
    h += '</section><section class="card"><button class="btn gold" data-act="enviarpdf">Enviar PDF pelo WhatsApp</button>' +
      '<button class="btn ghost" data-act="baixarpdf">Só baixar o PDF</button><p class="status" id="status"></p></section>';
    return h;
  }

  /* ---------- ações ---------- */
  function act(a, d) {
    var L = LICOES[curLic - 1], P = LICOES[curLic - 1] ? prog(curLic) : null;
    switch (a) {
      case 'abertura': return go('abertura');
      case 'abertura-ok':
        if (!S.cad.nome || !S.cad.nome.trim()) return msg('Informe seu nome.');
        if (!dataValida(S.cad.nascimento)) return msg('Informe sua data de nascimento.');
        if (!S.cad.consent) return msg('Marque a autorização para continuar.');
        ganha('cad', 20, true); medalha('primeiro', true);
        return go('historia');
      case 'historia': return go('historia');
      case 'historia-ok': return go('trilha');
      case 'trilha': return go('trilha');
      case 'lic': if (!G().intro) return go('intro', { lic: +d.id });
        if (prog(+d.id).done) { prog(+d.id).step = 0; save(); } return go('licao', { lic: +d.id });
      case 'next': P.step++; save(); cq = null; return render(), window.scrollTo(0, 0);
      case 'prev': P.step = Math.max(0, P.step - 1); save(); cq = null; return render(), window.scrollTo(0, 0);
      case 'retry': cq = null; return render();
      case 'opt':
        if (!cq || cq.pick !== null) return;
        cq.pick = +d.i; cq.ok = cq.order[cq.pick] === 0;
        if (qz && !qz.fim && /^quiz/.test(cq.key)) {
          if (cq.ok) { qz.ok++; ganha('z' + L.id + '-' + qz.list[qz.i].n, 20); }
          qz.ans.push({ n: qz.list[qz.i].n, oi: cq.order[cq.pick] });
        } else if (cq.key) {
          if (cq.ok) ganha('q' + cq.key, tentou[cq.key] ? 5 : 10); else tentou[cq.key] = 1;
        }
        return render();
      case 'qznext':
        qz.i++; cq = null;
        if (qz.i >= qz.list.length) {
          qz.fim = true; var pc = Math.round(qz.ok / qz.list.length * 100);
          P.tent = (P.tent || 0) + 1; P.score = Math.max(P.score || 0, pc); P.resp = qz.ans;
          var era = P.done;
          if (pc >= NOTA || P.done) { P.done = true; P.step = steps(L).length - 1; }
          save();
          if (qz.redo) medalha('persistente');
          if (P.done && !era) { qz.pedra = ganha('L' + L.id, 50, true) || 50; G().intro = true; save(); }
          if (pc === 100) medalha('nota100');
          confereConsolidado();
        }
        return render(), window.scrollTo(0, 0);
      case 'refazer': qz = qz && qz.redo ? novoQz(L, true) : null; cq = null; return render(), window.scrollTo(0, 0);
      case 'irquiz': P.step = steps(L).length - 1; save(); return render(), window.scrollTo(0, 0);
      case 'verlicao': qz = null; cq = null; P.step = steps(L).length - 1; save(); return render(), window.scrollTo(0, 0);
      case 'proxlic': case 'antlic':
        var nl = curLic + (a === 'proxlic' ? 1 : -1); if (nl < 1 || nl > LICOES.length || !unlocked(nl)) return;
        if (prog(nl).done) { prog(nl).step = a === 'antlic' ? steps(LICOES[nl - 1]).length - 1 : 0; save(); }
        qz = null; return go('licao', { lic: nl });
      case 'limparquiz':
        return window.confirmaApp('Limpar o quiz e responder de novo?', 'Sua lição continua concluída e a melhor nota fica guardada.', { sim: 'Limpar quiz' }).then(function (sim) {
          if (!sim) return; P.resp = null; save(); qz = novoQz(L, true); cq = null; render(); window.scrollTo(0, 0);
        });
      case 'rever': qz = null; cq = null; P.step = 0; save(); return render(), window.scrollTo(0, 0);
      case 'introok': G().intro = true; save(); return go('licao', { lic: curLic });
      case 'teste': return go('teste');
      case 'topt': tq.sel = +d.i; return render();
      case 'tnext':
        if (tq.sel === null) return;
        tq.ans.push('ABCDE'[tq.sel]); tq.sel = null; tq.i++;
        if (tq.i >= TESTE.perguntas.length) {
          var c = contagem(), max = Math.max.apply(null, Object.keys(c).map(function (k) { return c[k]; }));
          S.teste = { cont: c, nomes: TESTE.resultados.filter(function (r) { return c[r.letra] === max; }).map(function (r) { return r.nome; }) };
          tq.fim = true; save();
          if (!G().k.T) { tq.pedra = ganha('T', 50, true); G().intro = true; save(); }
          confereConsolidado();
        }
        return render(), window.scrollTo(0, 0);
      case 'refazerTeste': S.teste = null; tq = null; save(); return render(), window.scrollTo(0, 0);
      case 'enviar': return go('enviar');
      case 'google': return entrarGoogle();
      case 'email': return entrarEmail();
      case 'codigo': return confereCodigo();
      case 'outroemail': loginEtapa = null; return render();
      case 'sair': return sair();
      case 'excluir': return excluirConta();
      case 'painel': return abrePainel();
      case 'pver': pAberto = pAberto === d.id ? null : d.id; return render();
      case 'pfiltro': pFiltro = d.f; return render();
      case 'convite': return compartilhaConvite();
      case 'instalar':
        if (!promptInst) return;
        promptInst.prompt(); promptInst.userChoice.then(function () { promptInst = null; render(); }); return;
      case 'zoom':
        var Z = [0.9, 1, 1.15, 1.3, 1.5], zi = Z.indexOf(S.zoom || 1); if (zi < 0) zi = 1;
        zi = Math.max(0, Math.min(Z.length - 1, zi + (+d.dir))); S.zoom = Z[zi]; save(); aplicaZoom(); return;
      case 'ouvir': return tocar(d.audio, d.label);
      case 'enviarpdf': return enviarPDF();
      case 'baixarpdf': baixar(makePDF()); return status('PDF gerado. Se o download não começar, use “Enviar PDF pelo WhatsApp”.');
    }
  }
  function msg(t) { var el = document.getElementById('msg'); if (el) el.textContent = t; }
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b || b.disabled) return; if (b.tagName === 'A' && !b.getAttribute('target')) e.preventDefault();
    act(b.dataset.act, b.dataset);
  });
  topbar.addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (b) act(b.dataset.act, b.dataset); });

  /* ---------- áudio ---------- */
  var PASTA = window.PASTA_AUDIO || 'audio/', temAudio = {}, player = null, tocando = null;
  function ouvir(id, label) { return '<button class="ouvir" data-act="ouvir" data-audio="' + id + '" data-label="' + esc(label || 'Ouvir') + '" hidden>🔊 ' + esc(label || 'Ouvir') + '</button>'; }
  function para() { if (player) { player.pause(); player = null; } tocando = null; }
  function marca() {
    app.querySelectorAll('.ouvir').forEach(function (b) {
      var on = b.dataset.audio === tocando; b.classList.toggle('on', on);
      b.textContent = (on ? '⏸ Pausar' : '🔊 ' + b.dataset.label);
    });
  }
  function tocar(id) {
    if (tocando === id) { para(); return marca(); }
    para(); player = new Audio(PASTA + id + '.mp3'); tocando = id;
    player.addEventListener('ended', function () { tocando = null; marca(); });
    player.play().catch(function () { tocando = null; marca(); });
    marca();
  }
  function checaAudios() {
    app.querySelectorAll('.ouvir').forEach(function (b) {
      var id = b.dataset.audio;
      if (temAudio[id] === true) { b.hidden = false; return; }
      if (temAudio[id] === false) return;
      var t = new Audio(); t.preload = 'metadata';
      t.addEventListener('loadedmetadata', function () { temAudio[id] = true; app.querySelectorAll('[data-audio="' + id + '"]').forEach(function (x) { x.hidden = false; }); });
      t.addEventListener('error', function () { temAudio[id] = false; });
      t.src = PASTA + id + '.mp3';
    });
  }
  function aplicaZoom() { document.documentElement.style.setProperty('--z', S.zoom || 1); }

  function render() {
    var f = { login: vLogin, painel: vPainel, carregando: vCarregando, intro: vIntro, abertura: vAbertura, historia: vHistoria, trilha: vTrilha, licao: vLicao, teste: vTeste, enviar: vEnviar }[view];
    para();
    app.innerHTML = f();
    checaAudios(); marca(); setTimeout(mostraFila, 250);
    var dg = app.querySelector('details.diag'); if (dg) dg.addEventListener('toggle', function () { if (dg.open) diagnostico(); });
  }


  /* ============================================================
     LOGIN E NUVEM (Supabase)
     ============================================================ */
  var NUV = { sb: null, user: null, perfil: null, timer: null, lista: null };
  var loginEtapa = null, loginEmail = '', loginMsg = '', pAberto = null, pFiltro = 'todos';
  var CONV_KEY = 'conhecer_convite';
  (function guardaConvite() {
    var m = /[?&]convite=([a-z0-9]+)/i.exec(location.search || '');
    if (m) { try { localStorage.setItem(CONV_KEY, m[1].toLowerCase()); } catch (e) {}
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} }
  })();
  function convite() { try { return localStorage.getItem(CONV_KEY) || ''; } catch (e) { return ''; } }
  function urlApp() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
  function licaoAtual() { for (var i = 0; i < LICOES.length; i++) if (!prog(LICOES[i].id).done) return LICOES[i].id; return S.teste ? null : LICOES.length + 1; }
  function resumo() { return { etapas: feitas(), licao_atual: licaoAtual(), pontos: G().pts || 0, pedras: pedras().filter(Boolean).length }; }
  function vazio() { return { cad: {}, hist: {}, prog: {}, teste: null, desafio: '', zoom: S.zoom || 1, game: null }; }

  function iniciaNuvem() {
    var C = window.SUPABASE || {};
    /* Sem conta não há conteúdo. S._uid só existe em celular que já entrou com conta confirmada: esse continua abrindo sem internet. */
    function semSessao(semRede) { view = semRede && S._uid && cadOk() ? 'trilha' : 'login'; render(); }
    if (!window.supabase || !C.url) return semSessao(true);
    NUV.sb = window.supabase.createClient(C.url, C.chave, { auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    view = 'carregando'; render();
    var feito = false;
    function segue(sess, semRede) {
      if (feito) return; feito = true;
      if (sess && sess.user) posLogin(sess.user); else semSessao(semRede);
    }
    NUV.sb.auth.onAuthStateChange(function (ev, sess) {
      if (ev === 'SIGNED_IN' && sess && sess.user && !NUV.user) { feito = true; posLogin(sess.user); }
    });
    NUV.sb.auth.getSession().then(function (r) { segue(r.data && r.data.session, !!r.error && navigator.onLine === false); }).catch(function () { segue(null, true); });
    setTimeout(function () { segue(null, true); }, 8000);
  }

  function posLogin(user) {
    NUV.user = user;
    var md = user.user_metadata || {}, nomeG = md.full_name || md.name || '';
    /* celular usado antes por outra pessoa: começa limpo */
    if (S._uid && S._uid !== user.id) { S = vazio(); }
    sincroniza(user, nomeG).then(function () { fim(true); }).catch(function () { fim(false); });
    function fim(online) {
      if (!S.cad.nome && nomeG) S.cad.nome = nomeG;
      S._uid = user.id; save();
      if (!online) agendaNuvem();
      aplicaZoom(); migra();
      view = cadOk() ? 'trilha' : 'abertura'; render();
    }
  }
  /* Cria o perfil (é ele que faz a pessoa aparecer no painel) e junta o progresso da nuvem com o do celular. Devolve true se trouxe o da nuvem. */
  function sincroniza(user, nome) {
    var perfil;
    return NUV.sb.rpc('conhecer_entrar', { p_convite: convite() || null, p_nome: S.cad.nome || nome || null }).then(function (r) {
      if (r.error) throw r.error;
      perfil = r.data; try { localStorage.removeItem(CONV_KEY); } catch (e) {}
      return NUV.sb.from('conhecer_progresso').select('estado,etapas,atualizado_em').eq('user_id', user.id).maybeSingle();
    }).then(function (r) {
      if (r.error) throw r.error;
      NUV.perfil = perfil;
      var nv = r.data;
      if (nv && nv.estado && nv.estado.cad) {
        var tNuvem = new Date(nv.atualizado_em).getTime(), local = cadOk() ? feitas() : -1;
        if (!cadOk() || nv.etapas > local || (nv.etapas === local && tNuvem > (S._t || 0))) {
          var z = S.zoom; S = vazio(); for (var k in nv.estado) S[k] = nv.estado[k]; if (z) S.zoom = z;
          return true;
        }
      }
      return false;
    });
  }

  function agendaNuvem() {
    if (!NUV.sb || !NUV.user) return;
    clearTimeout(NUV.timer); NUV.timer = setTimeout(enviaNuvem, 1500);
  }
  function enviaNuvem() {
    if (!NUV.sb || !NUV.user || !S.cad.nome) return;
    clearTimeout(NUV.timer); NUV.timer = null;
    /* entrou com a internet falhando: cria o perfil e junta os dados antes de gravar, para não passar por cima da nuvem */
    if (!NUV.perfil) {
      sincroniza(NUV.user).then(function (trouxe) {
        S._uid = NUV.user.id; save();
        if (trouxe && (view === 'trilha' || view === 'abertura')) { view = cadOk() ? 'trilha' : 'abertura'; render(); }
      }).catch(function () {});
      return;
    }
    var r = resumo(), est = JSON.parse(JSON.stringify(S)); delete est.zoom;
    NUV.sb.from('conhecer_progresso').upsert({ user_id: NUV.user.id, estado: est, etapas: r.etapas, licao_atual: r.licao_atual, pontos: r.pontos, pedras: r.pedras, atualizado_em: new Date().toISOString() }).then(function () {});
    if (NUV.perfil && S.cad.nome && NUV.perfil.nome !== S.cad.nome) { NUV.perfil.nome = S.cad.nome; NUV.sb.rpc('conhecer_salvar_nome', { p_nome: S.cad.nome }).then(function () {}); }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && NUV.timer) enviaNuvem(); });
  window.addEventListener('online', function () { agendaNuvem(); });

  function vCarregando() { renderTop(false); return '<section class="card hero"><div class="cruz">✝</div><h1>CONHECER</h1><p class="sub">Carregando…</p></section>'; }

  function vLogin() {
    renderTop(false);
    var h = '<section class="card hero"><div class="cruz">✝</div><h1>CONHECER</h1><p class="sub">Consolidação · ' + esc(IGREJA) + '</p>' +
      '<p>“Conheçamos e prossigamos em conhecer o Senhor!” <b>Oséias 6:3</b></p>' +
      '<p>' + (cadOk() ? 'O que você já fez está guardado neste celular. Entre ou crie a sua conta para continuar de onde parou.' : 'Entre para guardar o seu progresso e o seu líder poder acompanhar a sua caminhada.') + '</p></section><section class="card">';
    if (convite()) h += '<p class="convite-ok">✅ Você chegou pelo convite do seu líder. Depois de entrar, vocês ficam ligados.</p>';
    if (loginEtapa === 'enviado') {
      h += '<h2>Confira seu e-mail</h2><p>Enviamos um link de acesso para <b>' + esc(loginEmail) + '</b>. Abra o e-mail e toque no link.</p>' +
        '<p class="mut">Se o e-mail trouxer um código de 6 dígitos, digite aqui:</p>' +
        '<input id="lcod" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" style="text-align:center;font-size:22px;letter-spacing:.3em">' +
        '<p class="msg" id="msg">' + esc(loginMsg) + '</p><button class="btn" data-act="codigo">Entrar com o código</button>' +
        '<p class="mut">Não chegou? Olhe a caixa de spam ou promoções.</p><button class="btn ghost" data-act="outroemail">Usar outro e-mail</button>';
    } else {
      h += '<h2>Entrar</h2><button class="btn google" data-act="google"><span class="g">G</span> Entrar com Google</button>' +
        '<div class="ou"><span>ou</span></div>' +
        '<div class="f"><label>Receber link de acesso no e-mail</label><input id="lemail" type="email" autocomplete="email" placeholder="seu@email.com" value="' + esc(loginEmail) + '"></div>' +
        '<p class="msg" id="msg">' + esc(loginMsg) + '</p><button class="btn ghost" data-act="email">Enviar link para o e-mail</button>' +
        '<p class="mut" style="text-align:center">Não precisa de senha.</p>';
    }
    return h + '</section>' + cardInstalar();
  }
  function entrarGoogle() {
    loginMsg = '';
    NUV.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: urlApp() } }).then(function (r) {
      if (r.error) { loginMsg = 'Não foi possível abrir o Google agora. Tente pelo e-mail.'; render(); }
    });
  }
  function entrarEmail() {
    var el = document.getElementById('lemail'), em = (el && el.value || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return msg('Digite um e-mail válido.');
    loginEmail = em; msg('Enviando…');
    NUV.sb.auth.signInWithOtp({ email: em, options: { emailRedirectTo: urlApp(), shouldCreateUser: true } }).then(function (r) {
      if (r.error) { loginMsg = /rate|seconds|limit/i.test(r.error.message || '') ? 'Muitos envios seguidos. Espere um minuto e tente de novo.' : 'Não foi possível enviar agora. Tente de novo ou entre com Google.'; return render(); }
      loginMsg = ''; loginEtapa = 'enviado'; render();
    });
  }
  function confereCodigo() {
    var el = document.getElementById('lcod'), c = (el && el.value || '').replace(/\D/g, '');
    if (c.length !== 6) return msg('Digite os 6 números do código.');
    msg('Conferindo…');
    NUV.sb.auth.verifyOtp({ email: loginEmail, token: c, type: 'email' }).then(function (r) {
      if (r.error) return msg('Código inválido ou vencido. Peça um novo link.');
      if (r.data && r.data.user && !NUV.user) posLogin(r.data.user);
    });
  }
  function sair() {
    window.confirmaApp('Sair da sua conta neste celular?', 'Seu progresso fica guardado na nuvem e volta quando você entrar de novo.', { sim: 'Sair' }).then(function (sim) { if (sim) sairJa(); });
  }
  function limpaLocal() {
    var z = S.zoom; NUV.user = null; NUV.perfil = null; NUV.lista = null; S = vazio(); S.zoom = z;
    try { localStorage.removeItem(KEY); } catch (e) {}
    loginEtapa = null; loginMsg = ''; view = 'login'; render(); window.scrollTo(0, 0);
  }
  function excluirConta() {
    if (NUV.perfil && NUV.perfil.papel === 'pastor') return window.confirmaApp('A conta do pastor não pode ser excluída pelo app', 'Ela administra os líderes e discípulos. Para excluir, fale com o suporte do app.', { sim: 'Entendi', so: true });
    window.confirmaApp('Excluir a sua conta?', 'Isso apaga para sempre o seu cadastro, a sua história, as lições concluídas, os pontos e as medalhas, aqui e na nuvem. Seu líder deixa de ver o seu progresso. Não dá para desfazer.', { sim: 'Excluir para sempre', perigo: true }).then(function (sim) {
      if (!sim) return;
      clearTimeout(NUV.timer); NUV.timer = null;
      NUV.sb.rpc('conhecer_excluir_conta').then(function (r) {
        if (r.error) return window.confirmaApp('Não foi possível excluir agora', 'Confira a internet e tente de novo em alguns minutos.', { sim: 'OK', so: true });
        NUV.sb.auth.signOut().finally(function () {
          limpaLocal();
          window.confirmaApp('Conta excluída', 'Seus dados foram apagados. Obrigado por ter caminhado conosco. Você pode criar uma conta nova quando quiser.', { sim: 'OK', so: true });
        });
      });
    });
  }
  function sairJa() {
    if (NUV.timer) enviaNuvem();
    setTimeout(function () {
      NUV.sb.auth.signOut().finally(limpaLocal);
    }, NUV.timer === null ? 0 : 600);
  }

  /* ---------- painel do líder / pastor ---------- */
  function abrePainel() {
    if (NUV.timer) enviaNuvem();
    NUV.lista = null; go('painel');
    NUV.sb.rpc('conhecer_painel').then(function (r) {
      NUV.lista = r.error ? { erro: true } : (r.data || []); if (view === 'painel') render();
    });
  }
  function diasDesde(iso) { if (!iso) return null; return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000); }
  function quando(iso) { var d = diasDesde(iso); if (d === null) return 'nunca'; return d === 0 ? 'hoje' : d === 1 ? 'ontem' : 'há ' + d + ' dias'; }
  function linkConvite() { return NUV.perfil && NUV.perfil.convite ? urlApp() + '?convite=' + NUV.perfil.convite : ''; }
  function compartilhaConvite() {
    var u = linkConvite(), t = 'Paz! Este é o app da Consolidação da ' + IGREJA + '. Entre por este link para eu acompanhar a sua caminhada:';
    if (navigator.share) { navigator.share({ title: 'CONHECER', text: t, url: u }).catch(function () {}); return; }
    window.open('https://wa.me/?text=' + encodeURIComponent(t + ' ' + u), '_blank');
  }
  function linhaPessoa(x, pastor, lideres) {
    var e = x.estado || {}, c = e.cad || {}, hi = e.hist || {}, pr = e.prog || {};
    var dias = diasDesde(x.atualizado_em), consol = x.etapas >= totalUnidades();
    var parado = !consol && x.atualizado_em && dias >= 7, semInicio = !x.atualizado_em;
    var atual = consol ? '✅ Consolidado' : x.licao_atual ? (x.licao_atual > LICOES.length ? 'Teste de propósito' : 'Lição ' + x.licao_atual) : '—';
    var h = '<div class="pes' + (parado ? ' parado' : '') + '"><button class="pes-top" data-act="pver" data-id="' + x.id + '">' +
      '<span class="pes-n"><b>' + esc(x.nome || c.nome || x.email || 'Sem nome') + (x.papel === 'lider' ? ' <span class="tag">Líder</span>' : '') + '</b>' +
      '<small>' + (semInicio ? 'Ainda não começou' : atual + ' · ' + x.etapas + ' de ' + totalUnidades() + ' etapas') + (pastor && x.papel !== 'lider' ? ' · Líder: ' + esc(x.lider_nome || '— sem líder') : '') + '</small></span>' +
      '<span class="pes-c">👑 ' + x.pedras + '/5<small>' + quando(x.atualizado_em) + '</small></span></button>';
    if (parado) h += '<p class="alerta">⚠️ Parado há ' + dias + ' dias. Que tal mandar uma mensagem?</p>';
    if (pAberto === x.id) {
      var notas = LICOES.map(function (L) { var P = pr[L.id]; return '<li>Lição ' + L.id + ': ' + (P && P.done ? '✅ nota ' + P.score + '%' : P && P.step > 0 ? 'em andamento' : 'não iniciada') + '</li>'; }).join('');
      var meds = MEDALHAS.filter(function (m) { return e.game && e.game.med && e.game.med[m.id]; }).map(function (m) { return m.nome; });
      var zap = (c.whatsapp || '').replace(/\D/g, ''); if (zap && zap.length <= 11) zap = '55' + zap;
      h += '<div class="pes-det"><ul>' + notas + '<li>Propósito: ' + (e.teste ? esc(e.teste.nomes.join(' / ')) : 'não feito') + '</li></ul>' +
        '<p><b>Pontos:</b> ' + x.pontos + ' · <b>Medalhas:</b> ' + (meds.length ? esc(meds.join(', ')) : 'nenhuma') + '</p>' +
        (c.nascimento ? '<p><b>Nascimento:</b> ' + brData(c.nascimento) + (idade(c.nascimento) !== null ? ' (' + idade(c.nascimento) + ' anos)' : '') + '</p>' : '') +
        (c.bairro ? '<p><b>Bairro:</b> ' + esc(c.bairro) + '</p>' : '') +
        (hi.batizado ? '<p><b>Batizado:</b> ' + esc(hi.batizado) + '</p>' : '') +
        (hi.oracao ? '<p><b>Pedido de oração:</b> ' + esc(hi.oracao) + '</p>' : '') +
        (x.email ? '<p class="mut">' + esc(x.email) + '</p>' : '') +
        (zap ? '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/' + zap + '?text=' + encodeURIComponent('Paz, ' + (c.nome || '').split(' ')[0] + '! Como está a sua caminhada no CONHECER?') + '">💬 Chamar no WhatsApp</a>' : '');
      if (pastor) {
        h += '<div class="pas"><label>Função</label><select data-pact="papel" data-id="' + x.id + '"><option value="discipulo"' + (x.papel !== 'lider' ? ' selected' : '') + '>Discípulo</option><option value="lider"' + (x.papel === 'lider' ? ' selected' : '') + '>Líder</option></select>';
        if (x.papel !== 'lider') h += '<label>Líder</label><select data-pact="lider" data-id="' + x.id + '"><option value="">— sem líder —</option>' +
          lideres.map(function (l) { return '<option value="' + l.id + '"' + (x.lider_id === l.id ? ' selected' : '') + '>' + esc(l.nome) + '</option>'; }).join('') + '</select>';
        h += '<p class="status" id="st-' + x.id + '"></p></div>';
      }
      h += '</div>';
    }
    return h + '</div>';
  }
  function vPainel() {
    var pastor = NUV.perfil && NUV.perfil.papel === 'pastor';
    renderTop(true, pastor ? 'Painel do pastor' : 'Painel do líder');
    var h = '<section class="card"><h2>' + (pastor ? 'Todos os discípulos' : 'Seus discípulos') + '</h2>' +
      '<p class="mut">Envie o seu link de convite. Quem entrar por ele fica ligado a você automaticamente.</p>' +
      '<div class="link-conv">' + esc(linkConvite()) + '</div><button class="btn gold" data-act="convite">Enviar meu link de convite</button></section>';
    var L = NUV.lista;
    if (L === null) return h + '<section class="card"><p class="mut">Carregando…</p></section>';
    if (L.erro) return h + '<section class="card"><p class="msg">Não foi possível carregar agora. Confira a internet.</p><button class="btn ghost" data-act="painel">Tentar de novo</button></section>';
    var lideres = [{ id: NUV.user.id, nome: (NUV.perfil.nome || 'Eu') + ' (pastor)' }].concat(L.filter(function (x) { return x.papel === 'lider'; }).map(function (x) { return { id: x.id, nome: x.nome || x.email }; }));
    var parados = L.filter(function (x) { return x.atualizado_em && x.etapas < totalUnidades() && diasDesde(x.atualizado_em) >= 7; }).length;
    var cons = L.filter(function (x) { return x.etapas >= totalUnidades(); }).length;
    h += '<section class="card"><div class="resumo"><div><b>' + L.length + '</b><small>pessoas</small></div><div><b>' + cons + '</b><small>consolidados</small></div><div class="' + (parados ? 'r' : '') + '"><b>' + parados + '</b><small>parados 7+ dias</small></div></div>';
    if (pastor) {
      var F = { todos: 'Todos', parados: 'Parados', lideres: 'Líderes', sem: 'Sem líder' };
      h += '<div class="filtros">' + Object.keys(F).map(function (k) { return '<button class="' + (pFiltro === k ? 'on' : '') + '" data-act="pfiltro" data-f="' + k + '">' + F[k] + '</button>'; }).join('') + '</div>';
    }
    var vis = L.filter(function (x) {
      if (!pastor || pFiltro === 'todos') return true;
      if (pFiltro === 'parados') return x.atualizado_em && x.etapas < totalUnidades() && diasDesde(x.atualizado_em) >= 7;
      if (pFiltro === 'lideres') return x.papel === 'lider';
      return x.papel !== 'lider' && !x.lider_id;
    });
    h += vis.length ? vis.map(function (x) { return linhaPessoa(x, pastor, lideres); }).join('') : '<p class="mut">' + (L.length ? 'Ninguém neste filtro.' : 'Ainda ninguém entrou pelo seu convite.') + '</p>';
    return h + '<button class="btn ghost" data-act="painel">Atualizar</button></section>';
  }
  app.addEventListener('change', function (e) {
    var s = e.target.closest('select[data-pact]'); if (!s) return;
    var id = s.dataset.id, st = document.getElementById('st-' + id), p;
    if (st) { st.textContent = 'Salvando…'; st.className = 'status'; }
    if (s.dataset.pact === 'papel') p = NUV.sb.rpc('conhecer_definir_papel', { p_user: id, p_papel: s.value });
    else p = NUV.sb.rpc('conhecer_mudar_lider', { p_user: id, p_lider: s.value || null });
    p.then(function (r) {
      if (r.error) { if (st) { st.textContent = 'Não foi possível salvar.'; st.className = 'status err'; } return; }
      NUV.sb.rpc('conhecer_painel').then(function (r2) { if (!r2.error) NUV.lista = r2.data || []; render(); });
    });
  });

  /* início */
  (function importa() {
    var m = /#importar=([^&]+)/.exec(location.hash || ''); if (!m) return;
    try {
      var json = decodeURIComponent(escape(atob(decodeURIComponent(m[1]).replace(/-/g, '+').replace(/_/g, '/'))));
      var o = JSON.parse(json), atual = feitas(), veio = 0;
      if (o && o.prog) for (var id in o.prog) if (o.prog[id] && o.prog[id].done) veio++;
      if (o && o.teste) veio++;
      if (!cadOk() || veio > atual) { S = { cad: {}, hist: {}, prog: {}, teste: null, desafio: '', zoom: 1, game: null }; for (var k in o) S[k] = o[k]; save(); importou = true; }
    } catch (e) {}
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  })();
  aplicaZoom();
  migra();
  iniciaNuvem();
  try { if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () {}); } catch (e) {}
})();
