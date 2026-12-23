/* FalaGrana — categorias padrão */
(function (root) {
  const CATEGORIAS_PADRAO = [
    { id: 'combustivel', nome: 'Combustível', emoji: '⛽', cor: '#F59E0B', tipo: 'despesa', palavras: ['diesel', 'gasolina', 'etanol', 'álcool', 'combustível', 'posto', 'abasteci', 'abastecer', 'abastecimento', 'gnv', 'arla'] },
    { id: 'alimentacao', nome: 'Alimentação', emoji: '🍽️', cor: '#EF4444', tipo: 'despesa', palavras: ['almoço', 'almocei', 'janta', 'jantar', 'lanche', 'café', 'restaurante', 'comida', 'padaria', 'pizza', 'hambúrguer', 'marmita', 'quentinha', 'ifood', 'refeição', 'salgado', 'açaí', 'sorvete', 'churrasco'] },
    { id: 'mercado', nome: 'Mercado', emoji: '🛒', cor: '#10B981', tipo: 'despesa', palavras: ['mercado', 'supermercado', 'feira', 'açougue', 'hortifruti', 'atacadão', 'assaí', 'compras do mês'] },
    { id: 'veiculo', nome: 'Veículo', emoji: '🔧', cor: '#6366F1', tipo: 'despesa', palavras: ['oficina', 'mecânico', 'pneu', 'pneus', 'óleo', 'revisão', 'peça', 'peças', 'lavagem', 'lava jato', 'borracharia', 'ipva', 'licenciamento', 'seguro do carro', 'multa', 'carro', 'caminhão', 'moto', 'bateria'] },
    { id: 'transporte', nome: 'Transporte', emoji: '🚗', cor: '#0EA5E9', tipo: 'despesa', palavras: ['pedágio', 'uber', '99', 'ônibus', 'metrô', 'trem', 'estacionamento', 'passagem', 'táxi', 'barca', 'van'] },
    { id: 'casa', nome: 'Casa e contas', emoji: '🏠', cor: '#8B5CF6', tipo: 'despesa', palavras: ['aluguel', 'luz', 'energia', 'light', 'água', 'gás', 'condomínio', 'internet', 'telefone', 'celular', 'conta de', 'iptu', 'netflix', 'streaming', 'tv', 'faxina'] },
    { id: 'saude', nome: 'Saúde', emoji: '💊', cor: '#EC4899', tipo: 'despesa', palavras: ['farmácia', 'remédio', 'médico', 'consulta', 'exame', 'plano de saúde', 'dentista', 'hospital', 'academia'] },
    { id: 'dizimo', nome: 'Dízimo e ofertas', emoji: '🙏', cor: '#14B8A6', tipo: 'despesa', palavras: ['dízimo', 'oferta', 'doação', 'igreja', 'missões', 'contribuição'] },
    { id: 'compras', nome: 'Compras', emoji: '🛍️', cor: '#F97316', tipo: 'despesa', palavras: ['roupa', 'roupas', 'sapato', 'tênis', 'loja', 'presente', 'shopping', 'eletrônico', 'mercado livre', 'shopee', 'amazon'] },
    { id: 'lazer', nome: 'Lazer', emoji: '🎉', cor: '#A855F7', tipo: 'despesa', palavras: ['cinema', 'passeio', 'viagem', 'praia', 'show', 'jogo', 'bar', 'festa', 'hotel'] },
    { id: 'educacao', nome: 'Educação', emoji: '📚', cor: '#3B82F6', tipo: 'despesa', palavras: ['escola', 'curso', 'faculdade', 'livro', 'material escolar', 'mensalidade'] },
    { id: 'outros-d', nome: 'Outros', emoji: '📦', cor: '#94A3B8', tipo: 'despesa', palavras: [] },
    { id: 'salario', nome: 'Salário', emoji: '💼', cor: '#059669', tipo: 'receita', palavras: ['salário', 'pagamento do mês', 'adiantamento', 'vale'] },
    { id: 'comissao', nome: 'Comissão', emoji: '🏆', cor: '#16A34A', tipo: 'receita', palavras: ['comissão', 'comissões', 'premiação', 'bônus', 'meta'] },
    { id: 'vendas', nome: 'Vendas', emoji: '🤝', cor: '#22C55E', tipo: 'receita', palavras: ['vendi', 'venda', 'vendas', 'cliente pagou', 'faturei'] },
    { id: 'extra', nome: 'Renda extra', emoji: '✨', cor: '#84CC16', tipo: 'receita', palavras: ['extra', 'bico', 'freela', 'serviço', 'palestra', 'treinamento', 'workshop'] },
    { id: 'outros-r', nome: 'Outras receitas', emoji: '💰', cor: '#65A30D', tipo: 'receita', palavras: [] },
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = CATEGORIAS_PADRAO;
  else root.CATEGORIAS_PADRAO = CATEGORIAS_PADRAO;
})(this);
