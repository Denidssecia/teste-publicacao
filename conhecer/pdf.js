/* Gerador de PDF mínimo (texto, A4, Helvetica) — sem bibliotecas, funciona offline. */
(function (g) {
  'use strict';
  var W = 595.28, H = 841.89, M = 50;
  var MAP = { '“': 0x93, '”': 0x94, '‘': 0x91, '’': 0x92, '–': 0x96, '—': 0x97, '•': 0x95, '…': 0x85 };

  function enc(s) {
    var o = '';
    for (var ch of String(s)) {
      var c = ch.codePointAt(0);
      if (MAP[ch]) c = MAP[ch];
      else if (c > 255) continue;            // emojis e símbolos fora do Latin-1 são ignorados
      if (c === 10 || c === 13 || c === 9) c = 32;
      if (c < 32 || (c >= 127 && c < 160 && !MAP[ch])) continue;
      if (c === 40 || c === 41 || c === 92) o += '\\' + String.fromCharCode(c);
      else if (c > 126) o += '\\' + c.toString(8).padStart(3, '0');
      else o += String.fromCharCode(c);
    }
    return o;
  }

  function cw(ch) {
    if ("ilI.,;:!|'` ".indexOf(ch) >= 0) return 0.28;
    if ('fjtr()[]-/'.indexOf(ch) >= 0) return 0.34;
    if ('mwMW@'.indexOf(ch) >= 0) return 0.85;
    if (ch >= 'A' && ch <= 'Z') return 0.68;
    return 0.53;
  }
  function tw(s, size, bold) {
    var w = 0;
    for (var ch of s) w += cw(ch);
    return w * size * (bold ? 1.06 : 1);
  }
  function wrap(s, size, bold, maxW) {
    var out = [];
    String(s).split(/\n/).forEach(function (para) {
      var line = '';
      para.split(' ').forEach(function (word) {
        var t = line ? line + ' ' + word : word;
        if (tw(t, size, bold) <= maxW) { line = t; return; }
        if (line) out.push(line);
        var w = word;
        while (tw(w, size, bold) > maxW) {
          var k = w.length;
          while (k > 1 && tw(w.slice(0, k), size, bold) > maxW) k--;
          out.push(w.slice(0, k)); w = w.slice(k);
        }
        line = w;
      });
      out.push(line);
    });
    return out;
  }
  function f2(n) { return (Math.round(n * 100) / 100).toString(); }

  /* doc = { titulo, subtitulo, secoes:[{h, rows:[[label, valor]]}], rodape } */
  function buildPDF(doc) {
    var pages = [[]], y = H - M;
    function ops() { return pages[pages.length - 1]; }
    function newPage() { pages.push([]); y = H - M; }
    function need(h) { if (y - h < M + 14) newPage(); }
    function text(s, x, yy, size, bold, rgb) {
      ops().push((rgb || '0.1 0.1 0.1') + ' rg BT /' + (bold ? 'F2' : 'F1') + ' ' + size + ' Tf ' + f2(x) + ' ' + f2(yy) + ' Td (' + enc(s) + ') Tj ET');
    }

    // Faixa de título
    ops().push('0.106 0.165 0.286 rg 0 ' + f2(H - 84) + ' ' + f2(W) + ' 84 re f');
    text(doc.titulo, M, H - 40, 19, true, '1 1 1');
    text(doc.subtitulo, M, H - 62, 10.5, false, '0.87 0.76 0.45');
    y = H - 84 - 26;

    doc.secoes.forEach(function (sec) {
      need(48);
      text(sec.h.toUpperCase(), M, y, 11.5, true, '0.106 0.165 0.286');
      ops().push('0.78 0.64 0.29 RG 1 w ' + M + ' ' + f2(y - 5) + ' m ' + f2(W - M) + ' ' + f2(y - 5) + ' l S');
      y -= 22;
      sec.rows.forEach(function (r) {
        var lw = 150, vx = M + lw + 8, vw = W - M - vx;
        var L = wrap(r[0], 9.5, true, lw), V = wrap(r[1] || '—', 10, false, vw);
        var n = Math.max(L.length, V.length);
        var i = 0;
        while (i < n) {
          need(14);
          if (L[i] !== undefined) text(L[i], M, y, 9.5, true, '0.35 0.35 0.35');
          if (V[i] !== undefined) text(V[i], vx, y, 10, false);
          y -= 13.5; i++;
        }
        y -= 3;
      });
      y -= 10;
    });

    if (doc.nota) {
      need(30);
      wrap(doc.nota, 8.5, false, W - 2 * M).forEach(function (l) { text(l, M, y, 8.5, false, '0.4 0.4 0.4'); y -= 11; });
    }

    // Rodapé com numeração
    var total = pages.length;
    pages.forEach(function (p, i) {
      var t = doc.rodape + '  ·  Página ' + (i + 1) + ' de ' + total;
      p.push('0.5 0.5 0.5 rg BT /F1 8 Tf ' + f2((W - tw(t, 8, false)) / 2) + ' 26 Td (' + enc(t) + ') Tj ET');
    });

    // Monta os objetos do PDF
    var objs = [];
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    var kids = [];
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    pages.forEach(function (p, i) {
      var pid = 5 + i * 2, cid = pid + 1, stream = p.join('\n');
      kids.push(pid + ' 0 R');
      objs[pid] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f2(W) + ' ' + f2(H) + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + cid + ' 0 R >>';
      objs[cid] = '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream';
    });
    objs[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pages.length + ' >>';

    var out = '%PDF-1.4\n', offs = [];
    for (var n = 1; n < objs.length; n++) {
      offs[n] = out.length;
      out += n + ' 0 obj\n' + objs[n] + '\nendobj\n';
    }
    var xref = out.length;
    out += 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n';
    for (n = 1; n < objs.length; n++) out += ('0000000000' + offs[n]).slice(-10) + ' 00000 n \n';
    out += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';

    var bytes = new Uint8Array(out.length);
    for (var i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  }

  g.buildPDF = buildPDF;
  if (typeof module !== 'undefined') module.exports = { buildPDF: buildPDF };
})(typeof window !== 'undefined' ? window : globalThis);
