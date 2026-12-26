// Lê o QR Code fora da tela principal.
importScripts('jsQR.js');
onmessage = e => { const { n, d, w, h } = e.data; let r = ''; try { r = jsQR(new Uint8ClampedArray(d), w, h, { inversionAttempts: 'dontInvert' })?.data || ''; } catch { } postMessage({ n, r }); };
