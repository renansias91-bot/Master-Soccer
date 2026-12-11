import React, { useState, useEffect, useRef } from 'react';
import {
  Shield,
  Users,
  Award,
  Calendar,
  Download,
  Upload,
  RotateCcw,
  Menu,
  X,
  CheckCircle2,
  Settings,
  Smartphone,
  DollarSign,
  Activity,
  Trophy,
  ChevronRight,
  Flame,
  FileCheck2,
  ClipboardCheck,
  ShieldCheck,
} from 'lucide-react';
import {
  Atleta,
  AvaliacaoJogo,
  ItemCompeticaoTaxa,
  DebitoInscricaoAtleta,
  DebitoTaxaJogoAtleta,
  RegistroFinanceiroAtleta,
  LancamentoArbitragemJogo,
  JogoAgenda,
  TesteFisicoAtleta,
  ModeloTesteFisico,
  PosicaoAtleta,
  CandidatoPeneira,
  PosicaoPeneira,
  Trofeu,
} from './types';
import {
  storageService,
  normalizarNomeCompeticao,
  encontrarCompeticaoFinanceiro,
  normalizarRegistroFinanceiro,
} from './services/storage';
import { firebaseService } from './services/firebase';
import { formatarDataExibicao } from './utils/dateUtils';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import { PainelGeral } from './components/PainelGeral';
import { PlantelView } from './components/PlantelView';
import { GestaoAtletasView } from './components/GestaoAtletasView';
import { ComparativoView } from './components/ComparativoView';
import { FinanceiroView } from './components/FinanceiroView';
import { AgendaJogosView } from './components/AgendaJogosView';
import { JogoModal } from './components/JogoModal';
import { TesteFisicoView } from './components/TesteFisicoView';
import { AtletaModal } from './components/AtletaModal';
import { AvaliacaoModal } from './components/AvaliacaoModal';
import { GerenciarCategoriasModal } from './components/GerenciarCategoriasModal';
import { AbaTrofeus } from './components/AbaTrofeus';
import { ConfirmacaoApagarModal } from './components/ConfirmacaoApagarModal';
import { MasterSoccerEscudo } from './components/MasterSoccerEscudo';
import { CadastroPublicoAtletaView } from './components/CadastroPublicoAtletaView';
import { CentralAjudaModal } from './components/CentralAjudaModal';
import { DocumentosView } from './components/DocumentosView';
import { PeneiraView } from './components/PeneiraView';
import {
  FinanceiroBloqueioTela,
  FinanceiroAlterarSenhaModal,
  FinanceiroResetAdmModal,
} from './components/FinanceiroAuthModals';
import {
  getHashSenhaFinanceiroLocal,
  salvarHashSenhaFinanceiroLocal,
} from './services/financeiroAuth';
import {
  TourGuiadoOverlay,
  TipoTourGuiado,
  PassoTourGuiado,
} from './components/TourGuiadoOverlay';

type AbaNavegacao =
  | 'painel'
  | 'jogo'
  | 'escalacao'
  | 'trofeus'
  | 'financeiro'
  | 'relatorio'
  | 'testefisico'
  | 'documentos'
  | 'peneira'
  | 'atletas';

const getChaveScrollAba = (aba: AbaNavegacao): string => {
  switch (aba) {
    case 'painel':
      return 'scroll_PAINEL';
    case 'jogo':
      return 'scroll_JOGO';
    case 'escalacao':
      return 'scroll_ESCALAÇÃO';
    case 'trofeus':
      return 'scroll_TROFÉUS';
    case 'financeiro':
      return 'scroll_FINANCEIRO';
    case 'relatorio':
      return 'scroll_RELATÓRIO';
    case 'testefisico':
      return 'scroll_TESTEFISICO';
    case 'documentos':
      return 'scroll_DOCUMENTOS';
    case 'peneira':
      return 'scroll_PENEIRA';
    case 'atletas':
      return 'scroll_ATLETAS';
    default:
      return `scroll_${String(aba).toUpperCase()}`;
  }
};

const ABAS_VALIDAS: AbaNavegacao[] = [
  'painel',
  'jogo',
  'escalacao',
  'trofeus',
  'financeiro',
  'relatorio',
  'testefisico',
  'documentos',
  'peneira',
  'atletas',
];

const STORAGE_KEY_ABA_ATIVA = 'mastersoccer_aba_ativa_v1';
const STORAGE_KEY_CATEGORIA_ATIVA = 'mastersoccer_categoria_ativa_v1';
const STORAGE_KEY_JOGO_ESCALACAO = 'mastersoccer_jogo_escalacao_id_v1';

const PASSOS_POR_TOUR: Record<TipoTourGuiado, PassoTourGuiado[]> = {
  'criar-jogo': [
    {
      id: 'jogo-btn-novo',
      selector: '[data-tour="btn-novo-jogo"]',
      titulo: '1. Aperte aqui para criar o jogo',
      descricao: 'Esse botão azul abre a tela de cadastro da nova partida.',
    },
    {
      id: 'jogo-adversario',
      selector: '[data-tour="jogo-input-adversario"]',
      titulo: '2. Preencha o nome do adversário aqui',
      descricao: 'Informe contra qual time o Master Soccer vai jogar.',
    },
    {
      id: 'jogo-data-hora',
      selector: '[data-tour="jogo-data-hora"]',
      titulo: '3. Informe a data e o horário',
      descricao: 'Digite o dia (DD/MM/AAAA) e a hora (HH:MM) da partida.',
    },
    {
      id: 'jogo-categoria',
      selector: '[data-tour="jogo-categoria"]',
      titulo: '4. Escolha a categoria do time',
      descricao: 'Toque na categoria correspondente (ex: SUB-15, SUB-17).',
    },
    {
      id: 'jogo-competicao',
      selector: '[data-tour="jogo-competicao"]',
      titulo: '5. Preencha ou escolha a competição',
      descricao: 'Digite o nome do campeonato ou toque em um já cadastrado.',
    },
    {
      id: 'jogo-salvar',
      selector: '[data-tour="jogo-btn-salvar"]',
      titulo: '6. Aperte em "Salvar Jogo" para finalizar',
      descricao: 'Depois disso, a partida já aparece na Agenda de Jogos.',
    },
  ],
  'montar-escalacao': [
    {
      id: 'escalacao-posicao',
      selector: '[data-tour="escalacao-grupo-posicao"]',
      titulo: '1. Escolha a posição para abrir os jogadores',
      descricao: 'Toque em uma posição (ou em TODOS) para listar os atletas.',
    },
    {
      id: 'escalacao-jogador',
      selector: '[data-tour="escalacao-escolher-jogador"]',
      titulo: '2. Escolha o jogador como Titular ou Reserva',
      descricao: 'Toque em "Titular" ou "Reserva" ao lado do nome do atleta.',
    },
    {
      id: 'escalacao-formacao',
      selector: '[data-tour="escalacao-formacao"]',
      titulo: '3. Ajuste a formação tática se quiser',
      descricao: 'Aqui você muda o esquema do time (ex: 4-4-2, 4-3-3).',
    },
    {
      id: 'escalacao-salvar',
      selector: '[data-tour="escalacao-btn-salvar"]',
      titulo: '4. Aperte aqui para salvar a escalação',
      descricao: 'Tudo pronto! Só salvar para gravar titulares e reservas no jogo.',
    },
  ],
  'avaliar-jogador': [
    {
      id: 'avaliar-escolher-atleta',
      selector: '[data-tour="avaliar-card-atleta"]',
      titulo: '1. Escolha o atleta que deseja avaliar',
      descricao: 'Toque no nome do jogador para abrir a ficha de avaliação.',
    },
    {
      id: 'avaliar-pilares',
      selector: '[data-tour="avaliar-pilares"]',
      titulo: '2. Dê as notas nos 5 pilares',
      descricao: 'Avalie Físico, Técnico, Tático, Mental e Extra-Campo deslizando as barras.',
    },
    {
      id: 'avaliar-salvar',
      selector: '[data-tour="avaliar-btn-salvar"]',
      titulo: '3. Aperte em "Salvar Avaliação"',
      descricao: 'Toque nesse botão verde para registrar a avaliação do atleta.',
    },
  ],
};

const TOUR_JOGO_DEMO: JogoAgenda = {
  id: '__tour_demo_jogo__',
  adversario: 'vs Adversário Exemplo',
  dataJogo: '20/11/2026',
  hora: '15:00',
  categoria: 'SUB-15',
  local: 'Campo Master Soccer',
  tipo: 'Amistoso',
  realizado: false,
  criadoEm: '2026-01-01T00:00:00.000Z',
  escalacao: {},
};

const TOUR_ATLETA_DEMO: Atleta = {
  id: '__tour_demo_atleta__',
  nome: 'Atleta Exemplo',
  apelido: 'Atleta Exemplo',
  categoria: 'SUB-15',
  posicao: 'Meio-Campista',
  pernaDominante: 'Destro',
  dataNascimento: '2011-01-01',
  status: 'Ativo',
  dataCadastro: '2026-01-01',
};

export default function App() {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isRotaCadastroPublico =
    typeof window !== 'undefined' &&
    (window.location.pathname.toLowerCase().replace(/\/+$/, '') === '/cadastro-atleta' ||
      window.location.hash.toLowerCase().startsWith('#/cadastro-atleta') ||
      new URLSearchParams(window.location.search).get('cadastro') === 'atleta');

  // Estados principais
  const [atletas, setAtletas] = useState<Atleta[]>([]);
  const [avaliacoes, setAvaliacoes] = useState<AvaliacaoJogo[]>([]);
  const [jogos, setJogos] = useState<JogoAgenda[]>(() => storageService.getJogosAgenda());
  const [testesFisicos, setTestesFisicos] = useState<TesteFisicoAtleta[]>(() =>
    storageService.getTestesFisicos()
  );
  const [modelosTestesFisicos, setModelosTestesFisicos] = useState<ModeloTesteFisico[]>(() =>
    storageService.getModelosTestesFisicos()
  );
  const [peneiras, setPeneiras] = useState<CandidatoPeneira[]>(() =>
    storageService.getPeneiras()
  );
  const [categorias, setCategorias] = useState<string[]>(() => storageService.getCategorias());
  const [temporadaAtual, setTemporadaAtual] = useState<number>(() =>
    storageService.getTemporadaAtual()
  );

  // Navegação: Sempre inicia no PAINEL ao abrir o aplicativo
  const [abaAtiva, setAbaAtiva] = useState<AbaNavegacao>('painel');
  const [subAbaGestaoAtletas, setSubAbaGestaoAtletas] = useState<'lista' | 'cadastro'>('lista');
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>(() => {
    try {
      return (
        localStorage.getItem(STORAGE_KEY_CATEGORIA_ATIVA) ||
        sessionStorage.getItem(STORAGE_KEY_CATEGORIA_ATIVA) ||
        'TODAS'
      );
    } catch {
      return 'TODAS';
    }
  });
  const [jogoFocarInfo, setJogoFocarInfo] = useState<{
    jogoId?: string;
    categoria?: string;
    competicao?: string;
  } | null>(null);

  // Memória de rolagem independente por aba (sessionStorage + refs)
  const scrollTabsRef = useRef<Record<string, number>>({
    painel: Number(sessionStorage.getItem('scroll_PAINEL') || 0),
    jogo: Number(sessionStorage.getItem('scroll_JOGO') || 0),
    escalacao: Number(sessionStorage.getItem('scroll_ESCALAÇÃO') || 0),
    trofeus: Number(sessionStorage.getItem('scroll_TROFÉUS') || 0),
    financeiro: Number(sessionStorage.getItem('scroll_FINANCEIRO') || 0),
    relatorio: Number(sessionStorage.getItem('scroll_RELATÓRIO') || 0),
    testefisico: Number(sessionStorage.getItem('scroll_TESTEFISICO') || 0),
    documentos: Number(sessionStorage.getItem('scroll_DOCUMENTOS') || 0),
    peneira: Number(sessionStorage.getItem('scroll_PENEIRA') || 0),
    atletas: Number(sessionStorage.getItem('scroll_ATLETAS') || 0),
  });
  const isRestoringScrollRef = useRef(false);
  const wrapperRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Módulo Financeiro
  const [competicoes, setCompeticoes] = useState<ItemCompeticaoTaxa[]>(() =>
    storageService.getCompeticoes()
  );
  const [registrosFinanceiros, setRegistrosFinanceiros] = useState<
    Record<string, RegistroFinanceiroAtleta>
  >(() => storageService.getRegistrosFinanceiros());
  const [lancamentosArbitragem, setLancamentosArbitragem] = useState<LancamentoArbitragemJogo[]>(
    () => storageService.getLancamentosArbitragem()
  );
  const [financeiroDesbloqueado, setFinanceiroDesbloqueado] = useState(false);
  const [hashSenhaFinanceiro, setHashSenhaFinanceiro] = useState<string | null>(() =>
    getHashSenhaFinanceiroLocal()
  );
  const [isAlterarSenhaFinanceiroOpen, setIsAlterarSenhaFinanceiroOpen] = useState(false);
  const [isResetAdmFinanceiroOpen, setIsResetAdmFinanceiroOpen] = useState(false);

  // Modais e seleções
  const [atletaSelecionado, setAtletaSelecionado] = useState<Atleta | null>(null);
  const [isAtletaModalOpen, setIsAtletaModalOpen] = useState(false);
  const [atletaEditando, setAtletaEditando] = useState<Atleta | null>(null);
  const [dadosAtletaIniciais, setDadosAtletaIniciais] = useState<Partial<Atleta> | null>(null);
  const [peneiraEmConversao, setPeneiraEmConversao] = useState<CandidatoPeneira | null>(null);

  const [isAvaliacaoModalOpen, setIsAvaliacaoModalOpen] = useState(false);
  const [avaliacaoEditando, setAvaliacaoEditando] = useState<AvaliacaoJogo | null>(null);
  const [atletaPreSelecionadoId, setAtletaPreSelecionadoId] = useState<string | undefined>();

  const [isJogoModalOpen, setIsJogoModalOpen] = useState(false);
  const [jogoEditando, setJogoEditando] = useState<JogoAgenda | null>(null);
  const [jogoSelecionadoParaEscalacaoId, setJogoSelecionadoParaEscalacaoId] = useState<
    string | undefined
  >(undefined);

  const [isCategoriasModalOpen, setIsCategoriasModalOpen] = useState(false);
  const [isInstalarModalOpen, setIsInstalarModalOpen] = useState(false);
  const [isAjudaOpen, setIsAjudaOpen] = useState(false);
  const [tourAtivo, setTourAtivo] = useState<TipoTourGuiado | null>(null);
  const [tourPassoIndex, setTourPassoIndex] = useState(0);
  const [tourConcluido, setTourConcluido] = useState(false);
  const abaPreTourRef = useRef<AbaNavegacao>('painel');
  const escalacaoPreTourRef = useRef<string | undefined>(undefined);
  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false);
  const [toastMensagem, setToastMensagem] = useState<string | null>(null);

  // Modal de Confirmação de Apagar (SIM / NÃO, sem digitação)
  const [itemParaExcluir, setItemParaExcluir] = useState<{
    tipo: 'atleta' | 'avaliacao' | 'jogo' | 'testefisico';
    id: string;
    nome?: string;
    titulo?: string;
    mensagem?: string;
    textoConfirmar?: string;
    textoCancelar?: string;
  } | null>(null);
  const [excluindoCarregando, setExcluindoCarregando] = useState(false);

  // Sincronização em tempo real via onSnapshot do Firestore
  useEffect(() => {
    // Categorias sincronizam em tempo real inclusive na rota pública /cadastro-atleta
    const unsubCategorias = firebaseService.observarCategorias((novasCategorias) => {
      setCategorias(novasCategorias);
      storageService.salvarCategorias(novasCategorias);
    });

    const unsubTemporada = firebaseService.observarTemporadaAtual((novoAno) => {
      setTemporadaAtual(novoAno);
      storageService.salvarTemporadaAtual(novoAno);
    });

    if (isRotaCadastroPublico) {
      firebaseService
        .buscarCategorias()
        .then((cats) => {
          if (cats && cats.length > 0) {
            setCategorias(cats);
            storageService.salvarCategorias(cats);
          }
        })
        .catch(() => {});

      return () => {
        unsubCategorias();
        unsubTemporada();
      };
    }

    // 1. Atletas e Avaliações
    const unsubDados = firebaseService.observarDados(
      (novosAtletas) => {
        setAtletas(novosAtletas);
        storageService.salvarAtletas(novosAtletas);
      },
      (novasAvaliacoes) => {
        setAvaliacoes(novasAvaliacoes);
        storageService.salvarAvaliacoes(novasAvaliacoes);
      }
    );

    // 2. Financeiro
    const unsubFinanceiro = firebaseService.observarFinanceiro(
      (novasComps) => {
        if (novasComps && novasComps.length > 0) {
          setCompeticoes(novasComps);
          storageService.salvarCompeticoes(novasComps);
        }
      },
      (novosRegistros) => {
        setRegistrosFinanceiros((prev) => {
          const merged = { ...prev, ...novosRegistros };
          storageService.salvarRegistrosFinanceiros(merged);
          return merged;
        });
      }
    );

    // 2B. Lançamentos de Arbitragem por Jogo (Financeiro)
    const unsubArbitragem = firebaseService.observarLancamentosArbitragem((novosLancs) => {
      setLancamentosArbitragem(novosLancs);
      storageService.salvarLancamentosArbitragem(novosLancs);
    });

    // 3. Jogos da Agenda
    const unsubJogos = firebaseService.observarJogos((novosJogos) => {
      if (novosJogos && novosJogos.length > 0) {
        setJogos(novosJogos);
        storageService.salvarJogosAgenda(novosJogos);
      }
    });

    // 4. Testes Físicos
    const unsubTestes = firebaseService.observarTestesFisicos((novosTestes) => {
      if (novosTestes && novosTestes.length > 0) {
        setTestesFisicos(novosTestes);
        storageService.salvarTestesFisicos(novosTestes);
      }
    });

    const unsubModelosTestes = firebaseService.observarModelosTestesFisicos((novosModelos) => {
      setModelosTestesFisicos(novosModelos);
      storageService.salvarModelosTestesFisicos(novosModelos);
    });

    // 5. Avaliação / Peneira - Teste
    const unsubPeneiras = firebaseService.observarPeneiras((novasPeneiras) => {
      setPeneiras(novasPeneiras);
      storageService.salvarPeneiras(novasPeneiras);
    });

    // 6. Hash da senha exclusiva do Financeiro
    const unsubSenhaFinanceiro = firebaseService.observarHashSenhaFinanceiro((hashRemoto) => {
      if (hashRemoto) {
        setHashSenhaFinanceiro(hashRemoto);
        salvarHashSenhaFinanceiroLocal(hashRemoto);
      }
    });

    // Inicialização
    async function inicializarDadosNoFirestore() {
      try {
        const hashInicial = await firebaseService.buscarHashSenhaFinanceiro().catch(() => null);
        if (hashInicial) {
          setHashSenhaFinanceiro(hashInicial);
          salvarHashSenhaFinanceiroLocal(hashInicial);
        }

        // Sincroniza ou semeia categorias oficiais e temporada atual no Firestore
        const categoriasServidor = await firebaseService.buscarCategoriasServidor();
        if (categoriasServidor === null) {
          const catsLocais = storageService.getCategorias();
          await firebaseService.salvarCategorias(catsLocais).catch(() => {});
        } else if (Array.isArray(categoriasServidor) && categoriasServidor.length > 0) {
          setCategorias(categoriasServidor);
          storageService.salvarCategorias(categoriasServidor);
        }

        const temporadaServidor = await firebaseService.buscarTemporadaAtualServidor().catch(() => undefined);
        if (temporadaServidor === null) {
          const tempLocal = storageService.getTemporadaAtual();
          await firebaseService.salvarTemporadaAtual(tempLocal).catch(() => {});
        } else if (typeof temporadaServidor === 'number') {
          setTemporadaAtual(temporadaServidor);
          storageService.salvarTemporadaAtual(temporadaServidor);
        }

        const modelosServidor = await firebaseService.buscarModelosTestesFisicosServidor().catch(() => undefined);
        if (modelosServidor === null) {
          const modelosLocais = storageService.getModelosTestesFisicos();
          if (modelosLocais.length > 0) {
            await firebaseService.salvarModelosTestesFisicos(modelosLocais).catch(() => {});
          }
        } else if (Array.isArray(modelosServidor)) {
          setModelosTestesFisicos(modelosServidor);
          storageService.salvarModelosTestesFisicos(modelosServidor);
        }

        const dadosRemotos = await firebaseService.buscarDados();
        if (dadosRemotos.atletas.length === 0) {
          const atlsLocais = storageService.getAtletas();
          for (const atl of atlsLocais) {
            await firebaseService.cadastrarAtleta(atl).catch(() => {});
          }
        }

        // Semeia jogos iniciais se necessário
        const jogosLocais = storageService.getJogosAgenda();
        for (const jg of jogosLocais) {
          await firebaseService.salvarJogo(jg).catch(() => {});
        }
      } catch (err) {
        console.warn('Conexão inicial com Firestore offline ou em segundo plano:', err);
      }
    }

    inicializarDadosNoFirestore();

    return () => {
      unsubCategorias();
      unsubTemporada();
      unsubDados();
      unsubFinanceiro();
      unsubArbitragem();
      unsubJogos();
      unsubTestes();
      unsubModelosTestes();
      unsubPeneiras();
      unsubSenhaFinanceiro();
    };
  }, [isRotaCadastroPublico]);

  const handleSalvarTemporadaAtual = async (novoAno: number) => {
    const anoValido = !isNaN(novoAno) && novoAno >= 2020 && novoAno <= 2100 ? Math.round(novoAno) : 2026;
    setTemporadaAtual(anoValido);
    storageService.salvarTemporadaAtual(anoValido);
    try {
      await firebaseService.salvarTemporadaAtual(anoValido);
    } catch (err) {
      console.warn('Temporada atual salva localmente (offline):', err);
    }
  };

  const exibirToast = (msg: string) => {
    setToastMensagem(msg);
    setTimeout(() => setToastMensagem(null), 3500);
  };

  // Handlers para Atletas
  const handleSalvarAtleta = async (atleta: Atleta) => {
    if (atleta.categoria?.trim()) {
      garantirCategoriaNoSistema(atleta.categoria);
    }
    try {
      if (atleta.id && !atleta.id.startsWith('temp-')) {
        await firebaseService.atualizarAtleta(atleta.id, atleta);
        const atualizados = atletas.map((a) => (a.id === atleta.id ? atleta : a));
        setAtletas(atualizados);
        storageService.salvarAtletas(atualizados);
      } else {
        const docId = await firebaseService.cadastrarAtleta(atleta);
        const novoAtleta = { ...atleta, id: docId || atleta.id || `atl-${Date.now()}` };
        const atualizados = [...atletas, novoAtleta];
        setAtletas(atualizados);
        storageService.salvarAtletas(atualizados);
      }
      if (atletaSelecionado && atletaSelecionado.id === atleta.id) {
        setAtletaSelecionado(atleta);
      }
      if (peneiraEmConversao && !atleta.id) {
        const peneiraIdRemover = peneiraEmConversao.id;
        storageService.excluirPeneira(peneiraIdRemover);
        setPeneiras((prev) => prev.filter((p) => p.id !== peneiraIdRemover));
        firebaseService.excluirPeneira(peneiraIdRemover).catch(() => {});
        setPeneiraEmConversao(null);
        setDadosAtletaIniciais(null);
        exibirToast(`${atleta.nome.split(' ')[0]} entrou para o plantel (${atleta.categoria})!`);
      } else {
        exibirToast(`Atleta ${atleta.nome.split(' ')[0]} salvo com sucesso!`);
      }
    } catch (e: any) {
      console.error('Erro ao salvar atleta:', e);
      if (atleta.id) {
        const atualizados = atletas.map((a) => (a.id === atleta.id ? atleta : a));
        setAtletas(atualizados);
        storageService.salvarAtletas(atualizados);
      } else {
        const tempAtleta = { ...atleta, id: `atl-${Date.now()}` };
        const atualizados = [...atletas, tempAtleta];
        setAtletas(atualizados);
        storageService.salvarAtletas(atualizados);
      }
      if (peneiraEmConversao && !atleta.id) {
        const peneiraIdRemover = peneiraEmConversao.id;
        storageService.excluirPeneira(peneiraIdRemover);
        setPeneiras((prev) => prev.filter((p) => p.id !== peneiraIdRemover));
        firebaseService.excluirPeneira(peneiraIdRemover).catch(() => {});
        setPeneiraEmConversao(null);
        setDadosAtletaIniciais(null);
      }
      exibirToast(`Atleta ${atleta.nome.split(' ')[0]} salvo localmente.`);
    }
  };

  const handleCadastrarAtletaRapido = async (dados: {
    nome: string;
    categoria: string;
    posicao: PosicaoAtleta | '';
  }): Promise<Atleta> => {
    const nomeLimpo = dados.nome.trim();
    const baseAtleta: Omit<Atleta, 'id'> = {
      nome: nomeLimpo,
      nomeCompleto: nomeLimpo,
      apelido: nomeLimpo,
      categoria: dados.categoria || 'SUB-15',
      posicao: dados.posicao,
      dataNascimento: '',
      pernaDominante: 'Destro',
      status: 'Ativo',
      dataCadastro: new Date().toISOString().split('T')[0],
      docAtestadoOk: false,
      docRgAutenticadaOk: false,
    };

    try {
      const docId = await firebaseService.cadastrarAtleta(baseAtleta);
      const novoAtleta: Atleta = {
        ...baseAtleta,
        id: docId || `atl-${Date.now()}`,
      };
      setAtletas((prev) => {
        if (prev.some((a) => a.id === novoAtleta.id)) return prev;
        const atualizados = [...prev, novoAtleta];
        storageService.salvarAtletas(atualizados);
        return atualizados;
      });
      exibirToast(`Atleta ${nomeLimpo} cadastrado! Complete a ficha depois no Plantel.`);
      return novoAtleta;
    } catch (e) {
      console.warn('Erro ao cadastrar atleta rápido no Firestore (salvando local):', e);
      const tempAtleta: Atleta = {
        ...baseAtleta,
        id: `atl-${Date.now()}`,
      };
      setAtletas((prev) => {
        const atualizados = [...prev, tempAtleta];
        storageService.salvarAtletas(atualizados);
        return atualizados;
      });
      exibirToast(`Atleta ${nomeLimpo} cadastrado localmente.`);
      return tempAtleta;
    }
  };

  const handleAtualizarDocumentoAtleta = async (
    atletaId: string,
    campo: 'docAtestadoOk' | 'docRgAutenticadaOk',
    valor: boolean
  ) => {
    const atualizados = atletas.map((a) =>
      a.id === atletaId ? { ...a, [campo]: valor } : a
    );
    setAtletas(atualizados);
    storageService.salvarAtletas(atualizados);

    try {
      await firebaseService.atualizarAtleta(atletaId, { [campo]: valor });
    } catch (e) {
      console.warn('Status do documento salvo localmente (offline):', e);
    }
  };

  const handleSalvarAtletasEmLote = async (novosAtletas: Atleta[]) => {
    try {
      const novosComId: Atleta[] = [];
      for (const atl of novosAtletas) {
        let atletaId = atl.id;
        try {
          atletaId = await firebaseService.cadastrarAtleta(atl);
        } catch (e) {
          console.warn('Fallback offline para atleta em lote:', e);
        }
        novosComId.push({
          ...atl,
          id: atletaId || `atl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        });
      }
      const listaFinal = [...atletas, ...novosComId];
      setAtletas(listaFinal);
      storageService.salvarAtletas(listaFinal);
      exibirToast(`${novosAtletas.length} atletas cadastrados com sucesso!`);
    } catch (err: any) {
      console.error('Erro ao cadastrar atletas em lote:', err);
      exibirToast('Erro ao salvar lote de atletas.');
      throw err;
    }
  };

  const handleExcluirAtletaDireto = async (id: string) => {
    try {
      await firebaseService.excluirAtleta(id);
    } catch (e) {
      console.warn('Erro ao excluir do Firestore:', e);
    }
    const atualizados = atletas.filter((a) => a.id !== id);
    setAtletas(atualizados);
    storageService.salvarAtletas(atualizados);
    if (atletaSelecionado && atletaSelecionado.id === id) {
      setAtletaSelecionado(null);
    }
    exibirToast('Atleta removido com sucesso.');
  };

  const handleExcluirAtleta = (id: string) => {
    const atleta = atletas.find((a) => a.id === id);
    setItemParaExcluir({
      tipo: 'atleta',
      id,
      nome: atleta ? atleta.nome : undefined,
    });
  };

  const handleAbrirEditarAtleta = (atleta: Atleta) => {
    setPeneiraEmConversao(null);
    setDadosAtletaIniciais(null);
    setAtletaEditando(atleta);
    setIsAtletaModalOpen(true);
  };

  // Handlers para Avaliação / Peneira - Teste
  const handleSalvarPeneira = async (candidato: CandidatoPeneira) => {
    storageService.salvarPeneira(candidato);
    setPeneiras(storageService.getPeneiras());
    try {
      await firebaseService.salvarPeneira(candidato);
      exibirToast(
        candidato.aprovado
          ? `${candidato.nome.split(' ')[0]} aprovado no teste!`
          : 'Teste registrado com sucesso!'
      );
    } catch (e) {
      console.warn('Peneira salva localmente (offline):', e);
      exibirToast('Teste salvo localmente.');
    }
  };

  const handleExcluirPeneira = async (id: string) => {
    const alvo = peneiras.find((p) => p.id === id);
    storageService.excluirPeneira(id);
    setPeneiras(storageService.getPeneiras());
    try {
      await firebaseService.excluirPeneira(id);
    } catch (e) {
      console.warn('Erro ao excluir peneira no Firestore:', e);
    }
    exibirToast(
      alvo ? `Teste de ${alvo.nome} excluído com sucesso.` : 'Teste excluído com sucesso.'
    );
  };

  const mapearPosicaoPeneiraParaAtleta = (pos: PosicaoPeneira): PosicaoAtleta => {
    switch (pos) {
      case 'GOL':
        return 'Goleiro';
      case 'ZAG':
        return 'Zagueiro';
      case 'LE':
        return 'Lateral Esquerdo';
      case 'LD':
        return 'Lateral Direito';
      case 'VOL':
        return 'Volante';
      case 'MEI':
        return 'Meio-Campista';
      case 'ATA':
        return 'Centroavante';
      default:
        return 'Meio-Campista';
    }
  };

  const handleEntrarParaPlantelPeneira = (candidato: CandidatoPeneira) => {
    const anoDigits = (candidato.anoNascimento || '').replace(/\D/g, '');
    const dataNascInicial = anoDigits.length === 4 ? `${anoDigits}-01-01` : '';

    setAtletaEditando(null);
    setPeneiraEmConversao(candidato);
    setDadosAtletaIniciais({
      nome: candidato.nome,
      categoria: candidato.categoria,
      posicao: mapearPosicaoPeneiraParaAtleta(candidato.posicao),
      dataNascimento: dataNascInicial,
      telefoneResponsavel: candidato.telefoneResponsavel || '',
      docAtestadoOk: Boolean(candidato.apresentouAtestado),
    });
    setIsAtletaModalOpen(true);
  };

  const handleAbrirNovoAtleta = (subAba: 'lista' | 'cadastro' = 'lista') => {
    setSubAbaGestaoAtletas(subAba);
    mudarAbaComMemoriaScroll('atletas');
  };

  // Handlers para Gerenciamento de Categorias, Renomeação e Virada de Temporada
  const handleRenomearCategoria = async (
    antiga: string,
    nova: string,
    manterAntigaVazia: boolean = false
  ) => {
    try {
      const antigaUpper = antiga.trim().toUpperCase();
      const novaUpper = nova.trim().toUpperCase();
      if (!novaUpper || antigaUpper === novaUpper) return;

      // 1. Atualizar lista de categorias
      let novasCategorias: string[];
      if (categorias.includes(novaUpper)) {
        if (manterAntigaVazia) {
          novasCategorias = [...categorias];
        } else {
          novasCategorias = categorias.filter((c) => c !== antigaUpper);
        }
      } else {
        novasCategorias = categorias.map((c) => (c === antigaUpper ? novaUpper : c));
      }
      const catsUnicas = Array.from(new Set(novasCategorias));
      setCategorias(catsUnicas);
      storageService.salvarCategorias(catsUnicas);
      await firebaseService.salvarCategorias(catsUnicas);

      // 2. Atualizar todos os atletas que estavam na categoria antiga -> nova
      const atletasAfetados = atletas.filter(
        (a) => a.categoria?.trim().toUpperCase() === antigaUpper
      );
      if (atletasAfetados.length > 0) {
        const novosAtletas = atletas.map((a) =>
          a.categoria?.trim().toUpperCase() === antigaUpper ? { ...a, categoria: novaUpper } : a
        );
        setAtletas(novosAtletas);
        storageService.salvarAtletas(novosAtletas);

        for (const atl of atletasAfetados) {
          firebaseService.atualizarAtleta(atl.id, { categoria: novaUpper }).catch((err) => {
            console.warn('Erro ao atualizar categoria do atleta no Firestore:', err);
          });
        }
      }

      // 3. Atualizar jogos futuros (não realizados)
      const jogosAfetados = jogos.filter(
        (j) => !j.realizado && j.categoria?.trim().toUpperCase() === antigaUpper
      );
      if (jogosAfetados.length > 0) {
        const novosJogos = jogos.map((j) =>
          !j.realizado && j.categoria?.trim().toUpperCase() === antigaUpper
            ? { ...j, categoria: novaUpper }
            : j
        );
        setJogos(novosJogos);
        storageService.salvarJogosAgenda(novosJogos);

        for (const jg of jogosAfetados) {
          firebaseService.salvarJogo({ ...jg, categoria: novaUpper }).catch((err) => {
            console.warn('Erro ao atualizar categoria de jogo futuro:', err);
          });
        }
      }

      // 4. Se a categoria ativa filtrada for a antiga, atualizar
      if (categoriaAtiva === antigaUpper) {
        setCategoriaAtiva(novaUpper);
      }

      exibirToast(
        atletasAfetados.length > 0
          ? `Categoria alterada para ${novaUpper} (${atletasAfetados.length} atletas atualizados)!`
          : `Categoria renomeada para ${novaUpper} com sucesso!`
      );
    } catch (err: any) {
      console.error('Erro ao renomear categoria:', err);
      exibirToast('Erro ao renomear categoria.');
      throw err;
    }
  };

  const handleViradaDeAno = async (
    plano: { origem: string; destino: string; qtdAtletas: number }[]
  ) => {
    try {
      if (!plano || plano.length === 0) return;

      // 1. Monta mapa de migração (ex: SUB-17 -> SUB-20, SUB-16 -> SUB-17, SUB-15 -> SUB-16)
      const mapaMigracao: Record<string, string> = {};
      plano.forEach((p) => {
        mapaMigracao[p.origem.trim().toUpperCase()] = p.destino.trim().toUpperCase();
      });

      // 2. Atualiza lista de categorias: adiciona destinos superiores e mantém categorias originais
      const novasCatsSet = new Set(categorias);
      plano.forEach((p) => {
        novasCatsSet.add(p.destino.trim().toUpperCase());
        novasCatsSet.add(p.origem.trim().toUpperCase());
      });
      const novasCats = Array.from(novasCatsSet);
      setCategorias(novasCats);
      storageService.salvarCategorias(novasCats);
      await firebaseService.salvarCategorias(novasCats);

      // 3. Atualiza atletas (cada um sobe exatamente 1 categoria, sem salto duplo)
      const novosAtletas = atletas.map((a) => {
        const catOrig = a.categoria?.trim().toUpperCase();
        if (mapaMigracao[catOrig]) {
          return { ...a, categoria: mapaMigracao[catOrig] };
        }
        return a;
      });
      setAtletas(novosAtletas);
      storageService.salvarAtletas(novosAtletas);

      for (const atl of atletas) {
        const catOrig = atl.categoria?.trim().toUpperCase();
        const novaCat = mapaMigracao[catOrig];
        if (novaCat) {
          firebaseService.atualizarAtleta(atl.id, { categoria: novaCat }).catch((err) => {
            console.warn('Erro ao atualizar atleta no Firestore na virada de ano:', err);
          });
        }
      }

      // 4. Atualiza jogos futuros (não realizados)
      const novosJogos = jogos.map((j) => {
        if (!j.realizado) {
          const catOrig = j.categoria?.trim().toUpperCase();
          if (mapaMigracao[catOrig]) {
            return { ...j, categoria: mapaMigracao[catOrig] };
          }
        }
        return j;
      });
      setJogos(novosJogos);
      storageService.salvarJogosAgenda(novosJogos);

      for (const j of jogos) {
        if (!j.realizado) {
          const catOrig = j.categoria?.trim().toUpperCase();
          const novaCat = mapaMigracao[catOrig];
          if (novaCat) {
            firebaseService.salvarJogo({ ...j, categoria: novaCat }).catch(() => {});
          }
        }
      }

      exibirToast('Virada de ano aplicada com sucesso! Todos os atletas foram promovidos.');
    } catch (err: any) {
      console.error('Erro ao realizar virada de ano:', err);
      exibirToast('Erro ao realizar virada de ano.');
      throw err;
    }
  };

  const handleExcluirCategoriaComMigracao = async (
    catExcluir: string,
    catDestino: string
  ) => {
    try {
      const excluirUpper = catExcluir.trim().toUpperCase();
      const destinoUpper = catDestino.trim().toUpperCase();

      // 1. Atualiza atletas da categoria excluída (move para destino ou deixa sem categoria '')
      const afetados = atletas.filter(
        (a) => a.categoria?.trim().toUpperCase() === excluirUpper
      );
      if (afetados.length > 0) {
        const novosAtletas = atletas.map((a) =>
          a.categoria?.trim().toUpperCase() === excluirUpper
            ? { ...a, categoria: destinoUpper }
            : a
        );
        setAtletas(novosAtletas);
        storageService.salvarAtletas(novosAtletas);

        for (const atl of afetados) {
          firebaseService.atualizarAtleta(atl.id, { categoria: destinoUpper }).catch(() => {});
        }
      }

      // 2. Atualiza jogos futuros apenas se houver categoria destino
      if (destinoUpper) {
        const jogosAfetados = jogos.filter(
          (j) => !j.realizado && j.categoria?.trim().toUpperCase() === excluirUpper
        );
        if (jogosAfetados.length > 0) {
          const novosJogos = jogos.map((j) =>
            !j.realizado && j.categoria?.trim().toUpperCase() === excluirUpper
              ? { ...j, categoria: destinoUpper }
              : j
          );
          setJogos(novosJogos);
          storageService.salvarJogosAgenda(novosJogos);

          for (const jg of jogosAfetados) {
            firebaseService.salvarJogo({ ...jg, categoria: destinoUpper }).catch(() => {});
          }
        }
      }

      // 3. Remove a categoria da lista
      const novasCategorias = categorias.filter((c) => c !== excluirUpper);
      setCategorias(novasCategorias);
      storageService.salvarCategorias(novasCategorias);
      await firebaseService.salvarCategorias(novasCategorias);

      if (categoriaAtiva === excluirUpper) {
        setCategoriaAtiva(destinoUpper || 'TODAS');
      }

      exibirToast(`Categoria ${excluirUpper} excluída com sucesso.`);
    } catch (err: any) {
      console.error('Erro ao excluir categoria:', err);
      exibirToast('Erro ao excluir categoria.');
      throw err;
    }
  };

  // Helper: Garante que uma categoria exista na lista oficial do sistema (Painel, Agenda, Troféus, Financeiro)
  const garantirCategoriaNoSistema = (nomeCategoria?: string) => {
    const limpa = (nomeCategoria || '').trim();
    if (!limpa) return;
    setCategorias((prev) => {
      const jaExiste = prev.some((c) => c.trim().toLowerCase() === limpa.toLowerCase());
      if (jaExiste) return prev;
      const atualizadas = [...prev, limpa];
      storageService.salvarCategorias(atualizadas);
      firebaseService.salvarCategorias(atualizadas).catch((err) => {
        console.warn('Categoria salva localmente (offline):', err);
      });
      return atualizadas;
    });
  };

  // Helper: Garante que a competição digitada no Jogo ou Troféu exista no Financeiro (cria com R$ 0,00 / R$ 0,00 se for nova)
  const garantirCompeticaoNoFinanceiro = async (
    nomeCompeticao: string,
    categoriaJogo?: string
  ): Promise<ItemCompeticaoTaxa | null> => {
    const nomeLimpo = (nomeCompeticao || '').trim();
    if (!nomeLimpo) return null;

    const compsAtuais = storageService.getCompeticoes();
    const existente = encontrarCompeticaoFinanceiro(compsAtuais, nomeLimpo, categoriaJogo);
    if (existente) return existente;

    const novaComp: ItemCompeticaoTaxa = {
      id: `comp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      nome: nomeLimpo,
      valor: 0,
      valorInscricao: 0,
      valorJogo: 0,
      tipo: 'competicao',
      categoria: categoriaJogo || 'TODAS',
      criadoEm: new Date().toISOString(),
    };

    storageService.salvarCompeticao(novaComp);
    setCompeticoes(storageService.getCompeticoes());
    firebaseService.salvarCompeticao(novaComp).catch((err) => {
      console.warn('Competição criada localmente (offline):', err);
    });

    return novaComp;
  };

  const limparCompeticaoOrfaSemTaxa = (nomeCompeticao?: string, jogosBase?: JogoAgenda[]) => {
    const norm = normalizarNomeCompeticao(nomeCompeticao || '');
    if (!norm) return;

    const listaJogos = jogosBase || storageService.getJogosAgenda();
    const usadaEmJogo = listaJogos.some((j) => normalizarNomeCompeticao(j.tipo) === norm);
    const usadaEmTrofeu = storageService
      .getTrofeus()
      .some((t) => normalizarNomeCompeticao(t.campeonato) === norm);

    if (usadaEmJogo || usadaEmTrofeu) return;

    const compsAtuais = storageService.getCompeticoes();
    const orfas = compsAtuais.filter(
      (c) =>
        c.id !== 'taxa-jogo-padrao' &&
        normalizarNomeCompeticao(c.nome) === norm &&
        Number(c.valorInscricao || 0) === 0 &&
        Number(c.valorJogo || 0) === 0
    );

    if (orfas.length > 0) {
      orfas.forEach((c) => {
        storageService.excluirCompeticao(c.id);
        firebaseService.excluirCompeticao(c.id).catch(() => {});
      });
      setCompeticoes(storageService.getCompeticoes());
    }
  };

  const handleSalvarTrofeu = async (trofeu: Trofeu) => {
    if (trofeu.campeonato?.trim()) {
      await garantirCompeticaoNoFinanceiro(trofeu.campeonato, 'TODAS');
    }
  };

  const handleExcluirTrofeu = (_id: string | number, trofeuExcluido?: Trofeu) => {
    if (trofeuExcluido?.campeonato) {
      limparCompeticaoOrfaSemTaxa(trofeuExcluido.campeonato);
    }
  };

  // Helper: Salva registro financeiro de um atleta local + estado + nuvem
  const persistirRegistroFinanceiroAtleta = (reg: RegistroFinanceiroAtleta) => {
    const atualizado: RegistroFinanceiroAtleta = {
      ...reg,
      atualizadoEm: new Date().toISOString(),
    };
    storageService.salvarRegistroFinanceiroAtleta(atualizado);
    setRegistrosFinanceiros((prev) => ({
      ...prev,
      [atualizado.atletaId]: atualizado,
    }));
    firebaseService.salvarRegistroFinanceiroAtleta(atualizado).catch((err) => {
      console.warn('Registro financeiro salvo localmente (offline):', err);
    });
  };

  // Helper: Limpa débitos pendentes (não pagos) vinculados a jogo/avaliação removidos
  const limparDebitosPendentesDeJogo = (
    jogoId: string,
    atletaIdsAlvo?: string[],
    removerTaxaJogo = true,
    removerInscricaoOrfa = true,
    jogosRestantes?: JogoAgenda[]
  ) => {
    const compsAtuais = storageService.getCompeticoes();
    const todosRegistros = storageService.getRegistrosFinanceiros();
    const jogosBase = jogosRestantes || storageService.getJogosAgenda();

    const ids = atletaIdsAlvo || Object.keys(todosRegistros);
    for (const atlId of ids) {
      const regBruto = todosRegistros[atlId];
      if (!regBruto) continue;
      const reg = normalizarRegistroFinanceiro(regBruto, compsAtuais);
      let mudou = false;

      if (removerTaxaJogo && reg.taxasJogo && reg.taxasJogo.length > 0) {
        const filtradas = reg.taxasJogo.filter((t) => !(t.jogoId === jogoId && !t.pago));
        if (filtradas.length !== reg.taxasJogo.length) {
          reg.taxasJogo = filtradas;
          mudou = true;
        }
      }

      if (removerInscricaoOrfa && reg.inscricoes && reg.inscricoes.length > 0) {
        const novasInscricoes: DebitoInscricaoAtleta[] = [];
        for (const insc of reg.inscricoes) {
          if (insc.jogoOrigemId === jogoId && !insc.pago) {
            const outroJogoEscalado = jogosBase.find(
              (j) =>
                j.id !== jogoId &&
                normalizarNomeCompeticao(j.tipo) === normalizarNomeCompeticao(insc.competicaoNome) &&
                Boolean(j.escalacao?.[atlId])
            );
            if (outroJogoEscalado) {
              novasInscricoes.push({ ...insc, jogoOrigemId: outroJogoEscalado.id });
              mudou = true;
            } else {
              mudou = true; // Remove inscrição pendente órfã pois não está mais escalado na competição
            }
          } else {
            novasInscricoes.push(insc);
          }
        }
        reg.inscricoes = novasInscricoes;
      }

      if (mudou) {
        persistirRegistroFinanceiroAtleta(reg);
      }
    }
  };

  // Handlers para Avaliações
  const handleSalvarAvaliacao = async (avaliacao: AvaliacaoJogo) => {
    storageService.salvarAvaliacao(avaliacao);
    setAvaliacoes(storageService.getAvaliacoes());

    const atleta = atletas.find((a) => a.id === atletaIdValido(avaliacao.atletaId));
    const nomeAtleta = atleta ? atleta.nome : '';

    // REGRA TAXA DE JOGO + INSCRIÇÃO: só gera se o atleta foi ESCALADO + AVALIADO no jogo
    const jogosAtuais = storageService.getJogosAgenda();
    const advAvNorm = (avaliacao.adversario || '').replace(/^vs\s+/i, '').trim().toLowerCase();
    const dataAvNorm = formatarDataExibicao(avaliacao.dataJogo);

    const jogoVinculado =
      (avaliacao.jogoAgendaId
        ? jogosAtuais.find((j) => j.id === avaliacao.jogoAgendaId)
        : undefined) ||
      jogosAtuais.find((j) => {
        const advJogoNorm = (j.adversario || '').replace(/^vs\s+/i, '').trim().toLowerCase();
        return (
          advJogoNorm === advAvNorm &&
          j.categoria === avaliacao.categoria &&
          formatarDataExibicao(j.dataJogo) === dataAvNorm
        );
      });

    if (jogoVinculado && jogoVinculado.escalacao && jogoVinculado.escalacao[avaliacao.atletaId]) {
      const comp = await garantirCompeticaoNoFinanceiro(
        jogoVinculado.tipo || avaliacao.competicao,
        jogoVinculado.categoria
      );
      if (comp) {
        const compsAtuais = storageService.getCompeticoes();
        const bruto =
          registrosFinanceiros[avaliacao.atletaId] ||
          storageService.getRegistroFinanceiroAtleta(avaliacao.atletaId);
        const reg = normalizarRegistroFinanceiro(bruto, compsAtuais);
        let mudouFinanceiro = false;

        // Garante Inscrição única se ainda não tiver
        const jaTemInscricao = (reg.inscricoes || []).some(
          (i) =>
            i.competicaoId === comp.id ||
            normalizarNomeCompeticao(i.competicaoNome) === normalizarNomeCompeticao(comp.nome)
        );
        if (!jaTemInscricao) {
          const novaInsc: DebitoInscricaoAtleta = {
            id: `insc-${comp.id}`,
            competicaoId: comp.id,
            competicaoNome: comp.nome,
            valor: Number(comp.valorInscricao) || 0,
            pago: false,
            jogoOrigemId: jogoVinculado.id,
            criadoEm: new Date().toISOString(),
          };
          reg.inscricoes = [...(reg.inscricoes || []), novaInsc];
          mudouFinanceiro = true;
        }

        // Gera Taxa de Jogo para este jogo específico (se ainda não foi gerada)
        const jaTemTaxaJogo = (reg.taxasJogo || []).some((t) => t.jogoId === jogoVinculado.id);
        if (!jaTemTaxaJogo) {
          const novaTaxa: DebitoTaxaJogoAtleta = {
            id: `taxajogo-${jogoVinculado.id}`,
            jogoId: jogoVinculado.id,
            competicaoId: comp.id,
            competicaoNome: comp.nome,
            dataJogo: formatarDataExibicao(jogoVinculado.dataJogo),
            adversario: jogoVinculado.adversario,
            valor: Number(comp.valorJogo) || 0,
            pago: false,
            criadoEm: new Date().toISOString(),
          };
          reg.taxasJogo = [...(reg.taxasJogo || []), novaTaxa];
          mudouFinanceiro = true;
        }

        if (mudouFinanceiro) {
          persistirRegistroFinanceiroAtleta(reg);
        }
      }
    }

    try {
      await firebaseService.salvarAvaliacao(avaliacao, nomeAtleta);
      exibirToast(
        isOnline
          ? 'Avaliação salva e sincronizada com o Firebase!'
          : 'Avaliação salva offline no aparelho!'
      );
    } catch (e) {
      console.warn('Avaliação salva localmente:', e);
      exibirToast('Avaliação salva no aparelho.');
    }
  };

  const atletaIdValido = (id: string) => id;

  const handleExcluirAvaliacao = (id: string) => {
    const av = avaliacoes.find((a) => a.id === id);
    setItemParaExcluir({
      tipo: 'avaliacao',
      id,
      nome: av ? `Partida vs ${av.adversario} (${av.categoria})` : undefined,
    });
  };

  const handleExcluirAvaliacaoDireto = async (id: string) => {
    const avAlvo = avaliacoes.find((a) => a.id === id);
    try {
      await firebaseService.excluirAvaliacao(id);
      storageService.excluirAvaliacao(id);
      setAvaliacoes(storageService.getAvaliacoes());
      if (avAlvo?.jogoAgendaId) {
        limparDebitosPendentesDeJogo(avAlvo.jogoAgendaId, [avAlvo.atletaId], true, false);
      }
      exibirToast('Avaliação apagada com sucesso.');
    } catch (e: any) {
      console.error('Erro ao excluir avaliação:', e);
      storageService.excluirAvaliacao(id);
      setAvaliacoes(storageService.getAvaliacoes());
      if (avAlvo?.jogoAgendaId) {
        limparDebitosPendentesDeJogo(avAlvo.jogoAgendaId, [avAlvo.atletaId], true, false);
      }
      exibirToast('Avaliação apagada localmente.');
    }
  };

  // Handlers para Jogos da Agenda
  const handleSalvarJogo = async (jogo: JogoAgenda) => {
    // 0. Garante categoria no sistema se for nova
    if (jogo.categoria?.trim()) {
      garantirCategoriaNoSistema(jogo.categoria);
    }

    // 1. Garante criação automática da competição no Financeiro caso seja um nome novo
    const comp = await garantirCompeticaoNoFinanceiro(jogo.tipo, jogo.categoria);

    // 2. Salva o jogo na agenda
    storageService.salvarJogoAgenda(jogo);
    const jogosAtualizados = storageService.getJogosAgenda();
    setJogos(jogosAtualizados);

    // 3. Gera Taxa de Inscrição única para atletas escalados pela 1ª vez nesta competição
    const escaladosIds = Object.keys(jogo.escalacao || {});
    const compsAtuais = storageService.getCompeticoes();

    if (comp && escaladosIds.length > 0) {
      for (const atlId of escaladosIds) {
        const bruto =
          registrosFinanceiros[atlId] || storageService.getRegistroFinanceiroAtleta(atlId);
        const reg = normalizarRegistroFinanceiro(bruto, compsAtuais);

        const jaTemInscricao = (reg.inscricoes || []).some(
          (i) =>
            i.competicaoId === comp.id ||
            normalizarNomeCompeticao(i.competicaoNome) === normalizarNomeCompeticao(comp.nome)
        );

        if (!jaTemInscricao) {
          const novaInsc: DebitoInscricaoAtleta = {
            id: `insc-${comp.id}`,
            competicaoId: comp.id,
            competicaoNome: comp.nome,
            valor: Number(comp.valorInscricao) || 0,
            pago: false,
            jogoOrigemId: jogo.id,
            criadoEm: new Date().toISOString(),
          };
          reg.inscricoes = [...(reg.inscricoes || []), novaInsc];
          persistirRegistroFinanceiroAtleta(reg);
        }
      }
    }

    // Remove débitos pendentes de atletas que foram retirados da escalação deste jogo
    const todosRegistros = storageService.getRegistrosFinanceiros();
    const naoEscaladosIds = Object.keys(todosRegistros).filter(
      (atlId) => !escaladosIds.includes(atlId)
    );
    if (naoEscaladosIds.length > 0) {
      limparDebitosPendentesDeJogo(jogo.id, naoEscaladosIds, true, true, jogosAtualizados);
    }

    // 3B. Lançamento automático da Taxa de Arbitragem no Financeiro vinculado ao jogo_id
    const valorArbitragem =
      jogo.taxaArbitragem !== undefined && !isNaN(Number(jogo.taxaArbitragem))
        ? Math.max(0, Number(jogo.taxaArbitragem))
        : 0;
    const lancamentoExistente = storageService
      .getLancamentosArbitragem()
      .find((l) => l.jogoId === jogo.id);

    if (valorArbitragem > 0) {
      const novoLancamento: LancamentoArbitragemJogo = {
        id: lancamentoExistente?.id || `arb-${jogo.id}`,
        jogoId: jogo.id,
        competicaoNome: (jogo.tipo || '').trim() || 'Jogo',
        fase: (jogo.fase || '').trim(),
        categoria: jogo.categoria,
        timeCasa: (jogo.timeCasa || '').trim(),
        adversario: (jogo.adversario || '').trim(),
        dataJogo: formatarDataExibicao(jogo.dataJogo),
        hora: jogo.hora || '',
        local: (jogo.local || '').trim(),
        valor: valorArbitragem,
        pago: Boolean(lancamentoExistente?.pago),
        criadoEm: lancamentoExistente?.criadoEm || new Date().toISOString(),
        atualizadoEm: new Date().toISOString(),
        ...(lancamentoExistente?.pagoEm ? { pagoEm: lancamentoExistente.pagoEm } : {}),
      };
      const atualizadosArb = storageService.salvarLancamentoArbitragem(novoLancamento);
      setLancamentosArbitragem(atualizadosArb);
      firebaseService.salvarLancamentoArbitragem(novoLancamento).catch((err) => {
        console.warn('Lançamento de arbitragem salvo localmente (offline):', err);
      });
    } else if (lancamentoExistente && !lancamentoExistente.pago) {
      const atualizadosArb = storageService.excluirLancamentoArbitragemPorJogoId(jogo.id);
      setLancamentosArbitragem(atualizadosArb);
      firebaseService.excluirLancamentoArbitragem(jogo.id).catch(() => {});
    }

    try {
      await firebaseService.salvarJogo(jogo);
      exibirToast('Jogo salvo na agenda com sucesso!');
    } catch (e) {
      console.warn('Jogo salvo offline:', e);
      exibirToast('Jogo salvo na agenda (offline).');
    }
  };

  const handleAbrirNovoJogo = () => {
    setJogoEditando(null);
    setIsJogoModalOpen(true);
  };

  const handleAbrirEditarJogo = (jogo: JogoAgenda) => {
    setJogoEditando(jogo);
    setIsJogoModalOpen(true);
  };

  const handleExcluirJogo = (id: string, nome?: string) => {
    setItemParaExcluir({
      tipo: 'jogo',
      id,
      nome: nome || 'Jogo da Agenda',
      titulo: 'Excluir jogo?',
      mensagem: `Tem certeza que deseja excluir ${nome || 'este jogo'}? Essa ação apaga a escalação e as avaliações desse jogo e não pode ser desfeita.`,
      textoConfirmar: 'Excluir jogo',
      textoCancelar: 'Cancelar',
    });
  };

  // Handlers para Testes Físicos
  const handleSalvarTesteFisico = async (teste: TesteFisicoAtleta) => {
    storageService.salvarTesteFisico(teste);
    setTestesFisicos(storageService.getTestesFisicos());

    try {
      await firebaseService.salvarTesteFisico(teste);
      exibirToast('Teste físico salvo com sucesso!');
    } catch (e) {
      console.warn('Teste salvo offline:', e);
      exibirToast('Teste físico salvo no aparelho.');
    }
  };

  const handleExcluirTesteFisico = (id: string) => {
    setItemParaExcluir({
      tipo: 'testefisico',
      id,
      nome: 'Teste Físico',
    });
  };

  const handleSalvarModeloTesteFisico = async (modelo: ModeloTesteFisico) => {
    const atualizados = storageService.salvarModeloTesteFisico(modelo);
    setModelosTestesFisicos(atualizados);
    try {
      await firebaseService.salvarModelosTestesFisicos(atualizados);
      exibirToast(`Teste "${modelo.nome}" salvo e disponível para todos os atletas!`);
    } catch (e) {
      console.warn('Modelo de teste salvo offline:', e);
      exibirToast(`Teste "${modelo.nome}" salvo no aparelho.`);
    }
  };

  const handleExcluirModeloTesteFisico = async (id: string) => {
    const atualizados = storageService.excluirModeloTesteFisico(id);
    setModelosTestesFisicos(atualizados);
    try {
      await firebaseService.salvarModelosTestesFisicos(atualizados);
      exibirToast('Teste personalizado removido.');
    } catch (e) {
      console.warn('Remoção de modelo salva offline:', e);
      exibirToast('Teste removido do aparelho.');
    }
  };

  // Confirmação de Exclusão (SIM / NÃO)
  const handleConfirmarExclusao = async () => {
    if (!itemParaExcluir) return;
    setExcluindoCarregando(true);

    try {
      if (itemParaExcluir.tipo === 'atleta') {
        await firebaseService.excluirAtleta(itemParaExcluir.id);
        storageService.excluirAtleta(itemParaExcluir.id);
        setAvaliacoes(storageService.getAvaliacoes());
        if (atletaSelecionado && atletaSelecionado.id === itemParaExcluir.id) {
          setAtletaSelecionado(null);
        }
        exibirToast('Atleta e suas avaliações foram apagados com sucesso.');
      } else if (itemParaExcluir.tipo === 'avaliacao') {
        const avAlvo = avaliacoes.find((a) => a.id === itemParaExcluir.id);
        await firebaseService.excluirAvaliacao(itemParaExcluir.id);
        storageService.excluirAvaliacao(itemParaExcluir.id);
        setAvaliacoes(storageService.getAvaliacoes());
        if (avAlvo?.jogoAgendaId) {
          limparDebitosPendentesDeJogo(avAlvo.jogoAgendaId, [avAlvo.atletaId], true, false);
        }
        exibirToast('Avaliação apagada com sucesso.');
      } else if (itemParaExcluir.tipo === 'jogo') {
        const jogoExcluido = jogos.find((j) => j.id === itemParaExcluir.id);
        await firebaseService.excluirJogo(itemParaExcluir.id);
        storageService.excluirJogoAgenda(itemParaExcluir.id);
        const jogosRestantes = storageService.getJogosAgenda();
        setJogos(jogosRestantes);
        setAvaliacoes(storageService.getAvaliacoes());
        limparDebitosPendentesDeJogo(itemParaExcluir.id, undefined, true, true, jogosRestantes);
        const arbRestantes = storageService.excluirLancamentoArbitragemPorJogoId(itemParaExcluir.id);
        setLancamentosArbitragem(arbRestantes);
        firebaseService.excluirLancamentoArbitragem(itemParaExcluir.id).catch(() => {});
        if (jogoExcluido?.tipo) {
          limparCompeticaoOrfaSemTaxa(jogoExcluido.tipo, jogosRestantes);
        }
        exibirToast('Jogo, escalação e avaliações foram excluídos com sucesso.');
      } else if (itemParaExcluir.tipo === 'testefisico') {
        await firebaseService.excluirTesteFisico(itemParaExcluir.id);
        storageService.excluirTesteFisico(itemParaExcluir.id);
        setTestesFisicos(storageService.getTestesFisicos());
        exibirToast('Teste físico apagado.');
      }
    } catch (e: any) {
      console.error('Erro ao excluir:', e);
      alert(`Erro ao apagar: ${e?.message || e}`);
    } finally {
      setExcluindoCarregando(false);
      setItemParaExcluir(null);
    }
  };

  // Instalação do PWA
  const handleInstalarApp = async () => {
    if (isInstallable) {
      const instalado = await install();
      if (instalado) {
        exibirToast('Master Soccer RJ instalado com sucesso!');
      }
    } else if (isInstalled) {
      exibirToast('O aplicativo Master Soccer RJ já está instalado no seu dispositivo.');
    } else {
      setIsInstalarModalOpen(true);
    }
  };

  // =========================================================
  // CONTROLE DO TOUR GUIADO INTERATIVO (SOMENTE VISUAL, SEM SALVAR NADA)
  // =========================================================
  const passosTourAtual = tourAtivo ? PASSOS_POR_TOUR[tourAtivo] : [];
  const passoTourAtualObj =
    tourAtivo && !tourConcluido ? passosTourAtual[tourPassoIndex] || null : null;
  const tourPassoId = passoTourAtualObj ? passoTourAtualObj.id : null;

  const jogosParaExibicao = React.useMemo(() => {
    if (tourAtivo && jogos.length === 0) return [TOUR_JOGO_DEMO];
    return jogos;
  }, [tourAtivo, jogos]);

  const atletasParaExibicao = React.useMemo(() => {
    if (tourAtivo && atletas.length === 0) return [TOUR_ATLETA_DEMO];
    return atletas;
  }, [tourAtivo, atletas]);

  // LISTA 1 (CATÁLOGO COMPLETO PARA CADASTRAR NOVO JOGO): Financeiro + Jogos + Troféus salvos
  const competicoesCatalogo = React.useMemo(() => {
    const mapa = new Map<string, { nome: string; count: number }>();

    // 1. Nomes dos jogos cadastrados na Agenda
    jogos.forEach((j) => {
      const nomeComp = (j.tipo || '').trim() || 'Amistoso';
      const chave = normalizarNomeCompeticao(nomeComp);
      const atual = mapa.get(chave);
      if (atual) {
        atual.count += 1;
      } else {
        mapa.set(chave, { nome: nomeComp, count: 1 });
      }
    });

    // 2. Todas as competições do Financeiro / Troféus (inclui BS, LIGA METROPOLITANA, SPAT, etc.)
    competicoes.forEach((c) => {
      if (c.id === 'taxa-jogo-padrao') return;
      const nomeComp = (c.nome || '').trim();
      if (!nomeComp) return;
      const chave = normalizarNomeCompeticao(nomeComp);
      if (!mapa.has(chave)) {
        mapa.set(chave, { nome: nomeComp, count: 0 });
      }
    });

    return Array.from(mapa.values())
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.nome.localeCompare(b.nome, 'pt-BR');
      })
      .map((item) => item.nome);
  }, [jogos, competicoes]);

  // LISTA 2 (USADA / ATIVA): apenas categorias e competições com PELO MENOS 1 JOGO marcado na Agenda
  const categoriasComJogos = React.useMemo(() => {
    const mapa = new Map<string, string>();
    jogos.forEach((j) => {
      const limpa = (j.categoria || '').trim();
      if (!limpa) return;
      const chave = limpa.toLowerCase();
      if (!mapa.has(chave)) {
        mapa.set(chave, limpa);
      }
    });

    const extrairNum = (cat: string) => {
      const m = cat.match(/\d+/);
      return m ? parseInt(m[0], 10) : 999;
    };

    return Array.from(mapa.values()).sort((a, b) => {
      const na = extrairNum(a);
      const nb = extrairNum(b);
      if (na !== nb) return na - nb;
      return a.localeCompare(b, 'pt-BR');
    });
  }, [jogos]);

  const competicoesComJogos = React.useMemo(() => {
    const mapa = new Map<string, { nome: string; count: number }>();

    jogos.forEach((j) => {
      const nomeComp = (j.tipo || '').trim() || 'Amistoso';
      const chave = normalizarNomeCompeticao(nomeComp);
      const atual = mapa.get(chave);
      if (atual) {
        atual.count += 1;
      } else {
        mapa.set(chave, { nome: nomeComp, count: 1 });
      }
    });

    return Array.from(mapa.values())
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.nome.localeCompare(b.nome, 'pt-BR');
      })
      .map((item) => item.nome);
  }, [jogos]);

  const aplicarEstadoDoPasso = (tipo: TipoTourGuiado, idx: number) => {
    const passo = PASSOS_POR_TOUR[tipo]?.[idx];
    if (!passo) return;

    if (tipo === 'criar-jogo') {
      mudarAbaComMemoriaScroll('jogo');
      if (passo.id === 'jogo-btn-novo') {
        setIsJogoModalOpen(false);
      } else {
        setJogoEditando(null);
        setIsJogoModalOpen(true);
      }
      return;
    }

    if (tipo === 'montar-escalacao') {
      setIsJogoModalOpen(false);
      const listaJogos = jogos.length > 0 ? jogos : [TOUR_JOGO_DEMO];
      const jogoAlvo = listaJogos.find((j) => !j.realizado) || listaJogos[0];
      setJogoSelecionadoParaEscalacaoId(jogoAlvo.id);
      mudarAbaComMemoriaScroll('escalacao');
      return;
    }

    if (tipo === 'avaliar-jogador') {
      setIsJogoModalOpen(false);
      mudarAbaComMemoriaScroll('jogo');
    }
  };

  const handleIniciarTour = (tipo: TipoTourGuiado) => {
    abaPreTourRef.current = abaAtiva;
    escalacaoPreTourRef.current = jogoSelecionadoParaEscalacaoId;
    setIsAjudaOpen(false);
    setMenuDrawerOpen(false);
    setTourAtivo(tipo);
    setTourPassoIndex(0);
    setTourConcluido(false);
    aplicarEstadoDoPasso(tipo, 0);
  };

  const limparEstadosTemporariosDoTour = (irParaTelaPratica: boolean) => {
    setIsJogoModalOpen(false);
    setJogoEditando(null);
    setJogoSelecionadoParaEscalacaoId(escalacaoPreTourRef.current);
    if (irParaTelaPratica) {
      mudarAbaComMemoriaScroll('jogo');
    } else {
      mudarAbaComMemoriaScroll(abaPreTourRef.current);
    }
  };

  const handleProximoPassoTour = () => {
    if (!tourAtivo) return;
    const total = PASSOS_POR_TOUR[tourAtivo].length;
    if (tourPassoIndex + 1 >= total) {
      limparEstadosTemporariosDoTour(true);
      setTourConcluido(true);
      return;
    }
    const proximo = tourPassoIndex + 1;
    setTourPassoIndex(proximo);
    aplicarEstadoDoPasso(tourAtivo, proximo);
  };

  const handlePularTour = () => {
    limparEstadosTemporariosDoTour(false);
    setTourAtivo(null);
    setTourPassoIndex(0);
    setTourConcluido(false);
  };

  const handleTerminarTour = () => {
    limparEstadosTemporariosDoTour(true);
    setTourAtivo(null);
    setTourPassoIndex(0);
    setTourConcluido(false);
  };

  // Ao abrir o app, garante abertura limpa no PAINEL e remove hashes/estados antigos de navegação e escalação
  useEffect(() => {
    if (isRotaCadastroPublico) return;
    try {
      localStorage.removeItem(STORAGE_KEY_ABA_ATIVA);
      sessionStorage.removeItem(STORAGE_KEY_ABA_ATIVA);
      localStorage.removeItem(STORAGE_KEY_JOGO_ESCALACAO);
      sessionStorage.removeItem(STORAGE_KEY_JOGO_ESCALACAO);
    } catch {}
    if (window.location.hash && !window.location.hash.toLowerCase().startsWith('#/cadastro-atleta')) {
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        window.location.hash = '';
      }
    }
  }, [isRotaCadastroPublico]);

  // Persistência de categoriaAtiva
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CATEGORIA_ATIVA, categoriaAtiva);
      sessionStorage.setItem(STORAGE_KEY_CATEGORIA_ATIVA, categoriaAtiva);
    } catch {}
  }, [categoriaAtiva]);

  // Monitorar e salvar posição de rolagem contínua da aba atual
  useEffect(() => {
    const onScroll = () => {
      if (isRestoringScrollRef.current) return;
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const chave = getChaveScrollAba(abaAtiva);
      try {
        sessionStorage.setItem(chave, String(y));
      } catch {}
      scrollTabsRef.current[abaAtiva] = y;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [abaAtiva]);

  // Transição de aba com memória de rolagem dentro da sessão atual
  const mudarAbaComMemoriaScroll = (novaAba: AbaNavegacao) => {
    if (novaAba === abaAtiva) return;

    // Rebloqueia o módulo Financeiro ao sair dele para exigir senha na próxima entrada
    if (abaAtiva === 'financeiro' && novaAba !== 'financeiro') {
      setFinanceiroDesbloqueado(false);
      setIsAlterarSenhaFinanceiroOpen(false);
    }

    // 1. Salvar rolagem da aba atual que está saindo
    const currentY = window.scrollY || document.documentElement.scrollTop || 0;
    const chaveAtual = getChaveScrollAba(abaAtiva);
    try {
      sessionStorage.setItem(chaveAtual, String(currentY));
    } catch {}
    scrollTabsRef.current[abaAtiva] = currentY;

    // 2. Buscar posição salva da nova aba
    const chaveNova = getChaveScrollAba(novaAba);
    const savedYStr = sessionStorage.getItem(chaveNova);
    const targetY = savedYStr !== null ? Number(savedYStr) : (scrollTabsRef.current[novaAba] || 0);

    // Bloquear listener de scroll para evitar salvar 0 intermediário
    isRestoringScrollRef.current = true;

    // Garantir temporariamente minHeight se targetY for grande, para evitar corte antes de layout renderizado
    const targetWrapper = wrapperRefs.current[novaAba];
    if (targetWrapper && targetY > 0) {
      targetWrapper.style.minHeight = `${targetY + window.innerHeight + 100}px`;
    }

    setAbaAtiva(novaAba);

    // Restaurar a posição exata sem animação brusca
    requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, left: 0, behavior: 'instant' as ScrollBehavior });
      if (targetWrapper) {
        targetWrapper.style.minHeight = '';
      }
      requestAnimationFrame(() => {
        window.scrollTo({ top: targetY, left: 0, behavior: 'instant' as ScrollBehavior });
        setTimeout(() => {
          isRestoringScrollRef.current = false;
        }, 50);
      });
    });
  };

  const handleNavegarJogoDoPainel = (jogoId?: string, categoria?: string, competicao?: string) => {
    if (jogoId || categoria || competicao) {
      setJogoFocarInfo({ jogoId, categoria, competicao });
    }
    mudarAbaComMemoriaScroll('jogo');
  };

  // Navegações
  const handleAbrirRelatorioAtleta = (atleta: Atleta) => {
    setAtletaSelecionado(atleta);
    setSubAbaGestaoAtletas('lista');
    mudarAbaComMemoriaScroll('atletas');
  };

  const handleNavegarPlantel = (categoria?: string) => {
    if (categoria) setCategoriaAtiva(categoria);
    mudarAbaComMemoriaScroll('escalacao');
  };

  const handleNavegarMenuTopo = (aba: AbaNavegacao) => {
    setMenuDrawerOpen(false);
    mudarAbaComMemoriaScroll(aba);
  };

  if (isRotaCadastroPublico) {
    return <CadastroPublicoAtletaView categorias={categorias} />;
  }

  return (
    <div className="min-h-screen bg-slate-100/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans w-full max-w-[100vw] overflow-x-hidden box-border">
      {/* Toast Notification */}
      {toastMensagem && (
        <div
          className={
            toastMensagem.startsWith('Categoria ') ||
            toastMensagem.startsWith('Virada de ') ||
            toastMensagem.includes('excluído com sucesso') ||
            toastMensagem.includes('excluídos com sucesso')
              ? 'fixed top-4 left-1/2 -translate-x-1/2 z-[90] flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white shadow-xl border border-emerald-500 text-xs sm:text-sm font-extrabold animate-in fade-in slide-in-from-top-2 duration-200 max-w-[92vw]'
              : 'fixed bottom-24 sm:bottom-6 right-6 z-[90] flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xl border border-slate-700 dark:border-slate-200 text-xs font-semibold animate-in fade-in slide-in-from-bottom-3 duration-200'
          }
        >
          <CheckCircle2
            className={`w-4 h-4 shrink-0 ${
              toastMensagem.startsWith('Categoria ') ||
              toastMensagem.startsWith('Virada de ') ||
              toastMensagem.includes('excluído com sucesso') ||
              toastMensagem.includes('excluídos com sucesso')
                ? 'text-white'
                : 'text-amber-400 dark:text-amber-500'
            }`}
          />
          <span>{toastMensagem}</span>
        </div>
      )}

      {/* ========================================================= */}
      {/* MENU DE CIMA - SÓ OS 3 RISQUINHOS ☰ NO CANTO DIREITO */}
      {/* ========================================================= */}
      {/* ========================================================= */}
      {/* MENU DE CIMA - FININHO, COLADO NO TOPO */}
      {/* ========================================================= */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800 shadow-2xs no-print w-full max-w-[100vw] overflow-x-hidden box-border">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2.5 w-full max-w-full box-border">
          {/* Logo & Marca Master Soccer */}
          <div
            onClick={() => mudarAbaComMemoriaScroll('painel')}
            className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0 group select-none"
          >
            <MasterSoccerEscudo
              size={38}
              className="group-hover:scale-105 transition-transform drop-shadow-2xs shrink-0"
            />
            <div className="flex items-center gap-1.5">
              <span className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white">
                Master <span className="text-blue-600 dark:text-blue-400">Soccer</span>
              </span>
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300/60 leading-tight">
                RJ
              </span>
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 hidden sm:inline">
                · Base Sub-15 · 16 · 17
              </span>
            </div>
          </div>

          {/* Zona Direita: Selo de Conexão + Botão Instalar + ☰ */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Selinho ONLINE / OFFLINE */}
            {isOnline ? (
              <span
                title="Conectado à internet. Sincronização em tempo real ativa."
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 shrink-0 shadow-2xs"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                ONLINE
              </span>
            ) : (
              <span
                title="Sem conexão. Modo offline com persistência IndexedDB."
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-orange-100 text-orange-800 dark:bg-orange-950/80 dark:text-orange-300 border border-orange-300 shrink-0 animate-pulse shadow-2xs"
              >
                <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                OFFLINE
              </span>
            )}

            {/* Botão Instalar App */}
            {!isInstalled && isInstallable && (
              <button
                onClick={handleInstalarApp}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 rounded-lg border border-emerald-300 transition-all shadow-xs shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Instalar</span>
              </button>
            )}

            {/* BOTÃO DOS 3 RISQUINHOS ☰ NO CANTO DIREITO */}
            <button
              onClick={() => setMenuDrawerOpen(!menuDrawerOpen)}
              className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center rounded-xl text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500 hover:border-blue-500 shrink-0 active:scale-95 cursor-pointer"
              aria-label="Abrir menu de opções"
              title="Menu: Gestão de Atletas, Financeiro e Teste Físico"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5 text-slate-800 dark:text-white" />
            </button>
          </div>
        </div>
      </header>

      {/* ========================================================= */}
      {/* DRAWER / MENU FLUTUANTE ABERTO PELOS 3 RISQUINHOS ☰ */}
      {/* Contém: Gestão de Atletas, Financeiro, Teste Físico */}
      {/* ========================================================= */}
      {menuDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end no-print animate-in fade-in duration-150">
          {/* Backdrop */}
          <div
            onClick={() => setMenuDrawerOpen(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs transition-opacity"
          />

          {/* Painel Lateral */}
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 h-full overflow-y-auto shadow-2xl border-l-2 border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between z-10 animate-in slide-in-from-right duration-200">
            <div>
              {/* Topo do Menu ☰ */}
              <div className="flex items-center justify-between pb-5 border-b-2 border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <MasterSoccerEscudo size={38} />
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Menu Master Soccer
                    </h3>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Opções & Gestão Integrada</p>
                  </div>
                </div>
                <button
                  onClick={() => setMenuDrawerOpen(false)}
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Itens do Menu Solicitados: Gestão de Atletas, Financeiro, Teste Físico */}
              <div className="py-5 space-y-2.5">
                {/* 1. Gestão de Atletas */}
                <button
                  onClick={() => {
                    setMenuDrawerOpen(false);
                    handleAbrirNovoAtleta('lista');
                  }}
                  className={`w-full flex items-center justify-between p-4 rounded-2xl text-left transition-all border-2 active:scale-98 ${
                    abaAtiva === 'atletas' || abaAtiva === 'relatorio'
                      ? 'bg-emerald-600 text-white font-extrabold border-emerald-600 shadow-md'
                      : 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-900 dark:text-slate-100 font-bold border-emerald-300 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/20'
                  }`}
                  style={
                    abaAtiva === 'atletas' || abaAtiva === 'relatorio'
                      ? { backgroundColor: '#059669', color: '#ffffff' }
                      : {}
                  }
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`p-2.5 rounded-xl ${
                        abaAtiva === 'atletas' || abaAtiva === 'relatorio'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-500 text-white shadow-xs'
                      }`}
                    >
                      <Users className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <div className="text-base font-extrabold">
                        Gestão de Atletas
                      </div>
                      <div
                        className={`text-xs font-medium ${
                          abaAtiva === 'atletas' || abaAtiva === 'relatorio'
                            ? 'text-emerald-100'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Lista, Cadastro, Histórico e Relatórios
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-5 h-5 ${
                      abaAtiva === 'atletas' || abaAtiva === 'relatorio'
                        ? 'text-white'
                        : 'text-emerald-600'
                    }`}
                  />
                </button>

                {/* 2. Financeiro */}
                <button
                  onClick={() => handleNavegarMenuTopo('financeiro')}
                  className={`w-full flex items-center justify-between p-4 rounded-2xl text-left transition-all border-2 active:scale-98 ${
                    abaAtiva === 'financeiro'
                      ? 'bg-blue-600 text-white font-extrabold border-blue-600 shadow-md'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold border-slate-200/80 dark:border-slate-800'
                  }`}
                  style={abaAtiva === 'financeiro' ? { backgroundColor: '#2563eb', color: '#ffffff' } : {}}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`p-2.5 rounded-xl ${
                        abaAtiva === 'financeiro'
                          ? 'bg-blue-700 text-white'
                          : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600'
                      }`}
                    >
                      <DollarSign className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-base font-extrabold">Financeiro</div>
                      <div
                        className={`text-xs font-medium ${
                          abaAtiva === 'financeiro' ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Mensalidades & Competições
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 opacity-70" />
                </button>

                {/* 3. Teste Físico */}
                <button
                  onClick={() => handleNavegarMenuTopo('testefisico')}
                  className={`w-full flex items-center justify-between p-4 rounded-2xl text-left transition-all border-2 active:scale-98 ${
                    abaAtiva === 'testefisico'
                      ? 'bg-blue-600 text-white font-extrabold border-blue-600 shadow-md'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold border-slate-200/80 dark:border-slate-800'
                  }`}
                  style={abaAtiva === 'testefisico' ? { backgroundColor: '#2563eb', color: '#ffffff' } : {}}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`p-2.5 rounded-xl ${
                        abaAtiva === 'testefisico'
                          ? 'bg-blue-700 text-white'
                          : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600'
                      }`}
                    >
                      <Activity className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-base font-extrabold">Teste Físico</div>
                      <div
                        className={`text-xs font-medium ${
                          abaAtiva === 'testefisico' ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Velocidade, salto, Yo-Yo & agilidade
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 opacity-70" />
                </button>

                {/* 4. Documentos */}
                <button
                  onClick={() => handleNavegarMenuTopo('documentos')}
                  className={`w-full flex items-center justify-between p-4 rounded-2xl text-left transition-all border-2 active:scale-98 ${
                    abaAtiva === 'documentos'
                      ? 'bg-blue-600 text-white font-extrabold border-blue-600 shadow-md'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold border-slate-200/80 dark:border-slate-800'
                  }`}
                  style={abaAtiva === 'documentos' ? { backgroundColor: '#2563eb', color: '#ffffff' } : {}}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`p-2.5 rounded-xl ${
                        abaAtiva === 'documentos'
                          ? 'bg-blue-700 text-white'
                          : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600'
                      }`}
                    >
                      <FileCheck2 className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-base font-extrabold">Documentos</div>
                      <div
                        className={`text-xs font-medium ${
                          abaAtiva === 'documentos' ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Atestado, RG Autenticada & Viagem
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 opacity-70" />
                </button>

                {/* 5. Avaliação / Peneira - Teste */}
                <button
                  onClick={() => handleNavegarMenuTopo('peneira')}
                  className={`w-full flex items-center justify-between p-4 rounded-2xl text-left transition-all border-2 active:scale-98 ${
                    abaAtiva === 'peneira'
                      ? 'bg-blue-600 text-white font-extrabold border-blue-600 shadow-md'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold border-slate-200/80 dark:border-slate-800'
                  }`}
                  style={abaAtiva === 'peneira' ? { backgroundColor: '#2563eb', color: '#ffffff' } : {}}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`p-2.5 rounded-xl ${
                        abaAtiva === 'peneira'
                          ? 'bg-blue-700 text-white'
                          : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600'
                      }`}
                    >
                      <ClipboardCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-base font-extrabold">Avaliação / Peneira - Teste</div>
                      <div
                        className={`text-xs font-medium ${
                          abaAtiva === 'peneira' ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Garotos em avaliação para o plantel
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 opacity-70" />
                </button>

                {/* 6. Acompanhamento de Treino */}
                <a
                  href="https://acompanhamento-de-treino.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMenuDrawerOpen(false)}
                  className="w-full flex items-center justify-between p-4 rounded-2xl text-left transition-all border-2 active:scale-98 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold border-slate-200/80 dark:border-slate-800"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-base font-extrabold">Acompanhamento de Treino</div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Calendário, presença, avaliação do treino e artilharia
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 opacity-70" />
                </a>
              </div>
            </div>

            {/* Rodapé do Menu Drawer */}
            <div className="pt-4 border-t-2 border-slate-100 dark:border-slate-800 space-y-2">
              <button
                onClick={() => {
                  setIsCategoriasModalOpen(true);
                  setMenuDrawerOpen(false);
                }}
                className="w-full text-left px-3.5 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 hover:text-blue-600 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-xl flex items-center gap-2.5 transition"
              >
                <Settings className="w-4 h-4 text-slate-500" />
                <span>Gerenciar Categorias</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuDrawerOpen(false);
                  setIsResetAdmFinanceiroOpen(true);
                }}
                className="w-full text-left px-3.5 py-2.5 text-sm font-bold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-xl flex items-center gap-2.5 transition"
              >
                <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Área do ADM · Resetar Senha Financeiro</span>
              </button>

              <button
                onClick={handleInstalarApp}
                className="w-full text-left px-3.5 py-2.5 text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-xl flex items-center gap-2.5 transition"
              >
                <Download className="w-4 h-4" />
                <span>Instalar Aplicativo (PWA)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuDrawerOpen(false);
                  setIsAjudaOpen(true);
                }}
                className="w-full text-left px-3.5 py-2.5 text-sm font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-xl flex items-center gap-2.5 transition"
              >
                <span className="text-sm leading-none">❓</span>
                <span>Ajuda / Como Usar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* CONTEÚDO PRINCIPAL (COM PADDING-BOTTOM DE 96px) */}
      {/* ========================================================= */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pb-24 max-w-[100vw] overflow-x-hidden box-border ${
          abaAtiva === 'escalacao' ? 'pt-1.5 sm:pt-2' : 'py-3 sm:py-6'
        }`}
      >
        {/* ABA 1: PAINEL (Visão Geral de agora) */}
        <div
          ref={(el) => {
            wrapperRefs.current['painel'] = el;
          }}
          style={{ display: abaAtiva === 'painel' ? 'block' : 'none' }}
        >
          <PainelGeral
            atletas={atletas}
            avaliacoes={avaliacoes}
            categorias={categoriasComJogos}
            jogos={jogos}
            competicoesSistema={competicoesComJogos}
            onNavegarPlantel={handleNavegarPlantel}
            onSelecionarAtleta={handleAbrirRelatorioAtleta}
            onNavegarJogo={handleNavegarJogoDoPainel}
            onNovaAvaliacao={() => {
              handleAbrirNovoJogo();
              mudarAbaComMemoriaScroll('jogo');
            }}
            onNovoAtleta={handleAbrirNovoAtleta}
          />
        </div>

        {/* ABA 2: JOGO (Agenda de Jogos com avaliação dentro do jogo) */}
        <div
          ref={(el) => {
            wrapperRefs.current['jogo'] = el;
          }}
          style={{ display: abaAtiva === 'jogo' ? 'block' : 'none' }}
        >
          <AgendaJogosView
            jogos={jogosParaExibicao}
            atletas={atletasParaExibicao}
            avaliacoes={avaliacoes}
            categorias={categoriasComJogos}
            jogoFocarInfo={jogoFocarInfo}
            onLimparJogoFocar={() => setJogoFocarInfo(null)}
            onNovoJogo={handleAbrirNovoJogo}
            onEditarJogo={handleAbrirEditarJogo}
            onSalvarJogo={(jogoAtualizado) => {
              if (tourAtivo) return;
              return handleSalvarJogo(jogoAtualizado);
            }}
            onExcluirJogo={handleExcluirJogo}
            onExcluirAvaliacao={handleExcluirAvaliacaoDireto}
            onSalvarAvaliacao={(av) => {
              if (tourAtivo) return;
              return handleSalvarAvaliacao(av);
            }}
            onSelecionarAtleta={handleAbrirRelatorioAtleta}
            onNavegarEscalacao={(jogoId) => {
              setJogoSelecionadoParaEscalacaoId(jogoId);
              mudarAbaComMemoriaScroll('escalacao');
            }}
            tourPassoId={tourPassoId}
          />
        </div>

        {/* ABA 3: ESCALAÇÃO (onde monta o time / convocação do jogo) */}
        <div
          ref={(el) => {
            wrapperRefs.current['escalacao'] = el;
          }}
          style={{ display: abaAtiva === 'escalacao' ? 'block' : 'none' }}
        >
          <PlantelView
            key={jogoSelecionadoParaEscalacaoId || 'plantel-view'}
            atletas={atletasParaExibicao}
            avaliacoes={avaliacoes}
            categorias={categorias}
            categoriaSelecionada={categoriaAtiva}
            onSelecionarCategoria={setCategoriaAtiva}
            onSelecionarAtleta={handleAbrirRelatorioAtleta}
            onEditarAtleta={handleAbrirEditarAtleta}
            onExcluirAtleta={handleExcluirAtleta}
            jogos={jogosParaExibicao}
            onSalvarJogo={(jogoAtualizado) => {
              if (tourAtivo) return;
              return handleSalvarJogo(jogoAtualizado);
            }}
            jogoSelecionadoId={jogoSelecionadoParaEscalacaoId}
            onSelecionarJogoId={setJogoSelecionadoParaEscalacaoId}
            onVoltarParaAgenda={() => {
              setJogoSelecionadoParaEscalacaoId(undefined);
              mudarAbaComMemoriaScroll('jogo');
            }}
            temporadaAtual={temporadaAtual}
            onSalvarTemporadaAtual={handleSalvarTemporadaAtual}
            tourPassoId={tourPassoId}
          />
        </div>

        {/* ABA 4: TROFÉUS */}
        <div
          ref={(el) => {
            wrapperRefs.current['trofeus'] = el;
          }}
          style={{ display: abaAtiva === 'trofeus' ? 'block' : 'none' }}
        >
          <AbaTrofeus
            categoriasDisponiveis={categoriasComJogos}
            competicoesDisponiveis={competicoesComJogos}
            onSalvarTrofeu={handleSalvarTrofeu}
            onExcluirTrofeu={handleExcluirTrofeu}
          />
        </div>

        {/* TELAS DO MENU ☰ */}
        <div
          ref={(el) => {
            wrapperRefs.current['financeiro'] = el;
          }}
          style={{ display: abaAtiva === 'financeiro' ? 'block' : 'none' }}
        >
          {abaAtiva === 'financeiro' &&
            (financeiroDesbloqueado ? (
              <FinanceiroView
                atletas={atletas}
                categorias={categorias}
                competicoes={competicoes}
                registrosFinanceiros={registrosFinanceiros}
                lancamentosArbitragem={lancamentosArbitragem}
                onAtualizarCompeticoes={(novas) => setCompeticoes(novas)}
                onAtualizarRegistro={(novoReg) =>
                  setRegistrosFinanceiros((prev) => ({
                    ...prev,
                    [novoReg.atletaId]: novoReg,
                  }))
                }
                onAtualizarLancamentoArbitragem={(novoLanc) =>
                  setLancamentosArbitragem((prev) => {
                    const idx = prev.findIndex((l) => l.jogoId === novoLanc.jogoId);
                    return idx >= 0
                      ? prev.map((l, i) => (i === idx ? novoLanc : l))
                      : [novoLanc, ...prev];
                  })
                }
                onExibirToast={exibirToast}
                onAbrirAlterarSenha={() => setIsAlterarSenhaFinanceiroOpen(true)}
                onBloquearFinanceiro={() => {
                  setFinanceiroDesbloqueado(false);
                  setIsAlterarSenhaFinanceiroOpen(false);
                }}
              />
            ) : (
              <FinanceiroBloqueioTela
                hashConfigurado={hashSenhaFinanceiro}
                onDesbloquear={() => setFinanceiroDesbloqueado(true)}
              />
            ))}
        </div>

        {/* ABA: GESTÃO DE ATLETAS (LISTA DE ATLETAS + CADASTRAR NOVO ATLETA / LOTE) */}
        <div
          ref={(el) => {
            wrapperRefs.current['atletas'] = el;
            wrapperRefs.current['relatorio'] = el;
          }}
          style={{ display: abaAtiva === 'atletas' || abaAtiva === 'relatorio' ? 'block' : 'none' }}
        >
          <GestaoAtletasView
            atletas={atletas}
            avaliacoes={avaliacoes}
            categorias={categorias}
            subAbaInicial={subAbaGestaoAtletas}
            onSalvarAtleta={handleSalvarAtleta}
            onSalvarAtletasEmLote={handleSalvarAtletasEmLote}
            onExcluirAtleta={handleExcluirAtletaDireto}
            onVoltarParaPainel={() => mudarAbaComMemoriaScroll('painel')}
          />
        </div>

        <div
          ref={(el) => {
            wrapperRefs.current['testefisico'] = el;
          }}
          style={{ display: abaAtiva === 'testefisico' ? 'block' : 'none' }}
        >
          <TesteFisicoView
            atletas={atletas}
            testesFisicos={testesFisicos}
            modelosTestes={modelosTestesFisicos}
            categorias={categorias}
            onSalvarTeste={handleSalvarTesteFisico}
            onExcluirTeste={handleExcluirTesteFisico}
            onSalvarModeloTeste={handleSalvarModeloTesteFisico}
            onExcluirModeloTeste={handleExcluirModeloTesteFisico}
            onCadastrarAtletaRapido={handleCadastrarAtletaRapido}
          />
        </div>

        <div
          ref={(el) => {
            wrapperRefs.current['documentos'] = el;
          }}
          style={{ display: abaAtiva === 'documentos' ? 'block' : 'none' }}
        >
          <DocumentosView
            atletas={atletas}
            categorias={categorias}
            onAtualizarDocumento={handleAtualizarDocumentoAtleta}
          />
        </div>

        <div
          ref={(el) => {
            wrapperRefs.current['peneira'] = el;
          }}
          style={{ display: abaAtiva === 'peneira' ? 'block' : 'none' }}
        >
          <PeneiraView
            candidatos={peneiras}
            categorias={categorias}
            onSalvarCandidato={handleSalvarPeneira}
            onExcluirCandidato={handleExcluirPeneira}
            onEntrarParaPlantel={handleEntrarParaPlantelPeneira}
          />
        </div>
      </main>

      {/* ========================================================= */}
      {/* 1. MENU DE BAIXO: */}
      {/* PAINEL (Visão Geral) - JOGO - ESCALAÇÃO - TROFÉUS */}
      {/* Quando clicar, fica azul #2563eb */}
      {/* ========================================================= */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t-2 border-slate-200/90 dark:border-slate-800 shadow-xl no-print w-full max-w-[100vw] overflow-x-hidden box-border">
        <div className="max-w-md mx-auto grid grid-cols-4 items-center h-20 px-2">
          {/* 1. PAINEL */}
          <button
            onClick={() => mudarAbaComMemoriaScroll('painel')}
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all ${
              abaAtiva === 'painel'
                ? 'font-black bg-blue-50/90 dark:bg-blue-950/50 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400 font-bold hover:text-slate-800 dark:hover:text-slate-200'
            }`}
            style={abaAtiva === 'painel' ? { color: '#2563eb' } : {}}
          >
            <Shield className="w-6 h-6 mb-1 drop-shadow-2xs" />
            <span className="text-xs tracking-tight uppercase font-black">PAINEL</span>
          </button>

          {/* 2. JOGO */}
          <button
            onClick={() => mudarAbaComMemoriaScroll('jogo')}
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all ${
              abaAtiva === 'jogo'
                ? 'font-black bg-blue-50/90 dark:bg-blue-950/50 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400 font-bold hover:text-slate-800 dark:hover:text-slate-200'
            }`}
            style={abaAtiva === 'jogo' ? { color: '#2563eb' } : {}}
          >
            <Calendar className="w-6 h-6 mb-1 drop-shadow-2xs" />
            <span className="text-xs tracking-tight uppercase font-black">JOGO</span>
          </button>

          {/* 3. ESCALAÇÃO */}
          <button
            onClick={() => mudarAbaComMemoriaScroll('escalacao')}
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all ${
              abaAtiva === 'escalacao'
                ? 'font-black bg-blue-50/90 dark:bg-blue-950/50 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400 font-bold hover:text-slate-800 dark:hover:text-slate-200'
            }`}
            style={abaAtiva === 'escalacao' ? { color: '#2563eb' } : {}}
          >
            <Users className="w-6 h-6 mb-1 drop-shadow-2xs" />
            <span className="text-xs tracking-tight uppercase font-black">ESCALAÇÃO</span>
          </button>

          {/* 4. TROFÉUS */}
          <button
            onClick={() => mudarAbaComMemoriaScroll('trofeus')}
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all ${
              abaAtiva === 'trofeus'
                ? 'font-black bg-blue-50/90 dark:bg-blue-950/50 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400 font-bold hover:text-slate-800 dark:hover:text-slate-200'
            }`}
            style={abaAtiva === 'trofeus' ? { color: '#2563eb' } : {}}
          >
            <Trophy className="w-6 h-6 mb-1 drop-shadow-2xs" />
            <span className="text-xs tracking-tight uppercase font-black">TROFÉUS</span>
          </button>
        </div>
      </nav>

      {/* ========================================================= */}
      {/* MODAIS DO SISTEMA */}
      {/* ========================================================= */}
      {/* Modal de Cadastro/Edição de Jogo da Agenda */}
      <JogoModal
        isOpen={isJogoModalOpen}
        onClose={() => setIsJogoModalOpen(false)}
        onSave={(novoJogo) => {
          if (tourAtivo) return;
          return handleSalvarJogo(novoJogo);
        }}
        jogoEditando={jogoEditando}
        categoriasDisponiveis={categorias}
        categoriaPadrao={categoriaAtiva === 'TODAS' ? 'SUB-15' : categoriaAtiva}
        competicoesFinanceiro={competicoes}
        competicoesSistema={competicoesCatalogo}
      />

      {/* Modal de Atleta */}
      <AtletaModal
        isOpen={isAtletaModalOpen}
        onClose={() => {
          setIsAtletaModalOpen(false);
          setPeneiraEmConversao(null);
          setDadosAtletaIniciais(null);
        }}
        onSave={handleSalvarAtleta}
        atletaEditando={atletaEditando}
        dadosIniciais={dadosAtletaIniciais}
        peneiraId={peneiraEmConversao?.id || null}
        categoriasDisponiveis={categorias}
        categoriaPadrao={categoriaAtiva === 'TODAS' ? 'SUB-15' : categoriaAtiva}
      />

      {/* Modal de Avaliação Tradicional */}
      <AvaliacaoModal
        isOpen={isAvaliacaoModalOpen}
        onClose={() => setIsAvaliacaoModalOpen(false)}
        onSave={handleSalvarAvaliacao}
        avaliacaoEditando={avaliacaoEditando}
        atletas={atletas}
        atletaPreSelecionadoId={atletaPreSelecionadoId}
        categoriaAtiva={categoriaAtiva}
        categoriasDisponiveis={categorias}
      />

      {/* Modal de Categorias */}
      <GerenciarCategoriasModal
        isOpen={isCategoriasModalOpen}
        onClose={() => setIsCategoriasModalOpen(false)}
        categorias={categorias}
        atletas={atletas}
        jogos={jogos}
        temporadaAtual={temporadaAtual}
        onSalvarTemporadaAtual={handleSalvarTemporadaAtual}
        onSalvarCategorias={async (novas) => {
          storageService.salvarCategorias(novas);
          setCategorias(novas);
          await firebaseService.salvarCategorias(novas);
        }}
        onRenomearCategoria={handleRenomearCategoria}
        onViradaDeAno={handleViradaDeAno}
        onExcluirCategoriaComMigracao={handleExcluirCategoriaComMigracao}
        onExibirToast={exibirToast}
      />

      {/* Modal de Confirmação de Apagar (SIM / NÃO) */}
      <ConfirmacaoApagarModal
        isOpen={!!itemParaExcluir}
        onClose={() => {
          if (!excluindoCarregando) setItemParaExcluir(null);
        }}
        onConfirm={handleConfirmarExclusao}
        titulo={
          itemParaExcluir?.titulo ||
          (itemParaExcluir?.tipo === 'atleta'
            ? 'Apagar Atleta'
            : itemParaExcluir?.tipo === 'jogo'
            ? 'Excluir jogo?'
            : itemParaExcluir?.tipo === 'testefisico'
            ? 'Apagar Teste Físico'
            : 'Apagar Avaliação')
        }
        mensagem={itemParaExcluir?.mensagem || 'Tem certeza que deseja apagar?'}
        detalhes={itemParaExcluir?.tipo === 'jogo' ? undefined : itemParaExcluir?.nome}
        subtexto={itemParaExcluir?.tipo === 'jogo' ? '' : 'Esta ação não poderá ser desfeita.'}
        textoConfirmar={itemParaExcluir?.textoConfirmar || 'SIM'}
        textoCancelar={itemParaExcluir?.textoCancelar || 'NÃO'}
        carregando={excluindoCarregando}
      />

      {/* Modal de Instalação do App (PWA) */}
      {isInstalarModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200 no-print">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 relative">
            <button
              onClick={() => setIsInstalarModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 flex items-center justify-center shrink-0">
                <img
                  src="/icons/icon-192.png?v=4"
                  alt="Ícone Master Soccer"
                  className="w-12 h-12 rounded-xl object-contain shadow-xs"
                />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Instalar Master Soccer
                </h3>
                <p className="text-xs text-slate-500">
                  Acesso rápido direto da tela inicial, funciona 100% offline
                </p>
              </div>
            </div>

            <div className="space-y-3 my-4 text-xs text-slate-600 dark:text-slate-300">
              {isIOS ? (
                <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-2">
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    Como instalar no iPhone ou iPad (Safari):
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 pl-1">
                    <li>Toque no botão <strong>Compartilhar</strong> (ícone do quadrado com seta para cima) no Safari.</li>
                    <li>Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.</li>
                    <li>Toque em <strong>Adicionar</strong> no topo direito.</li>
                  </ol>
                </div>
              ) : (
                <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-2">
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Como instalar no seu celular ou computador:
                  </div>
                  <ul className="space-y-1.5 pl-1">
                    <li>
                      <strong>Android (Chrome):</strong> Toque no menu (3 pontinhos) e escolha <strong>"Adicionar à tela inicial"</strong> ou <strong>"Instalar aplicativo"</strong>.
                    </li>
                    <li>
                      <strong>Computador (Chrome/Edge):</strong> Clique no ícone de instalar (⭳) localizado no canto direito da barra de endereços do navegador.
                    </li>
                  </ul>
                </div>
              )}
            </div>

            <button
              onClick={() => setIsInstalarModalOpen(false)}
              className="w-full mt-2 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition shadow-sm"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      {/* Central de Ajuda - Como Usar (somente abre quando o usuário clica no item do menu) */}
      <CentralAjudaModal
        isOpen={isAjudaOpen}
        onVoltarParaMenu={() => {
          setIsAjudaOpen(false);
          setMenuDrawerOpen(true);
        }}
        onFecharTudo={() => setIsAjudaOpen(false)}
        onIniciarTour={handleIniciarTour}
      />

      {/* Overlay de Tour Guiado Interativo */}
      <TourGuiadoOverlay
        ativo={Boolean(tourAtivo)}
        concluido={tourConcluido}
        passoAtual={passoTourAtualObj}
        indicePasso={tourPassoIndex}
        totalPassos={passosTourAtual.length}
        onProximo={handleProximoPassoTour}
        onPular={handlePularTour}
        onTerminar={handleTerminarTour}
      />

      {/* Modal Alterar Senha Exclusiva do Financeiro */}
      <FinanceiroAlterarSenhaModal
        isOpen={isAlterarSenhaFinanceiroOpen}
        hashConfigurado={hashSenhaFinanceiro}
        onClose={() => setIsAlterarSenhaFinanceiroOpen(false)}
        onSenhaAlterada={(novoHash) => setHashSenhaFinanceiro(novoHash)}
        onExibirToast={exibirToast}
      />

      {/* Modal Reset de Senha do Financeiro (Somente ADM Principal) */}
      <FinanceiroResetAdmModal
        isOpen={isResetAdmFinanceiroOpen}
        onClose={() => setIsResetAdmFinanceiroOpen(false)}
        onSenhaResetada={(hashPadrao) => {
          setHashSenhaFinanceiro(hashPadrao);
          setFinanceiroDesbloqueado(false);
          setIsAlterarSenhaFinanceiroOpen(false);
        }}
        onExibirToast={exibirToast}
      />
    </div>
  );
}
