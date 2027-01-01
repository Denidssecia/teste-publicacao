// API do Nossas Compras. Os outros apps deste endereço são arquivos estáticos e não passam por aqui.
// Regra central: toda leitura e escrita confere, no servidor, se a pessoa participa do núcleo.
// Registros com chave iniciada por "g" (preços, notas, compras, limite) só saem e só entram para quem vê os gastos.
import { chaves, aceito, avisa } from './aviso.js';
import { sermaoIA } from './sermao-ia.js';
import { falagranaVoz } from './falagrana-voz.js';
const BASE = '/nossas-compras/', API = BASE + 'api/';
const DIA = 864e5, MAX_OPS = 400, MAX_REC = 8000, MAX_CORPO = 6e5, MAX_AUDIO = 2.8e6;
const SECOES = ['Hortifruti', 'Padaria', 'Mercearia', 'Bebidas', 'Laticínios e ovos', 'Carnes e frios', 'Congelados', 'Higiene', 'Limpeza', 'Bebê', 'Farmácia', 'Pet shop', 'Casa e utilidades', 'Festa e churrasco', 'Papelaria', 'Obra e reparos', 'Outros'];
const UN = ['un', 'kg', 'g', 'L', 'dz', 'pct', 'cx', 'lata', 'gf'];

class Erro extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const falha = (status, msg) => { throw new Erro(status, msg); };
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...h } });

const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789';
const sorteio = n => { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 248 && s.length < n) s += LETRAS[b % 31]; return s; };
const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
const texto = (x, z = 80) => typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, z) : '';
// Lê o corpo até o limite e para: não confia no tamanho declarado.
async function corpo(req, max, msg) {
  if (+req.headers.get('content-length') > max) falha(413, msg);
  if (!req.body) return '';
  const l = req.body.getReader(), d = new TextDecoder(); let s = '', q = 0;
  for (;;) { const { done, value } = await l.read(); if (done) return s + d.decode(); q += value.length; if (q > max) { l.cancel().catch(() => {}); falha(413, msg); } s += d.decode(value, { stream: true }); }
}
const nome = x => texto(x, 40) || falha(400, 'Escreva um nome.');
const codigo = x => texto(x, 60).toLowerCase().replace(/[^a-z0-9]/g, '');
const numero = x => Number.isFinite(+x) && +x > 0 ? Math.min(+x, 1e6) : 0;
const data = x => /^\d{4}-\d\d-\d\d$/.test(x) ? x : new Date().toISOString().slice(0, 10);
const igual = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Cada registro é reconstruído campo a campo; o que não está previsto é descartado.
const ID = '[a-z0-9]{4,24}', ordem = x => numero(x) || +x > 1e6 ? Math.min(+x, 9e15) : 0;
const TIPOS = [
  [new RegExp(`^l:${ID}$`), v => ({ n: texto(v.n), o: ordem(v.o), ...(texto(v.by, 40) ? { by: texto(v.by, 40) } : {}), ...(ordem(v.f) ? { f: ordem(v.f), fb: texto(v.fb, 40) } : {}), ...(ordem(v.ra) ? { ra: ordem(v.ra) } : {}) })],
  [new RegExp(`^i:${ID}:${ID}$`), v => {
    const r = {}; if (v.r && typeof v.r === 'object') for (const [k, q] of Object.entries(v.r).slice(0, 20)) if (k !== '__proto__' && texto(k, 40) && numero(q)) r[texto(k, 40)] = numero(q);
    return texto(v.n) ? { n: texto(v.n), q: numero(v.q) || 1, u: UN.includes(v.u) ? v.u : 'un', r, s: [1, 2].includes(v.s) ? v.s : 0, sb: texto(v.sb, 40), o: ordem(v.o) } : null; }],
  [new RegExp(`^gi:${ID}:${ID}$`), v => ({ p: numero(v.p) })],
  [new RegExp(`^gp:${ID}$`), v => texto(v.n) && numero(v.v) ? { n: texto(v.n), m: texto(v.m), v: numero(v.v), d: data(v.d) } : null],
  [new RegExp(`^gn:${ID}$`), v => ({ m: texto(v.m), d: data(v.d), c: numero(v.c), t: numero(v.t) })],
  [new RegExp(`^gb:${ID}$`), v => ({ d: data(v.d), t: numero(v.t), by: texto(v.by, 40) })],
  [/^gc:limite$/, v => ({ v: numero(v.v) })],
  [/^gm:[a-z0-9 ]{1,80}$/, v => texto(v.n) ? { n: texto(v.n) } : null],
  // Seção do mercado escolhida pela família para um produto. Não leva valor, por isso todos do núcleo recebem.
  [/^s:[a-z0-9 ]{1,80}$/, v => SECOES.includes(v.n) ? { n: v.n } : null],
  [/^g[aj]:[a-z0-9 ]{1,80}$/, v => texto(v.n) ? { n: texto(v.n) } : null],
];
function limpa(k, v) {
  const t = typeof k === 'string' && TIPOS.find(t => t[0].test(k)); if (!t) return;
  if (v === null) return null;
  return v && typeof v === 'object' ? t[1](v) || undefined : undefined;
}

async function conta(env, k, max, soma = 1) { // limite por dia; devolve se ainda cabe
  const dia = new Date().toISOString().slice(0, 10);
  const r = await env.DB.prepare('INSERT INTO limites(k,dia,q) VALUES(?1,?2,?3) ON CONFLICT(k) DO UPDATE SET q=CASE WHEN dia=?2 THEN q+?3 ELSE ?3 END, dia=?2 RETURNING q').bind(k, dia, soma).first();
  if (Math.random() < .02) await env.DB.batch([env.DB.prepare('DELETE FROM limites WHERE dia<?').bind(dia), env.DB.prepare('DELETE FROM codigos WHERE exp<?').bind(Date.now()), env.DB.prepare('DELETE FROM sessoes WHERE criado<?').bind(Date.now() - 400 * DIA), env.DB.prepare('DELETE FROM convites WHERE exp<?').bind(Date.now() - 30 * DIA)]);
  return r.q <= max;
}
// Em IPv6 cada casa tem milhões de endereços: o limite vale para o bloco (/64), não para um endereço só.
export const rede = ip => { if (!ip.includes(':')) return ip; const [a, b] = ip.toLowerCase().split('::'), x = a ? a.split(':') : [], y = b ? b.split(':') : []; if (b !== undefined) while (x.length + y.length < 8) x.push('0'); return [...x, ...y].slice(0, 4).map(h => h.replace(/^0+(?=.)/, '')).join(':'); };
const porIp = async (req, env, tipo, max) => await conta(env, tipo + ':' + (await hash(rede(req.headers.get('cf-connecting-ip') || '') + new Date().toISOString().slice(0, 10))).slice(0, 24), max) || falha(429, 'Muitas tentativas hoje. Tente amanhã.');

const COOKIE = 'nc_sessao', VIDA = 400 * DIA; // depois disso a sessão morre também no servidor
const cookie = (v, idade) => ({ 'set-cookie': `${COOKIE}=${v}; Path=/nossas-compras; Max-Age=${idade}; HttpOnly; Secure; SameSite=Lax` });
async function quem(req, env) {
  const t = (req.headers.get('cookie') || '').match(/(?:^|;\s*)nc_sessao=([a-z0-9]{40})(?:;|$)/)?.[1]; if (!t) return null;
  const h = await hash(t), u = await env.DB.prepare('SELECT u.id,u.nome FROM sessoes s JOIN usuarios u ON u.id=s.u WHERE s.hash=? AND s.criado>?').bind(h, Date.now() - VIDA).first();
  return u && { ...u, h };
}
// Login opcional. A senha nunca chega aqui: o celular a transforma numa chave (PBKDF2, 600 mil voltas) e o banco guarda só o hash dela com sal.
const correio = x => { const e = texto(x, 120).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : falha(400, 'Confira o e-mail.'); };
const chaveSenha = x => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x) ? x : falha(400, 'Senha inválida.');
const mesmo = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
async function sessao(env, u) { const t = sorteio(40); return { t, sql: env.DB.prepare('INSERT INTO sessoes VALUES(?,?,?)').bind(await hash(t), u, Date.now()) }; }

const membro = (env, n, u) => env.DB.prepare('SELECT papel,g FROM membros WHERE n=? AND p=? AND kid=0').bind(texto(n, 24), u.id).first();
async function responsavel(env, n, u) { const m = await membro(env, n, u); if (m?.papel !== 'r') falha(403, 'Só um responsável deste núcleo pode fazer isso.'); }
const novoNucleo = (env, id, n, u) => [
  env.DB.prepare('INSERT INTO nucleos(id,nome,criado) VALUES(?,?,?)').bind(id, n, Date.now()),
  env.DB.prepare("INSERT INTO membros(n,p,papel,g,criado) VALUES(?,?,'r',1,?)").bind(id, u, Date.now())];
const apagaNucleo = (env, n) => ['DELETE FROM rec WHERE n=?', 'DELETE FROM convites WHERE n=?', 'DELETE FROM mercado WHERE n=?', 'DELETE FROM membros WHERE n=?', 'DELETE FROM nucleos WHERE id=?'].map(q => env.DB.prepare(q).bind(n));
const tira = (env, n, p) => ['DELETE FROM membros WHERE n=? AND p=?', 'DELETE FROM mercado WHERE n=? AND u=?'].map(q => env.DB.prepare(q).bind(n, p));
async function saida(env, n, u) { // sair: o último adulto leva o núcleo junto; o único responsável precisa passar a vez
  const a = (await env.DB.prepare('SELECT p,papel FROM membros WHERE n=? AND kid=0 AND p<>?').bind(n, u.id).all()).results;
  if (!a.length) return apagaNucleo(env, n);
  const eu = await membro(env, n, u);
  if (eu?.papel === 'r' && !a.some(x => x.papel === 'r')) falha(409, 'Você é o único responsável. Antes, torne outra pessoa responsável.');
  return tira(env, n, u.id);
}
const convite = async (env, c) => await env.DB.prepare('SELECT c.*,n.nome AS nucleo FROM convites c JOIN nucleos n ON n.id=c.n WHERE c.hash=? AND c.exp>?').bind(await hash('c' + codigo(c)), Date.now()).first() || falha(404, 'Este convite venceu, foi cancelado ou já foi usado. Peça um novo.');

const ROTAS = {
  // sem sessão
  async comecar(b, u, env, req) {
    const n = nome(b.nucleo); if (u) falha(409, 'Você já entrou.'); const eu = nome(b.nome);
    await porIp(req, env, 'novo', 15);
    const id = sorteio(12), s = await sessao(env, id);
    await env.DB.batch([env.DB.prepare('INSERT INTO usuarios VALUES(?,?,?)').bind(id, eu, Date.now()), s.sql, ...novoNucleo(env, sorteio(12), n, id)]);
    return json({ ok: 1 }, 200, cookie(s.t, 34e6));
  },
  async convite(b, u, env, req) {
    await porIp(req, env, 'conv', 200); const c = await convite(env, b.c);
    return json({ nucleo: c.nucleo, por: c.por, g: c.g, nome: u?.nome || c.nome, ja: !!(u && await membro(env, c.n, u)) });
  },
  async aceitar(b, u, env, req) {
    await porIp(req, env, 'conv', 200); const c = await convite(env, b.c);
    if (u && await membro(env, c.n, u)) falha(409, 'Você já participa deste núcleo.');
    const eu = u ? u.nome : nome(b.nome);
    if (!u) { const q = (await env.DB.prepare('SELECT COALESCE(u.nome,m.nome) AS nome FROM membros m LEFT JOIN usuarios u ON u.id=m.p WHERE m.n=?').bind(c.n).all()).results; if (q.some(x => igual(x.nome) === igual(eu))) falha(409, 'Já existe alguém com esse nome no núcleo. Use nome e sobrenome.'); }
    if (!await env.DB.prepare('DELETE FROM convites WHERE id=? AND hash=? RETURNING id').bind(c.id, c.hash).first()) falha(404, 'Este convite já foi usado. Peça um novo.');
    const id = u ? u.id : sorteio(12), s = u ? null : await sessao(env, id);
    await env.DB.batch([...(u ? [] : [env.DB.prepare('INSERT INTO usuarios VALUES(?,?,?)').bind(id, eu, Date.now()), s.sql]),
      env.DB.prepare("INSERT INTO membros(n,p,papel,g,criado) VALUES(?,?,'c',?,?)").bind(c.n, id, c.g, Date.now())]);
    return json({ ok: 1, n: c.n }, 200, s ? cookie(s.t, 34e6) : {});
  },
  async entrar(b, u, env, req) {
    if (u) falha(409, 'Você já entrou neste aparelho.');
    const e = correio(b.email), k = chaveSenha(b.k); await porIp(req, env, 'log', 30);
    if (!await conta(env, 'le:' + (await hash(e)).slice(0, 24), 60)) falha(429, 'Muitas tentativas hoje. Tente amanhã ou use um código de outro aparelho.');
    const l = await env.DB.prepare('SELECT * FROM logins WHERE email=?').bind(e).first(), h = await hash((l?.sal || 'x') + k);
    if (!l || !mesmo(h, l.hash)) falha(403, 'E-mail ou senha não conferem.');
    const s = await sessao(env, l.u); await s.sql.run(); return json({ ok: 1 }, 200, cookie(s.t, 34e6));
  },
  async codigo(b, u, env, req) {
    await porIp(req, env, 'cod', 40);
    const r = await env.DB.prepare('DELETE FROM codigos WHERE hash=? AND exp>? RETURNING u').bind(await hash('d' + codigo(b.c)), Date.now()).first() || falha(404, 'Código errado ou vencido. Gere outro no aparelho em que você já usa o app.');
    const s = await sessao(env, r.u); await s.sql.run(); return json({ ok: 1 }, 200, cookie(s.t, 34e6));
  },
};
const LOGADO = {
  async sync(b, u, env, req, ctx) {
    const meus = (await env.DB.prepare('SELECT m.n,m.papel,m.g,n.nome FROM membros m JOIN nucleos n ON n.id=m.n WHERE m.p=? AND m.kid=0 ORDER BY m.criado').bind(u.id).all()).results;
    const ids = JSON.stringify(meus.map(m => m.n)), saida = [], site = new URL(BASE, req.url).href; let cota = MAX_OPS;
    const [gente, conv, indo, login] = (await env.DB.batch([
      env.DB.prepare('SELECT m.n,m.p,COALESCE(u.nome,m.nome) AS nome,m.papel,m.g,m.kid FROM membros m LEFT JOIN usuarios u ON u.id=m.p WHERE m.n IN (SELECT value FROM json_each(?)) ORDER BY m.criado').bind(ids),
      env.DB.prepare('SELECT id,n,nome,por,g,exp FROM convites WHERE n IN (SELECT value FROM json_each(?))').bind(ids),
      env.DB.prepare('SELECT DISTINCT n,u FROM mercado WHERE ate>?2 AND n IN (SELECT value FROM json_each(?1))').bind(ids, Date.now()),
      env.DB.prepare('SELECT email FROM logins WHERE u=?').bind(u.id)])).map((r, i) => i < 3 ? r.results : r);
    for (const m of meus) {
      const pedido = b.n && Object.hasOwn(b.n, m.n) && b.n[m.n] || {}, ve = m.papel === 'r' || m.g ? 1 : 0, lote = [], ops = new Map();
      if (Array.isArray(pedido.ops)) for (const o of pedido.ops.slice(0, cota)) { if (!Array.isArray(o)) continue; const v = limpa(o[0], o[1]); if (v !== undefined && (ve || o[0][0] !== 'g')) ops.set(o[0], v); }
      cota -= ops.size; let ok = ops.size > 0;
      if (ok && !await conta(env, 'sy:' + u.id, 20000, ops.size)) falha(429, 'Mudanças demais hoje. Elas ficam guardadas no aparelho e seguem amanhã.');
      if (ok && [...ops.values()].some(Boolean)) ok = (await env.DB.prepare('SELECT COUNT(*) AS q FROM rec WHERE n=?').bind(m.n).first()).q + ops.size <= MAX_REC;
      let novos = [];
      if (ok) {
        const itens = [...ops].filter(([k, v]) => v && !v.s && k[0] === 'i');
        if (itens.length && indo.some(x => x.n === m.n)) {
          const tem = new Map((await env.DB.prepare('SELECT k,v FROM rec WHERE n=? AND v IS NOT NULL AND k IN (SELECT value FROM json_each(?))').bind(m.n, JSON.stringify(itens.map(x => x[0]))).all()).results.map(x => [x.k, JSON.parse(x.v)]));
          // O que sobrou de uma compra encerrada passa para outra lista com a mesma hora dela: não é pedido novo.
          novos = itens.filter(([k, v]) => (!tem.has(k) || tem.get(k).s) && ops.get('l:' + k.split(':')[1])?.o !== v.o).map(([k, v]) => [m.n + '.' + k.split(':')[1], `${v.n}, ${String(v.q).replace('.', ',')} ${v.u} (${u.nome})`]);
        }
        // Lista encerrada só reabre quando o aparelho diz qual encerramento está desfazendo (ra). Um aparelho atrasado, que só mudou o nome, não reabre.
        const linhas = JSON.stringify([...ops].map(([k, v]) => [k, v && JSON.stringify(v)]));
        lote.push(env.DB.prepare('UPDATE nucleos SET rev=rev+1 WHERE id=?').bind(m.n),
          env.DB.prepare("INSERT INTO rec(n,k,v,rev) SELECT ?1,value->>0,value->>1,(SELECT rev FROM nucleos WHERE id=?1) FROM json_each(?2) WHERE EXISTS(SELECT 1 FROM membros WHERE n=?1 AND p=?3) ON CONFLICT(n,k) DO UPDATE SET v=CASE WHEN substr(rec.k,1,2)='l:' AND rec.v->>'f'>0 AND excluded.v->>'f' IS NULL AND COALESCE(excluded.v->>'ra',0)<>rec.v->>'f' THEN json_set(excluded.v,'$.f',rec.v->>'f','$.fb',rec.v->>'fb') ELSE excluded.v END,rev=excluded.rev").bind(m.n, linhas, u.id),
          env.DB.prepare("UPDATE rec SET v=NULL,rev=(SELECT rev FROM nucleos WHERE id=?1) WHERE n=?1 AND v IS NOT NULL AND k IN (SELECT 'g'||(value->>0) FROM json_each(?2) WHERE value->>1 IS NULL AND value->>0 LIKE 'i:%')").bind(m.n, linhas));
      }
      const cheio = !(pedido.rev > 0) || pedido.g !== ve, filtro = ve ? '' : " AND substr(k,1,1)<>'g'";
      lote.push(env.DB.prepare('SELECT rev FROM nucleos WHERE id=?').bind(m.n),
        cheio ? env.DB.prepare(`SELECT k,v FROM rec WHERE n=? AND v IS NOT NULL${filtro}`).bind(m.n) : env.DB.prepare(`SELECT k,v FROM rec WHERE n=? AND rev>?${filtro}`).bind(m.n, Math.floor(pedido.rev)));
      const r = await env.DB.batch(lote), rec = r.at(-1).results, rev = r.at(-2).results[0]?.rev; if (!rev) continue;
      if (novos.length && await conta(env, 'av:' + m.n, 400)) ctx.waitUntil(avisa(env, m.n, u.h, novos, site).catch(e => console.error('aviso', e?.message)));
      saida.push({ id: m.n, nome: m.nome, rev, g: ve, cheio: cheio ? 1 : 0, recusado: ops.size && !ok ? 1 : 0, rec: rec.map(x => [x.k, x.v && JSON.parse(x.v)]),
        membros: gente.filter(x => x.n === m.n).map(x => [x.p, x.nome, x.papel, x.papel === 'r' || x.g ? 1 : 0, x.kid]),
        mercado: indo.filter(x => x.n === m.n).map(x => x.u),
        convites: conv.filter(x => x.n === m.n).map(x => ({ id: x.id, n: x.nome, by: x.por, g: x.g, exp: x.exp })) });
    }
    return json({ eu: { id: u.id, nome: u.nome, email: login.results[0]?.email || '' }, nuc: saida });
  },
  async nucleo(b, u, env) {
    const n = nome(b.nome); if ((await env.DB.prepare('SELECT COUNT(*) AS q FROM membros WHERE p=?').bind(u.id).first()).q >= 12) falha(409, 'O limite é de 12 núcleos por pessoa.');
    const id = sorteio(12); await env.DB.batch(novoNucleo(env, id, n, u.id)); return json({ ok: 1, n: id });
  },
  async renomear(b, u, env) { await responsavel(env, b.n, u); await env.DB.prepare('UPDATE nucleos SET nome=? WHERE id=?').bind(nome(b.nome), b.n).run(); return json({ ok: 1 }); },
  async convidar(b, u, env) {
    await responsavel(env, b.n, u); const n = nome(b.nome);
    const gente = (await env.DB.prepare('SELECT COALESCE(u.nome,m.nome) AS nome FROM membros m LEFT JOIN usuarios u ON u.id=m.p WHERE m.n=?1 UNION ALL SELECT nome FROM convites WHERE n=?1').bind(b.n).all()).results;
    if (gente.length >= 30) falha(409, 'O limite é de 30 pessoas por núcleo.');
    if (gente.some(x => igual(x.nome) === igual(n))) falha(409, 'Já existe alguém com esse nome no núcleo. Use nome e sobrenome.');
    if (b.kid) { await env.DB.prepare("INSERT INTO membros(n,p,nome,papel,g,kid,criado) VALUES(?,?,?,'c',0,1,?)").bind(b.n, sorteio(12), n, Date.now()).run(); return json({ ok: 1 }); }
    if (!await conta(env, 'cv:' + u.id, 60)) falha(429, 'Muitos convites hoje. Tente amanhã.');
    const c = sorteio(20), id = sorteio(12);
    await env.DB.prepare('INSERT INTO convites VALUES(?,?,?,?,?,?,?)').bind(id, b.n, n, b.g ? 1 : 0, u.nome, await hash('c' + c), Date.now() + 7 * DIA).run();
    return json({ ok: 1, id, c });
  },
  async reconvidar(b, u, env) {
    await responsavel(env, b.n, u); const c = sorteio(20);
    const r = await env.DB.prepare('UPDATE convites SET hash=?,exp=? WHERE id=? AND n=? RETURNING id').bind(await hash('c' + c), Date.now() + 7 * DIA, texto(b.id, 24), b.n).first();
    return r ? json({ ok: 1, id: r.id, c }) : falha(404, 'Este convite não existe mais.');
  },
  async desconvidar(b, u, env) { await responsavel(env, b.n, u); await env.DB.prepare('DELETE FROM convites WHERE id=? AND n=?').bind(texto(b.id, 24), b.n).run(); return json({ ok: 1 }); },
  async membro(b, u, env) {
    await responsavel(env, b.n, u); if (b.p === u.id) falha(400, 'Peça a outro responsável para mudar o seu acesso.');
    await env.DB.prepare('UPDATE membros SET papel=?,g=? WHERE n=? AND p=? AND kid=0').bind(b.r ? 'r' : 'c', b.r || b.g ? 1 : 0, b.n, texto(b.p, 24)).run(); return json({ ok: 1 });
  },
  async remover(b, u, env) { await responsavel(env, b.n, u); if (b.p === u.id) falha(400, 'Use Sair deste núcleo.'); await env.DB.batch(tira(env, b.n, texto(b.p, 24))); return json({ ok: 1 }); },
  async sair(b, u, env) { const n = texto(b.n, 24); if (!await membro(env, n, u)) falha(403, 'Você não participa deste núcleo.'); await env.DB.batch(await saida(env, n, u)); return json({ ok: 1 }); },
  // "Estou no mercado": vale quatro horas, neste aparelho. Com permissão, também avisa com a tela apagada.
  async mercado(b, u, env) {
    if (!b.on) { await env.DB.prepare('DELETE FROM mercado WHERE s=?').bind(u.h).run(); return json({ ok: 1 }); }
    if (!await membro(env, b.n, u)) falha(403, 'Você não participa deste núcleo.');
    const e = aceito(b.endpoint) ? b.endpoint : '', ate = Date.now() + 4 * 36e5;
    await env.DB.prepare("INSERT INTO mercado(s,u,n,ate,endpoint) VALUES(?1,?2,?3,?4,?5) ON CONFLICT(s) DO UPDATE SET n=?3,ate=?4,endpoint=?5,pend='[]'").bind(u.h, u.id, b.n, ate, e).run();
    return json({ ok: 1, ate });
  },
  async chave(b, u, env) { return json({ k: (await chaves(env)).pub }); },
  async novidades(b, u, env) {
    const r = await env.DB.prepare('SELECT m.pend,n.nome FROM mercado m JOIN nucleos n ON n.id=m.n JOIN membros x ON x.n=m.n AND x.p=m.u WHERE m.s=?').bind(u.h).first();
    if (r) await env.DB.prepare("UPDATE mercado SET pend='[]' WHERE s=?").bind(u.h).run();
    const p = (r ? JSON.parse(r.pend) : []).map(x => Array.isArray(x) ? x : ['', x]);
    return json({ nucleo: r?.nome || '', itens: p.map(x => x[1]), lista: p.at(-1)?.[0] || '' });
  },
  async nome(b, u, env) { await env.DB.prepare('UPDATE usuarios SET nome=? WHERE id=?').bind(nome(b.nome), u.id).run(); return json({ ok: 1 }); },
  // Quem já está dentro cria o login ou troca a senha; por isso um aparelho conectado também serve para recuperar a senha esquecida.
  async login(b, u, env) {
    const e = correio(b.email), k = chaveSenha(b.k), sal = sorteio(24);
    if (!await conta(env, 'lg:' + u.id, 20)) falha(429, 'Muitas mudanças hoje. Tente amanhã.');
    const r = await env.DB.prepare('INSERT INTO logins VALUES(?1,?2,?3,?4) ON CONFLICT(u) DO UPDATE SET email=?1,sal=?3,hash=?4 WHERE NOT EXISTS(SELECT 1 FROM logins WHERE email=?1 AND u<>?2) ON CONFLICT(email) DO NOTHING RETURNING u').bind(e, u.id, sal, await hash(sal + k)).first();
    return r ? json({ ok: 1 }) : falha(409, 'Este e-mail já tem login no app. Use outro.');
  },
  async aparelho(b, u, env) { const c = sorteio(10); await env.DB.batch([env.DB.prepare('DELETE FROM codigos WHERE u=?').bind(u.id), env.DB.prepare('INSERT INTO codigos VALUES(?,?,?)').bind(await hash('d' + c), u.id, Date.now() + 15 * 6e4)]); return json({ ok: 1, c }); },
  async desconectar(b, u, env) { await env.DB.prepare(b.outros ? 'DELETE FROM mercado WHERE u=? AND s<>?' : 'DELETE FROM mercado WHERE u=? AND s=?').bind(u.id, u.h).run(); await env.DB.prepare(b.outros ? 'DELETE FROM sessoes WHERE u=? AND hash<>?' : 'DELETE FROM sessoes WHERE u=? AND hash=?').bind(u.id, u.h).run(); return json({ ok: 1 }, 200, b.outros ? {} : cookie('', 0)); },
  async apagar(b, u, env) {
    const meus = (await env.DB.prepare('SELECT n FROM membros WHERE p=?').bind(u.id).all()).results, lote = [];
    for (const m of meus) lote.push(...await saida(env, m.n, u));
    await env.DB.batch([...lote, ...['DELETE FROM sessoes WHERE u=?', 'DELETE FROM codigos WHERE u=?', 'DELETE FROM logins WHERE u=?', 'DELETE FROM usuarios WHERE id=?'].map(q => env.DB.prepare(q).bind(u.id))]);
    return json({ ok: 1 }, 200, cookie('', 0));
  },
};
// Transcrição: o áudio chega já em base64, vai para o modelo e não é guardado. Os tetos mantêm o uso dentro da cota grátis.
async function audio(req, u, env) {
  const a = await corpo(req, MAX_AUDIO, 'Áudio longo demais. Mande um de até dez minutos.');
  if (a.length < 400 || !/^[A-Za-z0-9+/]+$/.test(a.slice(0, 400))) falha(400, 'Não consegui ler este áudio.');
  const kb = Math.ceil(a.length / 1366);
  if (!await conta(env, 'au:' + u.id, 6000, kb) || !await conta(env, 'audio', 18000, kb)) falha(429, 'O limite de áudio de hoje acabou. Escreva o pedido ou tente amanhã.');
  let r; try { r = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio: a, language: 'pt', task: 'transcribe', initial_prompt: 'Lista de compras do supermercado.' }); }
  catch (e) { console.error('audio', e?.name); falha(502, 'Não consegui entender este áudio agora. Tente de novo.'); }
  return json({ texto: texto(r?.text, 4000) });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === '/falagrana/api/ouvir') return falagranaVoz(req, env, conta, corpo);
    if (url.pathname === '/sermao/api/ia') return sermaoIA(req, env, conta, corpo);
    if (!url.pathname.startsWith(BASE)) return env.ASSETS.fetch(req);
    if (url.pathname === BASE + 'compartilhar') return new Response(null, { status: 303, headers: { location: BASE + '?compartilhado=erro' } });
    if (!url.pathname.startsWith(API)) return env.ASSETS.fetch(req);
    try {
      if (req.method !== 'POST') falha(405, 'Método não aceito.');
      if (url.protocol !== 'https:' && url.hostname !== 'localhost') falha(403, 'Use o endereço seguro, com https.');
      if (req.headers.get('origin') !== url.origin || req.headers.get('x-app') !== '1') falha(403, 'Origem não aceita.');
      const rota = url.pathname.slice(API.length), aberta = Object.hasOwn(ROTAS, rota), fechada = Object.hasOwn(LOGADO, rota);
      if (!aberta && !fechada && rota !== 'audio') falha(404, 'Endereço não existe.');
      const u = await quem(req, env); if (!aberta && !u) falha(401, 'Entre de novo.');
      if (rota === 'audio') return await audio(req, u, env);
      const t = await corpo(req, MAX_CORPO, 'Dados demais de uma vez.');
      let b; try { b = JSON.parse(t || '{}'); } catch { falha(400, 'Pedido inválido.'); }
      if (!b || typeof b !== 'object') falha(400, 'Pedido inválido.');
      if (rota !== 'sync') for (const k of ['n', 'p']) if (b[k] !== undefined) { if (typeof b[k] !== 'string') falha(400, 'Pedido inválido.'); b[k] = texto(b[k], 24); }
      return await (aberta ? ROTAS : LOGADO)[rota](b, u, env, req, ctx);
    } catch (e) {
      if (e instanceof Erro) return json({ erro: e.message }, e.status);
      console.error(url.pathname, e?.message); return json({ erro: 'Algo falhou no servidor. Tente de novo.' }, 500);
    }
  },
};
