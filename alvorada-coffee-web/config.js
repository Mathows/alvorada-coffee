window.SITE = {
  nome: "Alvorada Coffee",

  whatsapp: {
    // Preencha com DDI + DDD + número (ex.: "5512900000000") para ativar o link real do WhatsApp.
    // Vazio = modo demonstração de portfólio (exibe aviso discreto ao clicar).
    numero: "",
    mensagem: "Olá! Vi o projeto conceitual Alvorada Coffee no seu portfólio e gostaria de conversar.",
  },

  api: {
    // Endereço da Alvorada Coffee API, sem barra no final (ex.: "https://api.exemplo.com").
    // Preenchido = o formulário grava a reserva pela API (POST /api/reservas).
    // Vazio = o formulário envia por e-mail (Web3Forms ou FormSubmit), como antes.
    url: "",
  },

  contato: {
    email: "contato@alvoradacoffee.com.br",
    web3formsChave: "",
    assunto: "Nova reserva pelo site Alvorada Coffee",
    sucesso: "Recebemos sua reserva. Confirmamos pelo WhatsApp em breve.",
    falha: "Não foi possível enviar agora. Chame a gente no WhatsApp.",
  },

  frames: {
    total: 159,
    desktop: "assets/frames/desktop/f_{n}.webp",
    mobile: "assets/frames/mobile/f_{n}.webp",
  },
};
