import { ATLETAS_INICIAIS, AVALIACOES_INICIAIS } from '../data/initialData';
import {
  Atleta,
  AvaliacaoJogo,
  EstatisticasAtleta,
  NotasPilares,
  ItemCompeticaoTaxa,
  DebitoInscricaoAtleta,
  DebitoTaxaJogoAtleta,
  RegistroFinanceiroAtleta,
  ResumoFinanceiroAtleta,
  MesAno,
  MESES_DO_ANO,
  JogoAgenda,
  TesteFisicoAtleta,
  ModeloTesteFisico,
  Trofeu,
  CandidatoPeneira,
  LancamentoArbitragemJogo,
} from '../types';

const STORAGE_KEY_ATLETAS = 'mastersoccer_atletas_v2';
const STORAGE_KEY_AVALIACOES = 'mastersoccer_avaliacoes_v2';
const STORAGE_KEY_CATEGORIAS = 'mastersoccer_categorias_v2';
const STORAGE_KEY_COMPETICOES = 'mastersoccer_competicoes_v2';
const STORAGE_KEY_FINANCEIRO_ATLETAS = 'mastersoccer_financeiro_atletas_v2';
const STORAGE_KEY_FINANCEIRO_ARBITRAGEM = 'mastersoccer_financeiro_arbitragem_v1';
const STORAGE_KEY_VALOR_MENSALIDADE = 'mastersoccer_valor_mensalidade_v2';
const STORAGE_KEY_JOGOS_AGENDA = 'mastersoccer_jogos_agenda_v2';
const STORAGE_KEY_TESTES_FISICOS = 'mastersoccer_testes_fisicos_v2';
const STORAGE_KEY_MODELOS_TESTES_FISICOS = 'mastersoccer_modelos_testes_fisicos_v1';
const STORAGE_KEY_TROFEUS = 'mastersoccer_trofeus_v2';
const STORAGE_KEY_PENEIRAS = 'mastersoccer_peneiras_v1';
const STORAGE_KEY_TEMPORADA_ATUAL = 'mastersoccer_temporada_atual_v1';

export const TROFEUS_PADRAO: Trofeu[] = [
  { id: 1, campeonato: 'Liga Nacional 2024', categoria: 'Sub-20', resultado: 'campeao' },
  { id: 2, campeonato: 'Copa Regional 2024', categoria: 'Profissional', resultado: 'vice' },
];

export const CATEGORIAS_PADRAO = ['SUB-15', 'SUB-16', 'SUB-17'];

export const normalizarNomeCompeticao = (nome: string): string =>
  (nome || '').trim().toLowerCase().replace(/\s+/g, ' ');

export const normalizarCompeticao = (
  c: Partial<ItemCompeticaoTaxa> & { id: string; nome: string }
): ItemCompeticaoTaxa => {
  const legadoValor = Number(c.valor) || 0;
  const isLegacyTaxaJogo = c.tipo === 'taxa_jogo';

  const valorInscricao =
    c.valorInscricao !== undefined && !isNaN(Number(c.valorInscricao))
      ? Number(c.valorInscricao)
      : isLegacyTaxaJogo
      ? 0
      : legadoValor;

  const valorJogo =
    c.valorJogo !== undefined && !isNaN(Number(c.valorJogo))
      ? Number(c.valorJogo)
      : isLegacyTaxaJogo
      ? legadoValor
      : 0;

  return {
    id: c.id,
    nome: (c.nome || '').trim(),
    valor: valorInscricao,
    valorInscricao,
    valorJogo,
    tipo: c.tipo || 'competicao',
    categoria: c.categoria || 'TODAS',
    descricao: c.descricao || '',
    criadoEm: c.criadoEm || '',
  };
};

export const encontrarCompeticaoFinanceiro = (
  competicoes: ItemCompeticaoTaxa[],
  nomeCompeticao: string,
  categoriaJogo?: string
): ItemCompeticaoTaxa | undefined => {
  const alvo = normalizarNomeCompeticao(nomeCompeticao);
  if (!alvo) return undefined;

  const mesmasComps = competicoes.filter((c) => normalizarNomeCompeticao(c.nome) === alvo);
  if (mesmasComps.length === 0) return undefined;

  if (categoriaJogo) {
    const porCat = mesmasComps.find((c) => c.categoria === categoriaJogo);
    if (porCat) return porCat;
  }

  const todas = mesmasComps.find((c) => !c.categoria || c.categoria === 'TODAS');
  return todas || mesmasComps[0];
};

export const resolverValorMensalidadeAtleta = (
  registro: RegistroFinanceiroAtleta,
  valorMensalidadeGeral: number
): number => {
  if (registro.mensalidadeIsenta) return 0;
  if (
    registro.valorMensalidadeEspecifico !== undefined &&
    registro.valorMensalidadeEspecifico !== null &&
    !isNaN(Number(registro.valorMensalidadeEspecifico))
  ) {
    return Math.max(0, Number(registro.valorMensalidadeEspecifico));
  }
  if (
    registro.valorMensalidadePadrao !== undefined &&
    registro.valorMensalidadePadrao !== null &&
    !isNaN(Number(registro.valorMensalidadePadrao))
  ) {
    return Math.max(0, Number(registro.valorMensalidadePadrao));
  }
  return Math.max(0, Number(valorMensalidadeGeral) || 150);
};

export const resolverValorInscricaoAtleta = (
  insc: DebitoInscricaoAtleta,
  competicoes: ItemCompeticaoTaxa[],
  categoriaAtleta?: string
): number => {
  if (insc.isento) return 0;
  if (
    insc.valorEspecifico !== undefined &&
    insc.valorEspecifico !== null &&
    !isNaN(Number(insc.valorEspecifico))
  ) {
    return Math.max(0, Number(insc.valorEspecifico));
  }
  const compPorId = insc.competicaoId
    ? competicoes.find((c) => c.id === insc.competicaoId)
    : undefined;
  const comp =
    compPorId || encontrarCompeticaoFinanceiro(competicoes, insc.competicaoNome, categoriaAtleta);
  if (comp) {
    return Math.max(0, Number(comp.valorInscricao ?? comp.valor ?? 0) || 0);
  }
  return Math.max(0, Number(insc.valor) || 0);
};

export const resolverValorTaxaJogoAtleta = (
  taxa: DebitoTaxaJogoAtleta,
  competicoes: ItemCompeticaoTaxa[],
  categoriaAtleta?: string
): number => {
  if (taxa.isento) return 0;
  if (
    taxa.valorEspecifico !== undefined &&
    taxa.valorEspecifico !== null &&
    !isNaN(Number(taxa.valorEspecifico))
  ) {
    return Math.max(0, Number(taxa.valorEspecifico));
  }
  const compPorId = taxa.competicaoId
    ? competicoes.find((c) => c.id === taxa.competicaoId)
    : undefined;
  const comp =
    compPorId || encontrarCompeticaoFinanceiro(competicoes, taxa.competicaoNome, categoriaAtleta);
  if (comp) {
    return Math.max(0, Number(comp.valorJogo ?? 0) || 0);
  }
  return Math.max(0, Number(taxa.valor) || 0);
};

export const normalizarRegistroFinanceiro = (
  reg: RegistroFinanceiroAtleta,
  competicoes: ItemCompeticaoTaxa[] = []
): RegistroFinanceiroAtleta => {
  const inscricoes: DebitoInscricaoAtleta[] = Array.isArray(reg.inscricoes)
    ? reg.inscricoes.map((i) => ({
        ...i,
        valor: Number(i.valor) || 0,
        ...(i.valorEspecifico !== undefined &&
        i.valorEspecifico !== null &&
        !isNaN(Number(i.valorEspecifico))
          ? { valorEspecifico: Math.max(0, Number(i.valorEspecifico)) }
          : { valorEspecifico: undefined }),
        isento: Boolean(i.isento),
        pago: Boolean(i.pago),
      }))
    : [];

  // Migração segura de pagamentos legados marcados manualmente antes do novo modelo
  if (!Array.isArray(reg.inscricoes) && reg.competicoesPagas) {
    for (const [compId, pago] of Object.entries(reg.competicoesPagas)) {
      if (!pago) continue;
      const comp = competicoes.find((c) => c.id === compId);
      if (!comp) continue;
      const jaTem = inscricoes.some(
        (i) =>
          i.competicaoId === comp.id ||
          normalizarNomeCompeticao(i.competicaoNome) === normalizarNomeCompeticao(comp.nome)
      );
      if (!jaTem) {
        inscricoes.push({
          id: `insc-${comp.id}`,
          competicaoId: comp.id,
          competicaoNome: comp.nome,
          valor: Number(comp.valorInscricao ?? comp.valor ?? 0),
          pago: true,
          criadoEm: reg.atualizadoEm || new Date().toISOString(),
          pagoEm: reg.atualizadoEm || new Date().toISOString(),
        });
      }
    }
  }

  const taxasJogo: DebitoTaxaJogoAtleta[] = Array.isArray(reg.taxasJogo)
    ? reg.taxasJogo.map((t) => ({
        ...t,
        valor: Number(t.valor) || 0,
        ...(t.valorEspecifico !== undefined &&
        t.valorEspecifico !== null &&
        !isNaN(Number(t.valorEspecifico))
          ? { valorEspecifico: Math.max(0, Number(t.valorEspecifico)) }
          : { valorEspecifico: undefined }),
        isento: Boolean(t.isento),
        pago: Boolean(t.pago),
      }))
    : [];

  return {
    ...reg,
    valorMensalidadeEspecifico:
      reg.valorMensalidadeEspecifico !== undefined &&
      reg.valorMensalidadeEspecifico !== null &&
      !isNaN(Number(reg.valorMensalidadeEspecifico))
        ? Math.max(0, Number(reg.valorMensalidadeEspecifico))
        : undefined,
    mensalidadeIsenta: Boolean(reg.mensalidadeIsenta),
    mensalidadesPagas: Array.isArray(reg.mensalidadesPagas) ? reg.mensalidadesPagas : [],
    competicoesPagas:
      reg.competicoesPagas && typeof reg.competicoesPagas === 'object' ? reg.competicoesPagas : {},
    inscricoes,
    taxasJogo,
  };
};

export const COMPETICOES_PADRAO: ItemCompeticaoTaxa[] = [
  {
    id: 'comp-ferj',
    nome: 'FERJ',
    valor: 150,
    valorInscricao: 150,
    valorJogo: 0,
    tipo: 'competicao',
    categoria: 'TODAS',
  },
  {
    id: 'comp-liga-metro',
    nome: 'LIGA METROPOLITANA',
    valor: 120,
    valorInscricao: 120,
    valorJogo: 0,
    tipo: 'competicao',
    categoria: 'TODAS',
  },
  {
    id: 'comp-bs',
    nome: 'BS',
    valor: 100,
    valorInscricao: 100,
    valorJogo: 0,
    tipo: 'competicao',
    categoria: 'TODAS',
  },
  {
    id: 'comp-spat',
    nome: 'SPAT',
    valor: 100,
    valorInscricao: 100,
    valorJogo: 0,
    tipo: 'competicao',
    categoria: 'TODAS',
  },
];

export const JOGOS_AGENDA_PADRAO: JogoAgenda[] = [
  // Próximos Jogos
  {
    id: 'jogo-brescia-prox',
    adversario: 'vs Brescia',
    dataJogo: '14/11/2026',
    hora: '09:00',
    categoria: 'SUB-15',
    local: 'CT Ninho do Galo',
    tipo: 'Campeonato',
    realizado: false,
  },
  {
    id: 'jogo-tigres-prox',
    adversario: 'vs Tigres',
    dataJogo: '21/11/2026',
    hora: '10:30',
    categoria: 'SUB-16',
    local: 'Estádio Municipal',
    tipo: 'Torneio',
    realizado: false,
  },
  {
    id: 'jogo-vila-prox',
    adversario: 'vs Atlético Vila',
    dataJogo: '28/11/2026',
    hora: '14:00',
    categoria: 'SUB-17',
    local: 'Arena Carioca',
    tipo: 'Amistoso',
    realizado: false,
  },
  // Jogos que já aconteceram
  {
    id: 'jogo-brescia-passado',
    adversario: 'vs Brescia',
    dataJogo: '04/11/2026',
    hora: '09:00',
    categoria: 'SUB-15',
    local: 'Campo Master Soccer',
    tipo: 'Campeonato',
    placar: '2 x 1',
    realizado: true,
  },
  {
    id: 'jogo-tigres-passado',
    adversario: 'vs Tigres',
    dataJogo: '28/10/2026',
    hora: '10:00',
    categoria: 'SUB-15',
    local: 'CT Tigres',
    tipo: 'Torneio',
    placar: '3 x 1',
    realizado: true,
  },
  {
    id: 'jogo-vila-passado',
    adversario: 'vs Atlético Vila',
    dataJogo: '21/10/2026',
    hora: '15:00',
    categoria: 'SUB-15',
    local: 'Arena Vila',
    tipo: 'Amistoso',
    placar: '1 x 0',
    realizado: true,
  },
];

export const TESTES_FISICOS_PADRAO: TesteFisicoAtleta[] = [
  {
    id: 'tf-1',
    atletaId: 'atl-1',
    data: '01/11/2026',
    categoria: 'SUB-15',
    velocidade30m: 3.92,
    saltoVertical: 47,
    resistenciaYoYo: 1420,
    agilidadeShuttle: 4.65,
    flexibilidadeBanco: 32,
    estatura: 174,
    massaCorporal: 64,
    observacoes: 'Excelente explosão muscular e tempo de reação.',
    avaliador: 'Prof. Carlos (Prep. Físico)',
  },
  {
    id: 'tf-2',
    atletaId: 'atl-2',
    data: '01/11/2026',
    categoria: 'SUB-15',
    velocidade30m: 4.1,
    saltoVertical: 42,
    resistenciaYoYo: 1680,
    agilidadeShuttle: 4.82,
    flexibilidadeBanco: 30,
    estatura: 178,
    massaCorporal: 68,
    observacoes: 'Destaque no teste de resistência aeróbica.',
    avaliador: 'Prof. Carlos (Prep. Físico)',
  },
];

export const VALOR_MENSALIDADE_PADRAO = 150;

export const storageService = {
  // Categorias
  getCategorias(): string[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_CATEGORIAS);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Erro ao ler categorias do localStorage', e);
    }
    return CATEGORIAS_PADRAO;
  },

  salvarCategorias(categorias: string[]): void {
    localStorage.setItem(STORAGE_KEY_CATEGORIAS, JSON.stringify(categorias));
  },

  // Atletas
  getAtletas(): Atleta[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_ATLETAS);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Erro ao ler atletas do localStorage', e);
    }
    // Semente inicial
    this.salvarAtletas(ATLETAS_INICIAIS);
    return ATLETAS_INICIAIS;
  },

  salvarAtletas(atletas: Atleta[]): void {
    localStorage.setItem(STORAGE_KEY_ATLETAS, JSON.stringify(atletas));
  },

  salvarAtleta(atleta: Atleta): void {
    const atletas = this.getAtletas();
    const index = atletas.findIndex((a) => a.id === atleta.id);
    if (index >= 0) {
      atletas[index] = atleta;
    } else {
      atletas.unshift(atleta);
    }
    this.salvarAtletas(atletas);
  },

  excluirAtleta(id: string): void {
    const atletas = this.getAtletas().filter((a) => a.id !== id);
    this.salvarAtletas(atletas);
    // Também remove avaliações do atleta
    const avaliacoes = this.getAvaliacoes().filter((av) => av.atletaId !== id);
    this.salvarAvaliacoes(avaliacoes);
  },

  // Avaliações de Jogos
  getAvaliacoes(): AvaliacaoJogo[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_AVALIACOES);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Erro ao ler avaliações do localStorage', e);
    }
    this.salvarAvaliacoes(AVALIACOES_INICIAIS);
    return AVALIACOES_INICIAIS;
  },

  salvarAvaliacoes(avaliacoes: AvaliacaoJogo[]): void {
    localStorage.setItem(STORAGE_KEY_AVALIACOES, JSON.stringify(avaliacoes));
  },

  salvarAvaliacao(avaliacao: AvaliacaoJogo): void {
    const avaliacoes = this.getAvaliacoes();
    const index = avaliacoes.findIndex((av) => av.id === avaliacao.id);
    if (index >= 0) {
      avaliacoes[index] = avaliacao;
    } else {
      avaliacoes.unshift(avaliacao);
    }
    this.salvarAvaliacoes(avaliacoes);
  },

  excluirAvaliacao(id: string): void {
    const avaliacoes = this.getAvaliacoes().filter((av) => av.id !== id);
    this.salvarAvaliacoes(avaliacoes);
  },

  // Estatísticas calculadas
  getEstatisticasAtleta(atletaId: string): EstatisticasAtleta {
    const avaliacoes = this.getAvaliacoes().filter((av) => av.atletaId === atletaId);

    if (avaliacoes.length === 0) {
      return {
        totalJogos: 0,
        minutosTotais: 0,
        mediaGeral: 0,
        mediasPilares: {
          tecnica: 0,
          tatica: 0,
          fisica: 0,
          mental: 0,
          disciplinar: 0,
        },
        melhorPilar: { nome: 'N/A', nota: 0 },
        pilarAtencao: { nome: 'N/A', nota: 0 },
      };
    }

    const totalJogos = avaliacoes.length;
    const minutosTotais = avaliacoes.reduce((acc, curr) => acc + (curr.minutosJogados || 0), 0);

    const soma = avaliacoes.reduce(
      (acc, curr) => {
        acc.tecnica += curr.notas.tecnica;
        acc.tatica += curr.notas.tatica;
        acc.fisica += curr.notas.fisica;
        acc.mental += curr.notas.mental;
        acc.disciplinar += curr.notas.disciplinar;
        acc.geral += curr.notaGeral;
        return acc;
      },
      { tecnica: 0, tatica: 0, fisica: 0, mental: 0, disciplinar: 0, geral: 0 }
    );

    const mediasPilares: NotasPilares = {
      tecnica: Number((soma.tecnica / totalJogos).toFixed(1)),
      tatica: Number((soma.tatica / totalJogos).toFixed(1)),
      fisica: Number((soma.fisica / totalJogos).toFixed(1)),
      mental: Number((soma.mental / totalJogos).toFixed(1)),
      disciplinar: Number((soma.disciplinar / totalJogos).toFixed(1)),
    };

    const mediaGeral = Number((soma.geral / totalJogos).toFixed(1));

    const listaPilares = [
      { nome: 'Técnica', nota: mediasPilares.tecnica },
      { nome: 'Tática', nota: mediasPilares.tatica },
      { nome: 'Física', nota: mediasPilares.fisica },
      { nome: 'Mental', nota: mediasPilares.mental },
      { nome: 'Extra-Campo', nota: mediasPilares.disciplinar },
    ].sort((a, b) => b.nota - a.nota);

    return {
      totalJogos,
      minutosTotais,
      mediaGeral,
      mediasPilares,
      melhorPilar: listaPilares[0],
      pilarAtencao: listaPilares[listaPilares.length - 1],
    };
  },

  // Exportar Backup JSON
  exportarBackupJson(): void {
    const backup = {
      dataExportacao: new Date().toISOString(),
      categorias: this.getCategorias(),
      atletas: this.getAtletas(),
      avaliacoes: this.getAvaliacoes(),
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_mastersoccer_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  // Importar Backup JSON
  importarBackupJson(conteudoJson: string): boolean {
    try {
      const parsed = JSON.parse(conteudoJson);
      if (Array.isArray(parsed.atletas) && Array.isArray(parsed.avaliacoes)) {
        this.salvarAtletas(parsed.atletas);
        this.salvarAvaliacoes(parsed.avaliacoes);
        if (Array.isArray(parsed.categorias)) {
          this.salvarCategorias(parsed.categorias);
        }
        return true;
      }
      return false;
    } catch (e) {
      console.error('Erro ao importar JSON', e);
      return false;
    }
  },

  // Exportar CSV de Avaliações
  exportarAvaliacoesCsv(): void {
    const atletas = this.getAtletas();
    const avaliacoes = this.getAvaliacoes();

    const headers = [
      'ID Avaliação',
      'Atleta',
      'Categoria',
      'Posição',
      'Data do Jogo',
      'Adversário',
      'Competição',
      'Minutos',
      'Resultado',
      'Técnica',
      'Tática',
      'Física',
      'Mental',
      'Extra-Campo',
      'Nota Geral',
      'Observações',
    ];

    const rows = avaliacoes.map((av) => {
      const atleta = atletas.find((a) => a.id === av.atletaId);
      return [
        av.id,
        `"${atleta ? atleta.nome : 'Atleta Desconhecido'}"`,
        av.categoria,
        `"${atleta ? atleta.posicao : ''}"`,
        av.dataJogo,
        `"${av.adversario}"`,
        `"${av.competicao}"`,
        av.minutosJogados,
        `"${av.resultado || ''}"`,
        av.notas.tecnica,
        av.notas.tatica,
        av.notas.fisica,
        av.notas.mental,
        av.notas.disciplinar,
        av.notaGeral,
        `"${(av.observacoes || '').replace(/"/g, '""')}"`,
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `avaliacoes_mastersoccer_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },

  // ==========================================
  // GESTÃO FINANCEIRA (LOCALSTORAGE + FALLBACK)
  // ==========================================

  getValorMensalidadePadrao(): number {
    try {
      const data = localStorage.getItem(STORAGE_KEY_VALOR_MENSALIDADE);
      if (data) {
        const val = Number(data);
        if (!isNaN(val) && val > 0) return val;
      }
    } catch (e) {
      console.warn('Erro ao ler valor da mensalidade do storage', e);
    }
    return VALOR_MENSALIDADE_PADRAO;
  },

  salvarValorMensalidadePadrao(valor: number): void {
    localStorage.setItem(STORAGE_KEY_VALOR_MENSALIDADE, String(valor));
  },

  getCompeticoes(): ItemCompeticaoTaxa[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_COMPETICOES);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          const normalizadas = parsed.map((c) => normalizarCompeticao(c));
          return normalizadas;
        }
      }
    } catch (e) {
      console.warn('Erro ao ler competições do storage', e);
    }
    this.salvarCompeticoes(COMPETICOES_PADRAO);
    return COMPETICOES_PADRAO;
  },

  salvarCompeticoes(competicoes: ItemCompeticaoTaxa[]): void {
    const normalizadas = competicoes.map((c) => normalizarCompeticao(c));
    localStorage.setItem(STORAGE_KEY_COMPETICOES, JSON.stringify(normalizadas));
  },

  salvarCompeticao(comp: ItemCompeticaoTaxa): void {
    const normalizada = normalizarCompeticao(comp);
    const lista = this.getCompeticoes();
    const index = lista.findIndex((c) => c.id === normalizada.id);
    if (index >= 0) {
      lista[index] = normalizada;
    } else {
      lista.push(normalizada);
    }
    this.salvarCompeticoes(lista);
  },

  excluirCompeticao(id: string): void {
    const lista = this.getCompeticoes().filter((c) => c.id !== id);
    this.salvarCompeticoes(lista);
  },

  getRegistrosFinanceiros(): Record<string, RegistroFinanceiroAtleta> {
    try {
      const data = localStorage.getItem(STORAGE_KEY_FINANCEIRO_ATLETAS);
      if (data) {
        const parsed = JSON.parse(data);
        if (parsed && typeof parsed === 'object') {
          const comps = this.getCompeticoes();
          const out: Record<string, RegistroFinanceiroAtleta> = {};
          for (const [k, v] of Object.entries(parsed)) {
            out[k] = normalizarRegistroFinanceiro(v as RegistroFinanceiroAtleta, comps);
          }
          return out;
        }
      }
    } catch (e) {
      console.warn('Erro ao ler registros financeiros do storage', e);
    }
    return {};
  },

  salvarRegistrosFinanceiros(registros: Record<string, RegistroFinanceiroAtleta>): void {
    localStorage.setItem(STORAGE_KEY_FINANCEIRO_ATLETAS, JSON.stringify(registros));
  },

  getRegistroFinanceiroAtleta(atletaId: string): RegistroFinanceiroAtleta {
    const todos = this.getRegistrosFinanceiros();
    if (todos[atletaId]) {
      return todos[atletaId];
    }
    const novo: RegistroFinanceiroAtleta = {
      atletaId,
      mensalidadesPagas: [],
      competicoesPagas: {},
      inscricoes: [],
      taxasJogo: [],
      atualizadoEm: new Date().toISOString(),
    };
    return novo;
  },

  salvarRegistroFinanceiroAtleta(registro: RegistroFinanceiroAtleta): void {
    const todos = this.getRegistrosFinanceiros();
    todos[registro.atletaId] = {
      ...registro,
      atualizadoEm: new Date().toISOString(),
    };
    this.salvarRegistrosFinanceiros(todos);
  },

  toggleMensalidadeAtleta(atletaId: string, mes: MesAno): RegistroFinanceiroAtleta {
    const registro = this.getRegistroFinanceiroAtleta(atletaId);
    const pagas = new Set(registro.mensalidadesPagas || []);
    if (pagas.has(mes)) {
      pagas.delete(mes);
    } else {
      pagas.add(mes);
    }
    registro.mensalidadesPagas = Array.from(pagas);
    this.salvarRegistroFinanceiroAtleta(registro);
    return registro;
  },

  toggleCompeticaoAtleta(atletaId: string, competicaoId: string): RegistroFinanceiroAtleta {
    const registro = this.getRegistroFinanceiroAtleta(atletaId);
    const atual = Boolean(registro.competicoesPagas?.[competicaoId]);
    registro.competicoesPagas = {
      ...(registro.competicoesPagas || {}),
      [competicaoId]: !atual,
    };
    this.salvarRegistroFinanceiroAtleta(registro);
    return registro;
  },

  calcularResumoAtleta(
    atleta: Atleta,
    competicoes: ItemCompeticaoTaxa[],
    registroParam?: RegistroFinanceiroAtleta
  ): ResumoFinanceiroAtleta {
    const registroBruto = registroParam || this.getRegistroFinanceiroAtleta(atleta.id);
    const registro = normalizarRegistroFinanceiro(registroBruto, competicoes);
    const mensalidadeIsenta = Boolean(registro.mensalidadeIsenta);
    const valorMensalidade = resolverValorMensalidadeAtleta(
      registro,
      this.getValorMensalidadePadrao()
    );

    const mensalidadesPagasCount = mensalidadeIsenta
      ? 0
      : (registro.mensalidadesPagas || []).length;
    const mensalidadesTotalCount = 12;

    const inscricoes = registro.inscricoes || [];
    const taxasJogo = registro.taxasJogo || [];

    let competicoesTotalCount = 0;
    let competicoesPagasCount = 0;
    let totalPagoCompeticoes = 0;
    let totalDevendoCompeticoes = 0;

    for (const insc of inscricoes) {
      if (insc.isento) continue;
      const valorItem = resolverValorInscricaoAtleta(insc, competicoes, atleta.categoria);
      competicoesTotalCount++;
      if (insc.pago) {
        competicoesPagasCount++;
        totalPagoCompeticoes += valorItem;
      } else {
        totalDevendoCompeticoes += valorItem;
      }
    }

    for (const taxa of taxasJogo) {
      if (taxa.isento) continue;
      const valorItem = resolverValorTaxaJogoAtleta(taxa, competicoes, atleta.categoria);
      competicoesTotalCount++;
      if (taxa.pago) {
        competicoesPagasCount++;
        totalPagoCompeticoes += valorItem;
      } else {
        totalDevendoCompeticoes += valorItem;
      }
    }

    const totalPagoMensalidades = mensalidadeIsenta ? 0 : mensalidadesPagasCount * valorMensalidade;
    const totalDevendoMensalidades = mensalidadeIsenta
      ? 0
      : (mensalidadesTotalCount - mensalidadesPagasCount) * valorMensalidade;

    const totalPago = totalPagoMensalidades + totalPagoCompeticoes;
    const totalDevendo = totalDevendoMensalidades + totalDevendoCompeticoes;

    return {
      atletaId: atleta.id,
      mensalidadesPagasCount,
      mensalidadesTotalCount,
      competicoesPagasCount,
      competicoesTotalCount,
      totalPago,
      totalDevendo,
    };
  },

  // Lançamentos de Taxa de Arbitragem vinculados a Jogos
  getLancamentosArbitragem(): LancamentoArbitragemJogo[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_FINANCEIRO_ARBITRAGEM);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Erro ao ler lançamentos de arbitragem do storage', e);
    }
    return [];
  },

  salvarLancamentosArbitragem(lista: LancamentoArbitragemJogo[]): void {
    localStorage.setItem(STORAGE_KEY_FINANCEIRO_ARBITRAGEM, JSON.stringify(lista));
  },

  salvarLancamentoArbitragem(item: LancamentoArbitragemJogo): LancamentoArbitragemJogo[] {
    const atuais = this.getLancamentosArbitragem();
    const idx = atuais.findIndex((l) => l.jogoId === item.jogoId || l.id === item.id);
    const proximos =
      idx >= 0
        ? atuais.map((l, i) => (i === idx ? item : l))
        : [item, ...atuais];
    this.salvarLancamentosArbitragem(proximos);
    return proximos;
  },

  excluirLancamentoArbitragemPorJogoId(jogoId: string): LancamentoArbitragemJogo[] {
    const proximos = this.getLancamentosArbitragem().filter((l) => l.jogoId !== jogoId);
    this.salvarLancamentosArbitragem(proximos);
    return proximos;
  },

  // ==========================================
  // AGENDA DE JOGOS
  // ==========================================
  getJogosAgenda(): JogoAgenda[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_JOGOS_AGENDA);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Erro ao ler jogos da agenda do localStorage', e);
    }
    this.salvarJogosAgenda(JOGOS_AGENDA_PADRAO);
    return JOGOS_AGENDA_PADRAO;
  },

  salvarJogosAgenda(jogos: JogoAgenda[]): void {
    localStorage.setItem(STORAGE_KEY_JOGOS_AGENDA, JSON.stringify(jogos));
  },

  salvarJogoAgenda(jogo: JogoAgenda): void {
    const jogos = this.getJogosAgenda();
    const index = jogos.findIndex((j) => j.id === jogo.id);
    if (index >= 0) {
      jogos[index] = jogo;
    } else {
      jogos.unshift(jogo);
    }
    this.salvarJogosAgenda(jogos);
  },

  excluirJogoAgenda(id: string): void {
    const jogos = this.getJogosAgenda().filter((j) => j.id !== id);
    this.salvarJogosAgenda(jogos);
    // Exclui todas as avaliações vinculadas a esse jogo
    const avaliacoes = this.getAvaliacoes().filter(
      (av) => av.jogoAgendaId !== id && (av as any).jogoId !== id
    );
    this.salvarAvaliacoes(avaliacoes);
  },

  // ==========================================
  // TESTES FÍSICOS
  // ==========================================
  getTestesFisicos(): TesteFisicoAtleta[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_TESTES_FISICOS);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Erro ao ler testes físicos do localStorage', e);
    }
    this.salvarTestesFisicos(TESTES_FISICOS_PADRAO);
    return TESTES_FISICOS_PADRAO;
  },

  salvarTestesFisicos(testes: TesteFisicoAtleta[]): void {
    localStorage.setItem(STORAGE_KEY_TESTES_FISICOS, JSON.stringify(testes));
  },

  salvarTesteFisico(teste: TesteFisicoAtleta): void {
    const testes = this.getTestesFisicos();
    const index = testes.findIndex((t) => t.id === teste.id);
    if (index >= 0) {
      testes[index] = teste;
    } else {
      testes.unshift(teste);
    }
    this.salvarTestesFisicos(testes);
  },

  excluirTesteFisico(id: string): void {
    const testes = this.getTestesFisicos().filter((t) => t.id !== id);
    this.salvarTestesFisicos(testes);
  },

  getModelosTestesFisicos(): ModeloTesteFisico[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_MODELOS_TESTES_FISICOS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error('Erro ao ler modelos de testes físicos do localStorage', e);
    }
    return [];
  },

  salvarModelosTestesFisicos(modelos: ModeloTesteFisico[]): void {
    localStorage.setItem(STORAGE_KEY_MODELOS_TESTES_FISICOS, JSON.stringify(modelos));
  },

  salvarModeloTesteFisico(modelo: ModeloTesteFisico): ModeloTesteFisico[] {
    const atuais = this.getModelosTestesFisicos();
    const index = atuais.findIndex((m) => m.id === modelo.id);
    const proximos =
      index >= 0
        ? atuais.map((m, i) => (i === index ? modelo : m))
        : [...atuais, modelo];
    this.salvarModelosTestesFisicos(proximos);
    return proximos;
  },

  excluirModeloTesteFisico(id: string): ModeloTesteFisico[] {
    const proximos = this.getModelosTestesFisicos().filter((m) => m.id !== id);
    this.salvarModelosTestesFisicos(proximos);
    return proximos;
  },

  // ==========================================
  // TROFÉUS DO CLUBE / TREINADOR
  // ==========================================
  getTrofeus(): Trofeu[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_TROFEUS);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Erro ao ler troféus do localStorage', e);
    }
    this.salvarTrofeus(TROFEUS_PADRAO);
    return TROFEUS_PADRAO;
  },

  salvarTrofeus(trofeus: Trofeu[]): void {
    localStorage.setItem(STORAGE_KEY_TROFEUS, JSON.stringify(trofeus));
  },

  salvarTrofeu(trofeu: Trofeu): void {
    const lista = this.getTrofeus();
    const idx = lista.findIndex((t) => String(t.id) === String(trofeu.id));
    if (idx >= 0) {
      lista[idx] = trofeu;
    } else {
      lista.unshift(trofeu);
    }
    this.salvarTrofeus(lista);
  },

  excluirTrofeu(id: string | number): void {
    const lista = this.getTrofeus().filter((t) => String(t.id) !== String(id));
    this.salvarTrofeus(lista);
  },

  // ==========================================
  // AVALIAÇÃO / PENEIRA - TESTE
  // ==========================================
  getPeneiras(): CandidatoPeneira[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_PENEIRAS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error('Erro ao ler peneiras do localStorage', e);
    }
    return [];
  },

  salvarPeneiras(lista: CandidatoPeneira[]): void {
    localStorage.setItem(STORAGE_KEY_PENEIRAS, JSON.stringify(lista));
  },

  salvarPeneira(candidato: CandidatoPeneira): void {
    const lista = this.getPeneiras();
    const idx = lista.findIndex((p) => p.id === candidato.id);
    if (idx >= 0) {
      lista[idx] = candidato;
    } else {
      lista.unshift(candidato);
    }
    this.salvarPeneiras(lista);
  },

  excluirPeneira(id: string): void {
    const lista = this.getPeneiras().filter((p) => p.id !== id);
    this.salvarPeneiras(lista);
  },

  // ==========================================
  // TEMPORADA ATUAL DO CLUBE (PADRÃO 2026)
  // ==========================================
  getTemporadaAtual(): number {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_TEMPORADA_ATUAL);
      if (raw) {
        const parsed = parseInt(raw, 10);
        if (!isNaN(parsed) && parsed >= 2020 && parsed <= 2100) {
          return parsed;
        }
      }
    } catch {}
    return 2026;
  },

  salvarTemporadaAtual(ano: number): void {
    const anoValido = !isNaN(ano) && ano >= 2020 && ano <= 2100 ? Math.round(ano) : 2026;
    localStorage.setItem(STORAGE_KEY_TEMPORADA_ATUAL, String(anoValido));
  },

  // Reset para dados de fábrica
  restaurarDadosFabrica(): void {
    localStorage.removeItem(STORAGE_KEY_ATLETAS);
    localStorage.removeItem(STORAGE_KEY_AVALIACOES);
    localStorage.removeItem(STORAGE_KEY_CATEGORIAS);
    localStorage.removeItem(STORAGE_KEY_COMPETICOES);
    localStorage.removeItem(STORAGE_KEY_FINANCEIRO_ATLETAS);
    localStorage.removeItem(STORAGE_KEY_FINANCEIRO_ARBITRAGEM);
    localStorage.removeItem(STORAGE_KEY_VALOR_MENSALIDADE);
    localStorage.removeItem(STORAGE_KEY_JOGOS_AGENDA);
    localStorage.removeItem(STORAGE_KEY_TESTES_FISICOS);
    localStorage.removeItem(STORAGE_KEY_TROFEUS);
    localStorage.removeItem(STORAGE_KEY_PENEIRAS);
    localStorage.removeItem(STORAGE_KEY_TEMPORADA_ATUAL);
    this.salvarAtletas(ATLETAS_INICIAIS);
    this.salvarAvaliacoes(AVALIACOES_INICIAIS);
    this.salvarCategorias(CATEGORIAS_PADRAO);
    this.salvarCompeticoes(COMPETICOES_PADRAO);
    this.salvarJogosAgenda(JOGOS_AGENDA_PADRAO);
    this.salvarTestesFisicos(TESTES_FISICOS_PADRAO);
    this.salvarTrofeus(TROFEUS_PADRAO);
    this.salvarTemporadaAtual(2026);
  },
};
