/* FalaGrana — confere os dados que vêm da memória ou de um arquivo de backup */
window.FGDados = function (padrao, PG, uid) {
  'use strict';
  const TIPOS = ['despesa', 'receita', 'transferencia'];
  const txt = (v, n) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, n);
  const idOk = (v) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v);
  const dataOk = (v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
  const num = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
  const mesOk = (v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
  const pctOk = (v) => (Number.isFinite(+v) && +v > 0 && +v <= 100 ? Math.round(+v * 100) / 100 : 0);
  const palavras = (a, n) => (Array.isArray(a) ? a : []).map((w) => txt(w, 40)).filter(Boolean).slice(0, n);
  const dia = (v) => (Number.isInteger(+v) && +v >= 1 && +v <= 31 ? +v : 0);
  // confere tudo que vem de arquivo ou da memória: só entram os campos conhecidos, no formato certo
  function conferir(o) {
    const p = padrao(), hoje = window.FGParser.iso(new Date());
    if (!o || typeof o !== 'object' || !Array.isArray(o.lancamentos)) throw new Error('formato');
    const cartoes = (Array.isArray(o.cartoes) ? o.cartoes : []).filter((c) => c && idOk(c.id) && dia(c.fecha) && dia(c.vence)).slice(0, 26).map((c) => {
      const r = { id: c.id, nome: txt(c.nome, 24) || 'Cartão', cor: /^#[0-9a-f]{6}$/i.test(c.cor) ? c.cor : '#334155', limite: num(c.limite), fecha: dia(c.fecha), vence: dia(c.vence) };
      if (dataOk(c.desde)) r.desde = c.desde;
      if (c.inicial && num(c.inicial.valor) && mesOk(c.inicial.mes)) r.inicial = { mes: c.inicial.mes, valor: num(c.inicial.valor) };
      return r;
    });
    const idCartao = new Set(cartoes.map((c) => c.id));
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
      if (r.parcela && dataOk(l.parcela.compra)) r.parcela.compra = l.parcela.compra;
      if (idCartao.has(l.cartao)) r.cartao = l.cartao;
      if (idOk(l.venda)) r.venda = l.venda;
      if (typeof l.imp === 'string' && l.imp) r.imp = txt(l.imp, 90);
      if (l.repete && idOk(l.repete.grupo) && dia(l.repete.dia)) { r.repete = { grupo: l.repete.grupo, dia: dia(l.repete.dia) }; if (l.repete.fim) r.repete.fim = true; }
      // conta em aberto: a marcada e, vinda de versão antiga, a que ainda vai vencer
      if (dataOk(l.pagoEm)) r.pagoEm = l.pagoEm;
      else if (r.tipo !== 'transferencia' && !r.cartao && (l.aberto || r.data > hoje)) r.aberto = true;
      if (l.pagaFatura && idCartao.has(l.pagaFatura.cartao) && mesOk(l.pagaFatura.mes)) r.pagaFatura = { cartao: l.pagaFatura.cartao, mes: l.pagaFatura.mes };
      return r;
    });
    let categorias = (Array.isArray(o.categorias) ? o.categorias : []).filter((c) => c && idOk(c.id) && c.id !== 'outros-t').map((c) => ({
      id: c.id, nome: txt(c.nome, 40) || 'Categoria', emoji: txt(c.emoji, 12).replace(/[<>&"'`]/g, '') || '🏷️',
      cor: /^#[0-9a-f]{6}$/i.test(c.cor) ? c.cor : '#94A3B8', tipo: c.tipo === 'receita' ? 'receita' : 'despesa',
      palavras: (Array.isArray(c.palavras) ? c.palavras : []).map((w) => txt(w, 40)).filter(Boolean).slice(0, 100),
    }));
    if (!categorias.length) categorias = p.categorias.filter((c) => c.id !== 'outros-t');
    p.categorias.filter((c) => /^outros-/.test(c.id)).forEach((c) => { if (!categorias.some((x) => x.id === c.id)) categorias.push(c); });
    // vendas e regras de comissão
    const cm = o.comissao && typeof o.comissao === 'object' ? o.comissao : {};
    const regras = (Array.isArray(cm.regras) ? cm.regras : []).filter((r) => r && idOk(r.id) && pctOk(r.pct)).slice(0, 20)
      .map((r) => ({ id: r.id, nome: txt(r.nome, 30) || 'Regra', pct: pctOk(r.pct), palavras: palavras(r.palavras, 60) }));
    const comissao = { ativo: !!cm.ativo, perguntado: !!cm.perguntado, fecha: Number.isInteger(+cm.fecha) && +cm.fecha >= 1 && +cm.fecha <= 28 ? +cm.fecha : 0, diaUtil: Number.isInteger(+cm.diaUtil) && +cm.diaUtil >= 1 && +cm.diaUtil <= 22 ? +cm.diaUtil : p.comissao.diaUtil, sabado: cm.sabado !== false, regras: regras.length ? regras : p.comissao.regras };
    const idLanc = new Set(lancamentos.map((l) => l.id));
    const vendas = (Array.isArray(o.vendas) ? o.vendas : []).filter((v) => v && idOk(v.id) && dataOk(v.data) && Array.isArray(v.itens)).slice(0, 5000).map((v) => {
      const r = { id: v.id, data: v.data, cliente: txt(v.cliente, 60), itens: v.itens.filter((i) => i && num(i.valor) && pctOk(i.pct)).slice(0, 10).map((i) => ({ regra: idOk(i.regra) ? i.regra : '', nome: txt(i.nome, 30) || 'Venda', pct: pctOk(i.pct), valor: Math.round(num(i.valor) * 100) / 100 })) };
      if (idLanc.has(v.comissao)) r.comissao = v.comissao;
      return r;
    }).filter((v) => v.itens.length);
    const c = o.cfg && typeof o.cfg === 'object' ? o.cfg : {};
    const antiga = !(num(o.versao) >= 2); // até a 1.6 a voz natural vinha ligada sem pedir autorização
    return {
      versao: 3, nome: txt(o.nome, 60), bvVisto: !!o.bvVisto, lancamentos, categorias, cartoes, vendas, comissao,
      ultimoBackup: num(o.ultimoBackup) || undefined, perfilEm: num(o.perfilEm) || undefined,
      cfg: { tema: ['auto', 'light', 'dark'].includes(c.tema) ? c.tema : 'auto', revisar: !!c.revisar, falar: c.falar !== false, privado: !!c.privado, vozHumana: antiga ? false : c.vozHumana === true },
    };
  }
  return conferir;
};
