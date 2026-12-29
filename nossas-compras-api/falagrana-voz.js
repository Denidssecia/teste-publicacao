// Ouvido do FalaGrana para celular em que o reconhecimento de voz do Android falha.
// Só atende quem entrou na conta do app; o áudio vai para o modelo e não é guardado.
const SB = 'https://axhkmgomqbbigzmfpzqs.supabase.co', CHAVE = 'sb_publishable_QxD-vu5ywWwkdpQWe63Fhw_U6dBMO2x'; // chave pública do app
const MAX = 400000; // uns 30 segundos em base64, com folga
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

export async function falagranaVoz(req, env, conta, corpo) {
  if (req.method !== 'POST') return json({ codigo: 'falha' }, 405);
  if (req.headers.get('origin') !== new URL(req.url).origin) return json({ codigo: 'falha' }, 403);
  const auth = req.headers.get('authorization') || '';
  if (!/^Bearer [\w.-]{20,4000}$/.test(auth)) return json({ codigo: 'sem_login' }, 401);
  try {
    const q = await fetch(SB + '/auth/v1/user', { headers: { apikey: CHAVE, authorization: auth } });
    const u = q.ok && await q.json(); if (!u?.id) return json({ codigo: 'sem_login' }, 401);
    let a; try { a = await corpo(req, MAX, 'Áudio longo demais.'); } catch { return json({ codigo: 'grande' }, 413); }
    if (a.length < 400 || !/^[A-Za-z0-9+/]+={0,2}$/.test(a)) return json({ codigo: 'falha' }, 400);
    // tetos diários em KB, por pessoa e no total: cabe na cota grátis dividida com o Nossas Compras e o Sermão
    const kb = Math.ceil(a.length / 1366);
    if (!await conta(env, 'fv:' + u.id, 3000, kb) || !await conta(env, 'falagrana-voz', 6000, kb)) return json({ codigo: 'limite' }, 429);
    const r = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio: a, language: 'pt', task: 'transcribe', vad_filter: true, initial_prompt: 'Gastos, receitas e vendas em reais: diesel, pix, boleto, fatura, comissão, recapagem.' });
    return json({ texto: typeof r?.text === 'string' ? r.text.trim().slice(0, 500) : '' });
  } catch (e) { console.error('falagrana-voz', e?.name); return json({ codigo: 'falha' }, 502); }
}
