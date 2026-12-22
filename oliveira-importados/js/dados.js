// Dados da loja. Preço em centavos (R$ 79,90 = 7990). Com null, aparece "Preço a definir".
(function () {
  const p = (id, nome, categoria_id, descricao, tamanhos) => ({
    id, nome, categoria_id, preco_centavos: null, imagens: ['assets/fotos/' + id + '.jpg'], tamanhos: tamanhos || ['P', 'M', 'G', 'GG'], descricao
  });
  window.VITRINE_LOJA = {
    loja: {
      slug: 'oliveira-importados', nome: 'Oliveira Importados', whatsapp: '44999416096', instagram: 'oliveiraimportadosofc1',
      endereco: 'Rua Erondino Antonio Pinhata, 1149', cidade: 'Maringá, PR',
      horario: 'Dezembro: segunda a sexta, 10h às 20h. Sábado, 10h às 18h. Domingo, 10h às 14h',
      faixa_topo: 'Prévia: preços e tamanhos ainda são exemplo',
      hero_etiqueta: '', hero_titulo: 'Monte seu look e peça pelo WhatsApp',
      hero_imagem: 'assets/img/capa.jpg', hero_imagem_celular: 'assets/img/capa-celular.jpg',
      loja_imagem: 'assets/img/vitrine-natal.jpg',
      descricao: 'Moda masculina em Maringá.'
    },
    categorias: [
      { id: 'conjuntos', nome: 'Conjuntos', imagem: 'assets/fotos/conj-listra.jpg' },
      { id: 'polos', nome: 'Polos', imagem: 'assets/fotos/polo-azul-jeans.jpg' },
      { id: 'moletons', nome: 'Moletons', imagem: 'assets/fotos/moletom-preto.jpg' },
      { id: 'shorts', nome: 'Shorts', imagem: 'assets/fotos/shorts-bicolor.jpg' },
      { id: 'camisetas', nome: 'Camisetas', imagem: 'assets/fotos/camisetas-cores.jpg' }
    ],
    produtos: [
      p('conj-listra', 'Camiseta branca listrada + short', 'conjuntos', 'Camiseta branca com faixa no peito e short preto com recorte vermelho e branco.'),
      p('polo-azul-jeans', 'Polo azul + bermuda jeans', 'polos', 'Polo azul com zíper na gola e bermuda jeans.'),
      p('conj-aguia', 'Camiseta preta águia + short branco', 'conjuntos', 'Camiseta preta com águia branca no peito e short branco com cordão.'),
      p('moletom-preto', 'Moletom preto com capuz', 'moletons', 'Moletom preto com capuz, meio zíper e bolso canguru.'),
      p('conj-areia', 'Camiseta preta + short areia', 'conjuntos', 'Camiseta preta lisa e short areia com cordão.'),
      p('polo-branca-calca', 'Polo branca + calça escura', 'polos', 'Polo branca com friso escuro na gola e calça escura.'),
      p('camisetas-cores', 'Camiseta básica', 'camisetas', 'Camiseta lisa com logo pequena no peito. Cores da foto: verde, off-white, azul-claro, amarelo, vermelho, verde-oliva, preto e branco. Diga a cor na mensagem.'),
      p('conj-preto', 'Camiseta preta estampada + short preto', 'conjuntos', 'Camiseta preta com estampa no peito e short preto com detalhe vermelho.'),
      p('agasalho-verde', 'Agasalho verde', 'moletons', 'Conjunto de jaqueta com zíper e calça, em verde-claro.'),
      p('shorts-bicolor', 'Short com recorte', 'shorts', 'Short com cordão e recorte na cintura. Nas cores vermelho e azul-marinho. Diga a cor na mensagem.'),
      p('polo-branca-jeans', 'Polo branca + bermuda jeans', 'polos', 'Polo branca lisa e bermuda jeans clara com desgastes.'),
      p('moletom-offwhite', 'Moletom off-white com capuz', 'moletons', 'Moletom off-white com capuz, meio zíper e bolso canguru.'),
      p('conj-creme', 'Camiseta creme + short preto', 'conjuntos', 'Camiseta creme com estampa clara e short preto.'),
      p('short-branco', 'Short branco com faixa', 'shorts', 'Short branco com cordão e faixa azul e vermelha na barra.'),
      p('conj-bone', 'Camiseta preta + bermuda jeans + boné', 'conjuntos', 'Camiseta preta com estampa, bermuda jeans clara e boné verde.'),
      p('agasalho-marinho', 'Agasalho marinho, vermelho e branco', 'moletons', 'Conjunto de jaqueta com capuz e calça.'),
      p('conj-amarelo', 'Camiseta preta + short amarelo', 'conjuntos', 'Camiseta preta lisa e short amarelo-claro.')
    ]
  };
})();
