// Regras de datas (espelho das funções do servidor, só para a tela orientar o cliente).
// Quem decide de verdade é o servidor (salvar_pedido / cancelar_pedido).
(function () {
  const TZ = "America/Sao_Paulo";

  // "Agora" no horário de Brasília: { data: 'AAAA-MM-DD', hora: 0-23, min, ts: 'AAAA-MM-DDTHH:MM' }
  function agoraSP(d) {
    const p = new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(d || new Date());
    const g = (t) => p.find((x) => x.type === t).value;
    const data = `${g("year")}-${g("month")}-${g("day")}`;
    return { data, hora: +g("hour"), min: +g("minute"), ts: `${data}T${g("hour")}:${g("minute")}` };
  }

  function addDias(iso, n) {
    const d = new Date(iso + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function diaSemana(iso) { return new Date(iso + "T12:00:00Z").getUTCDay(); } // 0=dom

  function ehUtil(iso, feriados) {
    const w = diaSemana(iso);
    return w !== 0 && w !== 6 && !(feriados || []).includes(iso);
  }
  function maisUteis(iso, n, feriados) {
    let d = iso;
    while (n > 0) { d = addDias(d, 1); if (ehUtil(d, feriados)) n--; }
    return d;
  }

  // Primeira data de coleta possível a partir de agora
  function primeiraColeta(cfg, feriados, agora) {
    const a = agora || agoraSP();
    const ant = Math.max(1, +cfg.antecedencia || 1); // dias úteis entre o pedido e a coleta (regra da Alta)
    if (!ehUtil(a.data, feriados)) return maisUteis(a.data, ant, feriados);
    const base = a.hora >= cfg.corte ? maisUteis(a.data, 1, feriados) : a.data;
    return maisUteis(base, ant, feriados);
  }

  // Próximas N datas úteis a partir da primeira possível
  function datasDisponiveis(cfg, feriados, n) {
    const out = [];
    let d = primeiraColeta(cfg, feriados);
    while (out.length < (n || 10)) { if (ehUtil(d, feriados)) out.push(d); d = addDias(d, 1); }
    return out;
  }

  // Momento em que o pedido trava para edição/cancelamento ('AAAA-MM-DDTHH:MM' em Brasília)
  function limiteAlteracao(ped, cfg, feriados) {
    let lim = addDias(ped.coleta_prevista, -1);
    while (!ehUtil(lim, feriados)) lim = addDias(lim, -1);
    let travar = `${lim}T${String(cfg.corte).padStart(2, "0")}:00`;
    const criado = agoraSP(new Date(ped.criado_em)).ts;
    if (criado >= travar) travar = `${ped.coleta_prevista}T00:00`;
    return travar;
  }
  function podeAlterar(ped, cfg, feriados) {
    if (!["Solicitado", "Confirmado"].includes(ped.status)) return false;
    return agoraSP().ts < limiteAlteracao(ped, cfg, feriados);
  }

  window.Regras = { agoraSP, addDias, diaSemana, ehUtil, maisUteis, primeiraColeta, datasDisponiveis, limiteAlteracao, podeAlterar,
    STATUS: ["Solicitado", "Confirmado", "Coletado", "Em rota de devolução", "Devolvido"] };
})();
