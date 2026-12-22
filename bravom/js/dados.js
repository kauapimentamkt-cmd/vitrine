// Dados da loja. Preço em centavos (R$ 79,90 = 7990). Com null, aparece "Preço a definir".
(function () {
  const p = (id, nome, categoria_id, foto, tamanhos, descricao) => ({
    id, nome, categoria_id, preco_centavos: null, imagens: ['assets/fotos/' + foto + '.jpg'], tamanhos, descricao
  });
  const camisa = ['P', 'M', 'G', 'GG'], calca = ['38', '40', '42', '44', '46'];
  window.VITRINE_LOJA = {
    loja: {
      slug: 'bravom', nome: 'Bravom', whatsapp: '24992990770', instagram: 'usebravom',
      endereco: 'Beco da Arte, R. Quaresma Júnior, 160, Centro', cidade: 'Angra dos Reis, RJ',
      horario: 'Segunda a sexta, 9h às 19h. Sábado, 9h30 às 14h',
      faixa_topo: 'Prévia: preços e tamanhos ainda são exemplo',
      hero_etiqueta: '', hero_titulo: 'Escolhe aqui e chama no WhatsApp', hero_imagem: 'assets/img/capa.jpg', hero_imagem_celular: 'assets/img/capa-celular.jpg',
      descricao: 'Vista sua melhor versão.'
    },
    categorias: [
      { id: 'camisetas', nome: 'Camisetas', imagem: 'assets/fotos/vermelha.jpg' }, { id: 'shorts', nome: 'Shorts', imagem: 'assets/fotos/preto.jpg' }, { id: 'calcas', nome: 'Calças' }
    ],
    produtos: [
      p('preta', 'Camiseta preta lisa', 'camisetas', 'preta', camisa, 'Preta, gola redonda, sem estampa.'),
      p('vinho', 'Short vinho', 'shorts', 'vinho', camisa, 'Vinho liso, acima do joelho.'),
      p('vermelha', 'Camiseta vermelha lisa', 'camisetas', 'vermelha', camisa, 'Vermelha, gola redonda, sem estampa.'),
      p('jeans', 'Calça jeans cinza', 'calcas', 'jeans', calca, 'Jeans cinza com lavagem clara na frente.'),
      p('frase', 'Camiseta preta com frase', 'camisetas', 'frase', camisa, 'Preta, com uma linha de texto branca no peito.'),
      p('preto', 'Short preto', 'shorts', 'preto', camisa, 'Preto liso, acima do joelho.')
    ]
  };
})();
