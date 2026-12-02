# Briefing da Página

Formulário web que o cliente preenche para contar sobre o negócio antes de você criar a landing page dele.

O formulário **descobre sozinho se o cliente é perfil padrão ou premium**. O cliente nunca vê esses rótulos. Ele responde perguntas simples sobre o momento do negócio, o público e o reconhecimento que já tem, e o formulário ajusta as perguntas seguintes e o tom do texto.

No final, o cliente envia as respostas para o seu WhatsApp, já formatadas.

## O que ele faz

- Uma pergunta por tela, pensado para celular.
- Perguntas que mudam conforme as respostas (tipo de negócio e perfil).
- Barra de progresso e estimativa de tempo restante.
- Progresso salvo no aparelho do cliente, então ele pode parar e voltar depois.
- Revisão final com botão de editar em cada resposta.
- Mensagem pronta para o WhatsApp, com um código discreto de perfil (`Ref: PRM-5` ou `STD-2`) que só você entende.
- Tema claro e escuro automáticos.
- Link personalizado por cliente: `seusite.com.br/?nome=Camila` já abre com o nome dele.

## Estrutura do projeto

```
briefing-landing-pages/
├── index.html              Estrutura da página (não tem perguntas aqui)
├── README.md               Este arquivo
├── CHANGELOG.md            Histórico de versões
├── .gitignore              Arquivos que o Git deve ignorar
├── .nojekyll               Avisa o GitHub Pages para não processar o site com Jekyll
├── assets/
│   ├── css/
│   │   └── style.css       Visual (cores, tipografia, layout)
│   ├── img/
│   │   ├── preview.png     Imagem do cartão do link no WhatsApp
│   │   └── favicon.svg     Ícone da aba do navegador
│   └── js/
│       ├── config.js       Seus dados: nome, WhatsApp, regra do perfil premium
│       ├── questions.js    Todas as perguntas e as regras de quando aparecem
│       └── app.js          Motor do formulário (navegação, perfil, mensagem)
└── docs/
    ├── como-funciona.md          Lógica do perfil e como editar as perguntas
    └── publicar-github-pages.md  Passo a passo para publicar e ligar um domínio
```

Cada arquivo tem uma responsabilidade só. Para mudar o que o cliente vê, você mexe em `questions.js`. Para mudar a aparência, em `style.css`. Para trocar o seu número, em `config.js`.

## Antes de usar: configure o seu WhatsApp

Abra `assets/js/config.js` e troque:

```js
studioName: 'Seu Estúdio',     // aparece no topo do formulário
whatsapp: '5500000000000',     // só números, com 55 + DDD + número
```

Exemplo de número: `5511999999999` (55 do Brasil, 11 do DDD, depois o número com 9 dígitos).

Se você deixar o número de exemplo, o botão abrirá uma conversa com um número inexistente.

## Testar no seu computador

Opção simples: dê dois cliques em `index.html`. Funciona porque o projeto não usa módulos nem servidor.

Opção mais próxima da realidade, com um servidor local:

```bash
cd briefing-landing-pages
python3 -m http.server 8000
```

Depois abra `http://localhost:8000` no navegador. Para parar o servidor, use `Ctrl + C` no terminal.

Para testar no celular, deixe o servidor rodando, conecte o celular na mesma rede Wi-Fi e abra `http://IP-DO-SEU-COMPUTADOR:8000`.

## Como testar os dois perfis

| Para ver o perfil | Responda assim no bloco "Seu momento" |
|---|---|
| Padrão | Estou começando, público geral, sem identidade visual, sem reconhecimento |
| Premium | Sou referência, classe média alta ou superior, identidade completa, reconhecimento sim |

A mensagem final mostra `Ref: STD-x` ou `Ref: PRM-x`. Se quiser recomeçar um teste do zero, use "Recomeçar" na tela inicial ou abra o formulário em uma janela anônima.

## Publicar

O passo a passo completo, com domínio próprio e os problemas mais comuns, está em [`docs/publicar-github-pages.md`](docs/publicar-github-pages.md).

## Como as respostas chegam até você

O formulário não tem servidor nem banco de dados. As respostas só existem no aparelho do cliente até ele tocar em **Enviar pelo WhatsApp**, que abre a conversa com a mensagem pronta. Isso é simples, gratuito e não exige manutenção.

Se no futuro você quiser receber as respostas automaticamente em uma planilha ou banco de dados, dá para acrescentar um envio para Supabase ou Google Apps Script sem mudar as perguntas.

## Privacidade

- O progresso fica salvo no navegador do cliente (`localStorage`) e nunca é enviado a nenhum servidor.
- O formulário tem `noindex`, então o Google não lista a página.
- O número de WhatsApp em `config.js` fica visível no código do site. Use um número que você já divulga aos clientes.
