/* FalaGrana — conta das faturas do cartão (sem tela, para poder testar sozinho)
   A fatura é identificada pelo mês em que VENCE: "2027-01".
   Compra no dia do fechamento ou depois dele vai para a fatura seguinte. */
(function (root) {
  'use strict';
  const dias = (y, m) => new Date(y, m + 1, 0).getDate();
  const p2 = (n) => String(n).padStart(2, '0');
  const soma = (k, n) => { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + p2(d.getMonth() + 1); };
  const r2 = (v) => Math.round(v * 100) / 100;

  // em que fatura cai uma compra feita em "data"
  function mesDaCompra(c, data) {
    const [y, m, d] = data.split('-').map(Number);
    const fecha = Math.min(c.fecha, dias(y, m - 1));
    return soma(y + '-' + p2(m), (d >= fecha ? 1 : 0) + (c.vence > c.fecha ? 0 : 1));
  }
  function datas(c, k) {
    const [y, m] = k.split('-').map(Number);
    const kf = c.vence > c.fecha ? k : soma(k, -1);
    const [yf, mf] = kf.split('-').map(Number);
    return { fecha: kf + '-' + p2(Math.min(c.fecha, dias(yf, mf - 1))), vence: k + '-' + p2(Math.min(c.vence, dias(y, m - 1))) };
  }
  // parcela 3 cai duas faturas depois da primeira
  function mesDoLanc(c, l) {
    if (!l.parcela) return mesDaCompra(c, l.data);
    let compra = l.parcela.compra;
    if (!compra) { const k = soma(l.data.slice(0, 7), 1 - l.parcela.n); const [y, m] = k.split('-').map(Number); compra = k + '-' + p2(Math.min(+l.data.slice(8), dias(y, m - 1))); }
    return soma(mesDaCompra(c, compra), l.parcela.n - 1);
  }

  // resumo de todas as faturas de um cartão
  function calcular(c, lancamentos, hoje) {
    const f = {};
    const pega = (k) => (f[k] = f[k] || { mes: k, itens: [], total: 0, pago: 0 });
    const atual = mesDaCompra(c, hoje);
    pega(atual);
    lancamentos.forEach((l) => {
      if (l.pagaFatura && l.pagaFatura.cartao === c.id) { const x = pega(l.pagaFatura.mes); x.pago += l.valor; (x.pagamentos = x.pagamentos || []).push(l); return; }
      if (l.cartao !== c.id || l.tipo === 'transferencia' || (l.repete && l.data > hoje)) return; // assinatura só entra na fatura quando chega o dia
      const x = pega(mesDoLanc(c, l));
      x.itens.push(l); x.total += l.tipo === 'receita' ? -l.valor : l.valor;
    });
    if (c.inicial && c.inicial.valor) { const x = pega(c.inicial.mes); x.inicial = c.inicial.valor; x.total += c.inicial.valor; }
    const ks = Object.keys(f).sort();
    for (let k = ks[0]; k < ks[ks.length - 1]; k = soma(k, 1)) pega(k); // sem buraco entre a primeira e a última
    const lista = Object.keys(f).sort().map((k) => {
      const x = f[k], d = datas(c, k);
      x.total = r2(x.total); x.pago = r2(x.pago); x.fecha = d.fecha; x.vence = d.vence;
      x.antiga = !!c.desde && d.vence < c.desde && !x.pago; // venceu antes de o cartão entrar no app: considera paga
      x.resta = x.antiga ? 0 : Math.max(0, r2(x.total - x.pago));
      x.estado = x.antiga || (x.total > 0 && !x.resta) ? 'paga' : hoje < d.fecha ? (k === atual ? 'aberta' : 'futura') : !x.total ? 'vazia' : hoje > d.vence ? 'vencida' : 'fechada';
      return x;
    });
    const usado = r2(lista.reduce((s, x) => s + x.resta, 0));
    // a que a pessoa precisa pagar agora: a mais antiga já fechada; se não houver, a aberta
    const pagar = lista.find((x) => x.resta > 0 && (x.estado === 'vencida' || x.estado === 'fechada')) || f[atual];
    return { lista, atual: f[atual], pagar, usado, livre: c.limite ? r2(c.limite - usado) : null, mes: (k) => f[k] };
  }
  const api = { calcular, mesDaCompra, mesDoLanc, datas, soma };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FGFaturas = api;
})(this);
