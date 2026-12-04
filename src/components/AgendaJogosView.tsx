import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  Users,
  AlertCircle,
  Shield,
  Search,
  Trophy,
  X,
} from 'lucide-react';
import {
  Atleta,
  AvaliacaoJogo,
  JogoAgenda,
  NotasPilares,
  POSICOES_JOGO,
  TAGS_DESTAQUE_DISPONIVEIS,
  TAGS_ATENCAO_DISPONIVEIS,
  TAGS_DESTAQUE_GOLEIRO,
  TAGS_ATENCAO_GOLEIRO,
  isPosicaoGoleiro,
} from '../types';
import { IconeQuadrinhoTatico, IconeExtraCampo } from './IconesPilares';
import {
  getDataAtualBrasil,
  formatarDataExibicao,
  dataParaValorOrdenacao,
  dataHoraParaValorOrdenacao,
  formatarDataAmigavelJogo,
  ordenarJogosAgenda,
} from '../utils/dateUtils';
import { tituloNota } from '../utils/avaliacaoUtils';
import {
  calcularResultadoPlacar,
  extrairPlacarNumerico,
  formatarPlacarLimpo,
} from '../utils/placarUtils';
import { obterIniciaisApelido } from '../utils/apelidoUtils';
import { MasterSoccerEscudo } from './MasterSoccerEscudo';

interface AgendaJogosViewProps {
  jogos: JogoAgenda[];
  atletas: Atleta[];
  avaliacoes: AvaliacaoJogo[];
  categorias: string[];
  onNovoJogo: () => void;
  onEditarJogo: (jogo: JogoAgenda) => void;
  onSalvarJogo?: (jogo: JogoAgenda) => Promise<void> | void;
  onExcluirJogo: (id: string, nome?: string) => void;
  onExcluirAvaliacao?: (id: string) => void;
  onSalvarAvaliacao: (avaliacao: AvaliacaoJogo) => void;
  onSelecionarAtleta: (atleta: Atleta) => void;
  onNavegarEscalacao?: (jogoId: string) => void;
  jogoFocarInfo?: { jogoId?: string; categoria?: string; competicao?: string } | null;
  onLimparJogoFocar?: () => void;
  tourPassoId?: string | null;
}

const getPesoPosicaoOrdenacao = (posicao?: string, posicaoJogo?: string): number => {
  const p = `${posicaoJogo || ''} ${posicao || ''}`.toUpperCase();
  if (p.includes('GOL')) return 1;
  if (p.includes('LD') || p.includes('LATERAL DIR') || p.includes('LATERAL-DIR')) return 2;
  if (p.includes('ZAG')) return 3;
  if (p.includes('LE') || p.includes('LATERAL ESQ') || p.includes('LATERAL-ESQ')) return 4;
  if (p.includes('VOL')) return 5;
  if (p.includes('MEI') || p.includes('LOSANGO') || p.includes('LINHA DE 2') || p.includes('LINHA DE 3') || p.includes('10')) return 6;
  if (p.includes('ATA') || p.includes('PONTA') || p.includes('CENTROAVANTE')) return 7;
  return 8;
};

const getNomeAmigavelPosicao = (posicao?: string, posicaoJogo?: string): string => {
  const p = `${posicaoJogo || ''} ${posicao || ''}`.toUpperCase();
  if (p.includes('GOL')) return 'Goleiro';
  if (p.includes('LD') || p.includes('LATERAL DIR')) return 'Lateral Direito';
  if (p.includes('ZAG')) return 'Zagueiro';
  if (p.includes('LE') || p.includes('LATERAL ESQ')) return 'Lateral Esquerdo';
  if (p.includes('VOL')) return 'Volante';
  if (p.includes('MEI') || p.includes('10')) return 'Meia';
  if (p.includes('ATA') || p.includes('PONTA') || p.includes('CENTROAVANTE')) return 'Atacante';
  return posicaoJogo || posicao || 'Jogador';
};

/**
 * Busca a avaliação salva de um atleta especificamente para ESTE jogo,
 * garantindo que jogos distintos nunca misturem avaliações.
 */
const encontrarAvaliacaoDoAtletaNoJogo = (
  listaAvaliacoes: AvaliacaoJogo[],
  atletaId: string,
  jogo: JogoAgenda
): AvaliacaoJogo | undefined => {
  const porJogoId = listaAvaliacoes.find(
    (av) => av.atletaId === atletaId && av.jogoAgendaId === jogo.id
  );
  if (porJogoId) return porJogoId;

  const advJogoNorm = (jogo.adversario || '').replace(/^vs\s+/i, '').trim().toLowerCase();
  const dataJogoNorm = formatarDataExibicao(jogo.dataJogo);

  return listaAvaliacoes.find((av) => {
    if (av.atletaId !== atletaId) return false;
    if (av.jogoAgendaId) return false; // Já pertence a outro jogo específico
    const advAvNorm = (av.adversario || '').replace(/^vs\s+/i, '').trim().toLowerCase();
    const dataAvNorm = formatarDataExibicao(av.dataJogo);
    return (
      advAvNorm === advJogoNorm &&
      av.categoria === jogo.categoria &&
      dataAvNorm === dataJogoNorm
    );
  });
};

const STORAGE_KEY_AGENDA_CATEGORIA = 'mastersoccer_agenda_categoria_v1';
const STORAGE_KEY_AGENDA_COMPETICAO = 'mastersoccer_agenda_competicao_v1';

export const AgendaJogosView: React.FC<AgendaJogosViewProps> = ({
  jogos,
  atletas,
  avaliacoes,
  categorias,
  onNovoJogo,
  onEditarJogo,
  onSalvarJogo,
  onExcluirJogo,
  onExcluirAvaliacao,
  onSalvarAvaliacao,
  onSelecionarAtleta,
  onNavegarEscalacao,
  jogoFocarInfo,
  onLimparJogoFocar,
  tourPassoId,
}) => {
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>(() => {
    try {
      return (
        localStorage.getItem(STORAGE_KEY_AGENDA_CATEGORIA) ||
        sessionStorage.getItem(STORAGE_KEY_AGENDA_CATEGORIA) ||
        'TODAS'
      );
    } catch {
      return 'TODAS';
    }
  });
  const [competicaoFiltro, setCompeticaoFiltro] = useState<string>(() => {
    try {
      return (
        localStorage.getItem(STORAGE_KEY_AGENDA_COMPETICAO) ||
        sessionStorage.getItem(STORAGE_KEY_AGENDA_COMPETICAO) ||
        'TODAS'
      );
    } catch {
      return 'TODAS';
    }
  });
  const [abaCategoriasAberta, setAbaCategoriasAberta] = useState<boolean>(false);
  const [abaCompeticoesAberta, setAbaCompeticoesAberta] = useState<boolean>(false);
  const [secaoProximosAberta, setSecaoProximosAberta] = useState<boolean>(true);
  const [secaoPassadosAberta, setSecaoPassadosAberta] = useState<boolean>(true);
  const [secaoFinalizadosAberta, setSecaoFinalizadosAberta] = useState<boolean>(false);
  const [buscaAdversario, setBuscaAdversario] = useState<string>('');
  const [jogoSelecionadoId, setJogoSelecionadoId] = useState<string | null>(null);
  const [jogoFallbackAberto, setJogoFallbackAberto] = useState<JogoAgenda | null>(null);
  const [modoLeitura, setModoLeitura] = useState<boolean>(false);

  // Estado do Popup Lançar / Editar Resultado
  const [jogoResultadoPopup, setJogoResultadoPopup] = useState<JogoAgenda | null>(null);
  const [golsMasterPopup, setGolsMasterPopup] = useState<string>('');
  const [golsAdversarioPopup, setGolsAdversarioPopup] = useState<string>('');
  const [erroResultadoPopup, setErroResultadoPopup] = useState<string>('');
  const [salvandoResultadoPopup, setSalvandoResultadoPopup] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_AGENDA_CATEGORIA, categoriaFiltro);
      sessionStorage.setItem(STORAGE_KEY_AGENDA_CATEGORIA, categoriaFiltro);
    } catch {}
  }, [categoriaFiltro]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_AGENDA_COMPETICAO, competicaoFiltro);
      sessionStorage.setItem(STORAGE_KEY_AGENDA_COMPETICAO, competicaoFiltro);
    } catch {}
  }, [competicaoFiltro]);

  const jogoSelecionadoParaAvaliar = useMemo(() => {
    if (!jogoSelecionadoId) return null;
    return jogos.find((j) => j.id === jogoSelecionadoId) || jogoFallbackAberto;
  }, [jogos, jogoSelecionadoId, jogoFallbackAberto]);

  // Memória de rolagem interna da aba JOGO
  const scrollAntesAvaliacaoRef = useRef<number>(0);
  const ultimoJogoAbertoIdRef = useRef<string | null>(null);
  const scrollPorFiltroRef = useRef<Record<string, number>>({});

  // Focar em jogo específico vindo de PRÓXIMOS JOGOS no Painel
  useEffect(() => {
    if (!jogoFocarInfo) return;

    const { jogoId, categoria, competicao } = jogoFocarInfo;
    const jogoAlvo = jogoId ? jogos.find((j) => j.id === jogoId) : undefined;

    const catFinal = categoria || jogoAlvo?.categoria;
    const compFinal = competicao || jogoAlvo?.tipo?.trim();

    if (catFinal) {
      setCategoriaFiltro(catFinal);
    }
    if (compFinal) {
      setCompeticaoFiltro(compFinal);
    }
    setBuscaAdversario('');

    if (jogoId) {
      const hojeValFoco = dataParaValorOrdenacao(getDataAtualBrasil());
      const dataJogoFoco = dataParaValorOrdenacao(jogoAlvo?.dataJogo);
      const temResFoco = Boolean(jogoAlvo?.realizado) && Boolean(extrairPlacarNumerico(jogoAlvo?.placar));
      if (temResFoco) {
        setSecaoFinalizadosAberta(true);
      } else if (dataJogoFoco > 0 && dataJogoFoco < hojeValFoco) {
        setSecaoPassadosAberta(true);
      } else {
        setSecaoProximosAberta(true);
      }
      const timer = setTimeout(() => {
        const el = document.getElementById(`card-jogo-${jogoId}`);
        if (el) {
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          el.classList.add(
            'ring-4',
            'ring-blue-600',
            'border-blue-600',
            'bg-blue-50',
            'dark:bg-blue-950/70',
            'transition-all',
            'duration-300'
          );
          setTimeout(() => {
            el.classList.remove(
              'ring-4',
              'ring-blue-600',
              'border-blue-600',
              'bg-blue-50',
              'dark:bg-blue-950/70'
            );
          }, 2000);
        }
        onLimparJogoFocar?.();
      }, 250);

      return () => clearTimeout(timer);
    } else {
      onLimparJogoFocar?.();
    }
  }, [jogoFocarInfo, jogos, onLimparJogoFocar]);

  // Transições de filtro com memória de posição
  const handleTrocarCategoriaFiltro = (novaCat: string) => {
    if (novaCat === categoriaFiltro) return;

    const chaveAtual = `${categoriaFiltro}__${competicaoFiltro}`;
    const currentY = window.scrollY || document.documentElement.scrollTop || 0;
    scrollPorFiltroRef.current[chaveAtual] = currentY;

    const chaveNova = `${novaCat}__${competicaoFiltro}`;
    const targetY = scrollPorFiltroRef.current[chaveNova] ?? currentY;

    setCategoriaFiltro(novaCat);

    requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, left: 0, behavior: 'instant' as ScrollBehavior });
      requestAnimationFrame(() => {
        window.scrollTo({ top: targetY, left: 0, behavior: 'instant' as ScrollBehavior });
      });
    });
  };

  const handleTrocarCompeticaoFiltro = (novaComp: string) => {
    if (novaComp === competicaoFiltro) return;

    const chaveAtual = `${categoriaFiltro}__${competicaoFiltro}`;
    const currentY = window.scrollY || document.documentElement.scrollTop || 0;
    scrollPorFiltroRef.current[chaveAtual] = currentY;

    const chaveNova = `${categoriaFiltro}__${novaComp}`;
    const targetY = scrollPorFiltroRef.current[chaveNova] ?? currentY;

    setCompeticaoFiltro(novaComp);

    requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, left: 0, behavior: 'instant' as ScrollBehavior });
      requestAnimationFrame(() => {
        window.scrollTo({ top: targetY, left: 0, behavior: 'instant' as ScrollBehavior });
      });
    });
  };

  // Categorias disponíveis para o Filtro 1 (TODAS + apenas categorias com >= 1 jogo marcado)
  const categoriasFiltroLista = useMemo<string[]>(() => {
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

  useEffect(() => {
    if (categoriaFiltro === 'TODAS') return;
    const existe = categoriasFiltroLista.some(
      (c) => c.trim().toLowerCase() === categoriaFiltro.trim().toLowerCase()
    );
    if (!existe) {
      setCategoriaFiltro('TODAS');
    }
  }, [categoriaFiltro, categoriasFiltroLista]);

  // Jogos da categoria selecionada (para contagem e extração de competições)
  const jogosDaCategoria = useMemo(() => {
    return categoriaFiltro === 'TODAS'
      ? jogos
      : jogos.filter((j) => j.categoria === categoriaFiltro);
  }, [jogos, categoriaFiltro]);

  const totalJogosNaCategoria = jogosDaCategoria.length;

  // Competições disponíveis para o Filtro 2 (considerando a categoria selecionada, ordenadas por mais jogos)
  const competicoesDisponiveis = useMemo<Array<{ nome: string; count: number }>>(() => {
    const contagem: Record<string, number> = {};
    jogosDaCategoria.forEach((j) => {
      const nomeComp = j.tipo?.trim() || 'Amistoso';
      contagem[nomeComp] = (contagem[nomeComp] || 0) + 1;
    });

    const existeEmAlgumJogo = jogos.some(
      (j) => (j.tipo?.trim() || 'Amistoso').toLowerCase() === competicaoFiltro.trim().toLowerCase()
    );

    if (
      competicaoFiltro !== 'TODAS' &&
      existeEmAlgumJogo &&
      !Object.keys(contagem).some(
        (nome) => nome.trim().toLowerCase() === competicaoFiltro.trim().toLowerCase()
      )
    ) {
      contagem[competicaoFiltro] = 0;
    }

    return Object.entries(contagem)
      .sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1];
        return a[0].localeCompare(b[0], 'pt-BR');
      })
      .map(([nome, count]) => ({ nome, count }));
  }, [jogos, jogosDaCategoria, competicaoFiltro]);

  // Se todos os jogos da competição selecionada foram apagados, volta para Geral ('TODAS')
  useEffect(() => {
    if (competicaoFiltro === 'TODAS') return;
    const existeEmAlgumJogo = jogos.some(
      (j) => (j.tipo?.trim() || 'Amistoso').toLowerCase() === competicaoFiltro.trim().toLowerCase()
    );
    if (!existeEmAlgumJogo) {
      setCompeticaoFiltro('TODAS');
    }
  }, [jogos, competicaoFiltro]);

  // Filtra jogos por categoria, competição e busca por adversário com regra estrita de ordenação por data e hora:
  // 1º) Jogos que ainda vão acontecer (mais próximo primeiro: ex 06/11 às 14:30, 06/11 às 15:50, 14/11...)
  // 2º) Jogos que já aconteceram / realizados (mais recente primeiro: ex 05/11, 28/10...)
  const jogosFiltrados = useMemo(() => {
    const filtrados = jogosDaCategoria.filter((j) => {
      const compNome = j.tipo?.trim() || 'Amistoso';
      const matchComp =
        competicaoFiltro === 'TODAS' ||
        compNome.toLowerCase() === competicaoFiltro.trim().toLowerCase();
      const matchBusca =
        !buscaAdversario.trim() ||
        j.adversario.toLowerCase().includes(buscaAdversario.trim().toLowerCase());
      return matchComp && matchBusca;
    });
    return ordenarJogosAgenda(filtrados);
  }, [jogosDaCategoria, competicaoFiltro, buscaAdversario]);

  // Estado do acordeão: qual atleta está expandido no momento (null = todos fechados)
  const [atletaExpandidoId, setAtletaExpandidoId] = useState<string | null>(null);
  const [tecnica, setTecnica] = useState<number>(8.0);
  const [tatica, setTatica] = useState<number>(8.0);
  const [fisica, setFisica] = useState<number>(7.5);
  const [mental, setMental] = useState<number>(8.0);
  const [disciplinar, setDisciplinar] = useState<number>(9.0);

  const [obsFisica, setObsFisica] = useState('');
  const [obsTecnica, setObsTecnica] = useState('');
  const [obsTatica, setObsTatica] = useState('');
  const [obsMental, setObsMental] = useState('');
  const [obsDisciplinar, setObsDisciplinar] = useState('');

  // Minutos divididos em 1º e 2º Tempo
  const [minutos1Tempo, setMinutos1Tempo] = useState<number>(40);
  const [minutos2Tempo, setMinutos2Tempo] = useState<number>(40);

  // Posição e Estatísticas
  const [posicaoJogo, setPosicaoJogo] = useState<string>('Meia (10)');
  const [gols, setGols] = useState<number>(0);
  const [assistencias, setAssistencias] = useState<number>(0);
  const [cartoesAmarelos, setCartoesAmarelos] = useState<number>(0);
  const [cartaoVermelho, setCartaoVermelho] = useState<boolean>(false);

  // Pontos de Destaque e Atenção (seleção por toque)
  const [pontosFortes, setPontosFortes] = useState<string[]>([]);
  const [pontosMelhoria, setPontosMelhoria] = useState<string[]>([]);

  // Feedback de salvamento associado ao atleta específico
  const [feedbackSalvoAtletaId, setFeedbackSalvoAtletaId] = useState<string | null>(null);

  // =========================================================
  // LIGAÇÃO COM A ESCALAÇÃO:
  // Mostra SÓ os jogadores que foram selecionados na escalação daquele jogo,
  // ordenando titulares primeiro e reservas depois.
  // =========================================================
  const atletasDoJogo = useMemo(() => {
    if (!jogoSelecionadoParaAvaliar) return [];
    const escalacao = jogoSelecionadoParaAvaliar.escalacao || {};
    const idsEscalados = Object.keys(escalacao);

    if (idsEscalados.length > 0) {
      return atletas
        .filter((a) => idsEscalados.includes(a.id))
        .sort((a, b) => {
          const titA = escalacao[a.id]?.titular ? 0 : 1;
          const titB = escalacao[b.id]?.titular ? 0 : 1;
          if (titA !== titB) return titA - titB;
          const nomeA = (a.apelido || a.nome || '').trim();
          const nomeB = (b.apelido || b.nome || '').trim();
          return nomeA.localeCompare(nomeB, 'pt-BR');
        });
    }

    // Fallback caso a escalação ainda não tenha sido montada
    return atletas
      .filter((a) => a.categoria === jogoSelecionadoParaAvaliar.categoria)
      .sort((a, b) => (a.apelido || a.nome).localeCompare(b.apelido || b.nome, 'pt-BR'));
  }, [jogoSelecionadoParaAvaliar, atletas]);

  // Carrega avaliação existente do atleta selecionado para este jogo específico
  const carregarAvaliacaoDoAtleta = (atletaId: string, jogo: JogoAgenda) => {
    const avExistente = encontrarAvaliacaoDoAtletaNoJogo(avaliacoes, atletaId, jogo);

    const escalacaoInfo = jogo.escalacao ? jogo.escalacao[atletaId] : null;
    const atletaObj = atletas.find((a) => a.id === atletaId);

    if (avExistente) {
      setTecnica(avExistente.notas.tecnica);
      setTatica(avExistente.notas.tatica);
      setFisica(avExistente.notas.fisica);
      setMental(avExistente.notas.mental);
      setDisciplinar(avExistente.notas.disciplinar);

      if (avExistente.minutos1Tempo !== undefined && avExistente.minutos2Tempo !== undefined) {
        setMinutos1Tempo(avExistente.minutos1Tempo);
        setMinutos2Tempo(avExistente.minutos2Tempo);
      } else {
        const total = avExistente.minutosJogados || 80;
        const metade = Math.floor(total / 2);
        setMinutos1Tempo(metade);
        setMinutos2Tempo(total - metade);
      }

      const posEscalacao = escalacaoInfo?.posicaoSlot?.toUpperCase().startsWith('GOL')
        ? 'Goleiro'
        : escalacaoInfo?.posicaoJogo;
      setPosicaoJogo(
        posEscalacao ||
          avExistente.posicaoJogo ||
          (atletaObj ? atletaObj.posicao : 'Meia (10)')
      );
      setGols(avExistente.gols || 0);
      setAssistencias(avExistente.assistencias || 0);
      setCartoesAmarelos(avExistente.cartoesAmarelos || 0);
      setCartaoVermelho(Boolean(avExistente.cartaoVermelho));

      setPontosFortes(avExistente.pontosFortes || []);
      setPontosMelhoria(avExistente.pontosMelhoria || []);

      if (avExistente.observacoesPorPilar) {
        setObsFisica(avExistente.observacoesPorPilar.fisica || '');
        setObsTecnica(avExistente.observacoesPorPilar.tecnica || '');
        setObsTatica(avExistente.observacoesPorPilar.tatica || '');
        setObsMental(avExistente.observacoesPorPilar.mental || '');
        setObsDisciplinar(avExistente.observacoesPorPilar.disciplinar || '');
      } else {
        const obsTexto = avExistente.observacoes || '';
        const matchFis = obsTexto.match(/\[FÍSICO\]:\s*([\s\S]*?)(?=\n\n\[|$)/i);
        const matchTec = obsTexto.match(/\[TÉCNICO\]:\s*([\s\S]*?)(?=\n\n\[|$)/i);
        const matchTat = obsTexto.match(/\[TÁTICO\]:\s*([\s\S]*?)(?=\n\n\[|$)/i);
        const matchMen = obsTexto.match(/\[MENTAL\]:\s*([\s\S]*?)(?=\n\n\[|$)/i);
        const matchDis = obsTexto.match(/\[(?:EXTRA-CAMPO|DISCIPLINAR)\]:\s*([\s\S]*?)(?=\n\n\[|$)/i);

        setObsFisica(matchFis ? matchFis[1].trim() : '');
        setObsTecnica(matchTec ? matchTec[1].trim() : obsTexto);
        setObsTatica(matchTat ? matchTat[1].trim() : '');
        setObsMental(matchMen ? matchMen[1].trim() : '');
        setObsDisciplinar(matchDis ? matchDis[1].trim() : '');
      }
    } else {
      setTecnica(8.0);
      setTatica(8.0);
      setFisica(7.5);
      setMental(8.0);
      setDisciplinar(9.0);
      setMinutos1Tempo(40);
      setMinutos2Tempo(40);
      const posEscalacao = escalacaoInfo?.posicaoSlot?.toUpperCase().startsWith('GOL')
        ? 'Goleiro'
        : escalacaoInfo?.posicaoJogo;
      setPosicaoJogo(posEscalacao || (atletaObj ? atletaObj.posicao : 'Meia (10)'));
      setGols(0);
      setAssistencias(0);
      setCartoesAmarelos(0);
      setCartaoVermelho(false);
      setPontosFortes([]);
      setPontosMelhoria([]);
      setObsFisica('');
      setObsTecnica('');
      setObsTatica('');
      setObsMental('');
      setObsDisciplinar('');
    }
  };

  const handleAbrirAvaliacaoJogo = (jogo: JogoAgenda, abrirEmModoLeitura = false) => {
    scrollAntesAvaliacaoRef.current = window.scrollY || document.documentElement.scrollTop || 0;
    ultimoJogoAbertoIdRef.current = jogo.id;

    setJogoSelecionadoId(jogo.id);
    setJogoFallbackAberto(jogo);
    setModoLeitura(abrirEmModoLeitura || Boolean(jogo.realizado));
    // Começa com todos os cartões fechados (null)
    setAtletaExpandidoId(null);
    setFeedbackSalvoAtletaId(null);

    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    });
  };

  const abertoPeloTourRef = useRef<boolean>(false);

  // Sincronização visual exclusiva do Tour Guiado (sem salvar ou alterar nenhum dado real)
  useEffect(() => {
    if (!tourPassoId) {
      if (abertoPeloTourRef.current) {
        abertoPeloTourRef.current = false;
        setJogoSelecionadoId(null);
        setJogoFallbackAberto(null);
        setAtletaExpandidoId(null);
        setFeedbackSalvoAtletaId(null);
        setModoLeitura(false);
      }
      return;
    }

    if (tourPassoId === 'jogo-btn-novo') {
      if (jogoSelecionadoId) {
        setJogoSelecionadoId(null);
        setJogoFallbackAberto(null);
        setAtletaExpandidoId(null);
        setModoLeitura(false);
      }
      return;
    }

    if (
      tourPassoId === 'avaliar-escolher-atleta' ||
      tourPassoId === 'avaliar-pilares' ||
      tourPassoId === 'avaliar-salvar'
    ) {
      const jogoPreferido =
        jogos.find(
          (j) =>
            Object.keys(j.escalacao || {}).length > 0 ||
            atletas.some((a) => a.categoria === j.categoria)
        ) || jogos[0];

      if (!jogoPreferido) return;

      if (jogoSelecionadoId !== jogoPreferido.id) {
        abertoPeloTourRef.current = true;
        setJogoSelecionadoId(jogoPreferido.id);
        setJogoFallbackAberto(jogoPreferido);
        setModoLeitura(false);
      }

      if (tourPassoId === 'avaliar-escolher-atleta') {
        setAtletaExpandidoId(null);
      } else if (atletasDoJogo.length > 0 && atletaExpandidoId !== atletasDoJogo[0].id) {
        carregarAvaliacaoDoAtleta(atletasDoJogo[0].id, jogoPreferido);
        setAtletaExpandidoId(atletasDoJogo[0].id);
      }
    }
  }, [tourPassoId, jogos, atletas, atletasDoJogo, jogoSelecionadoId, atletaExpandidoId]);

  const handleFecharAvaliacao = () => {
    const jogoId = ultimoJogoAbertoIdRef.current;
    const savedY = scrollAntesAvaliacaoRef.current;
    setJogoSelecionadoId(null);
    setJogoFallbackAberto(null);
    setAtletaExpandidoId(null);
    setFeedbackSalvoAtletaId(null);
    setModoLeitura(false);

    requestAnimationFrame(() => {
      if (jogoId) {
        const card = document.getElementById(`card-jogo-${jogoId}`);
        if (card) {
          card.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
          return;
        }
      }
      if (savedY !== undefined) {
        window.scrollTo({ top: savedY, left: 0, behavior: 'instant' as ScrollBehavior });
      }
    });
  };

  // Rola instantaneamente para o TOPO da ficha do atleta recém-aberta (logo abaixo do cabeçalho fixo),
  // sem jamais herdar a posição de rolagem do atleta anterior
  const rolarParaTopoDoAtleta = (atletaId: string) => {
    const alinhar = () => {
      const cardEl = document.getElementById(`card-atleta-avaliacao-${atletaId}`);
      if (!cardEl) return;
      const headerOffset = 68;
      const rect = cardEl.getBoundingClientRect();
      const targetY = Math.max(0, (window.scrollY || document.documentElement.scrollTop || 0) + rect.top - headerOffset);
      window.scrollTo({ top: targetY, left: 0, behavior: 'instant' as ScrollBehavior });
    };

    requestAnimationFrame(() => {
      alinhar();
      requestAnimationFrame(alinhar);
    });
    setTimeout(alinhar, 50);
  };

  // Regra do acordeão:
  // - Só 1 atleta aberto por vez; clicar em outro fecha o atual e abre o novo
  // - Clicar no mesmo atleta que já está aberto fecha ele
  // - Sempre que abrir um atleta, leva a tela imediatamente para o topo da ficha dele
  const handleToggleAtletaCard = (atletaId: string) => {
    if (!jogoSelecionadoParaAvaliar) return;
    if (atletaExpandidoId === atletaId) {
      setAtletaExpandidoId(null);
      setFeedbackSalvoAtletaId(null);
      return;
    }
    carregarAvaliacaoDoAtleta(atletaId, jogoSelecionadoParaAvaliar);
    setAtletaExpandidoId(atletaId);
    setFeedbackSalvoAtletaId(null);
    rolarParaTopoDoAtleta(atletaId);
  };

  // Toggle de tags sem limite máximo (selecionar quantos quiser)
  const togglePontoDestaque = (tag: string) => {
    if (modoLeitura) return;
    setPontosFortes((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const togglePontoAtencao = (tag: string) => {
    if (modoLeitura) return;
    setPontosMelhoria((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSalvarAvaliacaoJogador = (atletaAlvo: Atleta) => {
    if (modoLeitura) return;
    if (!jogoSelecionadoParaAvaliar || !atletaAlvo) return;

    const notasObj: NotasPilares = {
      tecnica: Number(tecnica),
      tatica: Number(tatica),
      fisica: Number(fisica),
      mental: Number(mental),
      disciplinar: Number(disciplinar),
    };

    const partesObs: string[] = [];
    if (obsFisica.trim()) partesObs.push(`[FÍSICO]: ${obsFisica.trim()}`);
    if (obsTecnica.trim()) partesObs.push(`[TÉCNICO]: ${obsTecnica.trim()}`);
    if (obsTatica.trim()) partesObs.push(`[TÁTICO]: ${obsTatica.trim()}`);
    if (obsMental.trim()) partesObs.push(`[MENTAL]: ${obsMental.trim()}`);
    if (obsDisciplinar.trim()) partesObs.push(`[EXTRA-CAMPO]: ${obsDisciplinar.trim()}`);

    const textoObservacoesFinal =
      partesObs.length > 0 ? partesObs.join('\n\n') : 'Atuação avaliada pela comissão técnica.';

    const notaGeral = Number(((tecnica + tatica + fisica + mental + disciplinar) / 5).toFixed(1));

    const avExistente = encontrarAvaliacaoDoAtletaNoJogo(
      avaliacoes,
      atletaAlvo.id,
      jogoSelecionadoParaAvaliar
    );

    const escaladoInfo = jogoSelecionadoParaAvaliar.escalacao
      ? jogoSelecionadoParaAvaliar.escalacao[atletaAlvo.id]
      : null;

    const totalMinutos = (Number(minutos1Tempo) || 0) + (Number(minutos2Tempo) || 0);
    const idDeterministico = `av-${jogoSelecionadoParaAvaliar.id}-${atletaAlvo.id}`.replace(
      /[^a-zA-Z0-9_-]/g,
      '-'
    );

    const novaAvaliacao: AvaliacaoJogo = {
      id: avExistente ? avExistente.id : idDeterministico,
      atletaId: atletaAlvo.id,
      categoria: atletaAlvo.categoria,
      dataJogo: jogoSelecionadoParaAvaliar.dataJogo,
      adversario: jogoSelecionadoParaAvaliar.adversario,
      competicao: jogoSelecionadoParaAvaliar.tipo || 'Campeonato',
      minutos1Tempo: Number(minutos1Tempo) || 0,
      minutos2Tempo: Number(minutos2Tempo) || 0,
      minutosJogados: totalMinutos,
      resultado: formatarPlacarLimpo(jogoSelecionadoParaAvaliar.placar) || undefined,
      titular: escaladoInfo ? escaladoInfo.titular : true,
      posicaoJogo: posicaoJogo || atletaAlvo.posicao || 'Meia (10)',
      gols: Number(gols) || 0,
      assistencias: Number(assistencias) || 0,
      cartoesAmarelos: Number(cartoesAmarelos) || 0,
      cartaoVermelho: Boolean(cartaoVermelho),
      notas: notasObj,
      notaGeral,
      observacoes: textoObservacoesFinal,
      observacoesPorPilar: {
        fisica: obsFisica.trim(),
        tecnica: obsTecnica.trim(),
        tatica: obsTatica.trim(),
        mental: obsMental.trim(),
        disciplinar: obsDisciplinar.trim(),
      },
      pontosFortes,
      pontosMelhoria,
      jogoAgendaId: jogoSelecionadoParaAvaliar.id,
      avaliador: 'Comissão Técnica',
    };

    onSalvarAvaliacao(novaAvaliacao);
    setFeedbackSalvoAtletaId(atletaAlvo.id);
    setAtletaExpandidoId(null);
    rolarParaTopoDoAtleta(atletaAlvo.id);
  };

  // Selo de status de escalação no card do jogo
  const renderStatusEscalacao = (jogo: JogoAgenda) => {
    const escalacao = jogo.escalacao || {};
    const items = Object.values(escalacao);
    const titulares = items.filter((e) => e.titular).length;
    const reservas = items.length - titulares;
    const pronta = titulares === 11;

    return (
      <div className="space-y-1.5">
        {pronta ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[14px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Escalação pronta</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[14px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Escalação pendente</span>
          </span>
        )}
        <div className="text-[14px] text-slate-600 dark:text-slate-300 font-semibold">
          {titulares === 0 && reservas === 0
            ? '0 titulares • 0 reservas'
            : `${titulares} titulares definidos • ${reservas} reservas`}
        </div>
      </div>
    );
  };

  // ==========================================
  // RENDERIZAÇÃO 1: DENTRO DE CADA JOGO - AVALIAÇÃO DA PARTIDA (LISTA VERTICAL EXPANSÍVEL)
  // ==========================================
  if (jogoSelecionadoParaAvaliar) {
    const minutosTotaisSomados = (Number(minutos1Tempo) || 0) + (Number(minutos2Tempo) || 0);
    const adversarioLimpo =
      (jogoSelecionadoParaAvaliar.adversario || '').replace(/^vs\s+/i, '').trim() || 'Adversário';
    const mediaGeralAtual = ((tecnica + tatica + fisica + mental + disciplinar) / 5).toFixed(1);
    const totalEscaladosJogo = Object.keys(jogoSelecionadoParaAvaliar.escalacao || {}).length;
    const qtdAvaliadosNesteJogo = atletasDoJogo.filter((atl) =>
      Boolean(encontrarAvaliacaoDoAtletaNoJogo(avaliacoes, atl.id, jogoSelecionadoParaAvaliar))
    ).length;

    const opcoesPosicao = Array.from(
      new Set<string>([...POSICOES_JOGO, ...(posicaoJogo ? [posicaoJogo] : [])])
    );

    return (
      <div className="space-y-4 pb-[120px] w-full max-w-full overflow-x-hidden box-border">
        {/* Barra Superior de Retorno */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFecharAvaliacao}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar para Jogos</span>
            </button>

            {modoLeitura ? (
              <button
                type="button"
                onClick={() => setModoLeitura(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-xl shadow-xs transition-all cursor-pointer"
                title="Habilitar edição desta avaliação"
              >
                <Edit className="w-4 h-4 text-amber-300" />
                <span>Editar avaliação</span>
              </button>
            ) : (
              jogoSelecionadoParaAvaliar.realizado && (
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 px-2.5 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Modo de edição ativo</span>
                </span>
              )
            )}
          </div>

          <div className="flex items-center gap-2">
            {modoLeitura && (
              <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 flex items-center gap-1">
                <span>🔒 Modo Leitura</span>
              </span>
            )}
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              {jogoSelecionadoParaAvaliar.categoria}
            </span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#eef3f8] text-[#1e3a5f] border border-[#cbd5e1] dark:bg-slate-800 dark:text-blue-200 dark:border-slate-700">
              {jogoSelecionadoParaAvaliar.tipo}
            </span>
          </div>
        </div>

        {/* CABEÇALHO NO TOPO PUXANDO OS DADOS DO JOGO ABERTO */}
        <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white p-4 sm:p-5 rounded-2xl shadow-md border border-blue-700">
          <div className="flex items-center gap-3.5">
            <MasterSoccerEscudo size={46} className="drop-shadow-sm shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] uppercase tracking-wider text-blue-200 font-extrabold">
                  AVALIAÇÃO DA PARTIDA
                </span>
                {jogoSelecionadoParaAvaliar.placar && (() => {
                  const placarInfo = extrairPlacarNumerico(jogoSelecionadoParaAvaliar.placar);
                  if (!placarInfo) return null;
                  return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-2 py-0.5 rounded bg-amber-400 text-slate-900">
                      <span>Placar: {placarInfo.textoLimpo}</span>
                      <span
                        className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-black ${
                          placarInfo.resultado === 'V'
                            ? 'bg-emerald-600 text-white'
                            : placarInfo.resultado === 'E'
                            ? 'bg-amber-600 text-white'
                            : 'bg-red-600 text-white'
                        }`}
                      >
                        {placarInfo.resultado}
                      </span>
                    </span>
                  );
                })()}
              </div>
              <h2 className="text-lg sm:text-2xl font-black tracking-tight text-white mt-0.5 break-words">
                Master Soccer vs {adversarioLimpo}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-blue-100 mt-1.5 font-medium">
                <span className="flex items-center gap-1">
                  <span>{jogoSelecionadoParaAvaliar.realizado ? '✅' : '🗓️'}</span>
                  {formatarDataExibicao(jogoSelecionadoParaAvaliar.dataJogo)}
                  {jogoSelecionadoParaAvaliar.hora ? ` às ${jogoSelecionadoParaAvaliar.hora}` : ''}
                </span>
                <span>
                  {jogoSelecionadoParaAvaliar.local || 'Local a definir'}
                </span>
                <span className="font-bold text-amber-300">
                  {jogoSelecionadoParaAvaliar.categoria} · {jogoSelecionadoParaAvaliar.tipo || 'Competição'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* TÍTULO DA LISTA DE ATLETAS ESCALADOS */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              AVALIAÇÃO DA PARTIDA - JOGADORES ESCALADOS ({atletasDoJogo.length} ATLETAS)
            </span>
          </h3>
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-full">
            {qtdAvaliadosNesteJogo} / {atletasDoJogo.length} salvos
          </span>
        </div>

        {totalEscaladosJogo === 0 && atletasDoJogo.length > 0 && (
          <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              Este jogo ainda não possui escalação salva — exibindo atletas da categoria{' '}
              <strong>{jogoSelecionadoParaAvaliar.categoria}</strong>.
            </span>
            {onNavegarEscalacao && (
              <button
                type="button"
                onClick={() => {
                  const id = jogoSelecionadoParaAvaliar.id;
                  setJogoSelecionadoId(null);
                  setJogoFallbackAberto(null);
                  onNavegarEscalacao(id);
                }}
                className="px-3 py-1 rounded-lg bg-blue-600 text-white font-bold text-[11px] cursor-pointer"
              >
                Montar Escalação
              </button>
            )}
          </div>
        )}

        {/* LISTA VERTICAL EXPANSÍVEL (UM EMBAIXO DO OUTRO, SEM ABINHAS HORIZONTAIS) */}
        {atletasDoJogo.length === 0 ? (
          <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 text-xs space-y-3">
            <p>Nenhum atleta escalado para este jogo ainda.</p>
            {onNavegarEscalacao && (
              <button
                type="button"
                onClick={() => {
                  const id = jogoSelecionadoParaAvaliar.id;
                  setJogoSelecionadoId(null);
                  setJogoFallbackAberto(null);
                  onNavegarEscalacao(id);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition shadow-xs cursor-pointer"
              >
                Montar Escalação do Jogo
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3 w-full">
            {atletasDoJogo.map((atl, atlIdx) => {
              const aberto = atletaExpandidoId === atl.id;
              const avSalva = encontrarAvaliacaoDoAtletaNoJogo(
                avaliacoes,
                atl.id,
                jogoSelecionadoParaAvaliar
              );
              const jaSalvo = Boolean(avSalva);
              const escaladoInfo = jogoSelecionadoParaAvaliar.escalacao
                ? jogoSelecionadoParaAvaliar.escalacao[atl.id]
                : undefined;
              const ehGoleiroNoJogo = aberto
                ? isPosicaoGoleiro(
                    posicaoJogo || escaladoInfo?.posicaoJogo || atl.posicao,
                    !posicaoJogo ? escaladoInfo?.posicaoSlot : undefined
                  )
                : isPosicaoGoleiro(
                    escaladoInfo?.posicaoJogo || atl.posicao,
                    escaladoInfo?.posicaoSlot
                  );
              const tagsDestaqueAtivas = ehGoleiroNoJogo
                ? TAGS_DESTAQUE_GOLEIRO
                : TAGS_DESTAQUE_DISPONIVEIS;
              const tagsAtencaoAtivas = ehGoleiroNoJogo
                ? TAGS_ATENCAO_GOLEIRO
                : TAGS_ATENCAO_DISPONIVEIS;
              const apelidoExibicao = atl.apelido?.trim() || atl.nome.split(' ')[0];
              const funcaoBadge = escaladoInfo
                ? escaladoInfo.titular
                  ? '(Tit)'
                  : '(Res)'
                : '';

              return (
                <div
                  key={atl.id}
                  id={`card-atleta-avaliacao-${atl.id}`}
                  data-tour={atlIdx === 0 ? 'avaliar-card-atleta' : undefined}
                  className={`w-full rounded-2xl border transition-all overflow-hidden ${
                    aberto
                      ? 'bg-white dark:bg-slate-900 border-blue-500 shadow-md ring-2 ring-blue-500/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-2xs hover:border-blue-400'
                  }`}
                >
                  {/* CABEÇALHO DO CARTÃO DO ATLETA (FECHADO NO INÍCIO) */}
                  <button
                    type="button"
                    onClick={() => handleToggleAtletaCard(atl.id)}
                    className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      aberto
                        ? 'bg-blue-50/80 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                      <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                        {apelidoExibicao}
                      </span>
                      {funcaoBadge && (
                        <span
                          className={`text-xs font-bold ${
                            escaladoInfo?.titular
                              ? 'text-blue-700 dark:text-blue-300'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {funcaoBadge}
                        </span>
                      )}
                      {jaSalvo && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 shrink-0">
                          ✓ Salvo
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {jaSalvo && !aberto && avSalva && (
                        <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                          {avSalva.notaGeral.toFixed(1)}
                        </span>
                      )}
                      {aberto ? (
                        <ChevronUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {/* CONTEÚDO EXPANDIDO DO ATLETA (ABRE ALI MESMO NA MESMA TELA) */}
                  {aberto && (
                    <div className="p-4 sm:p-5 space-y-5 animate-in fade-in duration-150">
                      {/* Nome completo, Posição Original, Média Geral */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center font-bold text-sm text-blue-700 dark:text-blue-300 overflow-hidden shrink-0">
                            {atl.fotoUrl ? (
                              <img
                                src={atl.fotoUrl}
                                alt={atl.nome}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              obterIniciaisApelido(atl)
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white break-words">
                              {atl.nomeCompleto || atl.nome}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              Posição Original:{' '}
                              <strong className="text-slate-700 dark:text-slate-200">
                                {atl.posicao}
                              </strong>
                            </p>
                          </div>
                        </div>

                        <div className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-right shrink-0">
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold uppercase">
                            Média Geral
                          </span>
                          <span className="text-base font-mono font-black text-blue-700 dark:text-blue-300">
                            {mediaGeralAtual} / 10
                          </span>
                        </div>
                      </div>

                      {feedbackSalvoAtletaId === atl.id && (
                        <div className="p-3 text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 rounded-xl flex items-center gap-2 font-bold">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>
                            ✓ Avaliação de {apelidoExibicao} salva para este jogo!
                          </span>
                        </div>
                      )}

                      {/* Tempo de Jogo: 1º Tempo (- / + min), 2º Tempo (- / + min), Total Automático */}
                      <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-blue-600" />
                          <span>Tempo de Jogo:</span>
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {/* 1º Tempo */}
                          <div className="flex items-center justify-between p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                              1º Tempo:
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={modoLeitura}
                                onClick={() => setMinutos1Tempo((prev) => Math.max(0, prev - 5))}
                                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 font-bold text-base text-slate-700 dark:text-slate-200 flex items-center justify-center transition disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min="0"
                                max="60"
                                disabled={modoLeitura}
                                value={minutos1Tempo}
                                onChange={(e) =>
                                  setMinutos1Tempo(Math.max(0, Math.min(60, Number(e.target.value) || 0)))
                                }
                                className="w-12 h-8 text-center font-mono font-bold text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none disabled:opacity-60"
                              />
                              <button
                                type="button"
                                disabled={modoLeitura}
                                onClick={() => setMinutos1Tempo((prev) => Math.min(60, prev + 5))}
                                className="w-8 h-8 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-bold text-base flex items-center justify-center transition disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                +
                              </button>
                              <span className="text-xs text-slate-500 font-semibold ml-0.5">min</span>
                            </div>
                          </div>

                          {/* 2º Tempo */}
                          <div className="flex items-center justify-between p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                              2º Tempo:
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={modoLeitura}
                                onClick={() => setMinutos2Tempo((prev) => Math.max(0, prev - 5))}
                                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 font-bold text-base text-slate-700 dark:text-slate-200 flex items-center justify-center transition disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min="0"
                                max="60"
                                disabled={modoLeitura}
                                value={minutos2Tempo}
                                onChange={(e) =>
                                  setMinutos2Tempo(Math.max(0, Math.min(60, Number(e.target.value) || 0)))
                                }
                                className="w-12 h-8 text-center font-mono font-bold text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none disabled:opacity-60"
                              />
                              <button
                                type="button"
                                disabled={modoLeitura}
                                onClick={() => setMinutos2Tempo((prev) => Math.min(60, prev + 5))}
                                className="w-8 h-8 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-bold text-base flex items-center justify-center transition disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                +
                              </button>
                              <span className="text-xs text-slate-500 font-semibold ml-0.5">min</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs text-slate-500 font-medium">
                            Total automático:
                          </span>
                          <span className="px-3 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-mono font-bold text-xs">
                            {minutosTotaisSomados} min
                          </span>
                        </div>
                      </div>

                      {/* Jogou de + Gols / Assistências / Cartões */}
                      <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-4">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5 text-blue-600" />
                            <span>Jogou de:</span>
                          </label>
                          <select
                            value={posicaoJogo}
                            disabled={modoLeitura}
                            onChange={(e) => setPosicaoJogo(e.target.value)}
                            className="w-full h-10 px-3 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-60"
                          >
                            {opcoesPosicao.map((pos) => (
                              <option key={pos} value={pos}>
                                {pos}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="pt-3 border-t border-slate-200 dark:border-slate-700/60 grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {/* Gols */}
                          <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mb-1.5">
                              ⚽ Gols
                            </span>
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                disabled={modoLeitura}
                                onClick={() => setGols((prev) => Math.max(0, prev - 1))}
                                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 font-bold text-sm disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                -
                              </button>
                              <span className="w-7 font-mono font-bold text-sm text-slate-900 dark:text-white">
                                {gols}
                              </span>
                              <button
                                type="button"
                                disabled={modoLeitura}
                                onClick={() => setGols((prev) => prev + 1)}
                                className="w-8 h-8 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-bold text-sm disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          {/* Assistências */}
                          <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mb-1.5">
                              🎯 Assistências
                            </span>
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                disabled={modoLeitura}
                                onClick={() => setAssistencias((prev) => Math.max(0, prev - 1))}
                                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 font-bold text-sm disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                -
                              </button>
                              <span className="w-7 font-mono font-bold text-sm text-slate-900 dark:text-white">
                                {assistencias}
                              </span>
                              <button
                                type="button"
                                disabled={modoLeitura}
                                onClick={() => setAssistencias((prev) => prev + 1)}
                                className="w-8 h-8 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-bold text-sm disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          {/* Cartões Amarelos */}
                          <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                            <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 block mb-1.5">
                              🟨 Amarelo
                            </span>
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                disabled={modoLeitura}
                                onClick={() => setCartoesAmarelos((prev) => Math.max(0, prev - 1))}
                                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 font-bold text-sm disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                -
                              </button>
                              <span className="w-7 font-mono font-bold text-sm text-slate-900 dark:text-white">
                                {cartoesAmarelos}
                              </span>
                              <button
                                type="button"
                                disabled={modoLeitura}
                                onClick={() => setCartoesAmarelos((prev) => Math.min(2, prev + 1))}
                                className="w-8 h-8 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-sm disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          {/* Cartão Vermelho */}
                          <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center flex flex-col items-center justify-center">
                            <span className="text-[11px] font-bold text-rose-700 dark:text-rose-400 block mb-1.5">
                              🟥 Vermelho
                            </span>
                            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold select-none">
                              <input
                                type="checkbox"
                                disabled={modoLeitura}
                                checked={cartaoVermelho}
                                onChange={(e) => setCartaoVermelho(e.target.checked)}
                                className="w-4 h-4 rounded text-rose-600 accent-rose-600 cursor-pointer disabled:opacity-40"
                              />
                              <span className={cartaoVermelho ? 'text-rose-600' : 'text-slate-400'}>
                                {cartaoVermelho ? 'Expulso' : 'Não'}
                              </span>
                            </label>
                          </div>
                        </div>
                      </div>

                      {/* Os 5 Quesitos de Avaliação */}
                      <div data-tour="avaliar-pilares" className="space-y-3">
                        {[
                          {
                            id: 'fisica',
                            icone: '⚡',
                            titulo: 'FÍSICO',
                            valor: fisica,
                            setter: setFisica,
                            obs: obsFisica,
                            obsSetter: setObsFisica,
                            placeholder: 'Observação do Físico...',
                          },
                          {
                            id: 'tecnica',
                            icone: '⚽',
                            titulo: 'TÉCNICO',
                            valor: tecnica,
                            setter: setTecnica,
                            obs: obsTecnica,
                            obsSetter: setObsTecnica,
                            placeholder: 'Observação do Técnico...',
                          },
                          {
                            id: 'tatica',
                            icone: <IconeQuadrinhoTatico className="w-5 h-5" />,
                            titulo: 'TÁTICO',
                            valor: tatica,
                            setter: setTatica,
                            obs: obsTatica,
                            obsSetter: setObsTatica,
                            placeholder: 'Observação do Tático...',
                          },
                          {
                            id: 'mental',
                            icone: '🧠',
                            titulo: 'MENTAL',
                            valor: mental,
                            setter: setMental,
                            obs: obsMental,
                            obsSetter: setObsMental,
                            placeholder: 'Observação do Mental...',
                          },
                          {
                            id: 'disciplinar',
                            icone: <IconeExtraCampo className="w-5 h-5" />,
                            titulo: 'EXTRA-CAMPO',
                            valor: disciplinar,
                            setter: setDisciplinar,
                            obs: obsDisciplinar,
                            obsSetter: setObsDisciplinar,
                            placeholder: 'Observação do Extra-Campo...',
                          },
                        ].map((q) => (
                          <div
                            key={q.id}
                            style={{
                              padding: 14,
                              borderRadius: 12,
                              border: '1px solid #e5e7eb',
                              background: modoLeitura ? '#f1f5f9' : '#f9fafb',
                            }}
                            className="dark:bg-slate-800/60 dark:border-slate-800"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span>{q.icone}</span> {q.titulo}
                              </span>
                              <span
                                style={{ color: modoLeitura ? '#64748b' : '#2563eb' }}
                                className="text-sm font-bold"
                              >
                                Nota: {Math.round(q.valor)}/10 - {tituloNota(q.valor)}
                              </span>
                            </div>
                            <input
                              type="range"
                              min="0"
                              max="10"
                              step="0.5"
                              value={q.valor}
                              disabled={modoLeitura}
                              onChange={(e) => q.setter(parseFloat(e.target.value))}
                              className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
                              style={{
                                accentColor: modoLeitura ? '#94a3b8' : '#2563eb',
                                opacity: modoLeitura ? 0.45 : 1,
                                cursor: modoLeitura ? 'not-allowed' : 'pointer',
                              }}
                            />
                            <textarea
                              readOnly={modoLeitura}
                              disabled={modoLeitura}
                              value={q.obs}
                              onChange={(e) => q.obsSetter(e.target.value)}
                              placeholder={q.placeholder}
                              style={{
                                height: '100px',
                                resize: 'none',
                                fontSize: '15px',
                                background: modoLeitura ? '#e2e8f0' : undefined,
                                color: modoLeitura ? '#475569' : undefined,
                                cursor: modoLeitura ? 'not-allowed' : undefined,
                              }}
                              className="w-full mt-2.5 p-3 leading-relaxed font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-950 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          </div>
                        ))}
                      </div>

                      {/* Pontos em Destaque e Pontos de Atenção */}
                      <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <div className="p-3.5 rounded-xl bg-[#F0FDF4] dark:bg-emerald-950/30 border border-[#BBF7D0] dark:border-emerald-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold uppercase tracking-wider text-[#15803D] dark:text-emerald-300 flex items-center gap-1.5">
                              <span>✅</span> PONTOS EM DESTAQUE
                            </label>
                            {pontosFortes.length > 0 && (
                              <span className="text-[11px] font-bold text-[#15803D] dark:text-emerald-400">
                                {pontosFortes.length} selecionados
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {tagsDestaqueAtivas.map((tag) => {
                              const ativo = pontosFortes.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  disabled={modoLeitura}
                                  onClick={() => togglePontoDestaque(tag)}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                                    ativo
                                      ? 'shadow-xs'
                                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-emerald-50'
                                  } ${modoLeitura ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                                  style={
                                    ativo
                                      ? {
                                          backgroundColor: '#16A34A',
                                          color: '#ffffff',
                                          border: '1px solid #15803D',
                                          fontWeight: 700,
                                        }
                                      : {}
                                  }
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-[#FEFCE8] dark:bg-amber-950/30 border border-[#FEF08A] dark:border-amber-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold uppercase tracking-wider text-[#713F12] dark:text-amber-200 flex items-center gap-1.5">
                              <span>⚠️</span> PONTOS DE ATENÇÃO
                            </label>
                            {pontosMelhoria.length > 0 && (
                              <span className="text-[11px] font-bold text-[#713F12] dark:text-amber-300">
                                {pontosMelhoria.length} selecionados
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {tagsAtencaoAtivas.map((tag) => {
                              const ativo = pontosMelhoria.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  disabled={modoLeitura}
                                  onClick={() => togglePontoAtencao(tag)}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                                    ativo
                                      ? 'shadow-xs'
                                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-amber-50'
                                  } ${modoLeitura ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                                  style={
                                    ativo
                                      ? {
                                          backgroundColor: '#FACC15',
                                          color: '#713F12',
                                          border: '1px solid #EAB308',
                                          fontWeight: 700,
                                        }
                                      : {}
                                  }
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Botão Verde no Final: [ Salvar Avaliação deste Atleta ] */}
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                        <button
                          type="button"
                          data-tour="avaliar-btn-salvar"
                          disabled={modoLeitura}
                          onClick={() => handleSalvarAvaliacaoJogador(atl)}
                          style={{
                            backgroundColor: modoLeitura ? '#94a3b8' : '#059669',
                            color: '#ffffff',
                          }}
                          className="w-full py-3.5 px-5 rounded-xl text-sm font-black text-white shadow-md hover:opacity-95 active:scale-98 transition flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
                          <span>
                            {modoLeitura
                              ? 'Modo Leitura (Toque em Editar avaliação no topo)'
                              : 'Salvar Avaliação deste Atleta'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // HELPERS DO POPUP LANÇAR / EDITAR RESULTADO
  // ==========================================
  const abrirPopupResultado = (jogo: JogoAgenda) => {
    const parsed = Boolean(jogo.realizado) ? extrairPlacarNumerico(jogo.placar) : null;
    setJogoResultadoPopup(jogo);
    setGolsMasterPopup(parsed ? String(parsed.golsMaster) : '');
    setGolsAdversarioPopup(parsed ? String(parsed.golsAdversario) : '');
    setErroResultadoPopup('');
    setSalvandoResultadoPopup(false);
  };

  const limparSomenteNumerosPopup = (valor: string): string => valor.replace(/\D/g, '').slice(0, 2);

  const bloquearTeclasNaoNumericasPopup = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const teclasPermitidas = [
      'Backspace',
      'Delete',
      'Tab',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
      'Enter',
    ];
    if (teclasPermitidas.includes(e.key) || e.ctrlKey || e.metaKey) return;
    if (!/^\d$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleSalvarResultadoPopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jogoResultadoPopup || salvandoResultadoPopup) return;

    if (golsMasterPopup.trim() === '' || golsAdversarioPopup.trim() === '') {
      setErroResultadoPopup('Por favor, informe os Gols do Master e os Gols do Adversário.');
      return;
    }
    if (!/^\d+$/.test(golsMasterPopup.trim()) || !/^\d+$/.test(golsAdversarioPopup.trim())) {
      setErroResultadoPopup('Os campos de gols aceitam apenas números.');
      return;
    }

    const gm = parseInt(golsMasterPopup.trim(), 10);
    const ga = parseInt(golsAdversarioPopup.trim(), 10);
    const placarLimpo = `${gm} x ${ga}`;

    setSalvandoResultadoPopup(true);
    try {
      const jogoAtualizado: JogoAgenda = {
        ...jogoResultadoPopup,
        placar: placarLimpo,
        realizado: true,
      };
      await onSalvarJogo?.(jogoAtualizado);
      setJogoResultadoPopup(null);
      setSecaoFinalizadosAberta(true);
    } catch (err: any) {
      setErroResultadoPopup('Erro ao salvar resultado: ' + (err?.message || err));
    } finally {
      setSalvandoResultadoPopup(false);
    }
  };

  const resultadoCalculadoPopup =
    /^\d+$/.test(golsMasterPopup) && /^\d+$/.test(golsAdversarioPopup)
      ? calcularResultadoPlacar(parseInt(golsMasterPopup, 10), parseInt(golsAdversarioPopup, 10))
      : null;

  // ==========================================
  // RENDERIZAÇÃO DOS CARDS POR TIPO DE LISTA
  // ==========================================
  const contarAvaliadosNoJogo = (jogo: JogoAgenda): number => {
    const ids = new Set(
      avaliacoes
        .filter((av) => Boolean(encontrarAvaliacaoDoAtletaNoJogo([av], av.atletaId, jogo)))
        .map((av) => av.atletaId)
    );
    return ids.size;
  };

  const renderIconeApitoBola = () => (
    <span aria-hidden="true" className="inline-flex items-center gap-1 shrink-0">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5 shrink-0"
      >
        <path d="M9.5 7H20.5V10L14.4 12.7A5 5 0 1 1 9.5 7Z" />
        <circle cx="9.5" cy="12" r="1.6" />
        <path d="M15.5 7V9" />
        <circle cx="3" cy="12" r="1.5" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5 shrink-0"
      >
        <circle cx="12" cy="12" r="9" />
        <polygon points="12,8.5 15.3,10.9 14,14.8 10,14.8 8.7,10.9" />
        <path d="M12 8.5V3" />
        <path d="M15.3 10.9L20.6 9.2" />
        <path d="M14 14.8L17.3 19.3" />
        <path d="M10 14.8L6.7 19.3" />
        <path d="M8.7 10.9L3.4 9.2" />
      </svg>
    </span>
  );

  const renderCardJogoFinalizado = (jogo: JogoAgenda) => {
    const nomeAdv = jogo.adversario.replace(/^vs\s*/i, '').trim();
    const placarInfo = extrairPlacarNumerico(jogo.placar);
    const placarExibicao = placarInfo
      ? `Master ${placarInfo.golsMaster} x ${placarInfo.golsAdversario} ${nomeAdv}`
      : `Master Soccer vs ${nomeAdv}`;
    const dataAmigavel = formatarDataAmigavelJogo(jogo.dataJogo, jogo.hora);
    const totalAvsDoJogo = contarAvaliadosNoJogo(jogo);

    return (
      <div
        id={`card-jogo-${jogo.id}`}
        key={jogo.id}
        className="bg-gray-50 dark:bg-slate-850 rounded-2xl border-2 border-slate-300 dark:border-slate-700 p-4 sm:p-5 shadow-xs transition-all flex flex-col justify-between gap-4 group"
      >
        <div className="space-y-2.5">
          {/* Topo: Categoria + ✅ Jogo Realizado | Competição */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[13px] sm:text-[14px] font-bold px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                {jogo.categoria}
              </span>
              <span className="bg-green-100 text-green-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[13px] sm:text-[14px] font-bold px-3 py-1 rounded-lg inline-flex items-center gap-1.5">
                <span>✅</span>
                <span>Jogo Realizado</span>
              </span>
            </div>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#eef3f8] text-[#1e3a5f] border border-[#cbd5e1] dark:bg-slate-800 dark:text-blue-200 dark:border-slate-700 shrink-0">
              {jogo.tipo}
            </span>
          </div>

          {/* Placar "Master 2 x 0 Brescia - Resultado final" + selo V / D / E */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <h4 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              {placarExibicao} - Resultado final
            </h4>
            {placarInfo && (
              <span
                title={
                  placarInfo.resultado === 'V'
                    ? 'Vitória'
                    : placarInfo.resultado === 'E'
                    ? 'Empate'
                    : 'Derrota'
                }
                className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-xs font-black shadow-xs shrink-0 ${
                  placarInfo.resultado === 'V'
                    ? 'bg-emerald-600 text-white'
                    : placarInfo.resultado === 'E'
                    ? 'bg-amber-300 text-amber-950 border border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                    : 'bg-red-600 text-white'
                }`}
              >
                {placarInfo.resultado}
              </span>
            )}
          </div>

          <div className="space-y-1.5 text-[15px] text-slate-600 dark:text-slate-300 font-medium">
            <div className="flex items-center gap-1.5 font-mono font-semibold flex-wrap">
              <span className="shrink-0">✅</span>
              <span>{dataAmigavel}</span>
            </div>
            {jogo.local && (
              <div>
                <span>{jogo.local}</span>
              </div>
            )}
            <div className="text-blue-600 dark:text-blue-400 font-bold text-[14px] pt-0.5">
              {totalAvsDoJogo} {totalAvsDoJogo === 1 ? 'atleta avaliado' : 'atletas avaliados'}
            </div>
          </div>

          <div className="pt-1">{renderStatusEscalacao(jogo)}</div>
        </div>

        {/* Botões: linha 1 [Editar Resultado] [Excluir] | linha 2 [Escalação] [Ver avaliação >] */}
        <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-700">
          <div className="flex flex-nowrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => abrirPopupResultado(jogo)}
              className="flex-1 min-w-0 min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap text-orange-800 dark:text-orange-200 bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/40 dark:hover:bg-orange-900/50 border border-orange-200 dark:border-orange-800/70 flex items-center justify-center gap-1.5 transition active:scale-98 cursor-pointer"
              title="Corrigir placar deste jogo"
            >
              {renderIconeApitoBola()}
              <span>Editar Resultado</span>
            </button>

            <button
              type="button"
              onClick={() => onExcluirJogo(jogo.id, placarExibicao)}
              className="w-[38px] h-[38px] shrink-0 p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/50 transition active:scale-98 flex items-center justify-center cursor-pointer"
              title="Excluir este jogo, escalação e avaliações"
              aria-label="Excluir jogo"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <div className={onNavegarEscalacao ? 'grid grid-cols-2 gap-2' : ''}>
            {onNavegarEscalacao && (
              <button
                type="button"
                onClick={() => {
                  ultimoJogoAbertoIdRef.current = jogo.id;
                  onNavegarEscalacao(jogo.id);
                }}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl text-[14px] sm:text-[15px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 active:scale-98 flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                title="Montar ou editar escalação do jogo"
              >
                <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Escalação</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleAbrirAvaliacaoJogo(jogo, true)}
              style={{ backgroundColor: '#2563eb' }}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl text-[14px] sm:text-[15px] font-bold text-white hover:bg-blue-700 active:scale-98 transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
            >
              <span>Ver avaliação &gt;</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderCardJogoPassado = (jogo: JogoAgenda) => {
    const dataAmigavel = formatarDataAmigavelJogo(jogo.dataJogo, jogo.hora);
    const totalAvsDoJogo = contarAvaliadosNoJogo(jogo);

    return (
      <div
        id={`card-jogo-${jogo.id}`}
        key={jogo.id}
        className="bg-amber-50/40 dark:bg-slate-900 rounded-2xl border-2 border-amber-300 dark:border-amber-700/70 p-4 sm:p-5 shadow-xs transition-all flex flex-col justify-between gap-4 group"
      >
        <div>
          {/* Topo: Categoria + Destaque amarelo "AGUARDANDO RESULTADO / AVALIAÇÃO" | Competição */}
          <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[13px] sm:text-[14px] font-bold px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                {jogo.categoria}
              </span>
              <span className="text-[12px] sm:text-[13px] font-black uppercase tracking-wide px-2.5 py-1 rounded-lg bg-amber-300 text-amber-950 dark:bg-amber-500 dark:text-slate-950 border border-amber-400 inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>AGUARDANDO RESULTADO / AVALIAÇÃO</span>
              </span>
            </div>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#eef3f8] text-[#1e3a5f] border border-[#cbd5e1] dark:bg-slate-800 dark:text-blue-200 dark:border-slate-700 shrink-0">
              {jogo.tipo}
            </span>
          </div>

          <h4 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
            {jogo.adversario}
          </h4>

          <div className="mt-3 space-y-1.5">{renderStatusEscalacao(jogo)}</div>

          <div className="space-y-1 text-[15px] text-slate-600 dark:text-slate-300 mt-3 font-medium">
            <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-800 dark:text-slate-200">
              <span className="shrink-0">📅</span>
              <span>{dataAmigavel}</span>
            </div>
            {jogo.local && (
              <div>
                <span>{jogo.local}</span>
              </div>
            )}
            {totalAvsDoJogo > 0 && (
              <div className="text-blue-600 dark:text-blue-400 font-bold text-[14px] pt-0.5">
                {totalAvsDoJogo} {totalAvsDoJogo === 1 ? 'atleta avaliado' : 'atletas avaliados'}
              </div>
            )}
          </div>
        </div>

        {/* Botões: linha 1 [Lançar Resultado] [Editar] [Excluir] | linha 2 [Escalação] [Avaliar >] */}
        <div className="space-y-2 pt-3 border-t border-amber-200/80 dark:border-slate-800">
          <div className="flex flex-nowrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => abrirPopupResultado(jogo)}
              className="flex-1 min-w-0 min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap text-orange-800 dark:text-orange-200 bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/40 dark:hover:bg-orange-900/50 border border-orange-200 dark:border-orange-800/70 active:scale-98 flex items-center justify-center gap-1.5 transition cursor-pointer"
              title="Informar o placar final do jogo"
            >
              {renderIconeApitoBola()}
              <span>Lançar Resultado</span>
            </button>

            <button
              type="button"
              onClick={() => {
                ultimoJogoAbertoIdRef.current = jogo.id;
                onEditarJogo(jogo);
              }}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 flex items-center gap-1 transition cursor-pointer"
              title="Editar data, hora, adversário e local"
            >
              <Edit className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
              <span>Editar</span>
            </button>

            <button
              type="button"
              onClick={() => onExcluirJogo(jogo.id, `${jogo.adversario} (${jogo.categoria})`)}
              className="w-[38px] h-[38px] shrink-0 p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/50 flex items-center justify-center transition cursor-pointer"
              title="Excluir este jogo"
              aria-label="Excluir jogo"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <div className={onNavegarEscalacao ? 'grid grid-cols-2 gap-2' : ''}>
            {onNavegarEscalacao && (
              <button
                type="button"
                onClick={() => {
                  ultimoJogoAbertoIdRef.current = jogo.id;
                  onNavegarEscalacao(jogo.id);
                }}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl text-[14px] sm:text-[15px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 active:scale-98 flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                title="Montar ou editar escalação do jogo"
              >
                <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Escalação</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleAbrirAvaliacaoJogo(jogo, false)}
              style={{ backgroundColor: '#2563eb' }}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl text-[14px] sm:text-[15px] font-bold text-white hover:bg-blue-700 active:scale-98 transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
              title="Avaliar os jogadores desta partida"
            >
              <span>Avaliar &gt;</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderCardProximoJogo = (jogo: JogoAgenda) => {
    const dataAmigavel = formatarDataAmigavelJogo(jogo.dataJogo, jogo.hora);

    return (
      <div
        id={`card-jogo-${jogo.id}`}
        key={jogo.id}
        className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs hover:border-blue-500/40 transition-all flex flex-col justify-between gap-4 group"
      >
        <div>
          {/* Linha 1: selo azul categoria + agendinha 🗓️ Próximo Jogo à esquerda, competição à direita */}
          <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[13px] sm:text-[14px] font-bold px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                {jogo.categoria}
              </span>
              <span className="text-[13px] sm:text-[14px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                <span>🗓️</span>
                <span>Próximo Jogo</span>
              </span>
            </div>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#eef3f8] text-[#1e3a5f] border border-[#cbd5e1] dark:bg-slate-800 dark:text-blue-200 dark:border-slate-700 shrink-0">
              {jogo.tipo}
            </span>
          </div>

          {/* Linha 2: vs Adversário em negrito */}
          <h4 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
            {jogo.adversario}
          </h4>

          {/* Linha 3 & 4: Status da Escalação */}
          <div className="mt-3 space-y-1.5">{renderStatusEscalacao(jogo)}</div>

          {/* Linha 5: Data, Hora e Local */}
          <div className="space-y-1 text-[15px] text-slate-600 dark:text-slate-300 mt-3 font-medium">
            <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-800 dark:text-slate-200">
              <span className="shrink-0">🗓️</span>
              <span>{dataAmigavel}</span>
            </div>
            {jogo.local && (
              <div>
                <span>{jogo.local}</span>
              </div>
            )}
          </div>
        </div>

        {/* Linha 6: [Editar] [Escalação] [Excluir] [Avaliar >] */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                ultimoJogoAbertoIdRef.current = jogo.id;
                onEditarJogo(jogo);
              }}
              className="min-h-[42px] px-3.5 py-2 rounded-xl text-[15px] font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1.5 transition cursor-pointer"
              title="Editar data, hora, adversário e local"
            >
              <Edit className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <span>Editar</span>
            </button>

            {onNavegarEscalacao && (
              <button
                type="button"
                onClick={() => {
                  ultimoJogoAbertoIdRef.current = jogo.id;
                  onNavegarEscalacao(jogo.id);
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-xl text-[15px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 flex items-center gap-1.5 transition cursor-pointer"
                title="Montar escalação do jogo"
              >
                <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Escalação</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onExcluirJogo(jogo.id, `${jogo.adversario} (${jogo.categoria})`)}
              className="min-w-[42px] min-h-[42px] p-2.5 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/50 flex items-center justify-center transition cursor-pointer"
              title="Excluir este jogo"
              aria-label="Excluir jogo"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleAbrirAvaliacaoJogo(jogo, false)}
            style={{ backgroundColor: '#2563eb' }}
            className="min-h-[42px] px-4 py-2 rounded-xl text-[15px] font-bold text-white hover:bg-blue-700 active:scale-98 transition flex items-center gap-1.5 shadow-xs cursor-pointer"
            title="Avaliar os jogadores desta partida"
          >
            <span>Avaliar &gt;</span>
          </button>
        </div>
      </div>
    );
  };

  // ==========================================
  // RENDERIZAÇÃO 2: LISTA DE JOGOS DA AGENDA
  // ==========================================
  return (
    <div className="space-y-5 pb-[120px] w-full max-w-full box-border">
      {/* 1) TOPO DA PÁGINA: Título Agenda de Jogos, subtítulo e botão azul [+ Novo Jogo] em largura total */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border-2 border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              Agenda de Jogos
            </h2>
            <span className="text-[13px] px-2.5 py-0.5 rounded-full font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
              {jogos.length} no calendário
            </span>
          </div>
          <p className="text-[14px] text-slate-600 dark:text-slate-300 mt-1">
            Cadastre os jogos na agenda, monte a escalação e avalie os atletas diretamente dentro de cada partida
          </p>
        </div>

        {/* Botão azul [+ Novo Jogo] em largura total */}
        <button
          data-tour="btn-novo-jogo"
          onClick={onNovoJogo}
          style={{ backgroundColor: '#2563eb' }}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 py-3 px-4 text-[15px] sm:text-base font-extrabold text-white hover:bg-blue-700 active:scale-98 rounded-xl shadow-xs transition-all cursor-pointer border border-blue-500/40"
        >
          <Plus className="w-5 h-5 text-amber-300" />
          <span>+ Novo Jogo</span>
        </button>
      </div>

      {/* 2) ABAS DOBRÁVEIS DE FILTRO (CATEGORIAS E COMPETIÇÃO — COMEÇAM FECHADAS) */}
      <div className="space-y-3">
        {/* Aba 1: Categorias */}
        <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xs overflow-hidden">
          <button
            type="button"
            onClick={() => setAbaCategoriasAberta((prev) => !prev)}
            className="w-full min-h-[48px] px-4 py-3.5 flex items-center justify-between gap-2 text-left bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition cursor-pointer"
          >
            <div className="flex items-center gap-2.5 text-[15px] sm:text-base font-bold text-slate-800 dark:text-slate-100">
              <span>📂</span>
              <span>Categorias:</span>
              <span className="font-black text-blue-600 dark:text-blue-400">
                {categoriaFiltro === 'TODAS' ? 'Geral' : categoriaFiltro}
              </span>
            </div>
            {abaCategoriasAberta ? (
              <ChevronUp className="w-5 h-5 text-slate-500 shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-slate-500 shrink-0" />
            )}
          </button>

          {abaCategoriasAberta && (
            <div className="p-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    handleTrocarCategoriaFiltro('TODAS');
                    setAbaCategoriasAberta(false);
                  }}
                  className={`w-full min-h-[44px] py-3 px-3.5 rounded-xl text-[15px] font-bold text-center transition-all cursor-pointer shadow-2xs ${
                    categoriaFiltro === 'TODAS'
                      ? 'bg-blue-600 text-white border border-blue-600 shadow-sm'
                      : 'bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Geral ({jogos.length})
                </button>
                {categoriasFiltroLista.map((cat) => {
                  const count = jogos.filter((j) => j.categoria === cat).length;
                  const ativo = categoriaFiltro === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        handleTrocarCategoriaFiltro(cat);
                        setAbaCategoriasAberta(false);
                      }}
                      className={`w-full min-h-[44px] py-3 px-3.5 rounded-xl text-[15px] font-bold text-center transition-all cursor-pointer shadow-2xs ${
                        ativo
                          ? 'bg-blue-600 text-white border border-blue-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {cat} ({count})
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Aba 2: Competição */}
        <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xs overflow-hidden">
          <button
            type="button"
            onClick={() => setAbaCompeticoesAberta((prev) => !prev)}
            className="w-full min-h-[48px] px-4 py-3.5 flex items-center justify-between gap-2 text-left bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition cursor-pointer"
          >
            <div className="flex items-center gap-2.5 text-[15px] sm:text-base font-bold text-slate-800 dark:text-slate-100">
              <span>🏆</span>
              <span>Competição:</span>
              <span className="font-black text-blue-600 dark:text-blue-400">
                {competicaoFiltro === 'TODAS' ? 'Geral' : competicaoFiltro}
              </span>
            </div>
            {abaCompeticoesAberta ? (
              <ChevronUp className="w-5 h-5 text-slate-500 shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-slate-500 shrink-0" />
            )}
          </button>

          {abaCompeticoesAberta && (
            <div className="p-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30">
              <div className="grid grid-cols-2 gap-2.5">
                {/* Botão [Geral] */}
                <button
                  type="button"
                  onClick={() => {
                    handleTrocarCompeticaoFiltro('TODAS');
                    setAbaCompeticoesAberta(false);
                  }}
                  className={`w-full min-h-[44px] py-3 px-3.5 rounded-xl text-[15px] font-bold text-center transition-all cursor-pointer shadow-2xs flex items-center justify-center break-words leading-tight whitespace-normal ${
                    competicaoFiltro === 'TODAS'
                      ? 'bg-blue-600 text-white border border-blue-600 shadow-sm'
                      : 'bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Geral ({totalJogosNaCategoria})
                </button>

                {/* Botões de cada competição ordenada por quantidade */}
                {competicoesDisponiveis.map((comp) => {
                  const ativo = competicaoFiltro === comp.nome;
                  return (
                    <button
                      key={comp.nome}
                      type="button"
                      onClick={() => {
                        handleTrocarCompeticaoFiltro(comp.nome);
                        setAbaCompeticoesAberta(false);
                      }}
                      className={`w-full min-h-[44px] py-3 px-3.5 rounded-xl text-[15px] font-bold text-center transition-all cursor-pointer shadow-2xs flex items-center justify-center break-words leading-tight whitespace-normal ${
                        ativo
                          ? 'bg-blue-600 text-white border border-blue-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{comp.nome} ({comp.count})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3) CAMPO DE BUSCA DE ADVERSÁRIO EM LARGURA TOTAL */}
      <div className="relative">
        <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={buscaAdversario}
          onChange={(e) => setBuscaAdversario(e.target.value)}
          placeholder="Buscar adversário..."
          className="w-full h-12 pl-11 pr-20 text-[15px] sm:text-base font-medium bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-2xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-2xs"
        />
        {buscaAdversario && (
          <button
            type="button"
            onClick={() => setBuscaAdversario('')}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-[14px] font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
          >
            Limpar
          </button>
        )}
      </div>

      {/* 4) 3 LISTAS SEPARADAS: PRÓXIMOS JOGOS, JOGOS PASSADOS e JOGOS FINALIZADOS */}
      {(() => {
        const hojeVal = dataParaValorOrdenacao(getDataAtualBrasil());

        const proximosJogosFiltrados: JogoAgenda[] = [];
        const jogosPassadosFiltrados: JogoAgenda[] = [];
        const jogosFinalizadosFiltrados: JogoAgenda[] = [];

        jogosFiltrados.forEach((j) => {
          const placarValido = extrairPlacarNumerico(j.placar);
          const temResultado = Boolean(j.realizado) && Boolean(placarValido);

          if (temResultado) {
            jogosFinalizadosFiltrados.push(j);
            return;
          }

          const dataVal = dataParaValorOrdenacao(j.dataJogo);
          const ehDataPassada = dataVal > 0 && dataVal < hojeVal;

          if (ehDataPassada) {
            jogosPassadosFiltrados.push(j);
          } else {
            proximosJogosFiltrados.push(j);
          }
        });

        // Ordenação: Próximos (crescente), Passados (mais recente primeiro), Finalizados (mais recente primeiro)
        proximosJogosFiltrados.sort(
          (a, b) =>
            dataHoraParaValorOrdenacao(a.dataJogo, a.hora) -
            dataHoraParaValorOrdenacao(b.dataJogo, b.hora)
        );
        jogosPassadosFiltrados.sort(
          (a, b) =>
            dataHoraParaValorOrdenacao(b.dataJogo, b.hora) -
            dataHoraParaValorOrdenacao(a.dataJogo, a.hora)
        );
        jogosFinalizadosFiltrados.sort(
          (a, b) =>
            dataHoraParaValorOrdenacao(b.dataJogo, b.hora) -
            dataHoraParaValorOrdenacao(a.dataJogo, a.hora)
        );

        const cabecalhoCompeticao =
          competicaoFiltro !== 'TODAS' ? (
            (() => {
              const pendentes = proximosJogosFiltrados.filter((j) => {
                const escalacao = j.escalacao || {};
                const titulares = Object.values(escalacao).filter((e) => e.titular).length;
                return titulares < 11;
              }).length;

              return (
                <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-[15px] sm:text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                      {competicaoFiltro} ({jogosFiltrados.length})
                    </h3>
                  </div>
                  <div className="text-[14px] font-bold">
                    {pendentes === 0 ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">
                        • Tudo pronto
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 font-extrabold">
                        • {pendentes} com escalação pendente
                      </span>
                    )}
                  </div>
                </div>
              );
            })()
          ) : null;

        if (jogosFiltrados.length === 0) {
          return (
            <div className="space-y-3">
              {cabecalhoCompeticao}
              <div className="p-10 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 text-slate-500 text-[15px]">
                {buscaAdversario
                  ? `Nenhum jogo encontrado para "${buscaAdversario}"${
                      competicaoFiltro !== 'TODAS' ? ` em ${competicaoFiltro}` : ''
                    }.`
                  : competicaoFiltro !== 'TODAS'
                  ? `Nenhum jogo cadastrado na competição ${competicaoFiltro}.`
                  : 'Nenhum jogo cadastrado neste filtro. Clique em "+ Novo Jogo" para adicionar.'}
              </div>
            </div>
          );
        }

        return (
          <div className="space-y-4">
            {cabecalhoCompeticao}

            {/* Seção 1: PRÓXIMOS JOGOS (hoje em diante e sem resultado) */}
            <div className="space-y-3.5">
              <button
                type="button"
                onClick={() => setSecaoProximosAberta((prev) => !prev)}
                style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }}
                className="w-full min-h-[48px] px-4 py-3.5 rounded-2xl border border-blue-800 shadow-sm flex items-center justify-between gap-2 text-left transition hover:opacity-95 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 text-[15px] sm:text-base font-black uppercase tracking-wider text-white">
                  <span className="text-lg leading-none">⚽</span>
                  <span>Próximos Jogos ({proximosJogosFiltrados.length})</span>
                </div>
                {secaoProximosAberta ? (
                  <ChevronUp className="w-5 h-5 text-white shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-white shrink-0" />
                )}
              </button>

              {secaoProximosAberta && (
                proximosJogosFiltrados.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {proximosJogosFiltrados.map((jogo) => renderCardProximoJogo(jogo))}
                  </div>
                ) : (
                  <div className="p-5 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-400">
                    Nenhum próximo jogo agendado neste filtro.
                  </div>
                )
              )}
            </div>

            {/* Seção 2: JOGOS PASSADOS (data passada, aguardando resultado / avaliação) */}
            <div className="space-y-3.5">
              <button
                type="button"
                onClick={() => setSecaoPassadosAberta((prev) => !prev)}
                className="w-full min-h-[48px] px-4 py-3.5 rounded-2xl bg-amber-100 dark:bg-amber-950/50 hover:bg-amber-200/70 dark:hover:bg-amber-950/70 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100 shadow-xs flex items-center justify-between gap-2 text-left transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5 text-[15px] sm:text-base font-black uppercase tracking-wider">
                  <span className="text-lg leading-none">⏳</span>
                  <span>Jogos Passados ({jogosPassadosFiltrados.length})</span>
                </div>
                {secaoPassadosAberta ? (
                  <ChevronUp className="w-5 h-5 text-amber-800 dark:text-amber-300 shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-amber-800 dark:text-amber-300 shrink-0" />
                )}
              </button>

              {secaoPassadosAberta && (
                jogosPassadosFiltrados.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {jogosPassadosFiltrados.map((jogo) => renderCardJogoPassado(jogo))}
                  </div>
                ) : (
                  <div className="p-5 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-amber-200 dark:border-slate-800 text-xs font-bold text-slate-400">
                    Nenhum jogo passado pendente de resultado neste filtro.
                  </div>
                )
              )}
            </div>

            {/* Seção 3: JOGOS FINALIZADOS (com resultado lançado) */}
            <div className="space-y-3.5">
              <button
                type="button"
                onClick={() => setSecaoFinalizadosAberta((prev) => !prev)}
                className="w-full min-h-[48px] px-4 py-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100 shadow-xs flex items-center justify-between gap-2 text-left transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5 text-[15px] sm:text-base font-black uppercase tracking-wider">
                  <span className="text-lg leading-none">✅</span>
                  <span>Jogos Finalizados ({jogosFinalizadosFiltrados.length})</span>
                </div>
                {secaoFinalizadosAberta ? (
                  <ChevronUp className="w-5 h-5 text-emerald-700 dark:text-emerald-300 shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-emerald-700 dark:text-emerald-300 shrink-0" />
                )}
              </button>

              {secaoFinalizadosAberta && (
                jogosFinalizadosFiltrados.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {jogosFinalizadosFiltrados.map((jogo) => renderCardJogoFinalizado(jogo))}
                  </div>
                ) : (
                  <div className="p-5 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-emerald-200 dark:border-slate-800 text-xs font-bold text-slate-400">
                    Nenhum jogo finalizado neste filtro ainda.
                  </div>
                )
              )}
            </div>
          </div>
        );
      })()}

      {/* POPUP LANÇAR / EDITAR RESULTADO */}
      {jogoResultadoPopup &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-lancar-resultado"
          >
            <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6">
              {/* Cabeçalho */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 shrink-0">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3
                      id="titulo-lancar-resultado"
                      className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-snug break-words"
                    >
                      Lançar Resultado -{' '}
                      {jogoResultadoPopup.adversario.trim().toLowerCase().startsWith('vs')
                        ? jogoResultadoPopup.adversario.trim()
                        : `vs ${jogoResultadoPopup.adversario.trim()}`}{' '}
                      - {formatarDataExibicao(jogoResultadoPopup.dataJogo)}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {jogoResultadoPopup.categoria} · {jogoResultadoPopup.tipo}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={salvandoResultadoPopup}
                  onClick={() => setJogoResultadoPopup(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  aria-label="Fechar popup de resultado"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Formulário */}
              <form onSubmit={handleSalvarResultadoPopup} noValidate className="p-5 space-y-4">
                {erroResultadoPopup && (
                  <div className="p-3 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl">
                    {erroResultadoPopup}
                  </div>
                )}

                <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
                  <div>
                    <label
                      htmlFor="popup-gols-master"
                      className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1"
                    >
                      Gols do Master *
                    </label>
                    <input
                      id="popup-gols-master"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={2}
                      required
                      autoFocus
                      autoComplete="off"
                      value={golsMasterPopup}
                      onKeyDown={bloquearTeclasNaoNumericasPopup}
                      onChange={(e) => {
                        setGolsMasterPopup(limparSomenteNumerosPopup(e.target.value));
                        setErroResultadoPopup('');
                      }}
                      className="w-full h-12 px-3 text-center text-xl font-mono font-black bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="pb-3 text-lg font-black text-slate-400 select-none">X</div>

                  <div>
                    <label
                      htmlFor="popup-gols-adversario"
                      className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1"
                    >
                      Gols do Adversário *
                    </label>
                    <input
                      id="popup-gols-adversario"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={2}
                      required
                      autoComplete="off"
                      value={golsAdversarioPopup}
                      onKeyDown={bloquearTeclasNaoNumericasPopup}
                      onChange={(e) => {
                        setGolsAdversarioPopup(limparSomenteNumerosPopup(e.target.value));
                        setErroResultadoPopup('');
                      }}
                      className="w-full h-12 px-3 text-center text-xl font-mono font-black bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {resultadoCalculadoPopup && (
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      Resultado calculado automaticamente:
                    </span>
                    <div className="inline-flex items-center gap-2">
                      <span
                        className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-black shadow-2xs ${
                          resultadoCalculadoPopup === 'V'
                            ? 'bg-emerald-600 text-white'
                            : resultadoCalculadoPopup === 'E'
                            ? 'bg-amber-300 text-amber-950 border border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                            : 'bg-red-600 text-white'
                        }`}
                      >
                        {resultadoCalculadoPopup}
                      </span>
                      <span
                        className={`text-xs font-extrabold ${
                          resultadoCalculadoPopup === 'V'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : resultadoCalculadoPopup === 'E'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {resultadoCalculadoPopup === 'V'
                          ? 'Vitória'
                          : resultadoCalculadoPopup === 'E'
                          ? 'Empate'
                          : 'Derrota'}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={salvandoResultadoPopup}
                    onClick={() => setJogoResultadoPopup(null)}
                    className="px-4 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={salvandoResultadoPopup}
                    style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
                    className="px-5 py-2.5 text-xs font-black text-white bg-blue-600 hover:bg-blue-700 active:scale-98 disabled:opacity-50 rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-amber-300" />
                    <span>{salvandoResultadoPopup ? 'Salvando...' : 'Salvar Resultado'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
