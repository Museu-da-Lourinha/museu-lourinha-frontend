/**
 * Catálogo da bilheteira própria (fase 1 do plano em docs/PLAN-bilheteira-ifthenpay.md).
 *
 * GERADO a partir da conta do Museu no Regiondo (API pública da loja e do widget
 * de reservas, 01/12/2026): produtos, textos, tipos de bilhete, preços, sessões,
 * lotação e antecedência mínima. Os textos são do Museu e ficam como estão.
 *
 * - O Regiondo não tem versão inglesa destes textos (devolve o PT). Os campos `en`
 *   ficam vazios e a página mostra o PT até o Museu enviar as traduções.
 * - `weekdays` usa a numeração de Date#getDay (0 = domingo).
 * - `capacity` é por sessão (null = sem limite no Regiondo).
 * - `seats` = pessoas que um bilhete ocupa (bilhetes família/grupo contam mais).
 * - Este ficheiro é só o ponto de partida: os dados vivem na base de dados
 *   (tabelas products, ticket_types, closures), carregados com `npm run catalog:seed`
 *   e editados no backoffice (/backoffice/bilheteira/catalogo). Os tipos abaixo são os usados
 *   em todo o código.
 */

export type BookingGroup = "publico" | "escolas";

/** Texto do Museu. `en` só quando houver tradução enviada pelo Museu. */
export type LocalizedText = { pt: string; en?: string };

export type Ticket = {
  /** Id da opção no Regiondo (mantido para cruzar vendas durante a transição). */
  id: string;
  name: LocalizedText;
  note?: LocalizedText;
  /** Preço com IVA, em cêntimos. */
  priceCents: number;
  minQty: number;
  maxQty: number;
  seats: number;
  /** false = já não se vende (mantém-se por causa das encomendas antigas). */
  active?: boolean;
  /** Pacote: bilhetes individuais que substitui, { id: quantidade } (ex.: família 2 adultos + 1 criança). */
  covers?: Record<string, number>;
  /** Preço de grupo: bilhetes individuais que pode substituir, a partir de minQty pessoas. */
  groupOf?: string[];
  /** Pede comprovativo na receção. */
  requiresId?: boolean;
};

/** Data ou sessão fechada (sessionStart vazio = dia todo). */
export type Closure = { date: string; sessionStart?: string | null };

export type Session = { start: string; end?: string };

export type Duration = { min: number; max: number; unit: "min" | "h" | "d" };

export type Product = {
  slug: string;
  regiondoId: string;
  group: BookingGroup;
  name: LocalizedText;
  image: string;
  description: LocalizedText[];
  details: LocalizedText[];
  info: LocalizedText[];
  bring: LocalizedText[];
  highlights: LocalizedText[];
  duration?: Duration;
  weekdays: number[];
  sessions: Session[];
  capacity: number | null;
  /** Dias de antecedência mínima para reservar (0 = no próprio dia). */
  leadDays: number;
  tickets: Ticket[];
  active?: boolean;
  /** Datas/sessões fechadas desta visita ou do Museu todo (só as próximas). */
  closures?: Closure[];
};

export const PRODUCTS: Product[] = [
  {
    slug: "visita-simples",
    regiondoId: "212822",
    group: "publico",
    name: { pt: "Visita Simples ao Museu" },
    image: "/img/bilheteira/visita-simples.jpg",
    description: [{ pt: "Prepare-se para descobrir o Museu da Lourinhã, numa experiência envolvente que atravessa milhões de anos de história. Desde o primeiro passo no Jardim Jurássico até às salas de exposição, esta visita convida-o a explorar a riqueza natural e cultural da Lourinhã, dos dinossauros às tradições locais. Ao longo do percurso, poderá visitar as áreas de Paleontologia, Arqueologia e Etnologia, e ainda passar por um dos nossos Laboratórios." }],
    details: [{ pt: "O Museu da Lourinhã disponibiliza as Visitas Simples ao Museu, destinadas ao público em geral. Nestas, os visitantes têm a possibilidade de observar e aprender sobre vários conceitos das áreas da geologia, paleontologia, arqueologia e etnografia." }, { pt: "A Visita Simples ao Museu da Lourinhã inicia-se no Jardim Jurássico, onde os visitantes podem observar várias plantas semelhantes às que existiam no Jurássico. A Visita segue para o Pavilhão de História Natural onde se encontram as exposições de Paleontologia e de Arqueologia. Através da Visita à Exposição de Paleontologia, entitulada \"Aqui nasceu o Atlântico\", os visitantes podem perceber a riqueza paleontológica existente na região e, assim, entender o porquê de a Lourinhã ser apelidada de Capital dos Dinossauros. A Visita à coleção de Arqueologia permite compreender a evolução biológica e cultural humana, com especial destaque para a Pré-história." }, { pt: "Passando à Exposição de Etnologia, os visitantes têm a oportunidade de aprender mais sobre o modo de vida e as principais atividades económicas e socioculturais praticadas na região, desde os finais do século XIX até meados do século XX, abrangendo as áreas da Agricultura e Pescas, Coletividades, Arte Sacra e várias profissões (algumas das quais já se encontram extintas). No pátio os visitantes podem ainda visitar o canto do Ferrador e a Casa Rural." }, { pt: "Na Visita ao Museu da Lourinhã pode ainda explorar espreitar um dos nosso Laboratório de Preparação e Conservação de Fósseis do Museu." }, { pt: "A Visita Simples ao Museu é gratuita para crianças até aos 5 anos de idade." }],
    info: [{ pt: "Para aplicação do Bilhete Família, considera-se \"Criança\" a faixa etária dos 6 aos 11 anos." }],
    bring: [],
    highlights: [{ pt: "A Visita ao Museu da Lourinhã inicia-se com a passagem pelo Jardim Jurássico." }, { pt: "A Visita ao Museu inclui três exposições: Paleontologia, Arqueologia e Etnologia." }, { pt: "Os visitantes podem também passar por um dos nossos Laboratórios para conhecer o trabalho dos paleontólogos;" }, { pt: "A Visita Simples ao Museu é gratuita para crianças até aos 5 anos de idade." }],
    weekdays: [0, 2, 3, 4, 5, 6],
    sessions: [{ start: "10:00", end: "13:00" }, { start: "14:30", end: "18:00" }],
    capacity: null,
    leadDays: 0,
    tickets: [
      { id: "1388860", name: { pt: "Criança dos 6 aos 11 anos" }, note: { pt: "Visita ao Museu" }, priceCents: 300, minQty: 1, maxQty: 20, seats: 1 },
      { id: "1388857", name: { pt: "Adulto (+12 anos)" }, note: { pt: "Visita ao Museu" }, priceCents: 500, minQty: 1, maxQty: 20, seats: 1 },
      { id: "1388861", name: { pt: "Sénior (+65 anos)" }, note: { pt: "Visita ao Museu" }, priceCents: 300, minQty: 1, maxQty: 20, seats: 1 },
      { id: "1388862", name: { pt: "Cartão Jovem / Cartão Estudante" }, note: { pt: "Visita ao Museu * Mediante apresentação de documento comprovativo" }, priceCents: 300, minQty: 1, maxQty: 20, seats: 1 },
      { id: "1388864", name: { pt: "Jornalistas" }, note: { pt: "Visita ao Museu * Mediante apresentação de documento comprovativo" }, priceCents: 0, minQty: 1, maxQty: 20, seats: 1 },
      { id: "1388866", name: { pt: "Grupos (a partir de 10 visitantes)" }, note: { pt: "Visita ao Museu *Preço para grupos com 10 ou mais visitantes." }, priceCents: 300, minQty: 10, maxQty: 20, seats: 1 },
      { id: "1771217", name: { pt: "Bilhete Família: 2 adultos + 1 criança" }, priceCents: 1040, minQty: 1, maxQty: 20, seats: 3 },
      { id: "1771218", name: { pt: "Bilhete Família: 2 adultos + 2 crianças" }, priceCents: 1280, minQty: 1, maxQty: 20, seats: 4 },
      { id: "1771219", name: { pt: "Bilhete Família: 2 adultos + 3 crianças" }, priceCents: 1520, minQty: 1, maxQty: 20, seats: 5 },
      { id: "1771220", name: { pt: "Bilhete Família: 1 adulto + 2 crianças" }, priceCents: 880, minQty: 1, maxQty: 20, seats: 3 },
    ],
  },
  {
    slug: "visita-guiada",
    regiondoId: "221074",
    group: "publico",
    name: { pt: "Visita Guiada ao Museu" },
    image: "/img/bilheteira/visita-guiada.jpg",
    description: [{ pt: "Explore o Museu da Lourinhã com o acompanhamento de um guia e descubra muito mais do que aquilo que está à vista. Nesta visita, cada detalhe é contextualizado, desde o Jardim Jurássico até às exposições de Paleontologia, Arqueologia e Etnologia, com explicações que tornam a experiência mais completa, envolvente e memorável. Fique a conhecer de perto a importância da Lourinhã no mundo dos dinossauros, a evolução da presença humana e as tradições que marcaram a identidade da região." }, { pt: "A realização da Visita Guiada ao Museu está condicionada ao mínimo de 5 visitantes." }],
    details: [{ pt: "O Museu da Lourinhã disponibiliza as Visitas Guiadas ao Museu, destinadas ao público em geral. Nestas, os visitantes têm a possibilidade de observar e aprender sobre vários conceitos das áreas da geologia, paleontologia, arqueologia e etnologia." }, { pt: "A Visita Guiada ao Museu da Lourinhã inicia-se no Jardim Jurássico, onde os visitantes podem observar várias plantas semelhantes às que existiam no Jurássico. A Visita segue para o Pavilhão de História Natural onde se encontram as exposições de Paleontologia e de Arqueologia. Através da Visita à Exposição de Paleontologia, entitulada \"Aqui nasceu o Atlântico\", os visitantes podem perceber a riqueza paleontológica existente na região e, assim, entender o porquê de a Lourinhã ser apelidada de Capital dos Dinossauros. A Visita à coleção de Arqueologia permite compreender a evolução biológica e cultural humana, com especial destaque para a Pré-história." }, { pt: "Passando à Exposição de Etnologia, os visitantes têm a oportunidade de aprender mais sobre o modo de vida e as principais atividades económicas e socioculturais praticadas na região, desde os finais do século XIX até meados do século XX, abrangendo as áreas da Agricultura e Pescas, Coletividades, Arte Sacra e várias profissões (algumas das quais já se encontram extintas). No pátio, os visitantes podem ainda visitar o canto do Ferrador e a Casa Rural." }, { pt: "Na Visita ao Museu da Lourinhã pode ainda passar por um dos nossos Laboratórios de Preparação e Conservação de Fósseis do Museu." }, { pt: "Esta tipologia de Visita requer marcação prévia. A marcação de Visitas está condicionada à disponibilidade e horário de funcionamento do Museu. O número de pessoas por Visita deve estar compreendido entre as 5 e as 25. A Visita Guiada ao Museu é gratuita para crianças até aos 2 anos de idade." }],
    info: [{ pt: "As Visitas Guiadas requerem sempre marcação prévia, efetuando-se dentro do horário de funcionamento do Museu." }, { pt: "A realização da Visita Guiada ao Museu está condicionada ao mínimo de 5 visitantes." }, { pt: "Para aplicação do Bilhete Família, considera-se \"Criança\" a faixa etária dos 6 aos 11 anos." }, { pt: "Visita guiada de 5 a 25 visitantes." }],
    bring: [],
    highlights: [{ pt: "A Visita ao Museu da Lourinhã inicia-se com a passagem pelo Jardim Jurássico." }, { pt: "A Visita ao Museu inclui três exposições: Paleontologia, Arqueologia e Etnologia." }, { pt: "Os visitantes podem também passar por um dos nossos Laboratórios." }, { pt: "A Visita Guiada ao Museu é gratuita para crianças até aos 2 anos de idade." }],
    weekdays: [0, 2, 3, 4, 5, 6],
    sessions: [{ start: "11:00" }, { start: "15:00" }],
    capacity: 50,
    leadDays: 2,
    tickets: [
      { id: "1445020", name: { pt: "Maiores de 12 anos" }, note: { pt: "Visita Guiada ao Museu" }, priceCents: 800, minQty: 5, maxQty: 20, seats: 1 },
      { id: "1445021", name: { pt: "Maiores de 65 anos" }, note: { pt: "Visita Guiada ao Museu" }, priceCents: 600, minQty: 5, maxQty: 20, seats: 1 },
      { id: "1445022", name: { pt: "Cartão Jovem / Cartão Estudante" }, note: { pt: "Visita Guiada ao Museu * Mediante apresentação de documento comprovativo" }, priceCents: 600, minQty: 5, maxQty: 20, seats: 1 },
      { id: "1771215", name: { pt: "Bilhete Família: 2 adultos + 3 crianças" }, priceCents: 2720, minQty: 1, maxQty: 20, seats: 5 },
    ],
  },
  {
    slug: "visita-guiada-grupos",
    regiondoId: "212824",
    group: "publico",
    name: { pt: "Visita Guiada ao Museu (Grupos)" },
    image: "/img/bilheteira/visita-guiada-grupos.jpg",
    description: [{ pt: "O Museu da Lourinhã disponibiliza Visitas Guiadas ao Museu, destinadas ao público em geral. Esta tipologia de Visita permite ao visitante fazer uma \"viagem no tempo\" desde há aproximadamente 252 milhões de anos até à modernidade, ficando a conhecer a riqueza do património da Lourinhã." }],
    details: [{ pt: "O Museu da Lourinhã disponibiliza as Visitas Guiadas ao Museu, destinadas ao público em geral. Nestas, os visitantes têm a possibilidade de observar e aprender sobre vários conceitos das áreas da geologia, paleontologia, arqueologia e etnografia." }, { pt: "A Visita Guiada ao Museu da Lourinhã inicia-se no Jardim Jurássico, onde os visitantes podem observar várias plantas semelhantes às que existiam no Jurássico. A Visita segue para o Pavilhão de História Natural onde se encontram as exposições de Paleontologia e de Arqueologia. Através da Visita à Exposição de Paleontologia, entitulada \"Aqui nasceu o Atlântico\", os visitantes podem perceber a riqueza paleontológica existente na região e, assim, entender o porquê de a Lourinhã ser apelidada de Capital dos Dinossauros. A Visita à coleção de Arqueologia permite compreender a evolução biológica e cultural humana, com especial destaque para a Pré-história." }, { pt: "Passando à Exposição de Etnologia, os visitantes têm a oportunidade de aprender mais sobre o modo de vida e as principais atividades económicas e socioculturais praticadas na região, desde os finais do século XIX até meados do século XX, abrangendo as áreas da Agricultura e Pescas, Coletividades, Arte Sacra e várias profissões (algumas das quais já se encontram extintas). No pátio os visitantes podem ainda visitar o canto do Ferrador e a Casa Rural." }, { pt: "Na Visita ao Museu da Lourinhã é possível, ainda, explorar a Sala Multiusos, onde os visitantes podem experimentar o jogo de realidade virtual, espreitar para o Laboratório de Preparação e Conservação de Fósseis do Museu e ver a Exposição Temporária patente ao público no momento da visita." }, { pt: "Esta tipologia de Visita requer marcação prévia. A marcação de Visitas está condicionada à disponibilidade e horário de funcionamento do Museu. O número de pessoas por Visita deve estar compreendido entre as 10 e as 25." }],
    info: [{ pt: "As Visitas Guiadas requerem sempre marcação prévia, efetuando-se dentro do horário de funcionamento do Museu." }, { pt: "A realização da Visita Guiada está condicionada ao mínimo de 10 visitantes." }, { pt: "Visita guiada de 10 a 90 visitantes." }],
    bring: [],
    highlights: [{ pt: "A Visita ao Museu da Lourinhã inicia-se com a passagem pelo Jardim Jurássico." }, { pt: "A Visita ao Museu inclui três exposições: Paleontologia, Arqueologia e Etnologia." }, { pt: "Os visitantes podem também explorar um dos nossos Laboratórios." }],
    duration: { min: 90, max: 90, unit: "min" },
    weekdays: [0, 2, 3, 4, 5, 6],
    sessions: [{ start: "11:00" }, { start: "15:00" }],
    capacity: 100,
    leadDays: 14,
    tickets: [
      { id: "1388885", name: { pt: "Menores de 2 anos" }, note: { pt: "Visita Guiada ao Museu" }, priceCents: 0, minQty: 1, maxQty: 20, seats: 1 },
      { id: "1388886", name: { pt: "Criança dos 3 aos 5 anos" }, note: { pt: "Visita Guiada ao Museu" }, priceCents: 400, minQty: 1, maxQty: 20, seats: 1 },
      { id: "1388892", name: { pt: "Grupos" }, note: { pt: "Visita Guiada ao Museu * Preço para grupos com 10 ou mais visitantes." }, priceCents: 500, minQty: 1, maxQty: 20, seats: 1 },
    ],
  },
  {
    slug: "visita-guiada-museu-campo",
    regiondoId: "213201",
    group: "publico",
    name: { pt: "Visita Guiada ao Museu e ao Campo" },
    image: "/img/bilheteira/visita-guiada-museu-campo.jpg",
    description: [{ pt: "O Museu da Lourinhã disponibiliza Visitas Guiadas ao Museu e ao Campo, destinadas ao público em geral. Esta tipologia de Visita permite ao visitante fazer uma \"viagem no tempo\" desde há aproximadamente 252 milhões de anos até à atualidade, ficando a conhecer a riqueza do património da Lourinhã." }],
    details: [{ pt: "O Museu da Lourinhã disponibiliza as Visitas Guiadas ao Museu e ao Campo, destinadas ao público em geral. Nestas, os visitantes têm a possibilidade de observar e aprender sobre vários conceitos das áreas da geologia, paleontologia, arqueologia e etnologia." }, { pt: "A Visita Guiada ao Museu da Lourinhã inicia-se no Jardim Jurássico, onde os visitantes podem observar várias plantas semelhantes às que existiam no Jurássico. A Visita segue para o Pavilhão de História Natural onde se encontram as exposições de Paleontologia e de Arqueologia. Através da Visita à Exposição de Paleontologia, entitulada \"Aqui nasceu o Atlântico\", os visitantes podem perceber a riqueza paleontológica existente na região e, assim, entender o porquê de a Lourinhã ser apelidada de Capital dos Dinossauros. A Visita à coleção de Arqueologia permite compreender a evolução biológica e cultural humana, com especial destaque para a Pré-história." }, { pt: "Passando à Exposição de Etnologia, os visitantes têm a oportunidade de aprender mais sobre o modo de vida e as principais atividades económicas e socioculturais praticadas na região, desde os finais do século XIX até meados do século XX, abrangendo as áreas da Agricultura e Pescas, Coletividades, Arte Sacra e várias profissões (algumas das quais já se encontram extintas). No pátio os visitantes podem ainda visitar o canto do Ferrador e a Casa Rural." }, { pt: "Na Visita ao Museu da Lourinhã podem ainda passar no nosso Laboratório de Preparação e Conservação de Fósseis do Museu." }, { pt: "Esta tipologia de Visita requer marcação prévia. A marcação de Visitas está condicionada à disponibilidade e horário de funcionamento do Museu. O número de participantes por Visita deve estar compreendido entre 10 e 25 pessoas." }],
    info: [{ pt: "As Visitas Guiadas requerem sempre marcação prévia, efetuando-se dentro do horário de funcionamento do Museu. A realização das Visitas com a componente de Campo está condicionada às condições climatéricas e ao horário das marés." }, { pt: "A realização da Visita Guiada ao Museu e ao Campo está condicionada ao mínimo de 10 visitantes." }, { pt: "Visita Guiada de 10 a 25 visitantes." }],
    bring: [{ pt: "Os visitantes devem trazer chapéu, protetor solar, água, calçado adequado para caminhada e roupa por camadas, para a componente de Campo." }],
    highlights: [{ pt: "A Visita ao Museu da Lourinhã inicia-se com a passagem pelo Jardim Jurássico." }, { pt: "A Visita ao Museu inclui três exposições: Paleontologia, Arqueologia e Etnologia." }, { pt: "Os visitantes podem também passar num dos nossos Laboratórios de preparação e conservação de fósseis." }, { pt: "As Visitas ao Campo destinam-se ao público em geral, focando-se em diversas temáticas tais como: tectónica de placas, princípios da estratigrafia, ciclo das rochas, entre outras." }],
    duration: { min: 1, max: 1, unit: "d" },
    weekdays: [0, 2, 3, 4, 5, 6],
    sessions: [{ start: "10:00" }],
    capacity: 70,
    leadDays: 4,
    tickets: [
      { id: "1391164", name: { pt: "Visita Guiada ao Museu e ao Campo" }, note: { pt: "Visita Guiada ao Museu e Saída de Campo * Grupos – 10 ou mais visitantes. Requer marcação prévia." }, priceCents: 1250, minQty: 10, maxQty: 50, seats: 1 },
    ],
  },
  {
    slug: "visita-guiada-workshop-paleontologia",
    regiondoId: "213206",
    group: "publico",
    name: { pt: "Visita Guiada ao Museu + Workshop de Paleontologia" },
    image: "/img/bilheteira/visita-guiada-workshop-paleontologia.jpg",
    description: [{ pt: "O Museu da Lourinhã disponibiliza Visitas Guiadas às suas coleções e um Workshop de Paleontologia, destinado ao público em geral. Estes permitem ao visitante fazer uma \"viagem no tempo\" começando há 252 milhões de anos até à atualidade e familiarizar-se com a preparação e conservação de fósseis." }],
    details: [{ pt: "O Museu da Lourinhã disponibiliza o programa de Visita Guiada ao Museu e Workshop de Paleontologia, destinado ao público em geral. Neste, o visitante tem a possibilidade de observar e aprender sobre vários conceitos das áreas da geologia, paleontologia, arqueologia e etnografia. Para além disto, o Workshop de Paleontologia consiste numa oportunidade única de o participante observar e manusear fósseis verdadeiros, ganhar novos conhecimentos, fazer amizades do mundo inteiro e apoiar a preservação do património paleontológico português." }, { pt: "A Visita Guiada ao Museu da Lourinhã inicia-se no Jardim Jurássico, onde os visitantes podem observar várias plantas semelhantes às que existiam no Jurássico. A Visita segue para o Pavilhão de História Natural onde se encontram as exposições de Paleontologia e de Arqueologia. Através da Visita à Exposição de Paleontologia, entitulada \"Aqui nasceu o Atlântico\", os visitantes podem perceber a riqueza paleontológica existente na região e, assim, entender o porquê de a Lourinhã ser apelidada de Capital dos Dinossauros. A Visita à coleção de Arqueologia permite compreender a evolução biológica e cultural humana, com especial destaque para a Pré-história." }, { pt: "Passando à Exposição de Etnologia, os visitantes têm a oportunidade de aprender mais sobre o modo de vida e as principais atividades económicas e socioculturais praticadas na região, desde os finais do século XIX até meados do século XX, abrangendo as áreas da Agricultura e Pescas, Coletividades, Arte Sacra e várias profissões (algumas das quais já se encontram extintas). No pátio os visitantes podem ainda visitar o canto do Ferrador e a Casa Saloia." }, { pt: "Na Visita ao Museu da Lourinhã pode ainda explorar a Sala de Atividades, onde os visitantes podem experimentar o jogo de realidade virtual, espreitar para o Laboratório de Preparação e Conservação de Fósseis do Museu e ver a Exposição Temporária que esteja patente ao público no momento da visita." }, { pt: "A participação neste programa requer marcação prévia. A marcação desta atividade está condicionada à disponibilidade e horário de funcionamento do Museu, sendo possível a marcação à segunda-feira em caso de necessidade. O número de pessoas por atividade não pode exceder as 8." }],
    info: [{ pt: "As Visitas Guiadas requerem sempre marcação prévia, efetuando-se dentro do horário de funcionamento do Museu. Excecionalmente poderão ser realizadas à segunda-feira." }, { pt: "No Workshop de Paleontologia não são permitidos participantes menores de 18 anos, que não estejam acompanhados por um adulto. Caso tenha alergia ao pó, ou o barulho provocado por ferramentas pneumáticas o incomode particularmente, não é aconselhado que participe ou deverá, em alternativa, tomar precauções adicionais." }, { pt: "Máximo de 8 participantes por Workshop." }],
    bring: [],
    highlights: [{ pt: "A Visita ao Museu da Lourinhã inicia-se com a passagem pelo Jardim Jurássico." }, { pt: "A Visita ao Museu inclui três exposições: Paleontologia, Arqueologia e Etnologia." }, { pt: "Os visitantes podem também explorar a nossa Sala Multiusos, onde são promovidas atividades lúdico-pedagógicas, pensadas para o público mais jovem. É-lhes possível, também, espreitar para dentro do nosso Laboratório." }, { pt: "O Workshop de Paleontologia, permitirá aos participantes familiarizarem-se com algumas das técnicas utilizadas na preparação e conservação de fósseis." }],
    duration: { min: 2, max: 3, unit: "h" },
    weekdays: [0, 2, 3, 4, 5, 6],
    sessions: [{ start: "10:00" }],
    capacity: 6,
    leadDays: 4,
    tickets: [
      { id: "1391439", name: { pt: "Adultos" }, note: { pt: "Visita ao Museu (livre) + Workshop de Paleontologia" }, priceCents: 6000, minQty: 1, maxQty: 6, seats: 1 },
      { id: "1391440", name: { pt: "Crianças" }, note: { pt: "Visita ao Museu (livre) + Workshop de Paleontologia" }, priceCents: 4500, minQty: 1, maxQty: 4, seats: 1 },
      { id: "1391453", name: { pt: "Família (2 adultos + até 2 crianças)" }, note: { pt: "Inclui Visita ao Museu (livre) + Workshop de paleontologia para 2 adultos e 1 ou 2 crianças." }, priceCents: 15000, minQty: 1, maxQty: 1, seats: 4 },
      { id: "1391454", name: { pt: "Grupo (até 6 pessoas)" }, note: { pt: "Inclui a Visita ao Museu (livre) + Workshop de paleontologia para 6 pessoas" }, priceCents: 32000, minQty: 1, maxQty: 1, seats: 6 },
    ],
  },
  {
    slug: "visita-simples-escolas",
    regiondoId: "213033",
    group: "escolas",
    name: { pt: "Visita Simples ao Museu (Escolas)" },
    image: "/img/bilheteira/visita-simples-escolas.jpg",
    description: [{ pt: "O Museu da Lourinhã disponibiliza Visitas Simples ao Museu, destinadas a todos os níveis de ensino. Esta tipologia de Visita permite aos alunos interligar os conhecimentos lecionados em sala de aula e aquilo que observam durante a Visita." }],
    details: [{ pt: "O Museu da Lourinhã disponibiliza as Visitas Simples ao Museu para escolas, destinadas a todos os níveis de ensino. Nestas, os alunos têm a possibilidade de observar e aprender mais sobre vários dos conteúdos programáticos lecionados em sala de aula nos diferentes níveis de ensino. Assim, estas Visitas representam uma mais-valia para uma aprendizagem eficaz e divertida por parte dos alunos." }, { pt: "A Visita Simples ao Museu da Lourinhã inicia-se no Jardim Jurássico, onde os alunos podem observar várias plantas semelhantes às que existiam no Jurássico. A Visita segue para o Pavilhão de História Natural onde se encontram as exposições de Paleontologia e de Arqueologia. Através da Visita à Exposição de Paleontologia, os alunos podem rever conceitos dados em sala de aula, como por exemplo a Teoria da Tectónica de Placas, o conceito de fóssil, o processo de fossilização, os conceitos de fóssil de idade e de ambiente, entre outros. A Visita à coleção de Arqueologia permite rever conceitos ligados à História, como a evolução biológica e cultural humana, com especial destaque para a Pré-história." }, { pt: "Passando à Exposição de Etnologia, os alunos têm a oportunidade de aprender mais sobre o modo de vida e as principais atividades económicas e socioculturais praticadas na região, desde os finais do século XIX até meados do século XX, abrangendo as áreas da Agricultura e Pescas, Coletividades, Arte Sacra e várias profissões (algumas das quais já se encontram extintas). No pátio os alunos podem ainda visitar o canto do Ferrador e a Casa Rural." }, { pt: "Na Visita ao Museu da Lourinhã podem ainda passar por um dos nossos Laboratórios de Preparação e Conservação de Fósseis do Museu." }],
    info: [],
    bring: [],
    highlights: [{ pt: "A Visita ao Museu da Lourinhã inicia-se com a passagem pelo Jardim Jurássico." }, { pt: "A Visita ao Museu inclui três exposições: Paleontologia, Arqueologia e Etnologia." }, { pt: "Os alunos podem também explorar a nossa Sala Multiusos, onde são promovidas atividades lúdico-pedagógicas, pensadas para o público mais jovem. É-lhes possível, também passar por um dos nossos Laboratórios." }],
    weekdays: [2, 3, 4, 5],
    sessions: [{ start: "10:00", end: "13:00" }, { start: "14:30", end: "18:00" }],
    capacity: 500,
    leadDays: 0,
    tickets: [
      { id: "1390361", name: { pt: "Visita Simples ao Museu (Escolas)" }, note: { pt: "Preço para Grupos com 10 ou mais visitantes. Requer marcação prévia." }, priceCents: 300, minQty: 1, maxQty: 20, seats: 1 },
    ],
  },
  {
    slug: "visita-guiada-escolas",
    regiondoId: "213199",
    group: "escolas",
    name: { pt: "Visita Guiada ao Museu (Escolas)" },
    image: "/img/bilheteira/visita-guiada-escolas.jpg",
    description: [{ pt: "No Museu, os alunos podem observar, questionar e relacionar diferentes testemunhos do passado para compreender melhor o mundo em que vivem. Uma visita para compreender como a vida, as sociedades e o território mudaram ao longo do tempo. Têm oportunidade de visitar três espaços expositivos: PALEONTOLOGIA que conta a história da vida na Terra através dos fósseis. ARQUEOLOGIAA que explica a evolução humana e os vestígios das comunidades que habitaram o território. ETNOLOGIA, que mostrar os modos de vida, atividades e tradições que construíram a identidade da região" }],
    details: [{ pt: "O Museu da Lourinhã disponibiliza as Visitas Guiadas ao Museu para escolas, destinadas a todos os níveis de ensino. Nestas, os alunos têm a possibilidade de observar e aprender mais sobre vários dos conteúdos programáticos lecionados em sala de aula nos diferentes níveis de ensino. Assim, estas Visitas representam uma mais-valia para uma aprendizagem eficaz e divertida por parte dos alunos." }, { pt: "A Visita Guiada ao Museu da Lourinhã inicia-se no Jardim Jurássico, onde os alunos podem observar várias plantas semelhantes às que existiam no Jurássico. A Visita segue para o Pavilhão de História Natural onde se encontram as exposições de Paleontologia e de Arqueologia. Através da Visita à Exposição de Paleontologia, os alunos podem rever conceitos dados em sala de aula, como por exemplo a Teoria da Tectónica de Placas, o conceito de fóssil, o processo de fossilização, os conceitos de fóssil de idade e de ambiente, entre outros. A Visita à coleção de Arqueologia permite rever conceitos ligados à História, como a evolução biológica e cultural humana, com especial destaque para a Pré-história." }, { pt: "Passando à Exposição de Etnologia, os alunos têm a oportunidade de aprender mais sobre o modo de vida e as principais atividades económicas e socioculturais praticadas na região, desde os finais do século XIX até meados do século XX, abrangendo as áreas da Agricultura e Pescas, Coletividades, Arte Sacra e várias profissões (algumas das quais já se encontram extintas). No pátio os alunos podem ainda visitar o canto do Ferrador e a Casa Rural." }, { pt: "Na Visita ao Museu da Lourinhã os alunos podem ainda passar por um dos nossos Laboratórios de Preparação e Conservação de Fósseis." }, { pt: "Esta tipologia de Visita requer marcação prévia e preenchimento do Formulário de Pedido de Visitas Escolares, presente no site do Museu da Lourinhã." }, { pt: "A marcação de Visitas está condicionada à disponibilidade e horário de funcionamento do Museu, sendo possível a marcação à segunda-feira em caso de necessidade. O número de pessoas por Visita não deve exceder as 90." }],
    info: [{ pt: "As Visitas Guiadas requerem sempre marcação prévia, efetuando-se dentro do horário de funcionamento do Museu. Excecionalmente poderão ser realizadas à segunda-feira." }, { pt: "As Escolas devem preencher o Formulário de Pedido de Visitas Escolares, que se encontra no website do Museu da Lourinhã." }, { pt: "Máximo de 90 participantes." }],
    bring: [],
    highlights: [{ pt: "A Visita ao Museu da Lourinhã inicia-se com a passagem pelo Jardim Jurássico." }, { pt: "A Visita ao Museu inclui três exposições: Paleontologia, Arqueologia e Etnologia." }, { pt: "Os alunos podem também passar por um dos nosso Laboratórios de preparação e conservação de fósseis." }],
    duration: { min: 2, max: 2, unit: "h" },
    weekdays: [2, 3, 4, 5],
    sessions: [{ start: "10:00" }, { start: "15:00" }],
    capacity: 90,
    leadDays: 3,
    tickets: [
      { id: "1391132", name: { pt: "Visita Guiada ao Museu (Escolas)" }, note: { pt: "Preço para Grupos com 10 ou mais visitantes. Requer marcação prévia." }, priceCents: 400, minQty: 1, maxQty: 20, seats: 1 },
    ],
  },
  {
    slug: "visita-guiada-museu-campo-escolas",
    regiondoId: "214727",
    group: "escolas",
    name: { pt: "Visita Guiada ao Museu e ao Campo (Escolas)" },
    image: "/img/bilheteira/visita-guiada-museu-campo-escolas.jpg",
    description: [{ pt: "Nas visitas guiadas ao campo, os alunos têm a oportunidadede observar diretamente a paisagem geológica da região e aplicar,em contexto real, conceitos de Geologia e Paleontologia trabalhadosem sala de aula. Podem observar formações geológicas, interpretar o território e conhecer algumas das descobertas paleontológicas realizadas na região." }, { pt: "No Museu, os alunos podem observar, questionar e relacionar diferentes testemunhos do passado para compreender melhor o mundo em que vivem. Uma visita para compreender como a vida, as sociedadese o território mudaram ao longo do tempo." }],
    details: [{ pt: "O Museu da Lourinhã disponibiliza as Visitas Guiadas ao Museu e ao Campo para escolas, destinadas a alunos a partir do 7º ano de escolaridade. Nestas, os alunos têm a possibilidade de observar e aprender mais sobre vários dos conteúdos programáticos lecionados em sala de aula nos diferentes níveis de ensino. Assim, estas Visitas representam uma mais-valia para uma aprendizagem eficaz e divertida por parte dos alunos." }, { pt: "A Visita Guiada ao Museu da Lourinhã inicia-se no Jardim Jurássico, onde os alunos podem observar várias plantas semelhantes às que existiam no Jurássico. A Visita segue para o Pavilhão de História Natural onde se encontram as exposições de Paleontologia e de Arqueologia. Através da Visita à Exposição de Paleontologia, os alunos podem rever conceitos dados em sala de aula, como por exemplo a Teoria da Tectónica de Placas, o conceito de fóssil, o processo de fossilização, os conceitos de fóssil de idade e de ambiente, entre outros. A Visita à coleção de Arqueologia permite rever conceitos ligados à História, como a evolução biológica e cultural humana, com especial destaque para a Pré-história." }, { pt: "Passando à Exposição de Etnologia, os alunos têm a oportunidade de aprender mais sobre o modo de vida e as principais atividades económicas e socioculturais praticadas na região, desde os finais do século XIX até meados do século XX, abrangendo as áreas da Agricultura e Pescas, Coletividades, Arte Sacra e várias profissões (algumas das quais já se encontram extintas). No pátio os alunos podem ainda visitar o canto do Ferrador e a Casa Rural." }, { pt: "Na Visita ao Museu da Lourinhã é possível, também explorar o Laboratório de Preparação e Conservação de Fósseis do Museu." }, { pt: "Esta tipologia de Visita requer marcação prévia e preenchimento do Formulário de Pedido de Visitas Escolares, presente no site do Museu da Lourinhã." }, { pt: "A marcação de Visitas está condicionada à disponibilidade e horário de funcionamento do Museu, sendo possível a marcação à segunda-feira em caso de necessidade. O número de pessoas por Visita não deve exceder as 90 e esta tipologia de Visita dura uma manhã e uma tarde." }],
    info: [{ pt: "As Visitas Guiadas requerem sempre marcação prévia, efetuando-se dentro do horário de funcionamento do Museu. Excecionalmente poderão ser realizadas à segunda-feira." }, { pt: "As Escolas devem preencher o Formulário de Pedido de Visitas Escolares, presente no website do Museu da Lourinhã." }, { pt: "A realização das Visitas com a componente de Campo está condicionada às condições climatéricas e ao horário das marés." }, { pt: "Máximo de 90 participantes." }],
    bring: [{ pt: "Os visitantes devem trazer chapéu, protetor solar, água, calçado adequado para caminhada e roupa por camadas, para a componente de Campo." }],
    highlights: [{ pt: "A Visita ao Museu da Lourinhã inicia-se com a passagem pelo Jardim Jurássico." }, { pt: "A Visita ao Museu inclui três exposições: Paleontologia, Arqueologia e Etnologia." }, { pt: "Os alunos podem também passar por um dos nossos Laboratórios para verem o trabalho de preparação e preservação de fósseis." }, { pt: "As Visitas ao Campo destinam-se a alunos a partir do 7º ano de escolaridade, focando-se em diversas temáticas lecionadas nos vários níveis de ensino, tais como: tectónica de placas, princípios da estratigrafia, ciclo das rochas, entre outras." }],
    duration: { min: 1, max: 1, unit: "d" },
    weekdays: [2, 3, 4, 5],
    sessions: [{ start: "10:00" }],
    capacity: 90,
    leadDays: 7,
    tickets: [
      { id: "1401199", name: { pt: "Visita Guiada ao Museu e ao Campo (Escolas)" }, note: { pt: "Grupos – 10 ou mais visitantes. Requer marcação prévia." }, priceCents: 1050, minQty: 1, maxQty: 20, seats: 1 },
    ],
  },
  {
    slug: "visita-guiada-campo-escolas",
    regiondoId: "221318",
    group: "escolas",
    name: { pt: "Visita Guiada ao Campo (Escolas)" },
    image: "/img/bilheteira/visita-guiada-campo-escolas.jpg",
    description: [{ pt: "O Museu da Lourinhã disponibiliza Visitas Guiadas ao Campo, destinadas a alunos a partir do 7º ano de escolaridade. Esta tipologia de Visita permite aos alunos interligar os conhecimentos lecionados em sala de aula e aquilo que observam durante a Visita." }],
    details: [{ pt: "O Museu da Lourinhã disponibiliza as Visitas Guiadas ao Campo para escolas, destinadas a alunos a partir do 7º ano de escolaridade. Nestas, os alunos têm a possibilidade de observar e aprender mais sobre vários dos conteúdos programáticos lecionados em sala de aula nos diferentes níveis de ensino. Assim, estas Visitas representam uma mais-valia para uma aprendizagem eficaz e divertida por parte dos alunos." }, { pt: "Esta tipologia de Visita requer marcação prévia e preenchimento do Formulário de Pedido de Visitas Escolares, presente no website do Museu da Lourinhã. A marcação de Visitas está condicionada à disponibilidade e horário de funcionamento do Museu, sendo possível a marcação à segunda-feira, em caso de necessidade. O número de pessoas por Visita não deve exceder as 100 e a Visita tem uma duração prevista de 3 horas (incluindo viagens para, e entre praias)." }],
    info: [{ pt: "As Visitas Guiadas requerem sempre marcação prévia, efetuando-se dentro do horário de funcionamento do Museu. Excecionalmente poderão ser realizadas à segunda-feira." }, { pt: "As Escolas devem preencher o Formulário de Pedido de Visitas Escolares, presente no website do Museu da Lourinhã." }, { pt: "A realização das Visitas com a componente de Campo está condicionada às condições climatéricas e ao horário das marés." }, { pt: "Máximo de 100 participantes." }],
    bring: [{ pt: "Os visitantes devem trazer chapéu, protetor solar, água, calçado adequado para caminhada e roupa por camadas." }],
    highlights: [{ pt: "As Visitas ao Campo destinam-se a alunos a partir do 7º ano de escolaridade." }, { pt: "Os locais visitados são duas praias da região, com elevada revelância geológica e paleontológica." }, { pt: "Nestas Visitas são abordadas diversas temáticas lecionadas nos vários níveis de ensino, tais como: tectónica de placas, princípios da estratigrafia, ciclo das rochas, entre outras." }],
    weekdays: [2, 3, 4, 5],
    sessions: [{ start: "09:30" }],
    capacity: 100,
    leadDays: 7,
    tickets: [
      { id: "1446394", name: { pt: "Visita Guiada ao Campo (Escolas)" }, priceCents: 625, minQty: 1, maxQty: 20, seats: 1 },
    ],
  },
  {
    slug: "programa-especial-escolas",
    regiondoId: "213032",
    group: "escolas",
    name: { pt: "Programa Especial Escolas - Museu, Dino Parque e Campo" },
    image: "/img/bilheteira/programa-especial-escolas.jpg",
    description: [{ pt: "O Programa Especial Escolas, é destinados a alunos a partir do 7º ano, e permite-lhes interligar os conhecimentos lecionados em sala de aula e aquilo que observam durante as Visitas." }, { pt: "Uma experiêncai completa que inclui:" }, { pt: "Visita ao Museu da Lourinhã - Uma visita guiada às coleções do Museu e contacto com o trabalhode preparação de fósseis. Uma experiência que liga a sala de aula ao território e à investigaçãocientífica." }, { pt: "Campo | Praia do Caniçal - Visita que permite a Observação e interpretação de elementos geológicos e paleontológicos." }, { pt: "Dino Parque Lourinhã - Uma visita guiada ao núcleo museológico do Museu, intitulado“Dinossauros da Lourinhã.”" }],
    details: [{ pt: "O Museu da Lourinhã disponibiliza o Programa Especial Escolas, destinado a alunos a partir do 7º ano de escolaridade. Nestas Visitas, os alunos têm a possibilidade de observar e aprender mais sobre vários dos conteúdos programáticos lecionados em sala de aula nos diferentes níveis de ensino. Assim, estas Visitas representam uma mais-valia para uma aprendizagem eficaz e divertida por parte dos alunos." }, { pt: "A Visita Guiada ao Museu da Lourinhã inicia-se no Jardim Jurássico, onde os alunos podem observar várias plantas semelhantes às que existiam no Jurássico. A Visita segue para o Pavilhão de História Natural onde se encontram as exposições de Paleontologia e de Arqueologia. Através da Visita à Exposição de Paleontologia, os alunos podem rever conceitos dados em sala de aula, como por exemplo a Teoria da Tectónica de Placas, o conceito de fóssil, o processo de fossilização, os conceitos de fóssil de idade e de ambiente, entre outros. A Visita à coleção de Arqueologia permite rever conceitos ligados à História, como a evolução biológica e cultural humana, com especial destaque para a Pré-história." }, { pt: "Passando à Exposição de Etnologia, os alunos têm a oportunidade de aprender mais sobre o modo de vida e as principais atividades económicas e socioculturais praticadas na região, desde os finais do século XIX até meados do século XX, abrangendo as áreas da Agricultura e Pescas, Coletividades, Arte Sacra e várias profissões (algumas das quais já se encontram extintas). No pátio os alunos podem ainda visitar o canto do Ferrador e a Casa Rural." }, { pt: "Na Visita ao Museu da Lourinhã os alunos podem ainda observar um dos nossos Laboratório de Preparação e Conservação de Fósseis do Museu." }, { pt: "Esta tipologia de Visita requer marcação prévia e preenchimento do Formulário de Pedido de Visitas Escolares. A marcação de Visitas está condicionada à disponibilidade e horário de funcionamento do Museu, sendo possível a marcação à segunda-feira em caso de necessidade. A componente de Campo está condicionada às condições climatéricas e ao horário das marés. O número de pessoas por Visita não deve exceder as 90." }, { pt: "O valor do Programa é de 19€ por aluno." }, { pt: "Por cada 10 alunos, um professor tem 1 bilhete gratuito. Os restantes professores/auxiliares, têm 1 euro de desconto sobre o preço de tabela." }],
    info: [{ pt: "As Visitas Guiadas requerem sempre marcação prévia, efetuando-se dentro do horário de funcionamento do Museu. Excecionalmente poderão ser realizadas à segunda-feira." }, { pt: "As Escolas devem preencher o Formulário de Pedido de Visitas Escolares, presente no website do Museu da Lourinhã." }, { pt: "A realização das Visitas com a componente de Campo está condicionada às condições climatéricas e ao horário das marés." }, { pt: "O valor do Pacote é de 19€ por aluno." }, { pt: "Por cada 10 alunos, um professor tem 1 bilhete gratuito. Os restantes professores/auxiliares, têm 1 euro de desconto sobre o preço de tabela." }, { pt: "Máximo de 90 participantes." }],
    bring: [{ pt: "Os visitantes devem trazer chapéu, protetor solar, água, calçado adequado para caminhada e roupa por camadas, para a componente de Campo." }],
    highlights: [{ pt: "A Visita ao Museu da Lourinhã inicia-se com a passagem pelo Jardim Jurássico." }, { pt: "A Visita ao Museu inclui três exposições: Paleontologia, Arqueologia e Etnologia." }, { pt: "Os alunos podem passar por um dos nossos Laboratórios de preparação e conservação de fóssies." }, { pt: "A visita guiada à exposição do Museu da Lourinhã, localizada no Dino Parque, mostra os fósseis de dinossauros e outros achados encontrados na região." }, { pt: "As Visitas ao Campo destinam-se a alunos a partir do 7º ano de escolaridade, focando-se em diversas temáticas lecionadas nos vários níveis de ensino, tais como: tectónica de placas, princípios da estratigrafia, ciclo das rochas, entre outras." }],
    duration: { min: 1, max: 1, unit: "d" },
    weekdays: [2, 3, 4, 5],
    sessions: [{ start: "10:00" }],
    capacity: 90,
    leadDays: 7,
    tickets: [
      { id: "1390351", name: { pt: "Pacote Especial Escolas (Museu, Dinoparque e Campo)" }, note: { pt: "Grupos – 10 ou mais visitantes. Requer marcação prévia. Por cada 10 alunos, um professor tem 1 bilhete gratuito. Os restantes professores/auxiliares, têm 1 euro de desconto sobre preço tabela. O preço por aluno fica por 11,00€, se o pagamento da visita for efetuado até 72h antes da visita. ------ Nesta visita está incluída : * Visita guiada ao Museu da Lourinhã; * Visita a 1 praia; * Entrada no Dino parque Lourinhã com visita guiada aos fósseis." }, priceCents: 1900, minQty: 1, maxQty: 20, seats: 1 },
    ],
  },
];
