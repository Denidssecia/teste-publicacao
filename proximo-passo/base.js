/* Próximo Passo · base: dados, envio, voz, arquivos e peças de tela */
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const I = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const MK = (s = 34) => `<svg width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true" style="flex:none"><rect width="64" height="64" rx="16" fill="#C9A25B"/><path d="M14 46 C 24 20, 36 52, 50 18" fill="none" stroke="#0E1B2E" stroke-width="5.5" stroke-linecap="round"/><circle cx="14" cy="46" r="4.5" fill="#0E1B2E"/><circle cx="50" cy="18" r="4.5" fill="#0E1B2E"/></svg>`;
const PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';
const CHECKI = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>', ALERTI = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v6M12 17h.01"/></svg>';
const LOGO = (sub = '') => `<div class="logo">${MK()}<div>Próximo Passo${sub ? `<small>${sub}</small>` : ''}</div></div>`;
let tt; function toast(h) { const t = $('#toast'); t.innerHTML = h; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3600); }

/* ---------- memória do aparelho ---------- */
const guarda = (k, v) => { try { v === undefined ? localStorage.removeItem('pp-' + k) : localStorage.setItem('pp-' + k, JSON.stringify(v)); return true; } catch (_) { return false; } };
const le = k => { try { return JSON.parse(localStorage.getItem('pp-' + k)); } catch (_) { return null; } };
/* tamanho da letra: guardado no aparelho, vale antes e depois do login */
const LETRAS = [.9, 1, 1.1, 1.2, 1.3];
const letra = () => LETRAS.includes(le('letra')) ? le('letra') : 1;
function poeLetra() {
  const z = letra(); document.body.style.zoom = z; document.body.classList.toggle('grande', z > 1.1); document.documentElement.style.setProperty('--z', z);
  document.querySelectorAll('.letra').forEach(d => { d.querySelector('[data-d="-1"]').disabled = z === LETRAS[0]; d.querySelector('[data-d="1"]').disabled = z === LETRAS.at(-1); d.querySelector('output').textContent = Math.round(z * 100) + '%'; });
}
const LETRA = () => { const z = letra(); return `<div class="letra" role="group" aria-label="Tamanho da letra"><button type="button" data-act="letra" data-d="-1" aria-label="Diminuir a letra" ${z === LETRAS[0] ? 'disabled' : ''}>A−</button><output aria-live="polite">${Math.round(z * 100)}%</output><button type="button" data-act="letra" data-d="1" aria-label="Aumentar a letra" ${z === LETRAS.at(-1) ? 'disabled' : ''}>A+</button></div>`; };
const cartaoLetra = () => `<div class="card rowx"><h3>Tamanho da letra</h3><div class="sp">${LETRA()}</div></div>`;
const TOPO = (sub = '') => `<div class="topo">${LOGO(sub)}${LETRA()}</div>`;
poeLetra();
const banco = modo => new Promise((ok, no) => { const r = indexedDB.open('proximo-passo', 1); r.onupgradeneeded = () => r.result.createObjectStore('audios'); r.onerror = () => no(r.error); r.onsuccess = () => ok(r.result.transaction('audios', modo).objectStore('audios')); });
const idb = async (modo, f) => { const s = await banco(modo); return new Promise((ok, no) => { const r = f(s); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };

/* ---------- datas ---------- */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const d2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${d2(d.getMonth() + 1)}-${d2(d.getDate())}`;
const hoje = () => iso(new Date());
const dt = v => new Date(/^\d{4}-\d\d-\d\d$/.test(v) ? v + 'T12:00' : v);
const mais = (v, n) => { const d = dt(v); d.setDate(d.getDate() + n); return iso(d); };
const br = v => { if (!v) return ''; const d = dt(v); return `${d2(d.getDate())}/${d2(d.getMonth() + 1)}` + (d.getFullYear() !== new Date().getFullYear() ? '/' + d.getFullYear() : ''); };
const brA = v => { const d = dt(v); return `${d2(d.getDate())}/${d2(d.getMonth() + 1)}/${d.getFullYear()}`; };
const hora = v => { const d = dt(v); return d.getHours() + 'h' + (d.getMinutes() ? d2(d.getMinutes()) : ''); };
const diaS = v => DIAS[dt(v).getDay()];
const dias = v => Math.round((dt(iso(dt(v))) - dt(hoje())) / 864e5);
const quando = v => { const n = dias(v); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : br(v); };
const segunda = (v = hoje()) => mais(v, -((dt(v).getDay() + 6) % 7));
const semanaTxt = s => { const f = mais(s, 6), a = dt(s), b = dt(f); return a.getMonth() === b.getMonth() ? `${a.getDate()} a ${b.getDate()} de ${MESES[b.getMonth()]}` : `${br(s)} a ${br(f)}`; };
const seg = n => `${Math.floor((n || 0) / 60)}:${d2(Math.round(n || 0) % 60)}`;
const pn = n => String(n || '').trim().split(/\s+/)[0] || '';
const ini = n => { const p = String(n || '').trim().split(/\s+/); return ((p[0]?.[0] || '') + (p.length > 1 ? p.at(-1)[0] : '')).toUpperCase(); };

/* ---------- servidor ---------- */
// Leitura que não responde em 25 s é dada como falha de rede; sem isso, o app esperaria para sempre. Envios não têm esse limite.
const busca25 = (u, o = {}) => (o.method || 'GET') === 'GET' && !o.signal && String(u).includes('/rest/v1/') && AbortSignal.timeout ? fetch(u, { ...o, signal: AbortSignal.timeout(25000) }) : fetch(u, o);
const sb = supabase.createClient(PP.url, PP.chave, { auth: { storageKey: 'pp-auth', detectSessionInUrl: false, persistSession: true, autoRefreshToken: true }, global: { fetch: busca25 } });
const st = { ver: null, mid: null, links: {}, avisos: false, prev: null, offline: false, bcat: 'Todos', bq: '', env: null, ed: null, instalar: null };
let U = null, D = {}, M = null, F = null, SCR = '';
const TAB = { mentores: 'id', mentorados: 'id', ponto: 'mentorado_id', mapas: 'criado_em', caminhos: 'versao', competencias: 'ordem', modelos: 'criado_em', atividades: 'enviada_em', respostas: 'atividade_id', avaliacoes: 'criado_em', notas_comp: 'criado_em', conquistas: 'criado_em', resultados: 'criado_em', encontros: 'quando', tarefas: 'prazo', relatos: 'semana', mensagens: 'id', avisos: 'id', historico: 'id' };
const TAB_M = { ...TAB, notas_privadas: 'atualizado_em', convites: 'criado_em', rascunhos: 'atualizado_em' };
const PKS = { rascunhos: 'mentorado_id', ponto: 'mentorado_id', respostas: 'atividade_id' };
const semRede = e => !navigator.onLine || e?.name === 'AuthRetryableFetchError' || /fetch|network|load failed|timeout|timed out/i.test(e?.message || '');
class Aviso extends Error {}
function msgErro(e) {
  if (semRede(e)) return 'Sem internet agora. Tente de novo quando o sinal voltar.';
  if (e instanceof Aviso) return e.message;
  if (/JWT|session/i.test(e?.message || '')) return 'Sua sessão venceu. Entre de novo.';
  if (e?.code === 'P0001' || (e?.code === '42501' && /^[A-ZÀ-Ú]/.test(e.message) && !/permission|policy/i.test(e.message))) return e.message;
  if (e?.code === '23505') return 'Isso já está cadastrado.';
  if (e?.code === '23514') return 'Algum campo está fora do formato ou grande demais. Confira e tente de novo.';
  console.error(e?.code || '', e?.message || e);
  return 'Não consegui concluir. Tente de novo.';
}
const ok = r => { if (r.error) throw r.error; return r.data; };
const bloqueia = () => { if (st.ver) throw new Aviso('Você está só vendo a tela do mentorado. Nada foi enviado.'); };
async function rpc(nome, args, avisar) { bloqueia(); const r = ok(await sb.rpc('pp_' + nome, args)); if (avisar) empurra(); return r; }
const tab = n => { bloqueia(); return sb.from('pp_' + n); };
async function servico(acao, dados = {}) {
  const { data, error } = await sb.functions.invoke('pp-servico', { body: { acao, ...dados } });
  if (error) throw error; if (data?.erro) throw new Aviso(data.erro); return data;
}
const empurra = () => { servico('avisar').catch(() => {}); };
async function todas(t) {
  const col = (U.papel === 'mentor' ? TAB_M : TAB)[t]; let out = [];
  for (let i = 0; ; i += 1000) {
    let q = sb.from('pp_' + t).select(t === 'convites' ? 'id,mentorado_id,tipo,expira_em,usado_em,criado_em' : '*').order(col);
    if (col !== (PKS[t] || 'id')) q = q.order(PKS[t] || 'id');
    const r = ok(await q.range(i, i + 999)); out = out.concat(r); if (r.length < 1000) return out;
  }
}
// Cada leitura leva um número: resposta atrasada nunca passa por cima de uma mais nova.
let SEQ = 0; const APL = {};
async function carrega(...ts) {
  const dono = U.id, n = ++SEQ;
  if (!ts.length) ts = Object.keys(U.papel === 'mentor' ? TAB_M : TAB);
  const r = await Promise.all(ts.map(todas)); if (U?.id !== dono) throw new Aviso('A conta mudou neste aparelho.');
  ts.forEach((t, i) => { if (n > (APL[t] || 0)) { APL[t] = n; D[t] = r[i]; } });
  if (U.papel === 'mentor') U.mentor = D.mentores.find(m => m.id === U.id) || U.mentor;
  else { U.eu = D.mentorados[0] || U.eu; U.mentor = D.mentores[0] || U.mentor; }
  st.offline = false; guarda('foto:' + U.id, { U: { ...U }, D }); if (ts.includes('rascunhos')) baixaRasc(); await perfil();
}
const T = (t, m = M) => (D[t] || []).filter(x => x.mentorado_id === m);
const pega = (t, id) => (D[t] || []).find(x => x.id === id);
const mt = (m = M) => pega('mentorados', m);
const nomeDe = m => m ? (m.apelido || pn(m.nome)) : '';
const MN = () => pn(U?.mentor?.nome) || 'seu mentor';

/* ---------- arquivos ---------- */
const urls = {};
async function link(bucket, path) {
  const k = bucket + path, c = urls[k]; if (c && c.ate > Date.now()) return c.u;
  const u = ok(await sb.storage.from(bucket).createSignedUrl(path, 3600)).signedUrl; urls[k] = { u, ate: Date.now() + 3e6 }; return u;
}
async function perfil() {
  const u = U; await Promise.all(['foto', 'video'].map(async k => { let x = null; try { x = u.mentor?.[k] ? await link('pp-perfil', u.mentor[k]) : null; } catch (_) {} u[k + 'Url'] = x; }));
}
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/aac': 'aac', 'application/pdf': 'pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx', 'text/plain': 'txt', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
const novoNome = (pasta, tipo) => `${pasta}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${EXT[tipo] || 'bin'}`;
async function sobe(bucket, path, blob, tipo) {
  bloqueia(); const { error } = await sb.storage.from(bucket).upload(path, new Blob([blob], { type: tipo }), { contentType: tipo, cacheControl: '3600' });
  if (error && !/exist|duplicate/i.test(error.message)) throw error; return path;
}
// Alguns celulares entregam o arquivo sem tipo, ou com um apelido dele: a extensão do nome resolve.
const TIPO_EXT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heic', mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', '3gp': 'video/3gpp', mkv: 'video/x-matroska' };
const tipoDe = f => ({ 'image/jpg': 'image/jpeg', 'image/heif': 'image/heic', 'video/x-m4v': 'video/mp4' })[f.type] || f.type || TIPO_EXT[(f.name || '').split('.').pop().toLowerCase()] || '';
const espera = (ms, p) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(new Error('demorou')), ms))]);
/* Foto: o <img> abre fotos de muitos megapixels gastando menos memória que o createImageBitmap. */
async function reduz(f, lado = 1600) {
  const t = tipoDe(f); if (!/^image\//.test(t)) return f;
  const u = URL.createObjectURL(f), im = new Image(), c = document.createElement('canvas');
  try {
    await espera(30000, new Promise((k, n) => { im.onload = k; im.onerror = () => n(new Error('foto')); im.src = u; }));
    const e = Math.min(1, lado / Math.max(im.naturalWidth, im.naturalHeight));
    c.width = Math.max(1, Math.round(im.naturalWidth * e)); c.height = Math.max(1, Math.round(im.naturalHeight * e));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    return await new Promise((k, n) => c.toBlob(b => b ? k(b) : n(new Error('foto')), 'image/jpeg', .84));
  } catch (_) {
    if (EXT[t] && f.size < 1e7) return new Blob([f], { type: t });
    throw new Aviso(t === 'image/heic' ? 'Esta foto está no formato HEIC, que o navegador não abre. Tire um print dela e envie o print.' : 'O celular não conseguiu abrir esta foto. Se ela estiver só na nuvem, baixe para o aparelho e tente de novo.');
  } finally { URL.revokeObjectURL(u); im.removeAttribute('src'); c.width = c.height = 0; }
}
/* O campo fica preso na página até a escolha: solto, o navegador pode descartá-lo enquanto a galeria está aberta.
   A marca "escolha" sobrevive se o Android fechar o app para abrir a galeria ou a câmera; ao voltar, o app explica. */
let CAMPO;
function escolhe(aceita, camera) {
  return new Promise(r => {
    CAMPO?.remove(); const i = CAMPO = document.createElement('input'); i.type = 'file'; i.accept = aceita; if (camera) i.capture = camera;
    i.className = 'campo-arq'; i.tabIndex = -1; i.setAttribute('aria-hidden', 'true');
    const fim = f => { guarda('escolha'); r(f); setTimeout(() => { i.remove(); if (CAMPO === i) CAMPO = null; }, 0); };
    i.onchange = () => fim(i.files[0] || null); i.oncancel = () => fim(null);
    document.body.append(i); guarda('escolha', { em: Date.now() }); i.click();
  });
}
/* ---------- câmera dentro do app ---------- */
/* Em celular com pouca memória, abrir a galeria ou a câmera do Android fecha o app e o arquivo se perde. Aqui o app não sai da tela. */
const CAMERA = !!(navigator.mediaDevices?.getUserMedia && window.isSecureContext);
const FORMAS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
let CAM = null;
async function camera(video, lente) {
  const forma = video && FORMAS.find(t => window.MediaRecorder?.isTypeSupported(t)); if (video && !forma) throw new Aviso('Este navegador não grava vídeo. Use a galeria.');
  if (REC) await REC.para();
  let fluxo = null, mr = null, rel, fora = false; const para = () => { clearInterval(rel); fluxo?.getTracks().forEach(t => t.stop()); fluxo = null; };
  const liga = async () => {
    para(); const v = { facingMode: { ideal: lente }, width: { ideal: video ? 1280 : 1920 }, height: { ideal: video ? 720 : 1080 } };
    let f; try { f = await navigator.mediaDevices.getUserMedia({ video: v, audio: video ? { echoCancellation: true, noiseSuppression: true } : false }); }
    catch (e) { throw new Aviso(e.name === 'NotAllowedError' ? `Libere a câmera${video ? ' e o microfone' : ''} para este app nas permissões do navegador.` : e.name === 'NotFoundError' ? 'Não encontrei câmera neste aparelho.' : 'A câmera não abriu. Feche outro app que esteja usando a câmera e tente de novo.'); }
    if (fora) { f.getTracks().forEach(t => t.stop()); return; } fluxo = f;
  };
  const m = $('#modal'); m.innerHTML = '<div class="cam"><p class="cam-e">Abrindo a câmera…</p></div>';
  try { await liga(); } catch (e) { m.innerHTML = ''; throw e; }
  return new Promise(r => {
    let url = null; const larga = () => { if (url) URL.revokeObjectURL(url); url = null; };
    const sai = f => { if (fora) return; fora = true; CAM = null; if (mr?.state === 'recording') { mr.ondataavailable = mr.onstop = null; mr.stop(); } para(); larga(); document.removeEventListener('visibilitychange', some); document.removeEventListener('keydown', esq); m.innerHTML = ''; r(f); };
    const some = () => { if (document.hidden && mr?.state === 'recording') mr.stop(); }, esq = e => { if (e.key === 'Escape') sai(null); };
    const falha = e => { sai(null); toast(esc(e instanceof Aviso ? e.message : 'A câmera falhou. Tente de novo.')); };
    const vivo = () => {
      larga(); m.innerHTML = `<div class="cam" role="dialog" aria-modal="true" aria-label="${video ? 'Gravar vídeo' : 'Tirar foto'}"><video class="${lente === 'user' ? 'esp' : ''}" autoplay playsinline muted></video><span class="cam-t" aria-live="off">${video ? 'Até 1 minuto' : ''}</span><div class="cam-b"><button type="button" class="ib cam-i" id="cm-x" aria-label="Fechar câmera">${I('x')}</button><button type="button" class="cam-d${video ? ' v' : ''}" id="cm-d" aria-label="${video ? 'Começar a gravar' : 'Tirar foto'}"></button><button type="button" class="cam-i txt" id="cm-v">Virar</button></div></div>`;
      const v = $('.cam video'); v.srcObject = fluxo; v.play().catch(() => {}); $('#cm-x').onclick = () => sai(null); $('#cm-d').focus({ preventScroll: true });
      $('#cm-v').onclick = async e => { e.target.disabled = true; lente = lente === 'user' ? 'environment' : 'user'; try { await liga(); if (!fora) vivo(); } catch (x) { falha(x); } };
      $('#cm-d').onclick = () => (video ? grava(v) : clica(v)).catch(falha);
    };
    const clica = async v => {
      if (!v.videoWidth) return; const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
      const b = await new Promise(k => c.toBlob(k, 'image/jpeg', .92)); c.width = c.height = 0; if (!b) throw new Error('foto'); if (!fora) ve(new File([b], 'foto.jpg', { type: 'image/jpeg' }));
    };
    const grava = async () => {
      if (mr?.state === 'recording') return mr.stop();
      const p = [], tipo = forma.split(';')[0]; let n = 0; mr = new MediaRecorder(fluxo, { mimeType: forma, videoBitsPerSecond: 2200000, audioBitsPerSecond: 96000 });
      mr.ondataavailable = d => d.data.size && p.push(d.data); mr.onerror = falha;
      mr.onstop = () => { clearInterval(rel); if (!fora) p.length ? ve(new File(p, 'video.' + EXT[tipo], { type: tipo })) : falha(); };
      mr.start(1000); $('.cam').classList.add('grava'); $('#cm-d').setAttribute('aria-label', 'Parar de gravar'); $('#cm-v').style.visibility = 'hidden'; const t = $('.cam-t'); t.textContent = '0:00';
      rel = setInterval(() => { t.textContent = seg(++n); if (n >= 60 && mr.state === 'recording') mr.stop(); }, 1000);
    };
    const ve = f => {
      para(); larga(); url = URL.createObjectURL(f);
      m.innerHTML = `<div class="cam" role="dialog" aria-modal="true" aria-label="Conferir">${video ? `<video src="${url}" controls playsinline></video>` : `<img src="${url}" alt="Foto que você tirou">`}<div class="cam-b"><button type="button" class="btn cam-r" id="cm-n">${video ? 'Gravar outro' : 'Tirar outra'}</button><button type="button" class="btn gold" id="cm-s">${video ? 'Usar este' : 'Usar esta'}</button></div></div>`;
      $('#cm-s').onclick = () => sai(f); $('#cm-n').onclick = async () => { try { await liga(); if (!fora) vivo(); } catch (x) { falha(x); } }; $('#cm-s').focus({ preventScroll: true });
    };
    CAM = () => sai(null); document.addEventListener('visibilitychange', some); document.addEventListener('keydown', esq); vivo();
  });
}
/* Pergunta de onde vem a foto ou o vídeo. O clique abre a galeria na mesma hora, como o navegador exige. */
const VIA_ENVIAR = 'abra a galeria do celular, toque em Compartilhar e escolha Próximo Passo';
function traz(video, lente) {
  const aceita = video ? 'video/*' : 'image/*'; if (!CAMERA) return escolhe(aceita);
  return new Promise((r, n) => {
    const m = $('#modal'), sai = f => { document.removeEventListener('keydown', esq); m.innerHTML = ''; Promise.resolve().then(f).then(r, n); }, esq = e => { if (e.key === 'Escape') sai(() => null); };
    m.innerHTML = `<div class="modal"><div class="in" role="dialog" aria-modal="true" aria-label="${video ? 'Vídeo' : 'Foto'}"><h2>${video ? 'Vídeo' : 'Foto'}</h2><button type="button" class="btn gold" id="tz-c">${I(video ? 'video' : 'img', 's')} ${video ? 'Gravar agora' : 'Tirar agora'}</button><button type="button" class="btn dark" id="tz-g">Escolher da galeria</button>${le('fechou') ? `<p class="mut sm">Neste aparelho a galeria já fechou o app uma vez. Se acontecer de novo, ${VIA_ENVIAR}.</p>` : ''}<button type="button" class="btn soft" id="tz-n">Cancelar</button></div></div>`;
    $('#tz-c').onclick = () => sai(() => camera(video, lente)); $('#tz-n').onclick = () => sai(() => null); $('#tz-c').focus();
    $('#tz-g').onclick = () => { const p = escolhe(aceita); sai(() => p); }; document.addEventListener('keydown', esq);
  });
}
/* ---------- arquivo que chegou pelo Compartilhar do celular ---------- */
async function recebido() {
  if (!('caches' in window) || !U || U.papel === 'sem') return; const c = await caches.open('pp-recebido'), x = await c.match('arquivo'); if (!x) return;
  const apaga = () => c.delete('arquivo'); if (Date.now() - +x.headers.get('x-em') > 36e5) return apaga();
  const b = await x.blob(), f = new File([b], decodeURIComponent(x.headers.get('x-nome') || 'arquivo'), { type: b.type }), t = tipoDe(f), video = /^video\//.test(t), foto = /^image\//.test(t), m = $('#modal');
  const op = U.papel === 'mentor' ? (video ? [['Pôr como meu vídeo', () => midiaMentor('video', f)]] : foto ? [['Pôr como minha foto', () => midiaMentor('foto', f)]] : [])
    : foto ? [...T('atividades', U.eu.id).filter(a => ['enviada', 'refazer'].includes(a.status)).slice(0, 4).map(a => ['Anexar em: ' + a.titulo, () => anexaEm(a.id, f)]), ['Mandar na conversa', async () => { const m = U.eu.id, y = await anexa(m, 1, f); await rpc('enviar_mensagem', { p_mentorado: m, p_texto: '', p_anexo: y }, 1); await carrega('mensagens'); go('e-conversa'); }]] : [];
  const url = foto ? URL.createObjectURL(b) : null, fim = () => { if (url) URL.revokeObjectURL(url); m.innerHTML = ''; return apaga(); };
  m.innerHTML = `<div class="modal"><div class="in" role="dialog" aria-modal="true" aria-label="Arquivo recebido"><h2>${video ? 'Vídeo recebido' : foto ? 'Foto recebida' : 'Arquivo recebido'}</h2>${url ? `<img src="${url}" alt="Foto recebida" style="max-height:36vh;max-width:100%;border-radius:14px;justify-self:center">` : ''}${op.length ? op.map((o, i) => `<button type="button" class="btn ${i ? 'dark' : 'gold'}" data-rc="${i}" style="white-space:normal;padding-block:10px">${esc(o[0])}</button>`).join('') : `<p class="mut">${video ? 'Vídeo não entra como anexo. Cole o link dele na conversa ou no desafio.' : 'Este tipo de arquivo não é aceito aqui.'}</p>`}<button type="button" class="btn soft" id="rc-n">Descartar</button></div></div>`;
  $('#rc-n').onclick = fim; $$('[data-rc]', m).forEach(e => e.onclick = async () => { const o = op[+e.dataset.rc]; await fim(); try { await o[1](); } catch (z) { janela('Não consegui enviar', msgErro(z), 'Entendi'); } });
}
async function anexaEm(id, f) {
  go('e-desafio/' + id); for (let i = 0; i < 40 && F?.id !== 'atv-' + id; i++) await new Promise(k => setTimeout(k, 50));
  const d = F; if (d?.id !== 'atv-' + id) throw new Aviso('Não consegui abrir o desafio.'); if (d.anx.length >= 10) throw new Aviso('O limite é de 10 anexos.');
  const x = await anexa(U.eu.id, 1, f); if (F !== d) throw new Aviso('O desafio foi fechado antes do fim do envio. Tente de novo.'); d.anx.push(x); mudou(); if ($('#anx')) $('#anx').innerHTML = d.anx.map((a, i) => anexo(a, ['tira-anexo', i])).join('');
}
/* ---------- foto e vídeo do mentor: janela com andamento ---------- */
function janela(t, x, botao) {
  $('#modal').innerHTML = `<div class="modal"><div class="in" role="dialog" aria-modal="true" aria-label="${esc(t)}"><h2>${esc(t)}</h2><p class="mut" id="jn-x" aria-live="polite">${esc(x)}</p>${botao ? `<button type="button" class="btn dark" id="jn-ok">${esc(botao)}</button>` : '<div class="anda"><i id="jn-b"></i></div>'}</div></div>`;
  if (botao) { $('#jn-ok').onclick = () => { $('#modal').innerHTML = ''; }; $('#jn-ok').focus(); }
}
const anda = (x, f) => { const t = $('#jn-x'), b = $('#jn-b'); if (t && t.textContent !== x) t.textContent = x; if (b) b.style.transform = `scaleX(${Math.min(1, f)})`; };
async function sobeGrande(bucket, path, blob, tipo, passo) {
  bloqueia(); const { data } = await sb.auth.getSession(); if (!data.session) throw new Aviso('Sua sessão terminou. Entre de novo no app.');
  return new Promise((k, n) => {
    const x = new XMLHttpRequest(); x.open('POST', `${PP.url}/storage/v1/object/${bucket}/${path}`);
    x.setRequestHeader('authorization', 'Bearer ' + data.session.access_token); x.setRequestHeader('apikey', PP.chave); x.setRequestHeader('content-type', tipo); x.setRequestHeader('cache-control', 'max-age=3600');
    x.upload.onprogress = e => e.lengthComputable && passo(e.loaded / e.total);
    x.onload = () => { if (x.status < 300) return k(path); let m = ''; try { m = JSON.parse(x.responseText).message; } catch (_) {} n(new Aviso(x.status === 413 || /size/i.test(m) ? 'O arquivo é grande demais para o servidor. Use um menor.' : `O servidor não aceitou o arquivo (código ${x.status}${m ? ': ' + m : ''}).`)); };
    x.onerror = () => n(new Aviso('A internet caiu no meio do envio. Tente de novo, de preferência no Wi-Fi.')); x.send(blob);
  });
}
/* Vídeo de celular passa fácil do limite. O próprio aparelho regrava em 720p; leva o tempo do vídeo. */
const LIM_VIDEO = 45e6;
async function encolhe(f, passo) {
  const forma = FORMAS.find(t => window.MediaRecorder?.isTypeSupported(t)), v = document.createElement('video'), c = document.createElement('canvas');
  if (!forma || !c.captureStream) throw new Aviso('O vídeo passa de 45 MB e este navegador não consegue reduzir. Grave um mais curto ou em qualidade menor.');
  const u = URL.createObjectURL(f); let ac, luz, vivo = true; v.playsInline = true; v.preload = 'auto';
  try {
    await espera(30000, new Promise((k, n) => { v.onloadeddata = k; v.onerror = () => n(new Error('video')); v.src = u; }));
    if (v.duration > 125) throw new Aviso('O vídeo passa de dois minutos. Grave um de até um minuto.');
    const e = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * e / 2) * 2; c.height = Math.round(v.videoHeight * e / 2) * 2;
    ac = new AudioContext(); const alto = ac.createMediaStreamDestination(); ac.createMediaElementSource(v).connect(alto); await espera(8000, ac.resume());
    luz = await navigator.wakeLock?.request('screen').catch(() => null);
    const x = c.getContext('2d'), pinta = () => { if (!vivo) return; x.drawImage(v, 0, 0, c.width, c.height); passo(v.currentTime / v.duration); v.requestVideoFrameCallback ? v.requestVideoFrameCallback(pinta) : requestAnimationFrame(pinta); };
    const mr = new MediaRecorder(new MediaStream([...c.captureStream(30).getVideoTracks(), ...alto.stream.getAudioTracks()]), { mimeType: forma, videoBitsPerSecond: 2200000, audioBitsPerSecond: 96000 }), p = [];
    mr.ondataavailable = d => d.data.size && p.push(d.data);
    await new Promise((k, n) => {
      const sai = () => { if (document.hidden) n(new Aviso('A redução parou porque o app saiu da tela. Tente de novo e deixe o app aberto até o fim.')); };
      document.addEventListener('visibilitychange', sai); mr.onstop = () => { document.removeEventListener('visibilitychange', sai); k(); }; mr.onerror = () => n(new Error('video'));
      v.onended = () => mr.stop(); v.onerror = () => n(new Error('video')); pinta(); mr.start(1000); v.play().catch(n);
    });
    return new Blob(p, { type: forma.split(';')[0] });
  } catch (e) { if (e instanceof Aviso) throw e; throw new Aviso('O celular não conseguiu reduzir este vídeo. Grave um mais curto ou em qualidade menor (720p).'); }
  finally { vivo = false; v.pause(); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); ac?.close(); luz?.release?.(); }
}
async function midiaMentor(t, f) {
  bloqueia(); f ||= await traz(t === 'video', 'user'); if (!f) return;
  const nome = t === 'foto' ? 'a foto' : 'o vídeo', info = `${tipoDe(f) || 'sem tipo'}, ${(f.size / 1048576).toFixed(1).replace('.', ',')} MB`;
  try {
    janela(`Preparando ${nome}`, 'Não feche o app.'); let b = f, tipo = tipoDe(f);
    if (!f.size) throw new Aviso('O arquivo chegou vazio. Se ele estiver só na nuvem, baixe para o aparelho e tente de novo.');
    if (!tipo.startsWith(t === 'foto' ? 'image/' : 'video/')) throw new Aviso(t === 'foto' ? 'Este arquivo não é uma foto.' : 'Este arquivo não é um vídeo.');
    if (t === 'foto') { b = await reduz(f, 1200); tipo = b.type; }
    else if (f.size > LIM_VIDEO || !EXT[tipo]) { b = await encolhe(f, p => anda(`Reduzindo o vídeo para caber: ${Math.round(p * 100)}%. Deixe o app aberto, leva o tempo do vídeo.`, p)); tipo = b.type; if (b.size > LIM_VIDEO) throw new Aviso('Mesmo reduzido, o vídeo ficou grande demais. Grave um de até um minuto.'); }
    if (!EXT[tipo]) throw new Aviso('Este formato não é aceito.');
    janela(`Enviando ${nome}`, 'Não feche o app.');
    const velho = U.mentor[t], path = await sobeGrande('pp-perfil', novoNome(U.id, tipo), b, tipo, p => anda(`${Math.round(p * 100)}% enviado. Não feche o app.`, p));
    um(await tab('mentores').update({ [t]: path }).eq('id', U.id).select('id')); if (velho) sb.storage.from('pp-perfil').remove([velho]);
    await carrega('mentores'); $('#modal').innerHTML = ''; render(true); toast(t === 'foto' ? 'Foto no ar' : 'Vídeo no ar');
  } catch (e) { janela(`Não consegui enviar ${nome}`, `${msgErro(e)} (${info})`, 'Entendi'); }
}
const DOCS = '.pdf,.docx,.pptx,.xlsx,.txt,.jpg,.jpeg,.png,.webp,.mp3,.m4a';
async function anexa(pasta, soFoto, f) {
  bloqueia(); f ||= await (soFoto ? traz(false, 'environment') : escolhe(DOCS)); if (!f) return null;
  const b = await reduz(f), tipo = b.type || tipoDe(f);
  if (!EXT[tipo] || /^video/.test(tipo)) throw new Aviso('Este tipo de arquivo não é aceito. Use foto, PDF, Word, Excel, PowerPoint ou áudio.');
  if (b.size > 10485760) throw new Aviso('O arquivo passa de 10 MB. Envie um menor ou cole um link.');
  toast('Enviando arquivo…'); const path = await sobe('pp-arquivos', novoNome(pasta, tipo), b, tipo); toast('Arquivo anexado');
  return { n: f.name.slice(0, 120) || 'Foto', path, tipo };
}
const urlOk = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : null; } catch (_) { return null; } };
const anexo = (a, tirar) => `<span class="item-x">${a.path ? `<button type="button" class="anx" data-act="abrir-arq" data-p="${esc(a.path)}">` : `<a class="anx" href="${esc(urlOk(a.u) || '#')}" target="_blank" rel="noopener noreferrer">`}${I(a.path ? (/^image/.test(a.tipo || '') ? 'img' : 'file') : 'link', 's')}<span>${esc(a.n || a.u)}</span>${a.path ? '</button>' : '</a>'}${tirar ? `<button type="button" class="ib cl" data-act="${tirar[0]}" data-i="${tirar[1]}" aria-label="Tirar ${esc(a.n)}">${I('x', 's')}</button>` : ''}</span>`;

/* ---------- áudio ---------- */
const player = (path, dur, extra = '') => path ? `<div class="aud"><button type="button" class="play" data-act="tocar" data-p="${esc(path)}" aria-label="Ouvir áudio de ${seg(dur)}">${PLAY}</button><div class="wave"><i></i></div><span class="sm">${seg(dur)}</span>${extra}</div>` : '';
let AU = null;
async function tocar(el) {
  if (LV?.on) pausaLV();
  if (AU && AU.el === el) { AU.a.paused ? await AU.a.play() : AU.a.pause(); return; }
  if (AU) { AU.a.pause(); AU.el.innerHTML = PLAY; }
  const a = new Audio(), barra = $('.wave i', el.parentElement); AU = { a, el };
  const local = await idb('readonly', s => s.get(el.dataset.p)).catch(() => null);
  a.src = local ? URL.createObjectURL(local) : await link('pp-arquivos', el.dataset.p);
  const dur = Number(($('span', el.parentElement)?.textContent || '0:0').split(':').reduce((m, s) => m * 60 + +s, 0));
  a.onplay = () => el.innerHTML = PAUSE; a.onpause = () => el.innerHTML = PLAY;
  a.ontimeupdate = () => { const t = isFinite(a.duration) ? a.duration : dur; if (barra && t) barra.style.transform = `scaleX(${Math.min(1, a.currentTime / t)})`; };
  a.onended = () => { if (barra) barra.style.transform = 'scaleX(0)'; AU = null; el.innerHTML = PLAY; };
  await a.play().catch(() => { AU = null; el.innerHTML = PLAY; throw new Aviso('Este aparelho não conseguiu tocar o áudio.'); });
}
const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), MOVEL = IOS || /Android/i.test(UA);
const APP = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const DITA = !!SR && !(IOS && APP), GRAVA = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
let REC = null;
function dita(ao) {
  const r = new SR(); r.lang = 'pt-BR'; r.continuous = !/Android/i.test(UA); r.interimResults = false; let vivo = true, n = 0;
  r.onresult = e => { for (let i = Math.max(e.resultIndex, n); i < e.results.length; i++) if (e.results[i].isFinal) { n = r.continuous ? i + 1 : 0; ao(e.results[i][0].transcript.trim()); } };
  r.onerror = e => { if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error)) { vivo = false; toast('Libere o microfone para este app nas permissões do navegador.'); } };
  r.onend = () => { if (vivo) { n = 0; try { r.start(); } catch (_) {} } }; r.start();
  return () => { vivo = false; try { r.stop(); } catch (_) {} };
}
/* começa a gravar; devolve ao tocar de novo. modo: 'audio' | 'texto' */
async function gravar(k, modo, { pinta, texto, fim }) {
  if (REC) { const r = REC; await r.para(); if (r.k === k) return; }
  if (AU) AU.a.pause(); calaLV();
  if (modo === 'texto') {
    const solta = dita(texto); REC = { k, para: async () => { REC = null; solta(); pinta(null); } }; pinta('Ouvindo… toque para parar'); return;
  }
  let fluxo; try { fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (_) { throw new Aviso('Libere o microfone para este app nas permissões do navegador.'); }
  const tipo = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  const mr = new MediaRecorder(fluxo, { ...(tipo && { mimeType: tipo }), audioBitsPerSecond: 32000 }), p = [], t0 = Date.now(); let solta = null;
  mr.ondataavailable = e => e.data.size && p.push(e.data); mr.start(1000);
  if (DITA && !MOVEL) { try { solta = dita(texto); } catch (_) {} }
  const rel = setInterval(() => { const s = (Date.now() - t0) / 1000; pinta(`${seg(Math.floor(s))} gravando… toque para parar`); if (s >= 180) REC?.para(); }, 500);
  pinta('0:00 gravando… toque para parar');
  const acabou = new Promise(r => mr.onstop = r);
  REC = { k, para: async () => {
    REC = null; clearInterval(rel); solta?.(); if (mr.state !== 'inactive') mr.stop(); await acabou; fluxo.getTracks().forEach(t => t.stop()); pinta(null);
    const s = Math.round((Date.now() - t0) / 1000), base = (mr.mimeType || tipo || 'audio/webm').split(';')[0];
    if (s < 1 || !p.length) { toast('Áudio muito curto. Grave de novo.'); return; }
    await fim(new Blob(p, { type: base }), Math.min(s, 600), base);
  } };
}
/* ---------- leitura em voz alta: usa a voz do próprio aparelho, sem custo ---------- */
const LE_VOZ = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window, RITMOS = [1, 1.25, 1.5, 1.75];
if (LE_VOZ) speechSynthesis.getVoices(); // alguns navegadores só carregam a lista depois do primeiro pedido
let LV = null;
const lerBtn = (alvo, c = 'soft sm') => LE_VOZ ? `<button type="button" class="btn ${c}" data-act="ler" data-alvo="${alvo}">${I('som', 's')} Ouvir</button>` : '';
/* do jeito que se fala: datas e horas por extenso */
const falado = t => t.replace(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/g, (x, d, m, a) => +m >= 1 && +m <= 12 && +d >= 1 && +d <= 31 ? `${+d === 1 ? 'primeiro' : +d} de ${MESES[m - 1]}${a ? ' de ' + a : ''}` : x)
  .replace(/\b(\d{1,2})h(\d{2})?\b/g, (x, h, m) => `${+h} ${+h === 1 ? 'hora' : 'horas'}${+m ? ' e ' + +m : ''}`).replace(/\s*·\s*/g, ', ').replace(/\s+/g, ' ').trim();
/* pedaços curtos: textos longos param no meio em alguns aparelhos */
function pedacos(linha) {
  const r = [];
  for (const f of falado(linha).split(/(?<=[.!?;:]["”]?)\s+/)) {
    if (r.length && (r.at(-1) + ' ' + f).length <= 180) { r[r.length - 1] += ' ' + f; continue; }
    let p = ''; for (const w of f.split(' ')) { if (p && (p + ' ' + w).length > 180) { r.push(p); p = w; } else p = p ? p + ' ' + w : w; } r.push(p);
  }
  return r.filter(x => /[\p{L}\d]/u.test(x));
}
/* um item por parágrafo visível */
function trechos(raiz) {
  const g = [], fora = 'button,svg,textarea,input,select,label,.btn,.av,.rt,.hide,[aria-hidden=true],.pb summary span', w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n; n = w.nextNode();) {
    let e = n.parentElement; const d = e.closest('details:not([open])'); if (!n.nodeValue.trim() || (d && !e.closest('summary'))) continue;
    const au = e.closest('.aud'); if (au) { if (g.at(-1)?.e !== au) g.push({ e: au, t: 'Há uma resposta gravada em áudio.' }); continue; }
    if (e.closest(fora)) continue;
    while (e !== raiz && getComputedStyle(e).display.startsWith('inline')) e = e.parentElement;
    if (g.at(-1)?.e === e) g.at(-1).t += n.nodeValue; else g.push({ e, t: n.nodeValue });
  }
  return g.flatMap(({ e, t }) => t.split('\n').flatMap(pedacos).map(p => ({ e, t: p })));
}
function vozPt() {
  const v = speechSynthesis.getVoices(), pt = v.filter(x => /^pt/i.test(x.lang)), br = pt.filter(x => /br/i.test(x.lang)), l = br.length ? br : pt;
  if (v.length && !l.length) throw new Aviso('Este aparelho não tem voz em português. Instale nas configurações dele, em Conversão de texto em voz.');
  return l.find(x => x.localService) || l[0];
}
function pintaLV() {
  let b = $('#leitor'); if (!LV) { b?.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'leitor'; b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Leitura em voz alta'); document.body.append(b); }
  const r = String(LV.r).replace('.', ',');
  b.innerHTML = `<button type="button" class="play" data-act="ler-pausa" aria-label="${LV.on ? 'Pausar' : 'Continuar'} a leitura">${LV.on ? PAUSE : PLAY}</button><span>${LV.on ? 'Lendo' : 'Pausado'}</span><button type="button" class="rit" data-act="ler-ritmo" aria-label="Velocidade ${r}">${r}x</button><button type="button" class="fim" data-act="ler-para" aria-label="Parar a leitura">${I('x')}</button>`;
}
function marcaLV(e) {
  $$('.lendo').forEach(x => x.classList.remove('lendo')); if (!e?.isConnected) return;
  e.classList.add('lendo'); const r = e.getBoundingClientRect(), k = letra();
  if (r.top * k < 150 || r.bottom * k > innerHeight - 190) e.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
function falaLV() {
  const l = LV, vez = ++l.vez; if (l.i >= l.q.length) return calaLV();
  const x = l.q[l.i], u = l.u = new SpeechSynthesisUtterance(x.t); u.lang = 'pt-BR'; if (l.voz) u.voice = l.voz; u.rate = l.r;
  const vale = () => LV === l && l.vez === vez && l.on;
  u.onend = () => { if (vale()) { l.i++; falaLV(); } };
  u.onerror = e => { if (vale() && !['canceled', 'interrupted'].includes(e.error)) { calaLV(); toast('Este aparelho não conseguiu ler em voz alta.'); } };
  if (x.e !== l.e) marcaLV(l.e = x.e); speechSynthesis.speak(u);
}
function paraFala() { LV.on = false; LV.vez++; speechSynthesis.cancel(); }
function calaLV() { if (!LV) return; paraFala(); LV.tela?.release().catch(() => {}); LV = null; marcaLV(); pintaLV(); }
/* pausar é parar e guardar o trecho: no Android a pausa do navegador não funciona */
function pausaLV() { if (LV.on) paraFala(); else { AU?.a.pause(); LV.on = true; falaLV(); } pintaLV(); }
function ritmoLV() { LV.r = RITMOS[(RITMOS.indexOf(LV.r) + 1) % RITMOS.length]; guarda('ritmo', LV.r); if (LV.on) { paraFala(); LV.on = true; falaLV(); } pintaLV(); }
function lerTela(raiz) {
  calaLV(); if (REC) throw new Aviso('Pare a gravação antes de ouvir.'); AU?.a.pause();
  const q = trechos(raiz), voz = vozPt(); if (!q.length) throw new Aviso('Ainda não há texto para ler.');
  const l = LV = { q, voz, i: 0, on: true, vez: 0, r: RITMOS.includes(le('ritmo')) ? le('ritmo') : 1 };
  speechSynthesis.cancel(); falaLV(); pintaLV();
  navigator.wakeLock?.request('screen').then(t => { if (LV === l) l.tela = t; else t.release(); }).catch(() => {}); // a tela apagada interromperia a leitura
}
/* guarda no aparelho antes de enviar: internet ruim não perde áudio */
async function mandaAudio(blob, tipo, m) {
  const path = novoNome(m, tipo);
  await idb('readwrite', s => s.put(blob, path)).catch(() => {});
  try { await sobe('pp-arquivos', path, blob, tipo); await idb('readwrite', s => s.delete(path)).catch(() => {}); } catch (e) { if (!semRede(e)) throw e; }
  return path;
}
async function audiosPendentes() {
  const ks = await idb('readonly', s => s.getAllKeys()).catch(() => []); let falta = 0;
  for (const k of ks) { if (U?.papel !== 'mentorado' || !String(k).startsWith(U.eu.id + '/')) continue;
    try { const b = await idb('readonly', s => s.get(k)); await sobe('pp-arquivos', k, b, b.type); await idb('readwrite', s => s.delete(k)); } catch (_) { falta++; } }
  return falta;
}

/* ---------- respostas com rascunho ---------- */
// Cada resposta aberta (F) guarda a "base": o que estava no servidor quando ela foi aberta ou salva.
// Antes de salvar ou enviar, lê o servidor e junta: o que a pessoa mudou aqui vale; o que ela não tocou vem do servidor.
const clona = x => JSON.parse(JSON.stringify(x)), nada = v => v == null || v === '' || (typeof v === 'object' && !Object.keys(v).length);
const igual = (a, b) => (nada(a) && nada(b)) || (typeof a === 'object' && a && typeof b === 'object' && b && !Array.isArray(a) && !Array.isArray(b) ? [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => igual(a[k], b[k])) : JSON.stringify(a) === JSON.stringify(b));
const cheio = x => ({ r: {}, au: {}, anx: [], ...clona(x || {}) });
function abreF(id, srv, sync, ler) {
  srv = cheio(srv);
  if (F?.id === id) { if (!F.sujo && !igual(srv, F.base)) Object.assign(F, clona(srv), { base: srv }); return F; }
  fechaF(); const l = le('rasc:' + U.id + ':' + id), usa = l && (l.sujo || !sync) ? l : srv;
  F = { ...cheio({ r: usa.r, au: usa.au, anx: usa.anx }), base: cheio(usa === srv ? srv : l.base), id, sync, ler, sujo: !!(l && l.sujo) }; if (F.sujo && sync) agenda(); return F;
}
let tf; const agenda = () => { clearTimeout(tf); tf = setTimeout(() => sincF().catch(() => {}), 1500); };
const chaveF = f => 'rasc:' + U.id + ':' + f.id;
const vivo = f => F?.id === f.id ? F : f; // a tela pode ter mudado enquanto um áudio subia
const guardaF = f => guarda(chaveF(f), { r: f.r, au: f.au, anx: f.anx, base: f.base, sujo: true });
function mudou(f = F) {
  if (!f || st.ver) return; f.sujo = true; f.n = (f.n || 0) + 1; guardaF(f);
  if (f !== F) { if (f.sync) sincF(f).catch(() => {}); return; }
  salvo(f.sync ? 'Salvando…' : 'Rascunho salvo neste aparelho'); if (f.sync) agenda();
}
const salvo = t => { const e = $('.saved span'); if (e) e.textContent = t; };
async function junta(f) {
  if (!f?.ler) return; const s = cheio(await f.ler()), b = f.base, veio = [];
  for (const g of ['r', 'au']) for (const k of new Set([...Object.keys(s[g]), ...Object.keys(b[g])])) if (igual(f[g][k], b[g][k]) && !igual(f[g][k], s[g][k])) { f[g] = Object.fromEntries([...Object.entries(f[g]).filter(([x]) => x !== k), ...(nada(s[g][k]) ? [] : [[k, s[g][k]]])]); veio.push(k); }
  const tem = (l, x) => l.some(y => igual(x, y)), anx = [...s.anx.filter(x => tem(f.anx, x) || !tem(b.anx, x)), ...f.anx.filter(x => !tem(s.anx, x) && !tem(b.anx, x))];
  if (!igual(anx, f.anx)) { f.anx = anx; veio.push('anx'); }
  f.base = s; if (veio.length) { if (f.sujo) guardaF(f); if (f === F) mostraF(veio); }
}
function mostraF(ks) {
  ks.forEach(k => {
    $$(`[data-k="${k}"]:not(button)`).forEach(e => { e.value = F.r[k] || ''; }); $$(`[data-ck="${k}"]`).forEach(e => { e.checked = (F.r[k] || []).includes(e.value); });
    $$(`[data-esc="${k}"]`).forEach(e => { e.checked = e.value === String(F.r[k]); }); const a = $(`[data-au="${k}"]`); if (a) a.innerHTML = auHTML(k);
    if (k === 'mapa') $$('[data-mapa]').forEach(e => { e.checked = F.r.mapa?.[e.dataset.mapa] === e.value; }); if (k === 'anx' && $('#anx')) $('#anx').innerHTML = F.anx.map((x, i) => anexo(x, ['tira-anexo', i])).join('');
  });
}
// O que acabou de ser salvo entra na hora nos dados do aparelho; leitura pedida antes disso não passa por cima.
function poeD(t, linha, mesma) {
  const i = D[t].findIndex(mesma); if (i < 0) D[t].push(linha); else D[t][i] = { ...D[t][i], ...linha };
  APL[t] = ++SEQ; guarda('foto:' + U.id, { U: { ...U }, D });
}
// Um salvamento de cada vez por resposta: um pedido lento nunca chega depois de um mais novo.
const FILA = {};
function sincF(f = F) { if (!f?.sync || !f.sujo || st.ver) return Promise.resolve(); return FILA[f.id] = (FILA[f.id] || Promise.resolve()).catch(() => {}).then(() => salvaF(f)); }
async function salvaF(f) {
  if (!f.sujo || st.ver || !U) return; const dono = U.id;
  try {
    if (!navigator.onLine) throw new TypeError('network'); await junta(f);
    const n = f.n, foi = clona({ r: f.r, au: f.au, anx: f.anx }); if (U?.id !== dono) return;
    await f.sync(foi); if (U?.id !== dono) return; f.base = foi;
    if (f.n === n) { f.sujo = false; if (vivo(f) === f) guarda(chaveF(f)); if (f === F) salvo('Salvo automaticamente'); } else guardaF(f);
  }
  catch (e) { if (f === F) salvo(semRede(e) ? 'Salvo neste aparelho. Vai para o servidor quando a internet voltar.' : 'Não salvou no servidor. A cópia está neste aparelho.'); throw e; }
}
function fechaF() { if (F) { clearTimeout(tf); if (F.sync) sincF(F).catch(() => {}); F = null; } }
const limpaF = () => { clearTimeout(tf); if (F) { F.sujo = false; guarda(chaveF(F)); F = null; } };
// Antes do envio final: espera o salvamento em curso e junta o que houver no servidor.
async function prontoF() { clearTimeout(tf); await (FILA[F.id] || Promise.resolve()).catch(() => {}); await junta(F); }
const SALVO = () => `<span class="saved">${CHECKI.replace('class="i"', 'class="i s"')} <span>${F?.sujo ? 'Rascunho salvo neste aparelho' : 'Salvo automaticamente'}</span></span>`;
const auHTML = k => F?.au[k] ? player(F.au[k].path, F.au[k].dur, `<button type="button" class="ib cl" data-act="tira-audio" data-k="${k}" aria-label="Apagar áudio">${I('x', 's')}</button>`) : '';
const micBtn = k => st.ver ? '' : (GRAVA ? `<button type="button" class="mic" data-act="mic" data-k="${k}" data-m="audio">${I('mic', 's')} Responder falando</button>` : '') + (DITA && (MOVEL || !GRAVA) ? `<button type="button" class="mic" data-act="mic" data-k="${k}" data-m="texto">${I('pen', 's')} Ditar em texto</button>` : '');
function q(label, key, { rows = 2, ph = 'Escreva do seu jeito, ou responda falando', nomic } = {}) {
  return `<div class="q"><b id="l-${key}">${esc(label)}</b><textarea data-k="${key}" rows="${rows}" maxlength="4000" placeholder="${ph}" aria-labelledby="l-${key}">${esc(F?.r[key] || '')}</textarea>${nomic ? '' : `<div class="qa">${micBtn(key)}</div><div data-au="${key}">${auHTML(key)}</div>`}</div>`;
}
/* rascunho dos formulários do mentor */
const FORM = f => Object.fromEntries($$('[name]', f).filter(e => e.type !== 'radio' || e.checked).map(e => [e.name, e.type === 'checkbox' ? e.checked : e.value.trim()]));
function restaura() {
  $$('form[data-rasc]').forEach(f => { const v = le('form:' + f.dataset.rasc); if (!v) return;
    $$('[name]', f).forEach(e => { if (!(e.name in v)) return; if (e.type === 'checkbox') e.checked = v[e.name]; else if (e.type === 'radio') e.checked = e.value === v[e.name]; else e.value = v[e.name]; }); });
}
const limpaForm = k => guarda('form:' + k);

/* ---------- peças ---------- */
const avM = (c = '') => `<div class="av ${c}">${U?.fotoUrl ? `<img src="${esc(U.fotoUrl)}" alt="">` : esc(ini(U?.mentor?.nome))}</div>`;
const COR = ['', 'r', 'c'];
const av = (m, c = '') => `<div class="av ${COR[(D.mentorados || []).findIndex(x => x.id === m?.id) % 3] || ''} ${c}">${esc((nomeDe(m)[0] || '').toUpperCase())}</div>`;
const back = (go, t = 'Voltar') => `<button type="button" class="back" data-go="${go}">${I('left', 's')} ${t}</button>`;
const vazio = (t, x, b = '') => `<div class="card vazio"><h3>${t}</h3><p>${x}</p>${b ? `<div style="margin-top:14px">${b}</div>` : ''}</div>`;
const ck = o => `<span class="ck ${o ? '' : 'w'}">${o ? CHECKI : ALERTI}</span>`;
const btnGo = (go, t, c = 'dark sm') => `<button type="button" class="btn ${c}" data-go="${go}">${t}</button>`;
const btnA = (act, t, c = 'dark sm', d = '') => `<button type="button" class="btn ${c}" data-act="${act}" ${d}>${t}</button>`;
const campo = (l, n, v = '', o = {}) => `<label class="f">${l}${o.area ? `<textarea name="${n}" rows="${o.area}" maxlength="${o.max || 3000}" placeholder="${esc(o.ph || '')}" ${o.req ? 'required' : ''}>${esc(v)}</textarea>` : `<input type="${o.t || 'text'}" name="${n}" value="${esc(v)}" maxlength="${o.max || 200}" placeholder="${esc(o.ph || '')}" ${o.req ? 'required' : ''} ${o.x || ''}>`}${o.d ? `<span>${o.d}</span>` : ''}</label>`;
const sel = (l, n, ops, v, d = '') => `<label class="f">${l}<select name="${n}">${ops.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`; }).join('')}</select>${d ? `<span>${d}</span>` : ''}</label>`;
const linhas = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
const fala = t => `“${esc(t)}”`;

/* ---------- mentoria ---------- */
const cam = (m = M) => T('caminhos', m).at(-1);
const comps = (m = M) => T('competencias', m).filter(c => c.ativa);
const nota = (c, o) => D.notas_comp.filter(n => n.competencia_id === c && n.origem === o).at(-1)?.valor || 0;
const mesDe = v => v ? MESES[dt(v).getMonth()] : '';
function frac(m = M) {
  const k = mt(m)?.marcos || [], p = x => { const l = k.filter(i => i.m === x); return l.length ? l.filter(i => i.ok).length / l.length : 0; };
  return Math.max(.02, .5 * p('B') + .5 * p('C'));
}
function semanaDe(m = M) {
  const i = mt(m).inicio, n = Math.max(1, Math.floor(-dias(i) / 7) + 1), f = cam(m)?.conteudo?.C?.data;
  return [n, f ? Math.max(n, Math.ceil((dt(f) - dt(i)) / 6048e5)) : 0];
}
const pend = (m = M) => T('atividades', m).filter(a => ['enviada', 'refazer'].includes(a.status)).sort((a, b) => a.prazo < b.prazo ? -1 : 1);
const entregues = (m = M) => T('atividades', m).filter(a => a.status === 'entregue');
const avaliadas = (m = M) => T('atividades', m).filter(a => a.status === 'avaliada');
const avalDe = id => D.avaliacoes.filter(v => v.atividade_id === id).at(-1);
const respDe = id => D.respostas.find(r => r.atividade_id === id);
const proximo = (m = M) => T('encontros', m).find(e => e.status === 'agendado' && dt(e.quando) > Date.now() - 36e5 * 2);
const semLer = (m, de) => T('mensagens', m).filter(x => x.de === de && !x.lida_em).length;
function route(f, { lt = false, draw = false, tip = 'você está aqui', labels = true, c = cam()?.conteudo } = {}) {
  const e = c?.etapas || [], b = mesDe(c?.B?.data), z = mesDe(c?.C?.data);
  return `<div class="rt ${lt ? 'lt' : ''}" data-frac="${f}" data-tip="${esc(tip)}"><svg viewBox="0 0 1000 150" aria-hidden="true"><path class="base" d=""/><path class="run ${draw ? 'draw' : ''}" d=""/><g class="mk"></g></svg>${labels ? `<div class="rt-l"><div><b>A · hoje</b>${esc(e[0]?.[0] || '')}</div><div><b>B${b ? ' · ' + b : ''}</b>${esc(e[1]?.[0] || '')}</div><div><b>C${z ? ' · ' + z : ''}</b>${esc(e[2]?.[0] || '')}</div></div>` : ''}</div>`;
}
function drawRoutes() {
  const mob = innerWidth / letra() < 700;
  $$('.rt').forEach(r => {
    const svg = $('svg', r), [b, p] = $$('path', svg), g = $('.mk', svg);
    const d = mob ? 'M12 150 C 120 50, 200 200, 300 110 S 500 30, 588 70' : 'M12 110 C 200 30, 330 140, 500 80 S 820 20, 988 60';
    svg.setAttribute('viewBox', mob ? '0 0 600 200' : '0 0 1000 150'); b.setAttribute('d', d); p.setAttribute('d', d);
    const L = p.getTotalLength(), f = +r.dataset.frac;
    if (p.classList.contains('draw')) { p.style.setProperty('--L', L); p.style.strokeDasharray = L; } else p.style.strokeDasharray = `${Math.max(L * f, .1)} ${L}`;
    if (f >= 0 && r.dataset.tip) { const t = p.getPointAtLength(L * f), W = mob ? 600 : 1000, fs = 16 * W / (svg.clientWidth || 600), fim = t.x > W * .6; let ty = t.y - 24; for (let q = 0; q <= L; q += L / 80) { const o = p.getPointAtLength(q), dx = (o.x - t.x) * (fim ? -1 : 1); if (dx > 0 && dx < 40 + fs * 7.5) ty = Math.min(ty, o.y - fs * .7); } g.innerHTML = `<circle class="halo" cx="${t.x}" cy="${t.y}" r="16"/><circle cx="${t.x}" cy="${t.y}" r="11" fill="#C9A25B"/><circle cx="${t.x}" cy="${t.y}" r="4.5" fill="#0E1B2E"/><text class="tip" style="font-size:${fs.toFixed(1)}px" text-anchor="${fim ? 'end' : 'start'}" x="${fim ? t.x - 22 : t.x + 22}" y="${ty}">${esc(r.dataset.tip)}</text>`; }
  });
}
const mapaLista = a => AREAS_M.map(x => `<div class="row"><b>${x}</b><span class="end">${a?.[x] === 'trava' ? '<span class="pill bad">trava</span>' : a?.[x] === 'força' ? '<span class="pill ok">dá força</span>' : '<span class="pill">não respondeu</span>'}</span></div>`).join('');
const devolutiva = v => { const d = v.dados || {}; return `<div class="card" style="box-shadow:inset 0 0 0 1px var(--brass)"><div class="rowx"><p class="k">Retorno de ${esc(MN())} · ${br(v.criado_em)}</p><span class="sp" style="font:500 34px var(--serif)">${v.nota}<span class="mut" style="font-size:18px">/5</span></span></div>
  <div class="g2" style="margin-top:10px">${[['crit', 'Critério observado'], ['evid', 'Evidência'], ['bem', 'O que você fez bem'], ['dev', 'O que precisa desenvolver'], ['ori', 'Orientação'], ['prox', 'Próxima ação']].filter(([k]) => d[k]).map(([k, t]) => `<div><b class="sm">${t}</b><p class="pre">${esc(d[k])}</p></div>`).join('')}</div>
  ${d.msg ? `<p style="margin-top:14px;font:italic 500 19px var(--serif)">${fala(d.msg)}</p>` : ''}</div>`; };
function evolucao(dele) {
  const nA = T('atividades').filter(a => ['entregue', 'avaliada'].includes(a.status)).length + T('tarefas').filter(t => t.feita_em && t.responsavel === 'mentorado').length;
  const nC = new Set(T('notas_comp').filter(n => n.origem === 'mentor').map(n => n.competencia_id)).size, R = T('resultados'), cs = comps(), mp = T('mapas'), H = T('historico').slice(-10).reverse(), cq = T('conquistas');
  return `<div class="card"><p class="k">Três coisas diferentes, medidas separadas</p><div class="three" style="margin-top:12px"><div><b>${nA}</b><span>atividades realizadas</span></div><div><b>${nC}</b><span>competências avaliadas pelo mentor</span></div><div><b>${R.length}</b><span>resultados comprovados com evidência</span></div></div>${R.length ? R.slice().reverse().map(r => `<div class="row"><div class="ic">${I('check')}</div><div><b>${esc(r.titulo)}</b><small class="pre">${esc(r.evidencia)}</small></div><span class="end">${br(r.criado_em)}</span></div>`).join('') : '<p class="mut sm" style="margin-top:10px">Ainda nenhum resultado comprovado. Resultado só conta com evidência real.</p>'}</div>
  <div class="g2"><div class="card"><div class="rowx"><h3>Competências</h3><div class="legend sp"><span><i style="background:var(--soft)"></i>autoavaliação</span><span><i style="background:var(--brass)"></i>avaliação do mentor</span></div></div><div style="margin-top:14px">${cs.map(c => { const a = nota(c.id, 'auto'), m = nota(c.id, 'mentor'); return `<div class="cbar"><div class="t"><span>${esc(c.nome)}</span><b style="white-space:nowrap">${a || m ? `${a || '–'} · ${m || '–'}` : 'sem nota'}</b></div><div class="tr2">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= m ? 'm' : n <= a ? 'a' : ''}"></i>`).join('')}</div></div>`; }).join('') || '<p class="mut sm">As competências aparecem aqui quando o caminho for enviado.</p>'}</div></div>
  <div class="card"><p class="k">O que pesa hoje${mp.length ? ' · ' + brA(mp.at(-1).criado_em) : ''}</p>${mp.length ? `<div style="margin-top:6px">${mapaLista(mp.at(-1).areas)}</div>${mp.at(-1).texto ? `<p class="mut sm pre">${esc(mp.at(-1).texto)}</p>` : ''}${mp.length > 1 ? `<details style="margin-top:10px"><summary class="sm" style="cursor:pointer;font-weight:600;min-height:40px">Comparar com o início (${brA(mp[0].criado_em)})</summary>${mapaLista(mp[0].areas)}</details>` : ''}` : '<p class="mut sm" style="margin-top:8px">Vem do Ponto de Partida.</p>'}</div></div>
  <div class="g2"><div class="card"><h3>Mural de conquistas</h3><div class="stack" style="margin-top:12px">${cq.slice().reverse().map(c => `<div class="rowx" style="align-items:flex-start;flex-wrap:nowrap"><span style="color:var(--brass)">${I('star')}</span><div style="flex:1"><b>${esc(c.titulo)}</b><p class="mut sm">${esc(c.texto)}</p><small class="mut xs">${br(c.criado_em)}</small></div>${dele ? '' : `<button type="button" class="ib cl" data-act="apaga-conq" data-id="${c.id}" aria-label="Apagar conquista">${I('x', 's')}</button>`}</div>`).join('') || '<p class="mut sm">A primeira conquista entra aqui quando o mentor registrar.</p>'}</div></div>
  <div class="card"><h3>Linha do tempo</h3>${H.length ? `<div class="tl" style="margin-top:14px">${H.map(h => `<div><b class="sm">${esc(h.texto)}</b><small>${br(h.criado_em)}</small></div>`).join('')}</div>` : '<p class="mut sm" style="margin-top:8px">Cada passo fica registrado aqui.</p>'}</div></div>`;
}
/* conversa */
function threadHTML(me) {
  const L = T('mensagens').slice(-300); let dia = '';
  return L.map(m => { const d = iso(dt(m.criado_em)), sep = d !== dia ? `<small class="mut" style="align-self:center">${quando(m.criado_em)}</small>` : ''; dia = d; const h = dt(m.criado_em);
    return `${sep}<div class="msg ${m.de === me ? 'me' : 'ot'}">${player(m.audio, m.duracao)}${m.anexo ? `<div class="anexos">${anexo(m.anexo)}</div>` : ''}${m.texto ? `<div class="pre ${m.audio ? 'tr' : ''}">${esc(m.texto)}</div>` : ''}<small>${d2(h.getHours())}:${d2(h.getMinutes())}${m.de === me && m.lida_em ? ' · lida' : ''}</small></div>`; }).join('') || '<p class="mut">Nenhuma mensagem ainda. Escreva a primeira.</p>';
}
const compose = () => st.ver ? '' : `<form class="compose" data-sub="msg"><button type="button" class="ib" style="background:var(--paper);color:var(--mut)" aria-label="Anexar foto ou arquivo" data-act="msg-anexo">${I('clip')}</button><input type="text" id="msg-in" maxlength="4000" placeholder="Escreva uma mensagem" aria-label="Mensagem" autocomplete="off" enterkeyhint="send" value="${esc(st.txt?.[M] || '')}">${GRAVA ? `<button type="button" class="ib" style="background:var(--paper);color:var(--night3)" aria-label="Gravar áudio" data-act="msg-audio">${I('mic')}</button>` : ''}<button class="btn dark sm" aria-label="Enviar">${I('send', 's')}</button></form>`;
const icsTxt = s => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
const utc = d => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
const baixa = (nome, txt, tipo) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: tipo })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
const copia = async t => { try { await navigator.clipboard.writeText(t); return true; } catch (_) { return false; } };
/* pergunta de confirmação na própria tela */
function confirma(t, x, sim, { bad = true, digita, nao } = {}) {
  return new Promise(r => { const foco = document.activeElement, m = $('#modal');
    m.innerHTML = `<div class="modal"><div class="in" role="dialog" aria-modal="true" aria-label="${esc(t)}"><h2>${esc(t)}</h2><p class="mut">${esc(x)}</p>${digita ? `<label class="f">Para confirmar, escreva ${esc(digita)}<input type="text" id="md-t" autocomplete="off"></label>` : ''}<div class="rowx"><button type="button" class="btn soft" id="md-n">${esc(nao || 'Cancelar')}</button><button type="button" class="btn ${bad ? 'bad' : 'gold'} sp" id="md-s" ${digita ? 'disabled' : ''}>${esc(sim)}</button></div></div></div>`;
    const fim = v => { m.innerHTML = ''; document.removeEventListener('keydown', tecla); foco?.focus?.(); r(v); }, tecla = e => { if (e.key === 'Escape') fim(nao ? null : false); };
    document.addEventListener('keydown', tecla); $('#md-n').onclick = () => fim(false); $('#md-s').onclick = () => fim(true);
    if (digita) $('#md-t').oninput = e => $('#md-s').disabled = e.target.value.trim().toLowerCase() !== digita.toLowerCase(); (digita ? $('#md-t') : $('#md-n')).focus(); });
}
