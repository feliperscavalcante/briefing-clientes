/**
 * Configuração do formulário.
 * Este é o único arquivo que você precisa editar para personalizar o briefing com os seus dados.
 */
window.BRIEFING_CONFIG = {
  // Nome que aparece no topo do formulário (o seu nome ou o do seu estúdio).
  studioName: 'Felipe Cavalcante | Páginas para negócios locais',

  // WhatsApp que recebe as respostas. Só números, com código do país e DDD.
  // Exemplo: 5511999999999
  whatsapp: '5586981090389',

  // Título da mensagem que o cliente envia para você.
  messageTitle: 'Briefing da página',

  // Pontuação mínima (de 0 a 6) para o formulário tratar o cliente como perfil premium.
  // Veja a tabela de pontos em docs/como-funciona.md.
  premiumThreshold: 4,

  // Tempo médio por pergunta, usado apenas para estimar o tempo restante.
  secondsPerStep: 25,

  // Chave usada para guardar o progresso no navegador do cliente.
  // Mude o sufixo (v1, v2...) quando alterar as perguntas, para não misturar respostas antigas.
  storageKey: 'briefing-landing-pages:v2'
};
