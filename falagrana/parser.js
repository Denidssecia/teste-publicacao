/* FalaGrana — interpretador de frases em português (voz ou texto) */
(function (root) {
  'use strict';

  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  // ---------- números por extenso ----------
  const UNI = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
  const DEZ = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
  const CEM = { cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900 };
  const isNumWord = (w) => w in UNI || w in DEZ || w in CEM || w === 'mil' || w === 'milhao' || w === 'milhoes';

  function wordsToNumber(words) {
    let total = 0, cur = 0;
    for (const w of words) {
      if (w === 'e') continue;
      if (w in UNI) cur += UNI[w];
      else if (w in DEZ) cur += DEZ[w];
      else if (w in CEM) cur += CEM[w];
      else if (w === 'mil') { total += (cur || 1) * 1000; cur = 0; }
      else if (w === 'milhao' || w === 'milhoes') { total += (cur || 1) * 1e6; cur = 0; }
    }
    return total + cur;
  }

  // Lê uma sequência de palavras de número. "quinze e quarenta" são dois números (15 e 40), não 55.
  function lerNumeros(words) {
    const nums = [];
    let run = [], limite = Infinity;
    const fecha = () => { if (run.length) nums.push(wordsToNumber(run)); run = []; limite = Infinity; };
    for (const w of words) {
      if (w === 'e') continue;
      if (w === 'mil' || w === 'milhao' || w === 'milhoes') {
        if (limite === -1) fecha();
        run.push(w); limite = 1000; continue;
      }
      const v = w in UNI ? UNI[w] : w in DEZ ? DEZ[w] : CEM[w];
      if (v >= limite) fecha();
      run.push(w);
      limite = w in CEM ? 100 : w in DEZ ? 10 : 1;
      if (w in UNI) limite = 0;
    }
    fecha();
    return nums;
  }

  // Troca números por extenso por dígitos ("oitenta e cinco" -> "85"), sem mexer no resto da frase
  function extensoParaDigitos(t) {
    const out = [];
    let run = [];
    const flush = () => {
      if (!run.length) return;
      let sobra = 0;
      while (run.length && run[run.length - 1] === 'e') { run.pop(); sobra++; }
      if (run[0] === 'mil' && out.length && /^\d{1,3}(?:[.,]\d+)?$/.test(out[out.length - 1])) { // "3 mil e quinhentos"
        const x = parseFloat(out.pop().replace(',', '.')) * 1000, resto = lerNumeros(run.slice(1));
        out.push([Math.round(x) + (resto.shift() || 0)].concat(resto).join(' e '));
      } else if (run.length) out.push(lerNumeros(run).join(' e '));
      if (sobra) out.push('e');
      run = [];
    };
    for (const tk of t.split(/\s+/).filter(Boolean)) {
      const w = norm(tk);
      if (isNumWord(w) || (w === 'e' && run.length)) run.push(w);
      else { flush(); out.push(tk); }
    }
    flush();
    return juntarMil(out.join(' '));
  }
  // "92 mil 799" e "92 mil e 799" são um número só
  const juntarMil = (t) => t.replace(/(^|[^\d.,])(\d{1,4}000) (e )?(\d{1,3})(?![\d.,]*\d)(?!\s*(?:mil|centavo|x|vezes|parcela|prestac))(\s*(?:reais|real)\b|\s*$)?/gi,
    (m, a, x, e, y, fim) => (e || fim !== undefined || y.length === 3 ? a + (+x + +y) + (fim || '') : m));
  // "897 reais e 12 centavos", "897 e 12", "897 vírgula 12" viram "897,12": centavo nunca é outro valor
  function juntarCentavos(t) {
    const N = '(\\d{1,3}(?:\\.\\d{3})+|\\d+)', c = (m, x, y) => x + ',' + y.padStart(2, '0') + ' reais';
    return t.replace(new RegExp(N + '\\s+v[ií]rgula\\s+(\\d{1,2})(?!\\d)(?:\\s*(?:reais|real)\\b)?', 'gi'), (m, x, y) => x + ',' + (y.length === 1 ? y + '0' : y) + ' reais')
      .replace(new RegExp(N + '(?:\\s*(?:reais|real))?\\s*(?:e|com)\\s*(\\d{1,2})\\s*centavos?', 'gi'), c)
      .replace(new RegExp(N + '\\s*(?:reais|real)\\s+e\\s+(\\d{2})\\b(?!\\s*(?:reais|real|mil|x\\b|vezes|parcela|de\\b|em\\b|no\\b|na\\b)|[.,/]\\d)', 'gi'), c);
  }
  // "dia 23 de 12 de 26" vira "23/12/26", para o mês e o ano não serem lidos como valor
  const juntarData = (t) => t.replace(/\bdia (\d{1,2}) d[eo] (0?[1-9]|1[0-2])(?: d[eo] (\d{4}|\d{2}))?(?![\d.,]*\d)(?!\s*(?:reais|real|mil|centavo))/gi, (m, d, x, y) => d + '/' + x + (y ? '/' + y : ''));

  // Converte "1.250,90" | "80,5" | "80.50" | "80" em número
  function numBR(s) {
    s = s.trim();
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return parseFloat(s.replace(/\./g, '').replace(',', '.'));
    if (/^\d+,\d+$/.test(s)) return parseFloat(s.replace(',', '.'));
    if (/^\d+\.\d{1,2}$/.test(s)) return parseFloat(s);
    if (/^\d+(\.\d{3})+$/.test(s)) return parseFloat(s.replace(/\./g, ''));
    return parseFloat(s.replace(/\./g, '').replace(',', '.'));
  }

  function extrairValor(t) {
    // t já normalizado e com dígitos
    let s = juntarCentavos(juntarData(t)).replace(/\b(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro) de \d{4}\b/g, '$1').replace(/\bdia \d{1,2}\b/g, ' ').replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ');
    s = s.replace(/r\s?\$\s*/g, 'r$');
    // "15 e 40" e "132 e 50" são reais e centavos
    s = s.replace(/(^|[^\d.,])(\d{1,4}) e (\d{2})(?= *(?:reais|real|$|[^\d.,\s]| [^\d]))(?! *(?:centavo|x\b|vezes|parcela|mil\b))/g, '$1$2,$3');
    s = s.replace(/(\d{1,4})\s*(?:reais|real)\s+e\s+(\d{2})\b(?!\s*(?:centavo|reais|x\b|vezes|parcela))/, '$1,$2 reais');
    const NUM = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
    const re = new RegExp('(r\\$)?' + NUM + '(\\s*mil)?(\\s*(?:reais|real|conto|contos|pila|pilas))?(?:\\s*(?:e|com)\\s*(\\d{1,2})\\s*(?:centavos?))?', 'g');
    let m, best = null;
    while ((m = re.exec(s))) {
      let v = numBR(m[2]);
      if (m[3]) v *= 1000;
      if (m[5]) v += parseInt(m[5], 10) / 100;
      const score = (m[1] ? 3 : 0) + (m[4] ? 3 : 0) + (m[3] ? 1 : 0) + (m[5] ? 1 : 0);
      if (!best || score > best.score || (score === best.score && v > best.v)) best = { v, score };
    }
    if (!best) {
      const c = s.match(/(\d{1,2})\s*centavos?/);
      if (c) return parseInt(c[1], 10) / 100;
      return null;
    }
    return Math.round(best.v * 100) / 100;
  }

  const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  const RE_FUTURO = /\b(vou|vai|vamos|amanha|vence|vencer|vencimento|a pagar|tenho que pagar|preciso pagar|pagar|agendad[oa]|agendei|proxim[ao]|que vem|futur[ao])\b/;
  const RE_PASSADO = /\b(paguei|pagamos|gastei|comprei|recebi|quitei|vendi|vendemos|passei|abasteci|almocei|vencid[ao]|atrasad[ao])\b/;
  const RE_REPETE = /\b(?:todo|cada) (?:o )?mes\b|\btodos os meses\b|\bmensal(?:mente)?\b|\bpor mes\b|\btodo dia \d{1,2}\b/;
  // conta que ainda vai acontecer, mesmo sem "vou pagar": "dívida de 900 para o dia 5", "a receber dia 7"
  const RE_CONTA = /\b(divida|devo|receber|previst[oa]|descont\w+|todo mes|mensal|(?:para|pra|pro|ate) (?:o )?dia)\b/;
  const ehFuturo = (t) => RE_FUTURO.test(t) || RE_REPETE.test(t) || (RE_CONTA.test(t) && !RE_PASSADO.test(t));
  const diaValido = (y, m, dia) => new Date(y, m, Math.min(dia, new Date(y, m + 1, 0).getDate()));

  function extrairData(t, hoje) {
    t = juntarData(t);
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    const futuro = ehFuturo(t), passado = RE_PASSADO.test(t);
    // sem dizer se já foi, vale a data mais perto de hoje: em 30/12, "5 de janeiro" é o que vem
    const perto = (mes, dia) => [-1, 0, 1].map((n) => diaValido(d.getFullYear() + n, mes, dia)).sort((a, b) => Math.abs(a - d) - Math.abs(b - d))[0];
    if (/\banteontem\b/.test(t)) { d.setDate(d.getDate() - 2); return iso(d); }
    if (/\bontem\b/.test(t)) { d.setDate(d.getDate() - 1); return iso(d); }
    if (/\bdepois de amanha\b/.test(t)) { d.setDate(d.getDate() + 2); return iso(d); }
    if (/\bamanha\b/.test(t)) { d.setDate(d.getDate() + 1); return iso(d); }
    let m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) {
      let y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : d.getFullYear();
      let r = diaValido(y, +m[2] - 1, +m[1]);
      if (!m[3] && futuro && r < d) r = diaValido(y + 1, +m[2] - 1, +m[1]);
      if (!m[3] && !futuro) r = passado ? (r > d ? diaValido(y - 1, +m[2] - 1, +m[1]) : r) : perto(+m[2] - 1, +m[1]);
      return iso(r);
    }
    m = t.match(/\bdia (\d{1,2})(?: de (\w+))?(?: de (20\d\d)\b)?/);
    if (m && +m[1] >= 1 && +m[1] <= 31) {
      const dia = +m[1];
      let mes = d.getMonth(), ano = d.getFullYear();
      if (m[2] && MESES.indexOf(m[2]) >= 0) {
        mes = MESES.indexOf(m[2]);
        const r = diaValido(ano, mes, dia);
        if (m[3]) ano = +m[3]; // ano dito vale sempre
        else if (futuro && r < d) ano++;
        else if (!futuro) ano = passado ? (r > d ? ano - 1 : ano) : perto(mes, dia).getFullYear();
      } else if (/\b(mes que vem|proximo mes)\b/.test(t)) mes++;
      else if (futuro && dia < d.getDate()) mes++;
      else if (!futuro && dia > d.getDate()) mes--;
      const base = new Date(ano, mes, 1);
      return iso(diaValido(base.getFullYear(), base.getMonth(), dia));
    }
    const sem = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
    m = t.match(/\b(domingo|segunda|terca|quarta|quinta|sexta|sabado)\b(?!\s*(?:mao|via|parcela|vez|prestacao))/);
    if (m) {
      const alvo = sem.indexOf(m[1]);
      if (futuro) d.setDate(d.getDate() + (((alvo - d.getDay() + 7) % 7) || 7));
      else {
        let diff = (d.getDay() - alvo + 7) % 7;
        if (diff === 0 && /\b(passad[ao]|ultim[ao])\b/.test(t)) diff = 7;
        d.setDate(d.getDate() - diff);
      }
      return iso(d);
    }
    return iso(d);
  }

  // ---------- parcelas ----------
  // "10 vezes de 320" -> cada parcela é 320 · "1200 em 6x" -> o total é 1200
  const VEZES = '(?:x|vezes|parcelas|prestacoes)';
  function extrairParcelas(t) {
    const V = '(?:r\\s?\\$\\s*)?(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
    let m = t.match(new RegExp('\\b(\\d{1,2})\\s*' + VEZES + '\\s*(?:sem juros\\s*)?(?:iguais\\s*)?(?:de|por)\\s*' + V + '(?:\\s*(?:reais)?\\s*e\\s*(\\d{2})\\b(?!\\s*' + VEZES + '))?'));
    if (m && +m[1] >= 2 && +m[1] <= 72) {
      const v = Math.round((numBR(m[2]) + (m[3] && !/[.,]\d{1,2}$/.test(m[2]) ? +m[3] / 100 : 0)) * 100) / 100;
      const resto = t.replace(m[0], ' ');
      // total falado junto ("3200 em 10 vezes de 320"): só confere
      const total = /\d/.test(resto) ? extrairValor(resto) : null;
      return { n: +m[1], parcela: v, total: Math.round(v * +m[1] * 100) / 100, texto: m[0], duvida: !!(total && total > v && Math.abs(total - v * +m[1]) > Math.max(1, total * 0.02)) };
    }
    m = t.match(new RegExp('\\b(?:em|parcelad[oa] em|dividid[oa] em|parcelei em|dividi em)\\s*(\\d{1,2})\\s*' + VEZES + '\\b')) || (/\b(parcel|dividi)/.test(t) && t.match(new RegExp('\\b(\\d{1,2})\\s*' + VEZES + '\\b')));
    if (m && +m[1] >= 2 && +m[1] <= 72) {
      const total = extrairValor(t.replace(m[0], ' '));
      return total ? { n: +m[1], parcela: null, total, texto: m[0] } : { n: +m[1], parcela: null, total: null, texto: m[0] };
    }
    return null;
  }

  // ---------- cartões cadastrados ----------
  // troca "no cartão do Inter" por uma marca (cartrefa, cartrefb…), para o nome não atrapalhar valor nem descrição
  const GENERICO = new Set(['cartao', 'credito', 'banco', 'visa', 'master', 'mastercard', 'elo', 'black', 'gold', 'platinum', 'do', 'da', 'de', 'meu']);
  const MARCA = /\bcartref([a-z])\b/;
  function marcarCartoes(frase, cartoes) {
    const termos = [], ditos = [];
    (cartoes || []).forEach((c, i) => {
      const n = norm(c.nome).replace(/\s+/g, ' ').trim();
      if (n) termos.push({ i, k: n });
      n.split(' ').forEach((w) => { if (w.length > 1 && w !== n && !GENERICO.has(w) && !/^\d+$/.test(w) && cartoes.filter((x) => norm(x.nome).split(/\s+/).includes(w)).length === 1) termos.push({ i, k: w }); });
    });
    termos.sort((a, b) => b.k.length - a.k.length);
    let f = frase.normalize('NFC');
    termos.forEach(({ i, k }) => {
      const re = new RegExp('(?:\\b(?:n[oa]|d[oa]|com o|com|pel[oa]|em|de)\\s+)?(?:\\b(?:cartao\\s+(?:de\\s+credito\\s+)?(?:d[oa]\\s+)?|credito\\s+(?:d[oa]\\s+)?))?(?:^|\\b)' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w])');
      const m = re.exec(norm(f));
      if (!m || i > 25) return;
      ditos.push({ marca: 'cartref' + String.fromCharCode(97 + i), original: f.slice(m.index, m.index + m[0].length) });
      f = f.slice(0, m.index) + ' cartref' + String.fromCharCode(97 + i) + ' ' + f.slice(m.index + m[0].length);
    });
    return { frase: f.replace(/\s+/g, ' ').trim(), ditos };
  }
  // "quanto está a fatura do Inter?", "qual o limite?", "quando vence?"
  function detectarCartao(t) {
    if (!/\b(fatura|limite)\b/.test(t) || !/\b(quanto|qual|quando|como|que dia|ver|mostra|mostre)\b/.test(t) || /\b(paguei|pagar|quitei)\s+(?:a|minha)?\s*fatura\b.*\d/.test(t)) return null;
    return /\blimite\b/.test(t) ? 'limite' : 'fatura';
  }

  // dinheiro que só muda de lugar: pagar fatura, sacar, guardar na poupança
  function ehTransferencia(t) {
    if (/\bfatura\b/.test(t)) return true;
    if (/\b(saquei|saque|sacar)\b/.test(t)) return true;
    if (/\b(guardei|guardar)\b/.test(t)) return true;
    return /\b(transferi|transferencia|transferir|mandei|passei|coloquei|depositei|apliquei)\b/.test(t) && /\b(poupanca|minha conta|outra conta|conta poupanca|reserva|cofrinho|caixinha)\b/.test(t);
  }

  const PAGAMENTOS = [
    { id: 'pix', nome: 'Pix', re: /\bpix\b/ },
    { id: 'credito', nome: 'Crédito', re: /\b(credito|cartao de credito|no credito|parcelad[oa])\b/ },
    { id: 'debito', nome: 'Débito', re: /\b(debito|cartao de debito)\b/ },
    { id: 'dinheiro', nome: 'Dinheiro', re: /\b(dinheiro|especie|em maos|cash|vivo)\b/ },
    { id: 'boleto', nome: 'Boleto', re: /\bboleto\b/ },
    { id: 'transferencia', nome: 'Transferência', re: /\b(transferencia|ted|doc)\b/ },
    { id: 'credito', nome: 'Crédito', re: /\bcartao\b/ },
  ];

  function extrairPagamento(t) {
    for (const p of PAGAMENTOS) if (p.re.test(t)) return p.id;
    return null;
  }

  const RE_RECEITA = /\b(recebi|receb[ei]mos|receber|ganhei|entrou|entrada|recebimento|salario|comissao|vendi|faturei|caiu|me pagou|me pagaram|deposit(aram|ou))\b/;

  function acharCategoria(t, categorias, tipo) {
    let best = null;
    for (const c of categorias) {
      if (tipo && c.tipo !== tipo) continue;
      const termos = [c.nome].concat(c.palavras || []);
      for (const termo of termos) {
        const k = norm(termo).trim();
        if (!k) continue;
        const re = new RegExp('\\b' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');
        let m = re.exec(t);
        if (m && /^\d+$/.test(k) && !/\b(de|do|da|no|na|com|pelo|pela|app|corrida)\s$/.test(t.slice(0, m.index))) m = null; // "99" só é o aplicativo depois de "de", "no"…
        if (m && (!best || m.index < best.idx || (m.index === best.idx && k.length > best.len))) best = { c, idx: m.index, len: k.length };
      }
    }
    return best ? best.c : null;
  }

  const DROP = new Set(['r$', 'rs', 'reais', 'real', 'conto', 'contos', 'pila', 'pilas', 'centavo', 'centavos', 'hoje', 'ontem', 'anteontem', 'pix', 'debito', 'credito', 'cartao', 'dinheiro', 'especie', 'boleto', 'transferencia', 'eu', 'gastei', 'paguei', 'comprei', 'recebi', 'ganhei', 'anota', 'anote', 'lanca', 'lancar', 'coloca', 'bota', 'passei', 'esse', 'mes', 'semana', 'passada', 'parcelado', 'parcelada', 'parcelei', 'dividi', 'vista', 'amanha', 'vou', 'pagar', 'tenho', 'que', 'preciso', 'mais', 'depois', 'vence', 'vencer', 'vencimento', 'receber', 'vencida', 'vencido', 'atrasada', 'atrasado']);
  const PREP = new Set(['de', 'do', 'da', 'dos', 'das', 'com', 'no', 'na', 'nos', 'nas', 'em', 'por', 'pra', 'para', 'e', 'o', 'a', 'um', 'uma', 'à', 'a', 'pelo', 'pela', 'dia', 'agora']);
  function limparDescricao(original) {
    let raw = (original || '').replace(/\b(?:em\s+)?\d{1,2}\s*(?:x|vezes|parcelas|presta[cç][oõ]es)(?:\s+(?:sem juros|iguais))*\b/gi, ' ').replace(/\b(?:n[ao]\s+)?(?:domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)(?:-feira| feira)?(?!\s*(?:m[aã]o|via))(?=\s|$)(?:\s+(?:passad[ao]|que vem))?/gi, ' ').replace(/R\s?\$\s*/gi, ' ').replace(/[!?;]/g, ' ');
    raw = juntarData(raw).replace(/\btod[oa]s? (?:os? )?(?:m[eê]s(?:es)?|dia \d{1,2})\b|\bcada m[eê]s\b|\bpor m[eê]s\b|\bmensal(?:mente)?\b/gi, ' ').replace(/\b(?:de|no valor de)\s+(?=\d)/gi, ' ');
    raw = raw.replace(/\b(?:para|pra|pro|at[eé]|n?o)(?:\s+o)?\s+(?=dia\s+\d|\d{1,2}\/\d)/gi, ' ');
    raw = raw.replace(/\bdia\s+\d{1,2}(\s+de\s+[a-zç]+)?/gi, ' ').replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ');
    raw = raw.replace(/\b(no|na|em|com|pelo|pela)\s+(cart[aã]o\s+de\s+)?(pix|d[eé]bito|cr[eé]dito|cart[aã]o|dinheiro|boleto|esp[eé]cie|transfer[eê]ncia)\b/gi, ' ');
    const toks = raw.split(/\s+/).filter(Boolean);
    const kept = toks.filter((w) => {
      const n = norm(w).replace(/[.,:]+$/, '');
      if (/^[\d.,]+$/.test(n)) return false;
      if (isNumWord(n)) return false;
      if (DROP.has(n)) return false;
      return true;
    });
    // remove conectores soltos nas pontas e repetidos
    const isP = (w) => PREP.has(norm(w).replace(/[.,:]+$/, ''));
    while (kept.length && isP(kept[0])) kept.shift();
    while (kept.length && isP(kept[kept.length - 1])) kept.pop();
    const res = [];
    kept.forEach((w) => { if (!(isP(w) && res.length && isP(res[res.length - 1]))) res.push(w); });
    const s = res.join(' ').replace(/[.,:\s]+$/, '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  // ---------- consultas ----------
  function detectarConsulta(t) {
    if (/\b(quanto|qual|quais|resumo|saldo|total)\b/.test(t) && /\b(gastei|gasto|gastos|recebi|ganhei|entrou|saldo|sobrou|resumo|total|despesas?|receitas?|maior)\b/.test(t) && !/\b(gastei|recebi|paguei)\s+r?\$?\s*\d/.test(t)) {
      let periodo = 'mes';
      if (/\bhoje\b/.test(t)) periodo = 'hoje';
      else if (/\bontem\b/.test(t)) periodo = 'ontem';
      else if (/\bsemana\b/.test(t)) periodo = 'semana';
      else if (/\bmes passado\b|\bultimo mes\b/.test(t)) periodo = 'mespassado';
      else if (/\bano\b/.test(t)) periodo = 'ano';
      let alvo = 'despesa';
      if (/\b(recebi|ganhei|entrou|receitas?|entradas?)\b/.test(t)) alvo = 'receita';
      if (/\b(saldo|sobrou|resumo)\b/.test(t)) alvo = 'saldo';
      if (/\bmaior\b/.test(t)) alvo = 'maior';
      return { periodo, alvo };
    }
    return null;
  }

  function detectarCorrecao(t) {
    const m = t.match(/^(?:nao,?\s*)?(?:na verdade\s*)?(?:era|muda(?:r)? (?:para|pra)|troca(?:r)? (?:para|pra)|corrige (?:para|pra))\s+(?:de\s+|com\s+|em\s+)?(.+)$/);
    if (m && m[1].split(' ').length <= 5) return m[1];
    return null;
  }

  const RE_GASTO = /\b(gastei|paguei|comprei|pagar|gasto|despesa)\b/;

  // separa "50 no mercado e 30 na farmácia" em dois lançamentos
  function separar(frase, categorias) {
    const partes = frase.split(/\s*(?:,(?!\d)|;|\s(?:e|mais|e mais|e depois|depois)\s)\s*/i).filter(Boolean);
    if (partes.length < 2) return [frase];
    const completa = (p) => {
      const n = norm(p);
      if (/^\s*\d{1,2}\s*centavos?/.test(n)) return false;
      const semParc = n.replace(/\b\d{1,2}\s*(?:x|vezes|parcelas|prestacoes)\b/g, ' ').replace(/\bdia \d{1,2}\b/g, ' ');
      return extrairValor(semParc) != null && (limparDescricao(p.replace(/cartref[a-z]/gi, ' ')) !== '' || !!acharCategoria(n, categorias));
    };
    const juntas = [];
    let temp = '';
    partes.forEach((p) => {
      temp = temp ? temp + ' e ' + p : p;
      if (completa(temp)) { juntas.push(temp); temp = ''; }
    });
    if (temp) { if (juntas.length) juntas[juntas.length - 1] += ' e ' + temp; else return [frase]; }
    return juntas.length > 1 ? juntas : [frase];
  }

  const ehDesconto = (t) => /\bdescont(?:o|os|ad[oa]s?|ar|ou|aram)\b/.test(t) && !/\b(recebi|ganhei|comprei|vendi)\b/.test(t);
  function montar(frase, categorias, hoje, geral) {
    // o nome dito é de cartão só quando a compra pode ser no crédito; senão ele volta para a descrição
    const m = MARCA.exec(norm(frase)), bruto = norm(frase).replace(MARCA, ' ');
    const pgDito = extrairPagamento(bruto);
    const ehFatura = /\bfatura\b/.test(bruto);
    const receita = !ehDesconto(bruto) && RE_RECEITA.test(bruto) && !/\b(estorno|reembolso|estornou|estornaram)\b/.test(bruto);
    let cartao = m && (ehFatura || (!receita && (!pgDito || pgDito === 'credito') && !/\b(transferi|transferencia|guardei|saquei)\b/.test(bruto))) ? geral.idCartao(m[1]) : null;
    if (!m && geral.cartao && !receita && (!pgDito || pgDito === 'credito')) cartao = geral.cartao;
    if (m) frase = frase.replace(/\s*cartref[a-z]\s*/i, cartao ? ' ' : ' ' + geral.original(m[0]) + ' ').trim();
    const t = norm(frase).replace(/\s+/g, ' ').trim();
    const parc = extrairParcelas(t);
    let tipo = RE_RECEITA.test(t) ? 'receita' : RE_GASTO.test(t) ? 'despesa' : geral.tipo;
    if (ehDesconto(t)) tipo = 'despesa'; // "vale descontado no salário" tira dinheiro, não é receita
    if (ehTransferencia(t)) tipo = 'transferencia';
    const semParc = parc ? t.replace(parc.texto, ' ') : t;
    const categoria = tipo === 'transferencia' ? { id: 'outros-t' } : acharCategoria(semParc, categorias, tipo) || categorias.find((c) => c.tipo === tipo && c.id.startsWith('outros'));
    const temData = /\b(ontem|anteontem|amanha|dia \d|domingo|segunda|terca|quarta|quinta|sexta|sabado)\b|\d\/\d/.test(t);
    let pagamento = extrairPagamento(t) || geral.pagamento;
    if (/\bfatura\b/.test(t) && /\bcartao\b/.test(t) && pagamento === 'credito') pagamento = null; // "fatura do cartão" não é a forma de pagar
    if ((parc || (cartao && !ehFatura)) && !pagamento) pagamento = 'credito';
    return {
      tipo, valor: parc ? parc.total : extrairValor(t), categoria: categoria ? categoria.id : null, pagamento,
      data: temData ? extrairData(t, hoje) : geral.data,
      descricao: limparDescricao(parc && parc.parcela ? frase.replace(/\b(?:em\s+)?\d{1,2}\s*(?:x|vezes|parcelas|presta[cç][oõ]es).*?\d+(?:[.,]\d+)*(?:\s*reais)?/i, ' ') : frase),
      cartao, fatura: ehFatura, repete: !parc && RE_REPETE.test(t),
      aberto: (ehFuturo(t) && !/\b(paguei|recebi)\b/.test(t)) || /\b(vencid[ao]|atrasad[ao]|em aberto|nao paguei)\b/.test(t),
      parcelas: parc ? parc.n : 1, valorParcela: parc ? parc.parcela : null, duvida: !!(parc && parc.duvida) || (!parc && /\d\s*(?:reais|real)\s+e\s+\d{2}\s+(?!centavo|reais|n[oa]\s+(?:pix|debito|credito|cartao|dinheiro))\D/.test(t)), // "30 reais e 50 na farmácia"
    };
  }

  function interpretar(original, categorias, hoje, cartoes) {
    hoje = hoje || new Date();
    cartoes = cartoes || [];
    const mc = marcarCartoes(String(original || ''), cartoes);
    const idCartao = (letra) => (cartoes[letra.charCodeAt(0) - 97] || {}).id || null;
    const original0 = (marca) => (mc.ditos.find((d) => d.marca === marca) || {}).original || '';
    // mesma frase, com números em dígitos e acentos preservados
    let frase = mc.frase.replace(/[!?]/g, ' ').replace(/\s+/g, ' ').trim();
    frase = extensoParaDigitos(frase)
      .replace(/(\d+(?:[.,]\d+)?)\s*mil\b(?:\s*e\s*(\d{1,3})\b(?!\s*(?:x\b|vezes|parcelas|centavos)))?/gi, (m, x, y) => String(Math.round(parseFloat(x.replace(',', '.')) * 1000) + (y ? +y : 0)));
    if (/\bmil e \d{3}\b/i.test(original)) frase = frase.replace(/\b(\d{1,3})000 e (\d{3})\b/, (m, x, y) => String(+x * 1000 + +y));
    const t = norm(frase).replace(/;/g, ' ').replace(/,(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
    const mk = MARCA.exec(t);
    const pergunta = detectarCartao(t);
    if (pergunta) return { tipo: 'cartao', pergunta, cartao: mk ? idCartao(mk[1]) : null };
    const consulta = detectarConsulta(t);
    if (consulta) {
      consulta.categoria = acharCategoria(t, categorias, consulta.alvo === 'receita' ? 'receita' : 'despesa');
      consulta.pagamento = extrairPagamento(t); consulta.texto = t;
      consulta.cartao = mk ? idCartao(mk[1]) : null;
      return { tipo: 'consulta', consulta };
    }
    const corr = detectarCorrecao(t);
    if (corr) {
      const cat = acharCategoria(corr, categorias);
      const pg = extrairPagamento(corr);
      const v = extrairValor(corr);
      const ct = mk ? idCartao(mk[1]) : null;
      if (cat || pg || ct || v != null) return { tipo: 'correcao', categoria: cat, pagamento: ct ? 'credito' : pg, valor: v, cartao: ct };
    }
    const geral = { tipo: RE_RECEITA.test(t) && !RE_GASTO.test(t) ? 'receita' : 'despesa', pagamento: null, data: extrairData(t, hoje), idCartao, original: original0, cartao: null };
    const partes = separar(frase, categorias);
    if (partes.length > 1) {
      const pgs = [...new Set(partes.map((p) => extrairPagamento(norm(p))).filter(Boolean))];
      if (pgs.length === 1) geral.pagamento = pgs[0];
      // "50 no mercado e 30 na farmácia no Inter": o cartão dito no fim vale para tudo
      if (mc.ditos.length === 1 && MARCA.test(norm(partes[partes.length - 1]))) geral.cartao = idCartao(MARCA.exec(norm(partes[partes.length - 1]))[1]);
      return { tipo: 'varios', lancamentos: partes.map((p) => montar(p, categorias, hoje, geral)) };
    }
    return { tipo: 'lancamento', lancamento: montar(frase, categorias, hoje, geral) };
  }

  // divide o total em parcelas mensais; os centavos que sobram vão na primeira
  function dividirParcelas(total, n, dataIso, valorParcela) {
    const cent = Math.round(total * 100), base = valorParcela ? Math.round(valorParcela * 100) : Math.floor(cent / n);
    const [y, m, d] = dataIso.split('-').map(Number);
    return Array.from({ length: n }, (_, i) => {
      const b = new Date(y, m - 1 + i, 1);
      return { n: i + 1, valor: (i === 0 && !valorParcela ? cent - base * (n - 1) : base) / 100, data: iso(diaValido(b.getFullYear(), b.getMonth(), d)) };
    });
  }

  const api = { interpretar, acharCategoria, dividirParcelas, extrairValor, extensoParaDigitos, juntarCentavos, juntarData, norm, extrairData, iso, PAGAMENTOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FGParser = api;
})(this);
