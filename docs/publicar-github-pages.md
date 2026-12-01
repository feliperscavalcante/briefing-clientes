# Publicar no GitHub Pages e ligar um domínio

Este guia leva o formulário do seu computador até um endereço público, com HTTPS e, se quiser, domínio próprio. Siga na ordem. Cada etapa traz os problemas mais comuns.

## Visão geral

1. Criar o repositório no GitHub.
2. Enviar os arquivos.
3. Ativar o GitHub Pages.
4. (Opcional) Ligar um domínio próprio.
5. Testar antes de mandar para um cliente.

Tempo estimado: 10 minutos para o endereço padrão do GitHub, mais o tempo de propagação do DNS se usar domínio próprio (geralmente de 10 minutos a algumas horas, em casos raros até 48 horas).

---

## Etapa 1. Criar o repositório

1. Entre em github.com e faça login.
2. Clique no `+` no canto superior direito e escolha **New repository**.
3. Preencha:
   - **Repository name**: `briefing-clientes` (ou outro nome curto, sem espaços e sem acentos).
   - **Visibility**: **Public**.
   - Deixe desmarcadas as opções de criar README, .gitignore e licença, porque o projeto já tem esses arquivos.
4. Clique em **Create repository**.

**Por que público?** No plano gratuito, o GitHub Pages só funciona com repositório público. O repositório não guarda nenhuma resposta de cliente, só o código do formulário. A única informação sensível é o número de WhatsApp em `config.js`. Use um número que você já divulga.

**Se o nome já existir na sua conta**, o GitHub avisa em vermelho. Escolha outro nome.

---

## Etapa 2. Enviar os arquivos

Abra o terminal dentro da pasta do projeto (a pasta que contém o `index.html`) e rode, um comando por vez:

```bash
git init
git add .
git commit -m "feat: formulário de briefing"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/briefing-clientes.git
git push -u origin main
```

Troque `SEU-USUARIO` pelo seu nome de usuário do GitHub e `briefing-clientes` pelo nome que você escolheu.

**Antes de enviar, confira o `config.js`:** o nome do estúdio e o WhatsApp precisam estar corretos.

Problemas comuns:

- **`git: command not found`**: instale o Git em git-scm.com e reabra o terminal.
- **Pede usuário e senha e recusa a senha**: o GitHub não aceita mais a senha da conta no terminal. Use um *Personal Access Token* (GitHub → Settings → Developer settings → Personal access tokens) no lugar da senha, ou instale o GitHub Desktop e envie por ele.
- **`remote origin already exists`**: rode `git remote set-url origin https://github.com/SEU-USUARIO/briefing-clientes.git` e tente o `git push` de novo.
- **`failed to push some refs`**: normalmente o repositório foi criado com README. Rode `git pull origin main --allow-unrelated-histories`, resolva se houver conflito e envie de novo.
- **O arquivo `.nojekyll` não aparece**: ele começa com ponto, então fica oculto no Finder e no Explorer. No terminal, `ls -a` mostra.

Ao terminar, atualize a página do repositório no GitHub. Você deve ver `index.html`, as pastas `assets` e `docs`, e o `README.md`.

---

## Etapa 3. Ativar o GitHub Pages

1. No repositório, clique em **Settings** (aba no topo).
2. No menu da esquerda, clique em **Pages**.
3. Em **Build and deployment**, em **Source**, escolha **Deploy from a branch**.
4. Em **Branch**, escolha **main** e a pasta **/ (root)**. Clique em **Save**.
5. Espere de 1 a 3 minutos e atualize a página. Aparece a mensagem *Your site is live at* com o endereço.

O endereço padrão é:

```
https://SEU-USUARIO.github.io/briefing-clientes/
```

Problemas comuns:

- **Erro 404 ao abrir o endereço**: espere mais um pouco e confira se `index.html` está na raiz do repositório, e não dentro de outra pasta. O nome precisa estar em minúsculas.
- **A página abre sem estilo ou sem funcionar**: confira se as pastas `assets/css` e `assets/js` foram enviadas e se os nomes dos arquivos estão idênticos aos do `index.html` (o GitHub diferencia maiúsculas de minúsculas).
- **Não aparece a opção Pages**: o repositório está privado. Em **Settings → General → Danger Zone → Change visibility**, torne-o público.

Neste ponto o formulário já funciona em um endereço público. Se não precisar de domínio próprio, pule para a Etapa 5.

---

## Etapa 4. Ligar um domínio próprio (opcional)

### 4.1 Use um subdomínio, não o domínio principal

Recomendo algo como `briefing.seudominio.com.br`. Motivos:

- É mais simples de configurar (um único registro).
- Não mexe no site nem no e-mail que você já tenha no domínio principal.
- É mais fácil de lembrar e de divulgar ao cliente.

Se você ainda não tem domínio, registre um em registro.br (para `.com.br`) ou em outro registrador. O processo de registro está fora deste guia.

### 4.2 Criar o registro no DNS

O DNS é configurado **onde o domínio foi registrado** (ou onde os servidores DNS dele estão apontados, como Cloudflare). Procure por "DNS", "Zona DNS", "Gerenciar DNS" ou "Editar zona".

Crie **um** registro novo:

| Campo | Valor |
|---|---|
| Tipo | `CNAME` |
| Nome (ou Host) | `briefing` |
| Valor (ou Destino, Aponta para) | `SEU-USUARIO.github.io` |
| TTL | Automático, ou `3600` |

Atenção aos detalhes do valor:

- Use **só** `SEU-USUARIO.github.io`. Não coloque `https://`, não coloque a barra e **não coloque o nome do repositório**.
- Alguns painéis exigem um ponto no final (`SEU-USUARIO.github.io.`). Se o painel avisar sobre isso, acrescente.
- No campo **Nome**, escreva só `briefing`. A maioria dos painéis completa o resto sozinha. Se o painel mostrar o resultado como `briefing.seudominio.com.br.seudominio.com.br`, você digitou o domínio inteiro: apague e deixe só `briefing`.
- Se já existir outro registro (A, AAAA ou CNAME) com o nome `briefing`, apague o antigo. Um mesmo nome não pode ter CNAME e outro tipo ao mesmo tempo.

**No Registro.br:** se os servidores DNS do domínio estão no próprio Registro.br, vá em **Editar zona** e adicione o registro. Se os servidores DNS estão em outro lugar (Cloudflare, hospedagem), faça a configuração nesse lugar, porque a zona do Registro.br não vale.

**Se usa Cloudflare:** deixe o registro com a nuvem **cinza** (DNS only). Com a nuvem laranja (proxy), o GitHub não consegue validar o domínio nem emitir o certificado HTTPS.

### 4.3 Conferir se o DNS propagou

Antes de ir ao GitHub, teste. No terminal:

```bash
nslookup briefing.seudominio.com.br
```

Quando estiver certo, a resposta menciona `SEU-USUARIO.github.io` e uma lista de endereços como `185.199.108.153`. Se aparecer "não existe" ou "NXDOMAIN", espere e tente de novo. Também dá para checar em dnschecker.org, escolhendo o tipo CNAME.

Demora normal: de 10 minutos a poucas horas. O máximo previsto é 48 horas.

### 4.4 Avisar o GitHub

1. No repositório: **Settings → Pages**.
2. Em **Custom domain**, digite `briefing.seudominio.com.br` e clique em **Save**.
3. O GitHub mostra *DNS check in progress*. Aguarde ficar verde (*DNS check successful*).
4. Quando o certificado estiver pronto, a caixa **Enforce HTTPS** é liberada. Marque-a. Isso pode levar de alguns minutos até 24 horas.

Problemas comuns:

- **DNS check unsuccessful**: o registro ainda não propagou, está com o nome errado ou há registro conflitante. Reveja a Etapa 4.2 e a 4.3.
- **Enforce HTTPS está cinza e não dá para marcar**: é normal logo após ligar o domínio. Espere. Se passar de 24 horas, apague o domínio em **Custom domain**, salve, espere 1 minuto, digite de novo e salve.
- **Aviso de que o domínio já está em uso por outro repositório**: ele está ligado a outro projeto seu. Remova o domínio lá primeiro.
- **O navegador mostra "conexão não segura"**: você está acessando por `http://`. Aguarde o HTTPS ficar disponível e acesse por `https://`.

### 4.5 O arquivo CNAME aparece no repositório

Ao salvar o domínio, o GitHub cria um arquivo chamado `CNAME` no seu repositório. Ele precisa existir. Por isso, **antes do seu próximo `git push`, rode**:

```bash
git pull origin main
```

Se você esquecer, o `git push` será recusado com um erro parecido com `rejected ... fetch first`. Basta rodar o `git pull` e enviar de novo.

### 4.6 Proteção extra (recomendado)

Para impedir que outra pessoa use o seu subdomínio no GitHub se você apagar o registro DNS algum dia, verifique o domínio: **foto do perfil → Settings → Pages → Add a domain**. O GitHub pede um registro `TXT` no DNS. Adicione, aguarde e clique em verificar.

---

## Etapa 5. Testar antes de mandar para um cliente

Faça esta lista no **celular**, que é onde o cliente vai usar:

- [ ] O endereço abre em `https://`, sem aviso de segurança.
- [ ] O nome no topo é o seu.
- [ ] Preenchi uma vez como cliente **padrão** (começando, público geral) e vi as perguntas de preço, fotos e dúvidas.
- [ ] Preenchi outra vez como cliente **premium** (referência, público alto, identidade completa, reconhecimento sim) e vi tempo de atuação, agenda e referências.
- [ ] No fim, o botão **Enviar pelo WhatsApp** abriu a conversa **com o seu número** e a mensagem pronta.
- [ ] A mensagem mostra `Ref: STD-x` ou `Ref: PRM-x`.
- [ ] Fechei o navegador no meio e, ao voltar, o formulário ofereceu continuar de onde parei.
- [ ] Funciona também no modo escuro do celular.

Se algo mudou e você não vê no site, limpe o cache: `Ctrl + F5` no computador, ou abra em aba anônima.

---

## Atualizar depois

Sempre que alterar perguntas ou textos:

```bash
git add .
git commit -m "fix: ajusta pergunta de preço"
git push
```

O GitHub Pages republica sozinho em 1 a 2 minutos.

## Enviar um link personalizado para cada cliente

Acrescente `?nome=` ao endereço:

```
https://briefing.seudominio.com.br/?nome=Camila
```

O formulário abre com "Oi, Camila!" e já preenche o nome. Use `%20` no lugar de espaço se o nome tiver mais de uma palavra: `?nome=Ana%20Souza`.

## Um aviso sobre dados pessoais

O formulário pede nome e telefone, que são dados pessoais. As respostas não passam por nenhum servidor seu: vão direto do aparelho do cliente para o WhatsApp. Mesmo assim, quando você começar a atender mais clientes, vale acrescentar uma frase na tela de boas-vindas explicando para que você usa as informações (apenas para criar a página dele). Isso é boa prática e ajuda na conformidade com a LGPD.
