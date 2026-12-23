/* FalaGrana — confere os dados que vêm da memória ou de um arquivo de backup */
window.FGDados = function (padrao, PG, uid) {
  'use strict';
  const TIPOS = ['despesa', 'receita', 'transferencia'];
  const txt = (v, n) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, n);
  const idOk = (v) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v);
  const dataOk = (v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
  const num = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
  // confere tudo que vem de arquivo ou da memória: só entram os campos conhecidos, no formato certo
  function conferir(o) {
    const p = padrao();
    if (!o || typeof o !== 'object' || !Array.isArray(o.lancamentos)) throw new Error('formato');
    const ids = new Set();
    const lancamentos = o.lancamentos.filter((l) => l && typeof l === 'object' && num(l.valor) && dataOk(l.data)).map((l) => {
      const id = idOk(l.id) && !ids.has(l.id) ? l.id : uid() + ids.size;
      ids.add(id);
      const r = {
        id, criadoEm: num(l.criadoEm), atualizadoEm: num(l.atualizadoEm), data: l.data,
        tipo: TIPOS.includes(l.tipo) ? l.tipo : 'despesa', categoria: idOk(l.categoria) ? l.categoria : 'outros-d',
        valor: Math.round(num(l.valor) * 100) / 100, descricao: txt(l.descricao, 200),
        pagamento: PG.some((x) => x.id === l.pagamento) ? l.pagamento : null, origem: txt(l.origem, 20),
      };
      if (l.fala) r.fala = txt(l.fala, 500);
      if (l.parcela && idOk(l.parcela.grupo) && num(l.parcela.n) && num(l.parcela.de)) r.parcela = { grupo: l.parcela.grupo, n: num(l.parcela.n), de: num(l.parcela.de) };
      return r;
    });
    let categorias = (Array.isArray(o.categorias) ? o.categorias : []).filter((c) => c && idOk(c.id) && c.id !== 'outros-t').map((c) => ({
      id: c.id, nome: txt(c.nome, 40) || 'Categoria', emoji: txt(c.emoji, 12).replace(/[<>&"'`]/g, '') || '🏷️',
      cor: /^#[0-9a-f]{6}$/i.test(c.cor) ? c.cor : '#94A3B8', tipo: c.tipo === 'receita' ? 'receita' : 'despesa',
      palavras: (Array.isArray(c.palavras) ? c.palavras : []).map((w) => txt(w, 40)).filter(Boolean).slice(0, 100),
    }));
    if (!categorias.length) categorias = p.categorias.filter((c) => c.id !== 'outros-t');
    p.categorias.filter((c) => /^outros-/.test(c.id)).forEach((c) => { if (!categorias.some((x) => x.id === c.id)) categorias.push(c); });
    const c = o.cfg && typeof o.cfg === 'object' ? o.cfg : {};
    const antiga = !(num(o.versao) >= 2); // até a 1.6 a voz natural vinha ligada sem pedir autorização
    return {
      versao: 2, nome: txt(o.nome, 60), bvVisto: !!o.bvVisto, lancamentos, categorias,
      ultimoBackup: num(o.ultimoBackup) || undefined, perfilEm: num(o.perfilEm) || undefined,
      cfg: { tema: ['auto', 'light', 'dark'].includes(c.tema) ? c.tema : 'auto', revisar: !!c.revisar, falar: c.falar !== false, privado: !!c.privado, vozHumana: antiga ? false : c.vozHumana === true },
    };
  }
  return conferir;
};
