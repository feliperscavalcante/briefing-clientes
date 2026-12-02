/**
 * Perguntas do briefing.
 *
 * Cada pergunta é um objeto com estes campos:
 *   id        identificador único (usado para guardar a resposta)
 *   type      'text' | 'textarea' | 'tel' | 'choice' | 'multi' | 'note'
 *   section   rótulo pequeno acima do título (agrupa as perguntas)
 *   label     nome curto, usado na revisão e na mensagem enviada
 *   title     pergunta mostrada ao cliente (texto ou função)
 *   help      explicação abaixo do título (texto ou função)
 *   required  true se o cliente não pode pular
 *   scored    true se as opções têm pontos que definem o perfil do cliente
 *   options   lista de { value, label, desc, score } (ou função que devolve a lista)
 *   max       (só multi) limite de opções marcadas
 *   otherPlaceholder  (só multi) dica do campo de texto aberto pela opção com other: true
 *   when      função que decide se a pergunta aparece (recebe o contexto c)
 *
 * Em perguntas multi, uma opção com exclusive: true (ex.: "Não sei dizer") desmarca as demais ao ser escolhida.
 * Em perguntas multi, uma opção com other: true abre um campo de texto quando é marcada.
 *
 * O contexto c tem:
 *   c.a      respostas já dadas
 *   c.tier   'premium' ou 'standard' (definido pelas perguntas com scored: true)
 *   c.known  true quando todas as perguntas de perfil já foram respondidas
 *   c.score  pontuação atual
 */
(function () {
  'use strict';

  function first(name) {
    return String(name || '').trim().split(/\s+/)[0];
  }

  function isPremium(c) { return c.tier === 'premium'; }
  function isStandard(c) { return c.tier !== 'premium'; }

  // Opções de "o que diferencia" mudam conforme o tipo de negócio e o perfil.
  function diferenciaisOptions(c) {
    var sets = {
      hospedagem: [
        ['localizacao', 'Localização privilegiada'],
        ['vista', 'Vista bonita'],
        ['conforto', 'Conforto e boa estrutura'],
        ['comodidades', 'Café da manhã ou comodidades incluídas'],
        ['anfitriao', 'Atendimento próximo do anfitrião'],
        ['tranquilidade', 'Tranquilidade e privacidade'],
        ['preco', 'Preço justo'],
        ['pets', 'Aceita animais de estimação']
      ],
      alimentacao: [
        ['sabor', 'Sabor e receitas próprias'],
        ['ingredientes', 'Ingredientes frescos e de qualidade'],
        ['atendimento', 'Atendimento atencioso'],
        ['ambiente', 'Ambiente agradável'],
        ['preco', 'Preço justo'],
        ['entrega', 'Entrega rápida'],
        ['variedade', 'Cardápio variado ou diferente'],
        ['tradicao', 'Tradição e história']
      ],
      saude: [
        ['individual', 'Atendimento individualizado'],
        ['formacao', 'Formação e especializações'],
        ['experiencia', 'Experiência na área'],
        ['parceria', 'Parceria com a família ou cuidadores'],
        ['ambiente', 'Ambiente acolhedor'],
        ['acompanhamento', 'Acompanhamento próximo ao longo do tempo']
      ],
      servico: [
        ['experiencia', 'Experiência comprovada'],
        ['personalizado', 'Atendimento personalizado'],
        ['prazo', 'Pontualidade e cumprimento de prazos'],
        ['qualidade', 'Qualidade e acabamento'],
        ['rapidez', 'Resposta rápida'],
        ['transparencia', 'Clareza e transparência no orçamento'],
        ['garantia', 'Garantia do serviço'],
        ['preco', 'Preço justo']
      ],
      comercio: [
        ['variedade', 'Variedade de produtos'],
        ['qualidade', 'Produtos de qualidade'],
        ['preco', 'Preço competitivo'],
        ['atendimento', 'Atendimento atencioso'],
        ['localizacao', 'Localização de fácil acesso'],
        ['exclusivos', 'Produtos exclusivos'],
        ['entrega', 'Entrega ou retirada fácil'],
        ['tradicao', 'Tradição no bairro']
      ]
    };
    var base = sets[c.a.tipo] || [
      ['atendimento', 'Atendimento atencioso'],
      ['personalizado', 'Atendimento personalizado'],
      ['qualidade', 'Qualidade'],
      ['experiencia', 'Experiência'],
      ['rapidez', 'Agilidade'],
      ['confianca', 'Confiança e reputação'],
      ['preco', 'Preço justo']
    ];
    var list = base.map(function (x) { return { value: x[0], label: x[1] }; });
    if (isPremium(c) && c.a.reconhecimento === 'sim') {
      list.push({ value: 'reconhecimento', label: 'Reconhecimento e autoridade na área' });
    }
    list.push({ value: 'outro', label: 'Outro', other: true });
    return list;
  }

  // Dúvidas que fazem o cliente hesitar mudam conforme o tipo de negócio.
  function hesitacaoOptions(c) {
    var sets = {
      hospedagem: [
        ['preco', 'Preço'],
        ['confianca', 'Falta de confiança'],
        ['plataforma', 'Costume de reservar por plataformas como Airbnb ou Booking'],
        ['pagamento', 'Receio de pagar direto ao anfitrião'],
        ['distancia', 'Distância ou localização']
      ],
      alimentacao: [
        ['preco', 'Preço'],
        ['confianca', 'Dúvida sobre a qualidade'],
        ['plataforma', 'Costume de pedir por aplicativos de delivery'],
        ['distancia', 'Distância ou área de entrega']
      ],
      saude: [
        ['preco', 'Valor do atendimento'],
        ['confianca', 'Dúvida se o profissional ou a abordagem é a certa'],
        ['primeiro_passo', 'Receio de dar o primeiro passo'],
        ['horario', 'Falta de tempo ou de horário disponível'],
        ['convenio', 'Dúvida sobre plano de saúde ou reembolso'],
        ['distancia', 'Distância ou atendimento só presencial']
      ],
      servico: [
        ['preco', 'Preço'],
        ['confianca', 'Falta de confiança'],
        ['prazo', 'Dúvida sobre prazo ou garantia'],
        ['conhecido', 'Costume de contratar quem já conhece'],
        ['distancia', 'Distância ou localização']
      ],
      comercio: [
        ['preco', 'Preço'],
        ['confianca', 'Falta de confiança'],
        ['plataforma', 'Costume de comprar online ou em outro lugar'],
        ['distancia', 'Distância ou localização']
      ]
    };
    var base = sets[c.a.tipo] || [
      ['preco', 'Preço'],
      ['confianca', 'Falta de confiança'],
      ['plataforma', 'Costume de usar outro fornecedor'],
      ['distancia', 'Distância ou localização']
    ];
    var list = base.map(function (x) { return { value: x[0], label: x[1] }; });
    list.push({ value: 'outro', label: 'Outro', other: true });
    list.push({ value: 'nao_sei', label: 'Não sei dizer', exclusive: true });
    return list;
  }

  window.BRIEFING_QUESTIONS = [
    /* ------------------------------------------------------------------ */
    /* Bloco 1: quem é o cliente (aparece para todos)                      */
    /* ------------------------------------------------------------------ */
    {
      id: 'contato_nome',
      type: 'text',
      section: 'Sobre você',
      label: 'Nome de quem preencheu',
      title: 'Para começar, qual é o seu nome?',
      help: 'Assim eu sei com quem estou falando.',
      placeholder: 'Nome e sobrenome',
      autocomplete: 'name',
      required: true
    },
    {
      id: 'negocio',
      type: 'text',
      section: 'Sobre você',
      label: 'Nome do negócio',
      title: function (c) {
        var n = first(c.a.contato_nome);
        return n ? 'Prazer, ' + n + '! Como se chama o seu negócio?' : 'Como se chama o seu negócio?';
      },
      help: 'Pode ser o nome da empresa, da clínica, da hospedagem ou o seu próprio nome profissional.',
      placeholder: 'Nome que vai aparecer na página',
      autocomplete: 'organization',
      required: true
    },
    {
      id: 'tipo',
      type: 'choice',
      section: 'Sobre você',
      label: 'Tipo de negócio',
      title: 'Que tipo de negócio é o seu?',
      help: 'Escolha o que mais se aproxima. Isso muda as próximas perguntas.',
      required: true,
      options: [
        { value: 'hospedagem', label: 'Hospedagem ou temporada', desc: 'Airbnb, pousada, chalé, casa de praia' },
        { value: 'alimentacao', label: 'Alimentação', desc: 'Restaurante, lanchonete, confeitaria' },
        { value: 'saude', label: 'Saúde e bem-estar', desc: 'Clínica, terapia, nutrição, estética' },
        { value: 'servico', label: 'Serviço profissional', desc: 'Consultoria, advocacia, arquitetura, oficina' },
        { value: 'comercio', label: 'Loja ou comércio local', desc: 'Venda de produtos para a sua região' },
        { value: 'outro', label: 'Outro tipo de negócio' }
      ]
    },
    {
      id: 'cidade',
      type: 'text',
      section: 'Sobre você',
      label: 'Cidade e bairro',
      title: 'Em qual cidade e bairro você atende?',
      help: 'Isso ajuda a página a ser encontrada por quem mora perto de você.',
      placeholder: 'Ex.: Campinas, bairro Cambuí',
      autocomplete: 'address-level2',
      required: true
    },

    /* ------------------------------------------------------------------ */
    /* Bloco 2: perguntas que definem o perfil (o cliente não vê isso)     */
    /* ------------------------------------------------------------------ */
    {
      id: 'fase',
      type: 'choice',
      section: 'Seu momento',
      label: 'Momento do negócio',
      title: 'Como você descreveria o momento do seu negócio?',
      help: 'Escolha a opção mais próxima. Isso me ajuda a ajustar o tom e a estrutura da página.',
      required: true,
      scored: true,
      options: [
        { value: 'comecando', label: 'Estou começando', desc: 'Poucos clientes ainda, quero ser encontrado', score: 0 },
        { value: 'consolidado', label: 'Já tenho clientes fixos', desc: 'Funciono bem, mas dependo de indicação e redes sociais', score: 1 },
        { value: 'referencia', label: 'Sou referência na minha região', desc: 'Já sou conhecido e muita gente me procura', score: 2 }
      ]
    },
    {
      id: 'publico',
      type: 'choice',
      section: 'Seu momento',
      label: 'Perfil dos clientes',
      title: 'Quem costuma ser o seu cliente?',
      help: 'Pense no perfil da maior parte das pessoas que fecham com você.',
      required: true,
      scored: true,
      options: [
        { value: 'geral', label: 'Público geral', desc: 'Busca bom preço e praticidade', score: 0 },
        { value: 'medio', label: 'Classe média', desc: 'Busca equilíbrio entre qualidade e preço', score: 1 },
        { value: 'alto', label: 'Classe média alta ou superior', desc: 'Valoriza exclusividade, atendimento e reputação', score: 2 }
      ]
    },
    {
      id: 'identidade',
      type: 'choice',
      section: 'Seu momento',
      label: 'Identidade visual',
      title: 'Você já tem uma identidade visual?',
      help: 'Identidade visual é o conjunto de logotipo, cores e fontes que representa o seu negócio.',
      required: true,
      scored: true,
      options: [
        { value: 'completa', label: 'Sim, tenho logo, cores e fontes definidos', score: 1 },
        { value: 'logo', label: 'Tenho só o logotipo', score: 0 },
        { value: 'nenhuma', label: 'Ainda não tenho', score: 0 }
      ]
    },
    {
      id: 'reconhecimento',
      type: 'choice',
      section: 'Seu momento',
      label: 'Reconhecimento público',
      title: 'O seu trabalho já foi reconhecido publicamente?',
      help: 'Por exemplo: entrevista na TV, jornal ou podcast, prêmio, palestra ou convite para falar sobre a sua área.',
      required: true,
      scored: true,
      options: [
        { value: 'sim', label: 'Sim, já aconteceu', score: 1 },
        { value: 'nao', label: 'Ainda não', score: 0 }
      ]
    },

    /* ------------------------------------------------------------------ */
    /* Bloco 3: perguntas por tipo de negócio                              */
    /* ------------------------------------------------------------------ */
    {
      id: 'saude_nota',
      type: 'note',
      section: 'Sua página',
      title: 'Um cuidado importante com a sua área',
      body: 'Os conselhos profissionais de saúde têm regras sobre publicidade. Por isso, a sua página não vai prometer resultados nem usar depoimentos de pacientes como prova de eficácia. Você revisa todo o texto antes de ele ir ao ar.',
      button: 'Entendi',
      when: function (c) { return c.a.tipo === 'saude'; }
    },
    {
      id: 'saude_registro',
      type: 'text',
      section: 'Sua página',
      label: 'Registro profissional',
      title: 'Qual é o seu registro profissional?',
      help: 'Informe o conselho e o número, por exemplo CREFITO, CRP, CRM ou CRN. Ele aparece no rodapé da página.',
      placeholder: 'Conselho e número',
      required: true,
      when: function (c) { return c.a.tipo === 'saude'; }
    },
    {
      id: 'hospedagem_link',
      type: 'text',
      section: 'Sua página',
      label: 'Link do anúncio atual',
      title: 'Qual é o link do seu anúncio atual?',
      help: 'Do Airbnb, Booking ou outro site. Vou usar para ver as suas fotos, preços e avaliações.',
      placeholder: 'Cole o link aqui',
      inputmode: 'url',
      when: function (c) { return c.a.tipo === 'hospedagem'; }
    },

    /* ------------------------------------------------------------------ */
    /* Bloco 4: perguntas que mudam conforme o perfil                      */
    /* ------------------------------------------------------------------ */
    {
      id: 'diferenciais',
      type: 'multi',
      section: 'Sua página',
      label: 'Diferenciais',
      title: function (c) {
        return isPremium(c) ? 'O que diferencia o seu trabalho?' : 'O que faz o seu negócio ser especial?';
      },
      help: function (c) {
        return isPremium(c)
          ? 'Marque até três pontos que mais representam o seu trabalho. Se faltar algum, use "Outro".'
          : 'Marque até três pontos que os seus clientes mais elogiam. Se faltar algum, use "Outro".';
      },
      max: 3,
      otherPlaceholder: 'Qual é o seu diferencial?',
      required: true,
      options: diferenciaisOptions
    },

    /* Só perfil padrão */
    {
      id: 'preco',
      type: 'text',
      section: 'Sua página',
      label: 'Faixa de preço',
      title: 'Qual é a sua faixa de preço?',
      help: 'Não precisa ser exata. Pode ser algo como "a partir de R$ 150".',
      placeholder: 'Ex.: a partir de R$ 150',
      when: isStandard
    },
    {
      id: 'fotos',
      type: 'choice',
      section: 'Sua página',
      label: 'Situação das fotos',
      title: 'Como estão as suas fotos?',
      help: 'Boas fotos vendem muito. No final, eu peço que você envie as imagens por WhatsApp.',
      when: isStandard,
      options: [
        { value: 'boas', label: 'Tenho várias fotos boas', desc: 'Nítidas e bem iluminadas' },
        { value: 'poucas', label: 'Tenho poucas ou simples', desc: 'Dá para aproveitar algumas' },
        { value: 'nenhuma', label: 'Ainda não tenho fotos' }
      ]
    },
    {
      id: 'depoimentos',
      type: 'textarea',
      section: 'Sua página',
      label: 'Elogios de clientes',
      title: 'Algum cliente já elogiou o seu trabalho?',
      help: 'Cole aqui dois ou três elogios de avaliações do Google, do Instagram ou de mensagens que você recebeu.',
      placeholder: 'Cole os elogios aqui',
      rows: 4,
      when: function (c) { return isStandard(c) && c.a.tipo !== 'saude'; }
    },
    {
      id: 'hesitacao',
      type: 'multi',
      section: 'Sua página',
      label: 'O que faz o cliente hesitar',
      title: 'O que faz as pessoas hesitarem antes de fechar com você?',
      help: 'Pode marcar mais de uma. Se faltar alguma, use "Outro". A página vai responder a essas dúvidas antes de elas surgirem.',
      otherPlaceholder: 'Qual outra dúvida os clientes costumam ter?',
      when: isStandard,
      options: hesitacaoOptions
    },

    /* Só perfil premium */
    {
      id: 'tempo',
      type: 'text',
      section: 'Sua página',
      label: 'Tempo de atuação',
      title: 'Há quanto tempo você atua na sua área?',
      help: 'Esse dado reforça a sua autoridade na página.',
      placeholder: 'Ex.: 8 anos',
      when: isPremium
    },
    {
      id: 'reconhecimento_detalhe',
      type: 'textarea',
      section: 'Sua página',
      label: 'Onde foi reconhecido',
      title: 'Onde o seu trabalho foi reconhecido?',
      help: 'Veículo, data e link, se tiver. Isso vira uma seção de autoridade na página.',
      placeholder: 'Ex.: entrevista na TV local em março de 2025',
      rows: 4,
      when: function (c) { return isPremium(c) && c.a.reconhecimento === 'sim'; }
    },
    {
      id: 'agenda',
      type: 'choice',
      section: 'Sua página',
      label: 'Como é a agenda',
      title: 'Como é a sua agenda hoje?',
      help: 'Isso define se a página destaca atendimento exclusivo e número limitado de clientes.',
      when: isPremium,
      options: [
        { value: 'reduzida', label: 'Atendo um número limitado de clientes' },
        { value: 'aberta', label: 'Minha agenda é aberta' },
        { value: 'ampliando', label: 'Estou ampliando a agenda' }
      ]
    },
    {
      id: 'referencias',
      type: 'textarea',
      section: 'Sua página',
      label: 'Referências de estilo',
      title: 'Existe alguma página ou marca que você admira?',
      help: 'Pode colar links ou citar nomes. Serve como referência de estilo, não como cópia.',
      placeholder: 'Opcional',
      rows: 3,
      when: isPremium
    },

    /* ------------------------------------------------------------------ */
    /* Bloco 5: fechamento (para todos, com opções ajustadas ao perfil)    */
    /* ------------------------------------------------------------------ */
    {
      id: 'tom',
      type: 'choice',
      section: 'Sua página',
      label: 'Tom do texto',
      title: 'Como o texto da página deve soar?',
      help: function (c) {
        return isPremium(c)
          ? 'Escolha o jeito de falar que mais combina com a sua marca.'
          : 'Escolha o jeito de falar que mais combina com você e com o seu público.';
      },
      required: true,
      options: function (c) {
        if (isPremium(c)) {
          return [
            { value: 'institucional', label: 'Institucional e elegante', desc: 'Sóbrio, transmite autoridade' },
            { value: 'sofisticado', label: 'Acolhedor e sofisticado', desc: 'Próximo, com ar de exclusividade' },
            { value: 'minimalista', label: 'Minimalista e direto', desc: 'Pouco texto e muito espaço' }
          ];
        }
        return [
          { value: 'descontraido', label: 'Descontraído e próximo', desc: 'Como uma conversa com o vizinho' },
          { value: 'acolhedor', label: 'Acolhedor e familiar', desc: 'Calor humano, sem pressa' },
          { value: 'profissional', label: 'Direto e profissional', desc: 'Objetivo, claro e confiável' }
        ];
      }
    },
    {
      id: 'acao',
      type: 'choice',
      section: 'Sua página',
      label: 'Ação principal da página',
      title: 'O que você quer que a pessoa faça ao abrir a página?',
      help: 'Essa será a ação em destaque no botão principal.',
      required: true,
      options: function (c) {
        var t = c.a.tipo;
        if (t === 'hospedagem') {
          return [
            { value: 'reservar', label: 'Reservar direto com você' },
            { value: 'datas', label: 'Consultar datas disponíveis' },
            { value: 'whatsapp', label: 'Chamar no WhatsApp' }
          ];
        }
        if (t === 'alimentacao') {
          return [
            { value: 'pedido', label: 'Fazer um pedido' },
            { value: 'mesa', label: 'Reservar uma mesa' },
            { value: 'whatsapp', label: 'Chamar no WhatsApp' }
          ];
        }
        if (t === 'saude' || isPremium(c)) {
          return [
            { value: 'conversa', label: 'Agendar uma conversa inicial' },
            { value: 'whatsapp', label: 'Chamar no WhatsApp' },
            { value: 'info', label: 'Pedir mais informações' }
          ];
        }
        return [
          { value: 'whatsapp', label: 'Chamar no WhatsApp' },
          { value: 'orcamento', label: 'Pedir um orçamento' },
          { value: 'visita', label: 'Agendar uma visita ou conversa' }
        ];
      }
    },
    {
      id: 'whatsapp',
      type: 'tel',
      section: 'Sua página',
      label: 'WhatsApp da página',
      title: 'Qual WhatsApp deve receber os contatos da página?',
      help: 'Esse número vira o botão principal da página. Pode ser o mesmo que você já usa com os seus clientes.',
      placeholder: '(00) 00000-0000',
      inputmode: 'tel',
      autocomplete: 'tel',
      required: true
    }
  ];
})();
