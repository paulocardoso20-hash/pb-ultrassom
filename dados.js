/* =========================================================
   DADOS DO SITE — edite aqui sem mexer no resto do código
   ========================================================= */

const EMPRESA = {
  nome: "P&B Ultrassom",
  slogan: "Soluções Inteligentes",
  whatsapp: "555192140413",           // DDI + DDD + número, só dígitos
  telefone: "(51) 9214-0413",
  email: "pbultrassom@gmail.com",
  instagram: "https://www.instagram.com/pbultrassom/",
  cidade: "Todo o Rio Grande do Sul e Santa Catarina",
  horario: "Seg a Sex, 8h às 18h · Plantão para urgências",
  // Contador de acessos gratuito (goatcounter.com). Coloque aqui o código
  // escolhido no cadastro, ex.: "pbultrassom" → painel em pbultrassom.goatcounter.com
  goatcounter: "paulocardoso20",
  // endereço público do site (usado nos links das páginas de aparelho e no sitemap)
  site: "https://paulocardoso20-hash.github.io/pb-ultrassom/",
};

// Banco de dados e login (supabase.com → Project Settings → API).
// A chave "anon/publishable" é pública por natureza: a segurança fica nas regras do banco.
// Enquanto estiver vazio, o site usa os exemplos deste arquivo e o login fica desligado.
const SUPABASE = {
  url: "https://igxepqwbwqsglsschosl.supabase.co",
  chave: "sb_publishable_pkJ1fIIFybmGeAYT1PPeSg_SwVazQxp",
};

/* Vitrine de aparelhos (EXEMPLOS — troque pelos seus).
   condicao: "novo" | "usado"
   origem:   "loja" (nosso) | "cliente" (anúncio de cliente)
   tipo:     "portatil" | "fixo"
   preco:    número em reais, ou null para "Sob consulta"
   foto:     arquivo dentro de img/ (sem foto = ilustração)
   credito:  autor/licença da foto, quando não for sua             */
const APARELHOS = [
  { id: 1, marca: "GE", modelo: "Logiq F8", tipo: "fixo", condicao: "usado", origem: "loja",
    ano: 2020, preco: 98000, especialidades: ["Geral", "Abdômen", "Vascular"],
    transdutores: ["Convexo C1-5", "Linear 11L", "Endocavitário IC5-9"], garantia: "90 dias",
    descricao: "Revisado em nossa bancada, monitor de 21\" e tela touch. Laudo técnico incluso.",
    foto: "logiq-f8.webp", credito: "Harrison Keely, CC BY 4.0" },
  { id: 2, marca: "GE", modelo: "Logiq E9", tipo: "fixo", condicao: "usado", origem: "loja",
    ano: 2016, preco: 135000, especialidades: ["Geral", "Radiologia", "Elastografia"],
    transdutores: ["Convexo C1-6", "Linear ML6-15", "Matricial"], garantia: "90 dias",
    descricao: "Equipamento premium para radiologia, com fusão de imagens. Software atualizado.",
    foto: "logiq-e9.webp", credito: "Cantons-de-l'Est, CC0" },
  { id: 3, marca: "GE", modelo: "Voluson 730 Expert", tipo: "fixo", condicao: "usado", origem: "loja",
    ano: 2012, preco: 69000, especialidades: ["Ginecologia/Obstetrícia", "3D/4D"],
    transdutores: ["Volumétrico RAB4-8L", "Endocavitário RIC5-9H"], garantia: "90 dias",
    descricao: "Clássico da obstetrícia com 4D. Revisão completa de fonte e placas.",
    foto: "voluson-730.webp", credito: "Kitmondo Marketplace, CC BY 2.0" },
  { id: 4, marca: "SonoScape", modelo: "Ultrassom de carrinho", tipo: "fixo", condicao: "usado", origem: "cliente",
    ano: 2019, preco: 45000, especialidades: ["Geral", "Ginecologia/Obstetrícia"],
    transdutores: ["Convexo", "Endocavitário", "Linear"], garantia: "Vistoria P&B disponível",
    descricao: "Anúncio de clínica parceira. Funcionando, uso diário até a troca por um modelo maior.",
    foto: "sonoscape.webp", credito: "Erereony, CC BY 4.0" },
  { id: 5, marca: "Siemens", modelo: "Acuson Sequoia C512", tipo: "fixo", condicao: "usado", origem: "cliente",
    ano: 2008, preco: 28000, especialidades: ["Cardiologia", "Vascular"],
    transdutores: ["Setorial 4V1c"], garantia: "Vistoria P&B disponível",
    descricao: "Anúncio de hospital, saída por renovação de parque. Ideal para quem começa em eco.",
    foto: "acuson-sequoia.webp", credito: "Happi Raphael, CC BY-SA 4.0" },
  { id: 6, marca: "Mindray", modelo: "DC-40", tipo: "fixo", condicao: "novo", origem: "loja",
    ano: 2026, preco: null, especialidades: ["Geral", "Ginecologia/Obstetrícia", "Vascular"],
    transdutores: ["Convexo 3C5P", "Linear 7L4P"], garantia: "12 meses de fábrica",
    descricao: "Novo, com nota fiscal, instalação e treinamento da equipe inclusos." },
  { id: 7, marca: "SonoScape", modelo: "E2", tipo: "portatil", condicao: "novo", origem: "loja",
    ano: 2026, preco: 48500, especialidades: ["Geral", "Veterinário"],
    transdutores: ["Microconvexo C611"], garantia: "12 meses de fábrica",
    descricao: "Portátil leve, ideal para atendimento domiciliar e veterinário." },
];

/* Aba Defeitos. servico = serviço já escolhido no agendamento ("Manutenção corretiva" ou "Conserto de transdutores") */
const DEFEITOS = [
  { grupo: "Imagem", itens: [
    { nome: "Faixas escuras verticais na imagem", servico: "Conserto de transdutores",
      causa: "Elementos do transdutor que pararam de funcionar ou fio partido no cabo.",
      conferir: "Troque de transdutor. Se as faixas sumirem, o problema está no que você tirou." },
    { nome: "Chuvisco ou interferência", servico: "Manutenção corretiva",
      causa: "Ruído da rede elétrica, aterramento ruim ou blindagem do cabo danificada.",
      conferir: "Ligue em outra tomada, longe de outros equipamentos, e veja se melhora." },
    { nome: "Imagem fraca ou escura", servico: "Manutenção corretiva",
      causa: "Transdutor desgastado ou falha nas placas que enviam e recebem o sinal.",
      conferir: "Confira o ganho, a predefinição do exame e a quantidade de gel. Teste outro transdutor." },
    { nome: "Monitor apagado, piscando ou com manchas", servico: "Manutenção corretiva",
      causa: "Defeito no monitor, na iluminação da tela ou no cabo de vídeo.",
      conferir: "Veja o brilho e se as luzes do painel acendem. Se acendem, o defeito tende a ser só no monitor." },
  ] },
  { grupo: "Transdutor", itens: [
    { nome: "Lente rachada, descolando ou com bolhas", servico: "Conserto de transdutores",
      causa: "Queda, desgaste ou produto de limpeza inadequado.",
      conferir: "Pare de usar este transdutor: a rachadura deixa entrar gel e traz risco ao paciente." },
    { nome: "Cabo com a capa rompida", servico: "Conserto de transdutores",
      causa: "Cabo dobrado, esticado ou prensado pelas rodas do aparelho.",
      conferir: "Pare de usar e não cubra com fita: há risco de choque." },
    { nome: "Imagem some ao mexer no cabo", servico: "Conserto de transdutores",
      causa: "Fio partido por dentro do cabo ou mau contato no conector.",
      conferir: "Com o aparelho desligado, encaixe o conector de novo e teste." },
    { nome: "Aparelho não reconhece o transdutor", servico: "Conserto de transdutores",
      causa: "Conector sujo, pino torto ou defeito na entrada do aparelho.",
      conferir: "Com o aparelho desligado, olhe os pinos e teste em outra entrada." },
  ] },
  { grupo: "Energia", itens: [
    { nome: "Não liga", servico: "Manutenção corretiva",
      causa: "Fonte de alimentação, fusível, bateria ou falta de energia na tomada.",
      conferir: "Teste a tomada com outro equipamento e veja a chave geral atrás do aparelho." },
    { nome: "Desliga sozinho ou esquenta demais", servico: "Manutenção corretiva",
      causa: "Filtro de ar entupido, ventilador parado ou fonte com defeito.",
      conferir: "Afaste o aparelho da parede e veja se os filtros estão com poeira." },
  ] },
  { grupo: "Sistema e comandos", itens: [
    { nome: "Trava ou mostra mensagem de erro", servico: "Manutenção corretiva",
      causa: "Falha no disco, na memória, em uma placa ou no programa.",
      conferir: "Fotografe a mensagem antes de reiniciar. O código ajuda no diagnóstico." },
    { nome: "Não salva, não imprime ou não envia exames", servico: "Manutenção corretiva",
      causa: "Disco cheio, falha de rede ou configuração da impressora e do servidor de imagens.",
      conferir: "Veja o espaço livre no disco e se o cabo de rede está conectado." },
    { nome: "Teclas, botões ou trackball não respondem", servico: "Manutenção corretiva",
      causa: "Gel e poeira acumulados ou desgaste dos contatos.",
      conferir: "Limpe por fora com pano seco. Não aplique líquido direto no painel." },
  ] },
];

/* Transdutores e peças */
const PECAS = [
  { nome: "Transdutor convexo", uso: "Abdômen, obstetrícia", icone: "convexo" },
  { nome: "Transdutor linear", uso: "Vascular, mama, tireoide, MSK", icone: "linear" },
  { nome: "Transdutor endocavitário", uso: "Transvaginal, transretal", icone: "endo" },
  { nome: "Transdutor setorial", uso: "Ecocardiograma", icone: "setorial" },
  { nome: "Transdutor volumétrico 3D/4D", uso: "Obstetrícia avançada", icone: "convexo" },
  { nome: "Placas, fontes e baterias", uso: "Reposição e recuperação de placas", icone: "placa" },
];

/* Fotos de terceiros usadas no site (licenças livres do Wikimedia Commons).
   Ao trocar por fotos suas, apague a linha correspondente.                 */
const CREDITOS_FOTOS = [
  ["Ultrassom da capa (recortado, com defeito simulado)", "Goleisureintl", "CC BY 4.0"],
  ["GE Logiq F8", "Harrison Keely", "CC BY 4.0"],
  ["GE Logiq E9", "Cantons-de-l'Est", "CC0"],
  ["GE Voluson 730 Expert", "Kitmondo Marketplace", "CC BY 2.0"],
  ["SonoScape", "Erereony", "CC BY 4.0"],
  ["Siemens Acuson Sequoia", "Happi Raphael", "CC BY-SA 4.0"],
  ["Exame e transdutor em uso", "Wake Tech Community College", "CC0"],
];

/* Ordens de serviço de DEMONSTRAÇÃO (num site real viriam de um sistema).
   etapa: 0 Recebido · 1 Em análise · 2 Orçamento enviado · 3 Em reparo · 4 Pronto para entrega */
const ORDENS_DEMO = {
  "1024": { aparelho: "Philips Affiniti 50 — transdutor C5-1", etapa: 3, atualizado: "16/11/2026",
            obs: "Troca de lente acústica aprovada. Previsão de entrega: 20/11." },
  "1025": { aparelho: "GE Logiq P6 — não liga", etapa: 2, atualizado: "17/11/2026",
            obs: "Orçamento enviado por WhatsApp. Aguardando aprovação." },
  "1026": { aparelho: "Mindray DC-30 — manutenção preventiva", etapa: 4, atualizado: "15/11/2026",
            obs: "Equipamento testado e calibrado. Pronto para retirada ou entrega." },
};
