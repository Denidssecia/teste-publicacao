// Assistente do Sermão Estruturado. Só atende quem entrou na conta do app; o texto vai para o modelo e não é guardado aqui.
const SB = 'https://axhkmgomqbbigzmfpzqs.supabase.co', CHAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF4aGttZ29tcWJiaWd6bWZwenFzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUzNzk2MjMsImV4cCI6MjExMDk1NTYyM30.jHpcwGIkqgzi5pA46qLp5YuTOZvVMu39vb1ipkuyba4'; // chave pública do app
const MODELOS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast']; // o segundo só entra se o primeiro falhar
const MAX = 40000;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const lido = r => { const x = r?.choices?.[0]?.message?.content ?? r?.response; return typeof x === 'string' ? x.trim() : x ? JSON.stringify(x) : ''; };
const temJson = t => { try { return !!JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return false; } };

export async function sermaoIA(req, env, conta, corpo) {
  if (req.method !== 'POST') return json({ codigo: 'falha' }, 405);
  if (req.headers.get('origin') !== new URL(req.url).origin) return json({ codigo: 'falha' }, 403);
  const auth = req.headers.get('authorization') || '';
  if (!/^Bearer [\w.-]{20,4000}$/.test(auth)) return json({ codigo: 'sem_login' }, 401);
  try {
    const q = await fetch(SB + '/auth/v1/user', { headers: { apikey: CHAVE, authorization: auth } });
    const u = q.ok && await q.json(); if (!u?.id) return json({ codigo: 'sem_login' }, 401);
    let b; try { b = JSON.parse(await corpo(req, MAX * 3, 'Texto longo demais.')); } catch { return json({ codigo: 'falha' }, 400); }
    const p = typeof b?.prompt === 'string' ? b.prompt.trim() : ''; if (!p || p.length > MAX) return json({ codigo: 'falha' }, 400);
    // tetos diários: por pessoa e no total, para caber na cota grátis dividida com o Nossas Compras
    if (!await conta(env, 'se:' + u.id, 30) || !await conta(env, 'sermao', 50)) return json({ codigo: 'limite' }, 429);
    for (const m of MODELOS) try {
      const t = lido(await env.AI.run(m, { messages: [{ role: 'user', content: p }], max_tokens: 6000, temperature: .2, chat_template_kwargs: { enable_thinking: false } }));
      if (t && (!b.json || temJson(t))) return json({ texto: t });
      console.error('sermao-ia', m, 'resposta vazia ou fora do formato');
    } catch (e) { console.error('sermao-ia', m, e?.name, String(e?.message).slice(0, 200)); }
    return json({ codigo: 'falha' }, 502);
  } catch (e) { console.error('sermao-ia', e?.name); return json({ codigo: 'falha' }, 500); }
}
