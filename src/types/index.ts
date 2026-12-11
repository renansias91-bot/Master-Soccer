export type CategoriaBase = 'SUB-15' | 'SUB-16' | 'SUB-17' | string;

export type PosicaoAtleta =
  | 'Goleiro'
  | 'Zagueiro'
  | 'Lateral Direito'
  | 'Lateral Esquerdo'
  | 'Volante'
  | 'Meio-Campista'
  | 'Ponta Direita'
  | 'Ponta Esquerda'
  | 'Centroavante';

export type PernaDominante = 'Destro' | 'Canhoto' | 'Ambidestro';

export type StatusAtleta = 'Ativo' | 'Departamento Médico' | 'Transição' | 'Suspenso';

export interface Atleta {
  id: string;
  nome: string; // Nome Completo do atleta
  nomeCompleto?: string; // Nome civil completo para documentos oficiais / súmula
  apelido?: string; // Apelido para campinho e estratégia
  documento?: string; // Identidade / RG / CPF (compatibilidade com súmula)
  rg?: string; // Identidade / RG
  cpf?: string; // CPF do atleta
  categoria: CategoriaBase;
  posicao: PosicaoAtleta | '';
  numeroCamisa?: number;
  dataNascimento: string; // YYYY-MM-DD
  pernaDominante: PernaDominante;
  altura?: number; // em cm
  peso?: number; // em kg
  nomeResponsavel?: string; // Nome do Responsável Financeiro
  telefoneResponsavel?: string; // Telefone do Responsável
  status: StatusAtleta;
  dataCadastro: string;
  fotoUrl?: string;
  docAtestadoOk?: boolean;
  docRgAutenticadaOk?: boolean;
}

export interface NotasPilares {
  tecnica: number; // 1 a 10
  tatica: number; // 1 a 10
  fisica: number; // 1 a 10
  mental: number; // 1 a 10
  disciplinar: number; // 1 a 10
}

export interface ObservacoesPilares {
  tecnica?: string;
  tatica?: string;
  fisica?: string;
  mental?: string;
  disciplinar?: string;
}

export const POSICOES_JOGO = [
  'Goleiro',
  'Zagueiro',
  'Lateral Direita',
  'Lateral Esquerdo',
  'Volante (5)',
  'Linha de 2',
  'Lado de Losango',
  'Linha de 3',
  'Meia (10)',
  'Atacante',
] as const;

export type PosicaoJogo = (typeof POSICOES_JOGO)[number] | string;

export interface AtletaEscalado {
  atletaId: string;
  titular: boolean; // true = Titular, false = Reserva
  posicaoJogo: string; // Ex: 'Goleiro', 'Volante (5)', etc.
  posicaoSlot?: string; // Slot exato no campinho (ex: 'GOL', 'ZAG1', 'ATA_E', etc.)
}

export interface AvaliacaoJogo {
  id: string;
  atletaId: string;
  categoria: CategoriaBase;
  dataJogo: string; // YYYY-MM-DD ou DD/MM/AAAA
  adversario: string;
  competicao: string;
  minutosJogados: number; // total somado (1º tempo + 2º tempo)
  minutos1Tempo?: number; // minutos jogados no 1º tempo
  minutos2Tempo?: number; // minutos jogados no 2º tempo
  resultado?: string; // ex: "3 x 1" ou "V 2x0"
  titular: boolean;
  posicaoJogo?: string; // Posição que atuou na partida
  gols?: number;
  assistencias?: number;
  cartoesAmarelos?: number;
  cartaoVermelho?: boolean;
  notas: NotasPilares;
  notaGeral: number; // média calculada (1 a 10)
  observacoes: string; // detalhes adicionais de progresso e desenvolvimento
  observacoesPorPilar?: ObservacoesPilares; // observação isolada por quesito
  jogoAgendaId?: string; // ID do jogo vinculado na Agenda de Jogos
  pontosFortes?: string[];
  pontosMelhoria?: string[];
  pontosPositivosTexto?: string;
  pontosMelhorarTexto?: string;
  avaliador?: string;
}

export const TAGS_DESTAQUE_DISPONIVEIS = [
  'Visão de jogo',
  'Passe vertical',
  'Finalização precisa',
  'Velocidade e arranque',
  'Drible 1x1',
  'Força',
  'Bolas paradas',
  'Liderança',
  'Passe entre linhas',
  'Retorno defensivo',
  'Realizou pisada',
  'Terminou as jogadas',
] as const;

export const TAGS_ATENCAO_DISPONIVEIS = [
  'Uso do pé não dominante',
  'Paciência na linha de impedimento',
  'Intensidade no 2º tempo',
  'Controle emocional sob pressão',
  'Comunicação em campo',
  'Jogo aéreo / Cabeceio',
  'Proteção de bola de costas',
  'Perda de bola na saída',
  'Cobertura defensiva',
  'Concentração',
  'Fora da zona 14',
  'Pisar na área',
] as const;

export const TAGS_DESTAQUE_GOLEIRO = [
  'Saída de gol segura',
  'Defesa 1x1',
  'Posicionamento',
  'Jogo com os pés',
  'Reposição rápida',
  'Leitura do jogo / Antecipação',
  'Defesa de bola aérea / Cruzamento',
  'Reflexo / Defesa difícil',
  'Comunicação com a defesa',
  'Pênalti defendido',
  'Concentração o jogo todo',
  'Saída em bola parada',
] as const;

export const TAGS_ATENCAO_GOLEIRO = [
  'Saída indecisa',
  'Reposição lenta',
  'Posicionamento adiantado / atrasado',
  'Rebote para o meio',
  'Falha em bola aérea',
  'Jogo com os pés inseguro',
  'Pouca comunicação',
  'Reposição mal direcionada',
  'Não segurou bola defensável',
  'Falha na saída em cruzamento',
  'Desconcentração',
  'Não orientou a barreira',
] as const;

export const isPosicaoGoleiro = (posicao?: string, slot?: string): boolean => {
  const s = (slot || '').trim().toUpperCase();
  if (s === 'GOL' || s.startsWith('GOL')) return true;
  const p = (posicao || '').trim().toUpperCase();
  return p === 'GOL' || p.includes('GOLEIR');
};

export type TipoJogo = 'Amistoso' | 'Campeonato' | 'Torneio' | string;

export interface UniformeJogoConfig {
  todasAsBlusas: boolean;
  camisas: ('azul' | 'branca')[];
  shorts: ('azul' | 'branco' | 'preto')[];
  meioes: ('azul' | 'branco' | 'preto')[];
}

export interface JogoAgenda {
  id: string;
  adversario: string; // ex: "vs Brescia" ou "Brescia"
  timeCasa?: string; // ex: "Master Soccer"
  fase?: string; // ex: "Fase de Grupos", "Semifinal", "Final"
  dataJogo: string; // YYYY-MM-DD ou DD/MM/AAAA
  hora?: string; // ex: "09:00"
  categoria: CategoriaBase;
  local?: string; // ex: "CT Ninho do Galo", "Campo 1"
  tipo: TipoJogo; // Amistoso, Campeonato, Torneio, Copa, etc. (livre para digitar)
  taxaArbitragem?: number; // Taxa de arbitragem da partida em R$
  uniforme?: string; // ex: "LEVAR CAMISA AZUL, SHORT PRETO, MEIÃO BRANCO"
  uniformeConfig?: UniformeJogoConfig;
  placar?: string; // ex: "2 x 1"
  realizado?: boolean; // true se o jogo já aconteceu
  observacoesGerais?: string;
  criadoEm?: string;
  escalacao?: Record<string, AtletaEscalado>; // atletaId -> escalação do atleta para este jogo
  formacao?: string; // ex: '4-4-2 Losango'
}

export type TipoMedidaTesteFisico = 'cronometro' | 'distancia' | 'numero';

export interface ModeloTesteFisico {
  id: string;
  nome: string;
  tipoMedida: TipoMedidaTesteFisico;
  unidade?: string; // 's', 'cm', 'm', 'rep'
  criadoEm?: string;
}

export interface ResultadoTestePersonalizado {
  testeId: string;
  nome: string;
  tipoMedida: TipoMedidaTesteFisico;
  unidade?: string;
  valor: number;
}

export interface TesteFisicoAtleta {
  id: string;
  atletaId: string;
  data: string; // DD/MM/AAAA
  categoria: CategoriaBase;
  velocidade30m?: number; // seg (média oficial, ex: 3.95)
  velocidadeTentativa1?: number; // seg (tentativa 1)
  velocidadeTentativa2?: number; // seg (tentativa 2)
  saltoVertical?: number; // cm (ex: 46)
  resistenciaYoYo?: number; // metros (ex: 1200)
  agilidadeShuttle?: number; // seg (ex: 4.8)
  flexibilidadeBanco?: number; // legado
  estatura?: number; // cm
  massaCorporal?: number; // kg
  resultadosPersonalizados?: Record<string, ResultadoTestePersonalizado>;
  observacoes?: string;
  avaliador?: string;
}

export interface EstatisticasAtleta {
  totalJogos: number;
  minutosTotais: number;
  mediaGeral: number;
  mediasPilares: NotasPilares;
  melhorPilar: { nome: string; nota: number };
  pilarAtencao: { nome: string; nota: number };
}

// ==========================================
// MÓDULO FINANCEIRO
// ==========================================

export type MesAno =
  | 'JAN'
  | 'FEV'
  | 'MAR'
  | 'ABR'
  | 'MAI'
  | 'JUN'
  | 'JUL'
  | 'AGO'
  | 'SET'
  | 'OUT'
  | 'NOV'
  | 'DEZ';

export const MESES_DO_ANO: { id: MesAno; label: string; nomeCompleto: string }[] = [
  { id: 'JAN', label: 'JAN', nomeCompleto: 'Janeiro' },
  { id: 'FEV', label: 'FEV', nomeCompleto: 'Fevereiro' },
  { id: 'MAR', label: 'MAR', nomeCompleto: 'Março' },
  { id: 'ABR', label: 'ABR', nomeCompleto: 'Abril' },
  { id: 'MAI', label: 'MAI', nomeCompleto: 'Maio' },
  { id: 'JUN', label: 'JUN', nomeCompleto: 'Junho' },
  { id: 'JUL', label: 'JUL', nomeCompleto: 'Julho' },
  { id: 'AGO', label: 'AGO', nomeCompleto: 'Agosto' },
  { id: 'SET', label: 'SET', nomeCompleto: 'Setembro' },
  { id: 'OUT', label: 'OUT', nomeCompleto: 'Outubro' },
  { id: 'NOV', label: 'NOV', nomeCompleto: 'Novembro' },
  { id: 'DEZ', label: 'DEZ', nomeCompleto: 'Dezembro' },
];

export interface ItemCompeticaoTaxa {
  id: string;
  nome: string;
  valor?: number; // mantido para compatibilidade retroativa
  valorInscricao: number; // Taxa de Inscrição (única por competição)
  valorJogo: number; // Taxa de Jogo (por jogo)
  tipo: 'competicao' | 'taxa_jogo';
  categoria?: string; // SUB-15, SUB-16, SUB-17 ou 'TODAS'
  descricao?: string;
  criadoEm?: string;
}

export interface DebitoInscricaoAtleta {
  id: string;
  competicaoId?: string;
  competicaoNome: string;
  valor: number; // valor congelado na geração do débito (fallback se competição não existir)
  valorEspecifico?: number; // valor específico do atleta (substitui o valor geral)
  isento?: boolean; // se true, inscrição deste atleta = R$ 0,00
  pago: boolean;
  jogoOrigemId?: string;
  criadoEm: string;
  pagoEm?: string;
}

export interface DebitoTaxaJogoAtleta {
  id: string;
  jogoId: string;
  competicaoId?: string;
  competicaoNome: string;
  dataJogo: string;
  adversario: string;
  valor: number; // valor congelado na geração do débito (fallback se competição não existir)
  valorEspecifico?: number; // valor específico do atleta (substitui o valor geral)
  isento?: boolean; // se true, taxa de jogo deste atleta = R$ 0,00
  pago: boolean;
  criadoEm: string;
  pagoEm?: string;
}

export interface RegistroFinanceiroAtleta {
  atletaId: string;
  valorMensalidadePadrao?: number; // padrão ex: 150
  valorMensalidadeEspecifico?: number; // valor específico da mensalidade deste atleta
  mensalidadeIsenta?: boolean; // se true, mensalidade = R$ 0,00 e não cobra
  mensalidadesPagas: MesAno[]; // Meses pagos ex: ['JAN', 'FEV']
  competicoesPagas: Record<string, boolean>; // legado / compatibilidade
  inscricoes?: DebitoInscricaoAtleta[]; // 1 por competição (ao escalar pela 1ª vez)
  taxasJogo?: DebitoTaxaJogoAtleta[]; // 1 por jogo (ao escalar + avaliar)
  atualizadoEm?: string;
}

export interface ResumoFinanceiroAtleta {
  atletaId: string;
  mensalidadesPagasCount: number; // ex: 5
  mensalidadesTotalCount: number; // 12
  competicoesPagasCount: number; // ex: 2
  competicoesTotalCount: number; // ex: 4
  totalPago: number; // R$ soma
  totalDevendo: number; // R$ pendente
}

export interface LancamentoArbitragemJogo {
  id: string; // `arb-${jogoId}`
  jogoId: string;
  competicaoNome: string;
  fase?: string;
  categoria: string;
  timeCasa?: string;
  adversario: string;
  dataJogo: string;
  hora?: string;
  local?: string;
  valor: number;
  pago: boolean;
  criadoEm: string;
  atualizadoEm?: string;
  pagoEm?: string;
}

export interface Trofeu {
  id: string | number;
  campeonato: string;
  categoria: string;
  resultado: 'campeao' | 'vice';
  ano?: string;
  dataConquista?: string;
}

export type PosicaoPeneira = 'GOL' | 'ZAG' | 'LE' | 'LD' | 'VOL' | 'MEI' | 'ATA';

export interface CandidatoPeneira {
  id: string;
  nome: string;
  posicao: PosicaoPeneira;
  anoNascimento: string;
  categoria: CategoriaBase;
  dataTeste: string; // YYYY-MM-DD ou DD/MM/AAAA
  telefoneResponsavel: string;
  apresentouAtestado: boolean;
  observacao?: string;
  aprovado?: boolean;
  criadoEm?: string;
}
