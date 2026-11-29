// Gera os ícones PNG do Púlpito na publicação do Netlify
var fs = require("fs"), path = require("path");
var dir = __dirname, data = JSON.parse(fs.readFileSync(path.join(dir, "icons.b64.json"), "utf8"));
Object.keys(data).forEach(function (n) { fs.writeFileSync(path.join(dir, n), Buffer.from(data[n], "base64")); console.log("ok " + n); });
