/* ============================================================
   CONFIGURAÇÃO
   ============================================================ */
window.IGREJA = "Igreja Prosseguir";

/* Nota mínima (em %) no quiz de cada lição para liberar a próxima. */
window.NOTA_MINIMA = 70;

/* Áudios: coloque os arquivos .mp3 na pasta "audio" do site,
   com os nomes do roteiro (ex.: audio/L1-B1.mp3).
   O botão "Ouvir" só aparece quando o arquivo existe. */
window.PASTA_AUDIO = "audio/";

/* Login e nuvem (Supabase · projeto tesouraria-prosseguir).
   A chave abaixo é pública (publishable): a segurança fica nas regras do banco. */
window.SUPABASE = {
  url: "https://axhkmgomqbbigzmfpzqs.supabase.co",
  chave: "sb_publishable_QxD-vu5ywWwkdpQWe63Fhw_U6dBMO2x"
};

/* Botão "Entrar com Google": deixe false até o Google ser ligado no painel do Supabase. */
window.GOOGLE_ATIVO = false;

/* Carrega o login (Supabase) e o visual do login/painel antes do app. */
document.write('<link rel="stylesheet" href="login.css">');
document.write('<script src="vendor/supabase.js?v=2.49.4"><\/script>');
document.write('<script src="login.js?v=11"><\/script>');
document.write('<script src="loja.js?v=1"><\/script>');
