# Como o formulário funciona

## 1. Como o perfil é definido

Quatro perguntas do bloco "Seu momento" valem pontos. O cliente não vê os pontos.

| Pergunta | Resposta | Pontos |
|---|---|---|
| Momento do negócio | Estou começando | 0 |
| | Já tenho clientes fixos | 1 |
| | Sou referência na minha região | 2 |
| Perfil dos clientes | Público geral | 0 |
| | Classe média | 1 |
| | Classe média alta ou superior | 2 |
| Identidade visual | Logo, cores e fontes definidos | 1 |
| | Só o logotipo | 0 |
| | Ainda não tenho | 0 |
| Reconhecimento público | Sim | 1 |
| | Ainda não | 0 |

O total vai de 0 a 6. Com **4 pontos ou mais**, o cliente é tratado como **premium**. Abaixo disso, **padrão**.

Exemplos:

- Hamburgueria de bairro, começando, público geral: 0 a 2 pontos, **padrão**.
- Terapeuta com clínica própria, referência local, público classe média alta, identidade completa, já deu entrevista: 6 pontos, **premium**.
- Restaurante consolidado, classe média, sem identidade, sem mídia: 2 pontos, **padrão**.
- Profissional referência na região, público alto padrão, sem identidade visual nem mídia: 4 pontos, **premium**.

Para ajustar o rigor, mude `premiumThreshold` em `assets/js/config.js`. Com `5`, só entram como premium os clientes com quase tudo. Com `3`, mais clientes caem no premium.

## 2. O que muda em cada perfil

| | Padrão | Premium |
|---|---|---|
| Foco das perguntas | Preço, fotos, elogios, dúvidas que travam a venda | Tempo de atuação, reconhecimento, agenda, referências de estilo |
| Perguntas exclusivas | Faixa de preço, fotos, elogios de clientes, o que faz hesitar | Tempo de atuação, onde foi reconhecido, agenda, referências |
| Opções de tom | Descontraído, acolhedor, direto | Institucional, sofisticado, minimalista |
| Texto de apoio | Linguagem próxima | Linguagem mais institucional |
| Lista de envio final | Fotos originais | Retrato, fotos do espaço, logo e manual de marca |

Perguntas por tipo de negócio, que aparecem em qualquer perfil:

- **Saúde e bem-estar**: aviso sobre regras de publicidade do conselho, pedido do registro profissional, e a pergunta de elogios de clientes é removida (depoimento de paciente como prova de eficácia costuma ser proibido).
- **Hospedagem**: pede o link do anúncio atual, e as ações possíveis na página são ajustadas (reservar direto, consultar datas).
- **Alimentação**: as ações possíveis são ajustadas (fazer pedido, reservar mesa).

## 3. O código de perfil na mensagem

A segunda linha da mensagem enviada traz um código, por exemplo:

```
*Briefing da página: Clínica Exemplo*
Ref: PRM-6
```

- `PRM` indica perfil premium e `STD` indica perfil padrão.
- O número depois do hífen é a pontuação de 0 a 6.

Use esse código para decidir qual prompt do seu template usar (Modo Padrão ou Modo Premium) e qual faixa de preço propor. Como o código parece uma referência qualquer, o cliente não percebe que está sendo classificado.

## 4. Como editar as perguntas

Todas as perguntas estão em `assets/js/questions.js`, em uma lista. Cada pergunta é um objeto:

```js
{
  id: 'cidade',                 // nome único, sem espaços
  type: 'text',                 // text, textarea, tel, choice, multi ou note
  section: 'Sobre você',        // rótulo pequeno acima do título
  label: 'Cidade e bairro',     // nome curto, usado na revisão e na mensagem
  title: 'Em qual cidade e bairro você atende?',
  help: 'Isso ajuda a página a ser encontrada por quem mora perto de você.',
  placeholder: 'Ex.: Campinas, bairro Cambuí',
  required: true                // true: o cliente não pode pular
}
```

### Tipos de pergunta

| type | Para que serve |
|---|---|
| `text` | Resposta curta de uma linha |
| `textarea` | Resposta longa |
| `tel` | Telefone, com validação de DDD |
| `choice` | Escolha única. Ao tocar, avança sozinho |
| `multi` | Várias escolhas, com limite opcional (`max`) e opção "Outro" com texto livre |
| `note` | Tela só com um aviso, sem resposta |

### Perguntas de escolha

```js
options: [
  { value: 'sim', label: 'Sim, já aconteceu', desc: 'Texto menor opcional', score: 1 },
  { value: 'nao', label: 'Ainda não', score: 0 }
]
```

O campo `score` só vale quando a pergunta tem `scored: true`. Use isso apenas nas perguntas que definem o perfil.

### Perguntas de várias escolhas, com "Outro"

Use `type: 'multi'`. Duas opções extras controlam o comportamento:

```js
{
  id: 'diferenciais',
  type: 'multi',
  max: 3,                                   // limite de opções marcadas (opcional)
  otherPlaceholder: 'Qual é o seu diferencial?',
  options: [
    { value: 'vista', label: 'Vista bonita' },
    { value: 'outro', label: 'Outro', other: true }   // abre um campo de texto ao marcar
  ]
}
```

- Uma opção com `exclusive: true` (por exemplo "Não sei dizer") desmarca as outras ao ser escolhida, e é desmarcada se o cliente escolher outra opção.
- Com `max`, o formulário avisa "Escolha até N opções" ao passar do limite.
- A opção com `other: true` abre um campo de texto. Se o cliente marcar "Outro" e deixar o campo vazio, o formulário pede que ele descreva antes de avançar.
- Na mensagem e na revisão, o texto aparece como `Outro: o que o cliente escreveu`.
- O texto livre fica guardado em `answers[id + '__outro']`.
- A pergunta "O que diferencia o seu trabalho?" (`diferenciais`) usa isso, e as opções mudam conforme o tipo de negócio. Veja a função `diferenciaisOptions` em `questions.js`. A pergunta de hesitação (`hesitacao`) funciona do mesmo jeito, com a função `hesitacaoOptions`.

### Mostrar uma pergunta só em certos casos

Use `when`, uma função que recebe o contexto `c`:

```js
when: function (c) { return c.tier === 'premium'; }          // só premium
when: function (c) { return c.a.tipo === 'saude'; }          // só se escolheu saúde
when: function (c) { return c.tier !== 'premium' && c.a.tipo !== 'saude'; }
```

`c.a` guarda todas as respostas já dadas, pelo `id` de cada pergunta.

### Texto que muda conforme o perfil

`title`, `help` e `options` aceitam função:

```js
title: function (c) {
  return c.tier === 'premium' ? 'Texto para premium' : 'Texto para padrão';
}
```

### Ao mudar as perguntas

1. Troque o final de `storageKey` em `config.js` (de `v2` para `v3`, por exemplo). Assim, quem já tinha respostas salvas com a versão antiga não fica com dados misturados.
2. Teste os dois perfis do começo ao fim.
3. Se você apagar uma pergunta de perfil (`scored: true`), revise o `premiumThreshold`, porque a pontuação máxima muda.

## 5. Fluxo de uma sessão

1. Boas-vindas. Se houver progresso salvo, oferece continuar.
2. Quatro perguntas gerais.
3. Quatro perguntas de perfil (aqui o formulário decide padrão ou premium).
4. Perguntas do tipo de negócio e do perfil.
5. Tom, ação principal e WhatsApp.
6. Revisão, com edição em qualquer resposta e campo para "algo mais".
7. Envio pelo WhatsApp, ou cópia das respostas.

Se o cliente voltar e mudar uma resposta de perfil, as perguntas se reajustam. Se surgir uma pergunta obrigatória nova, a revisão avisa e leva o cliente até ela.
