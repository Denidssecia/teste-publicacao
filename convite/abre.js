/* O código do convite fica depois do #, que nunca é enviado ao servidor nem aparece em registros. */
const codigo = location.hash.slice(1);
location.replace('/proximo-passo/' + (codigo ? '#convite/' + codigo : ''));
