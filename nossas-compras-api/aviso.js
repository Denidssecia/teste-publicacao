// Aviso na tela com o app fechado (Web Push). O envio não leva conteúdo: o celular busca o texto depois, já com a sessão dele.
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const EC = { name: 'ECDSA', namedCurve: 'P-256' };
// A chave privada nasce no banco no primeiro uso; nunca entra no repositório nem sai em resposta.
export async function chaves(env) {
  let r = await env.DB.prepare("SELECT v FROM config WHERE k='vapid'").first();
  if (!r) {
    const par = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']);
    const v = JSON.stringify({ priv: await crypto.subtle.exportKey('jwk', par.privateKey), pub: b64(await crypto.subtle.exportKey('raw', par.publicKey)) });
    await env.DB.prepare("INSERT INTO config VALUES('vapid',?) ON CONFLICT DO NOTHING").bind(v).run();
    r = await env.DB.prepare("SELECT v FROM config WHERE k='vapid'").first();
  }
  return JSON.parse(r.v);
}
export const aceito = e => { try { const u = new URL(e); return u.protocol === 'https:' && !u.port && e.length < 800 && /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/.test(u.hostname); } catch { return false; } };
export async function autorizacao(k, endpoint, site) {
  const t = o => b64(new TextEncoder().encode(JSON.stringify(o)));
  const corpo = t({ typ: 'JWT', alg: 'ES256' }) + '.' + t({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: site });
  const { kty, crv, x, y, d } = k.priv, chave = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, EC, false, ['sign']);
  return `vapid t=${corpo}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, new TextEncoder().encode(corpo)))}, k=${k.pub}`;
}
export async function avisa(env, n, sessao, textos, site) {
  const a = (await env.DB.prepare("SELECT s,endpoint,pend FROM mercado WHERE n=? AND ate>? AND s<>? AND endpoint<>'' LIMIT 10").bind(n, Date.now(), sessao).all()).results;
  if (!a.length) return;
  const k = await chaves(env);
  await Promise.all(a.map(async x => {
    await env.DB.prepare('UPDATE mercado SET pend=? WHERE s=?').bind(JSON.stringify([...JSON.parse(x.pend), ...textos].slice(-20)), x.s).run();
    const r = await fetch(x.endpoint, { method: 'POST', headers: { authorization: await autorizacao(k, x.endpoint, site), ttl: '3600', urgency: 'high' } });
    if (r.status === 404 || r.status === 410) await env.DB.prepare("UPDATE mercado SET endpoint='' WHERE s=?").bind(x.s).run();
    else if (!r.ok) console.error('aviso', r.status);
  }).map(p => p.catch(e => console.error('aviso', e?.message))));
}
