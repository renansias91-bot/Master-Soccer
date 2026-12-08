import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Activity,
  Plus,
  Edit,
  Trash2,
  X,
  Play,
  Square,
  RotateCcw,
  Timer,
  CheckCircle2,
  Search,
  UserPlus,
  Check,
  Ruler,
  Hash,
  ClipboardList,
} from 'lucide-react';
import {
  Atleta,
  PosicaoAtleta,
  TesteFisicoAtleta,
  ModeloTesteFisico,
  TipoMedidaTesteFisico,
  ResultadoTestePersonalizado,
} from '../types';
import { getDataAtualBrasil, formatarDataExibicao } from '../utils/dateUtils';
import { POSICOES_CAMPO_OPTIONS } from './FormularioAtletaCadastro';

const STORAGE_KEY_TESTEFISICO_CATEGORIA = 'mastersoccer_testefisico_categoria_v1';

type AbaTesteFisico = string;

interface TesteFisicoViewProps {
  atletas: Atleta[];
  testesFisicos: TesteFisicoAtleta[];
  modelosTestes: ModeloTesteFisico[];
  categorias: string[];
  onSalvarTeste: (teste: TesteFisicoAtleta) => void;
  onExcluirTeste: (id: string) => void;
  onSalvarModeloTeste: (modelo: ModeloTesteFisico) => void;
  onExcluirModeloTeste: (id: string) => void;
  onCadastrarAtletaRapido?: (dados: {
    nome: string;
    categoria: string;
    posicao: PosicaoAtleta | '';
  }) => Promise<Atleta>;
}

const formatarCronometro = (ms: number): string => {
  const totalCentis = Math.max(0, Math.floor(ms / 10));
  const centis = totalCentis % 100;
  const totalSegs = Math.floor(totalCentis / 100);
  const segs = totalSegs % 60;
  const mins = Math.floor(totalSegs / 60);
  return `${String(mins).padStart(2, '0')}:${String(segs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
};

const parseNumeroOpcional = (valor: string): number | undefined => {
  const limpo = valor.replace(',', '.').trim();
  if (!limpo) return undefined;
  const num = parseFloat(limpo);
  return Number.isFinite(num) ? num : undefined;
};

const normalizarBusca = (txt: string): string =>
  (txt || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const TesteFisicoView: React.FC<TesteFisicoViewProps> = ({
  atletas,
  testesFisicos,
  modelosTestes,
  categorias,
  onSalvarTeste,
  onExcluirTeste,
  onSalvarModeloTeste,
  onExcluirModeloTeste,
  onCadastrarAtletaRapido,
}) => {
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>(() => {
    try {
      const salvo =
        localStorage.getItem(STORAGE_KEY_TESTEFISICO_CATEGORIA) ||
        sessionStorage.getItem(STORAGE_KEY_TESTEFISICO_CATEGORIA);
      if (!salvo || salvo.toUpperCase() === 'GERAL' || salvo.toUpperCase() === 'TODOS') {
        return 'TODAS';
      }
      return salvo;
    } catch {
      return 'TODAS';
    }
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [testeEditando, setTesteEditando] = useState<TesteFisicoAtleta | null>(null);
  const [abaTesteAtiva, setAbaTesteAtiva] = useState<AbaTesteFisico>('velocidade');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TESTEFISICO_CATEGORIA, categoriaFiltro);
      sessionStorage.setItem(STORAGE_KEY_TESTEFISICO_CATEGORIA, categoriaFiltro);
    } catch {}
  }, [categoriaFiltro]);

  // Lista limpa de categorias (sem misturar "Todos / Categoria Geral")
  const categoriasLimpas = useMemo(() => {
    const base = new Set<string>(['SUB-15', 'SUB-16', 'SUB-17']);
    categorias.forEach((c) => {
      const norm = (c || '').trim();
      const upper = norm.toUpperCase();
      if (norm && upper !== 'TODAS' && upper !== 'TODOS' && upper !== 'GERAL') {
        base.add(norm);
      }
    });
    const prioridade: Record<string, number> = {
      'SUB-15': 1,
      'SUB-16': 2,
      'SUB-17': 3,
      'SUB-20': 4,
      PROFISSIONAL: 5,
    };
    return Array.from(base).sort((a, b) => {
      const pa = prioridade[a.toUpperCase()] ?? 99;
      const pb = prioridade[b.toUpperCase()] ?? 99;
      if (pa !== pb) return pa - pb;
      return a.localeCompare(b, 'pt-BR');
    });
  }, [categorias]);

  // Campos do formulário (sempre começam VAZIOS ao lançar novo teste)
  const [atletaId, setAtletaId] = useState('');
  const [categoriaModalFiltro, setCategoriaModalFiltro] = useState<string>('TODAS');
  const [buscaAtleta, setBuscaAtleta] = useState('');
  const [buscaFocada, setBuscaFocada] = useState(false);
  const inputBuscaRef = useRef<HTMLInputElement>(null);

  // Modal de cadastro rápido de atleta novo dentro do Teste Físico
  const [isCadastroRapidoOpen, setIsCadastroRapidoOpen] = useState(false);
  const [rapidoNome, setRapidoNome] = useState('');
  const [rapidoCategoria, setRapidoCategoria] = useState('SUB-15');
  const [rapidoPosicao, setRapidoPosicao] = useState<PosicaoAtleta | ''>('');
  const [salvandoRapido, setSalvandoRapido] = useState(false);
  const [erroRapido, setErroRapido] = useState('');

  const [dataTeste, setDataTeste] = useState(() => getDataAtualBrasil());
  const [velocidadeTent1, setVelocidadeTent1] = useState<string>('');
  const [velocidadeTent2, setVelocidadeTent2] = useState<string>('');
  const [saltoVertical, setSaltoVertical] = useState<string>('');
  const [resistenciaYoYo, setResistenciaYoYo] = useState<string>('');
  const [agilidadeSeg, setAgilidadeSeg] = useState<string>('');
  const [resultadosCustomInput, setResultadosCustomInput] = useState<Record<string, string>>({});
  const [observacoes, setObservacoes] = useState('');
  const [avaliador, setAvaliador] = useState('Prep. Físico');
  const [erro, setErro] = useState('');

  // Modal de criação de novo modelo de teste físico do zero
  const [isNovoModeloOpen, setIsNovoModeloOpen] = useState(false);
  const [novoModeloNome, setNovoModeloNome] = useState('');
  const [novoModeloTipo, setNovoModeloTipo] = useState<TipoMedidaTesteFisico>('cronometro');
  const [novoModeloUnidadeDist, setNovoModeloUnidadeDist] = useState<'cm' | 'm'>('cm');
  const [erroNovoModelo, setErroNovoModelo] = useState('');
  const [modeloParaExcluir, setModeloParaExcluir] = useState<ModeloTesteFisico | null>(null);

  // Cronômetros independentes por aba (padrões + qualquer teste personalizado de cronômetro)
  const [cronoMs, setCronoMs] = useState<Record<string, number>>({
    velocidade: 0,
    yoyo: 0,
    agilidade: 0,
  });
  const [cronoRodando, setCronoRodando] = useState<string | null>(null);
  const cronoInicioRef = useRef<number>(0);
  const cronoBaseRef = useRef<number>(0);

  useEffect(() => {
    if (!cronoRodando) return;
    const chave = cronoRodando;
    cronoInicioRef.current = performance.now();
    cronoBaseRef.current = cronoMs[chave] || 0;

    const id = window.setInterval(() => {
      const decorrido = performance.now() - cronoInicioRef.current;
      setCronoMs((prev) => ({
        ...prev,
        [chave]: cronoBaseRef.current + decorrido,
      }));
    }, 30);

    return () => window.clearInterval(id);
  }, [cronoRodando]);

  // Para o cronômetro caso o modal seja fechado
  useEffect(() => {
    if (!isModalOpen) {
      setCronoRodando(null);
    }
  }, [isModalOpen]);

  const iniciarCronometro = (chave: string) => {
    setCronoRodando(chave);
  };

  const pararCronometro = () => {
    if (!cronoRodando) return;
    const chave = cronoRodando;
    const decorrido = performance.now() - cronoInicioRef.current;
    setCronoMs((prev) => ({
      ...prev,
      [chave]: cronoBaseRef.current + decorrido,
    }));
    setCronoRodando(null);
  };

  const zerarCronometro = (chave: string) => {
    if (cronoRodando === chave) {
      setCronoRodando(null);
    }
    setCronoMs((prev) => ({
      ...prev,
      [chave]: 0,
    }));
  };

  const obterSegundosCronometro = (chave: string): string => {
    let totalMs = cronoMs[chave] || 0;
    if (cronoRodando === chave) {
      totalMs = cronoBaseRef.current + (performance.now() - cronoInicioRef.current);
      setCronoMs((prev) => ({ ...prev, [chave]: totalMs }));
      setCronoRodando(null);
    }
    return (totalMs / 1000).toFixed(2);
  };

  // Cálculo automático da média da Velocidade 30m (Tentativa 1 e Tentativa 2)
  const mediaVelocidadeCalculada = useMemo(() => {
    const t1 = parseNumeroOpcional(velocidadeTent1);
    const t2 = parseNumeroOpcional(velocidadeTent2);
    if (t1 !== undefined && t2 !== undefined) {
      return Number(((t1 + t2) / 2).toFixed(2));
    }
    if (t1 !== undefined) return Number(t1.toFixed(2));
    if (t2 !== undefined) return Number(t2.toFixed(2));
    return undefined;
  }, [velocidadeTent1, velocidadeTent2]);

  const atletaSelecionadoObj = useMemo(
    () => atletas.find((a) => a.id === atletaId) || null,
    [atletas, atletaId]
  );

  const atletasFiltradosPorCategoriaModal = useMemo(() => {
    const filtrados = atletas.filter((a) => {
      if (categoriaModalFiltro === 'TODAS') return true;
      return (a.categoria || '').trim().toUpperCase() === categoriaModalFiltro.trim().toUpperCase();
    });
    return [...filtrados].sort((a, b) =>
      (a.apelido || a.nome).localeCompare(b.apelido || b.nome, 'pt-BR')
    );
  }, [atletas, categoriaModalFiltro]);

  const atletasBuscaInstantanea = useMemo(() => {
    const termo = normalizarBusca(buscaAtleta);
    if (!termo) return atletasFiltradosPorCategoriaModal;
    return atletasFiltradosPorCategoriaModal.filter((a) => {
      const nomeNorm = normalizarBusca(a.nome);
      const apelidoNorm = normalizarBusca(a.apelido || '');
      const completoNorm = normalizarBusca(a.nomeCompleto || '');
      return (
        nomeNorm.includes(termo) ||
        apelidoNorm.includes(termo) ||
        completoNorm.includes(termo)
      );
    });
  }, [atletasFiltradosPorCategoriaModal, buscaAtleta]);

  const temMatchExatoBusca = useMemo(() => {
    const termo = normalizarBusca(buscaAtleta);
    if (!termo) return true;
    return atletasBuscaInstantanea.some(
      (a) =>
        normalizarBusca(a.nome) === termo ||
        normalizarBusca(a.apelido || '') === termo
    );
  }, [atletasBuscaInstantanea, buscaAtleta]);

  const testesFiltrados = useMemo(
    () =>
      testesFisicos.filter(
        (t) => categoriaFiltro === 'TODAS' || t.categoria === categoriaFiltro
      ),
    [testesFisicos, categoriaFiltro]
  );

  const handleAbrirNovoModelo = () => {
    setNovoModeloNome('');
    setNovoModeloTipo('cronometro');
    setNovoModeloUnidadeDist('cm');
    setErroNovoModelo('');
    setIsNovoModeloOpen(true);
  };

  const handleSalvarNovoModelo = (e: React.FormEvent) => {
    e.preventDefault();
    const nomeLimpo = novoModeloNome.trim();
    if (!nomeLimpo) {
      setErroNovoModelo('Digite o nome do novo teste físico.');
      return;
    }

    const jaExiste = modelosTestes.some(
      (m) => normalizarBusca(m.nome) === normalizarBusca(nomeLimpo)
    );
    if (jaExiste) {
      setErroNovoModelo('Já existe um teste salvo com esse nome.');
      return;
    }

    const unidadeFinal =
      novoModeloTipo === 'cronometro'
        ? 's'
        : novoModeloTipo === 'distancia'
        ? novoModeloUnidadeDist
        : 'rep';

    const novoModelo: ModeloTesteFisico = {
      id: `custom_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      nome: nomeLimpo,
      tipoMedida: novoModeloTipo,
      unidade: unidadeFinal,
      criadoEm: new Date().toISOString(),
    };

    onSalvarModeloTeste(novoModelo);
    setIsNovoModeloOpen(false);
  };

  const handleAbrirNovoTeste = (atletaPre?: Atleta, abaInicial?: string) => {
    setTesteEditando(null);
    setAtletaId(atletaPre?.id || '');
    setCategoriaModalFiltro(
      atletaPre?.categoria && atletaPre.categoria.trim()
        ? atletaPre.categoria
        : categoriaFiltro || 'TODAS'
    );
    setBuscaAtleta('');
    setBuscaFocada(false);
    setIsCadastroRapidoOpen(false);
    setDataTeste(getDataAtualBrasil());
    setVelocidadeTent1('');
    setVelocidadeTent2('');
    setSaltoVertical('');
    setResistenciaYoYo('');
    setAgilidadeSeg('');
    setResultadosCustomInput({});
    setObservacoes('');
    setAvaliador('Prep. Físico');
    setErro('');
    setAbaTesteAtiva(abaInicial || 'velocidade');
    setCronoRodando(null);
    setCronoMs({ velocidade: 0, yoyo: 0, agilidade: 0 });
    setIsModalOpen(true);
  };

  const handleAbrirEditarTeste = (teste: TesteFisicoAtleta) => {
    setTesteEditando(teste);
    setAtletaId(teste.atletaId);
    setCategoriaModalFiltro(teste.categoria || 'TODAS');
    setBuscaAtleta('');
    setBuscaFocada(false);
    setIsCadastroRapidoOpen(false);
    setDataTeste(formatarDataExibicao(teste.data));

    if (teste.velocidadeTentativa1 !== undefined || teste.velocidadeTentativa2 !== undefined) {
      setVelocidadeTent1(
        teste.velocidadeTentativa1 !== undefined ? String(teste.velocidadeTentativa1) : ''
      );
      setVelocidadeTent2(
        teste.velocidadeTentativa2 !== undefined ? String(teste.velocidadeTentativa2) : ''
      );
    } else if (teste.velocidade30m !== undefined) {
      setVelocidadeTent1(String(teste.velocidade30m));
      setVelocidadeTent2('');
    } else {
      setVelocidadeTent1('');
      setVelocidadeTent2('');
    }

    setSaltoVertical(teste.saltoVertical !== undefined ? String(teste.saltoVertical) : '');
    setResistenciaYoYo(teste.resistenciaYoYo !== undefined ? String(teste.resistenciaYoYo) : '');
    setAgilidadeSeg(teste.agilidadeShuttle !== undefined ? String(teste.agilidadeShuttle) : '');

    const customInicial: Record<string, string> = {};
    if (teste.resultadosPersonalizados) {
      Object.entries(teste.resultadosPersonalizados).forEach(([id, res]) => {
        if (res && res.valor !== undefined && !isNaN(Number(res.valor))) {
          customInicial[id] = String(res.valor);
        }
      });
    }
    setResultadosCustomInput(customInicial);

    setObservacoes(teste.observacoes || '');
    setAvaliador(teste.avaliador || 'Prep. Físico');
    setErro('');
    setAbaTesteAtiva('velocidade');
    setCronoRodando(null);
    setCronoMs({ velocidade: 0, yoyo: 0, agilidade: 0 });
    setIsModalOpen(true);
  };

  const handleTrocarAbaTeste = (novaAba: AbaTesteFisico) => {
    if (cronoRodando && cronoRodando !== novaAba) {
      pararCronometro();
    }
    setAbaTesteAtiva(novaAba);
  };

  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!atletaId) {
      setErro('Por favor, selecione o atleta avaliado.');
      return;
    }

    const atletaObj = atletas.find((a) => a.id === atletaId);
    const t1 = parseNumeroOpcional(velocidadeTent1);
    const t2 = parseNumeroOpcional(velocidadeTent2);
    const saltoNum = parseNumeroOpcional(saltoVertical);
    const yoyoNum = parseNumeroOpcional(resistenciaYoYo);
    const agilidadeNum = parseNumeroOpcional(agilidadeSeg);

    const resultadosPersonalizados: Record<string, ResultadoTestePersonalizado> = {};
    modelosTestes.forEach((modelo) => {
      const val = parseNumeroOpcional(resultadosCustomInput[modelo.id] || '');
      if (val !== undefined) {
        resultadosPersonalizados[modelo.id] = {
          testeId: modelo.id,
          nome: modelo.nome,
          tipoMedida: modelo.tipoMedida,
          unidade: modelo.unidade,
          valor: val,
        };
      }
    });

    if (testeEditando?.resultadosPersonalizados) {
      Object.entries(testeEditando.resultadosPersonalizados).forEach(([id, res]) => {
        const existeNoCatalogo = modelosTestes.some((m) => m.id === id);
        if (!existeNoCatalogo) {
          const valEditado = parseNumeroOpcional(resultadosCustomInput[id] || '');
          if (valEditado !== undefined) {
            resultadosPersonalizados[id] = { ...res, valor: valEditado };
          }
        }
      });
    }

    const novoTeste: TesteFisicoAtleta = {
      id: testeEditando ? testeEditando.id : `tf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      atletaId,
      categoria:
        atletaObj?.categoria ||
        (categoriaModalFiltro !== 'TODAS' ? categoriaModalFiltro : 'SUB-15'),
      data: dataTeste.trim() || getDataAtualBrasil(),
      velocidade30m: mediaVelocidadeCalculada,
      velocidadeTentativa1: t1,
      velocidadeTentativa2: t2,
      saltoVertical: saltoNum,
      resistenciaYoYo: yoyoNum,
      agilidadeShuttle: agilidadeNum,
      estatura: atletaObj?.altura,
      massaCorporal: atletaObj?.peso,
      ...(Object.keys(resultadosPersonalizados).length > 0
        ? { resultadosPersonalizados }
        : {}),
      observacoes: observacoes.trim(),
      avaliador: avaliador.trim() || 'Preparação Física',
    };

    onSalvarTeste(novoTeste);
    setCronoRodando(null);
    setIsModalOpen(false);
  };

  const handleAbrirCadastroRapido = () => {
    const nomeDigitado = buscaAtleta.trim();
    setRapidoNome(nomeDigitado);
    setRapidoCategoria(
      categoriaModalFiltro !== 'TODAS'
        ? categoriaModalFiltro
        : categoriasLimpas[0] || 'SUB-15'
    );
    setRapidoPosicao('');
    setErroRapido('');
    setIsCadastroRapidoOpen(true);
  };

  const handleSalvarCadastroRapido = async (e: React.FormEvent) => {
    e.preventDefault();
    const nomeLimpo = rapidoNome.trim();
    if (!nomeLimpo) {
      setErroRapido('Digite o nome ou apelido do atleta.');
      return;
    }
    if (!rapidoCategoria) {
      setErroRapido('Selecione a categoria.');
      return;
    }
    if (!onCadastrarAtletaRapido) return;

    try {
      setSalvandoRapido(true);
      setErroRapido('');
      const novoAtleta = await onCadastrarAtletaRapido({
        nome: nomeLimpo,
        categoria: rapidoCategoria,
        posicao: rapidoPosicao,
      });
      setAtletaId(novoAtleta.id);
      if (categoriaModalFiltro !== 'TODAS' && categoriaModalFiltro !== novoAtleta.categoria) {
        setCategoriaModalFiltro(novoAtleta.categoria || 'TODAS');
      }
      setBuscaAtleta('');
      setBuscaFocada(false);
      setErro('');
      setIsCadastroRapidoOpen(false);
    } catch (err: any) {
      setErroRapido(err?.message || 'Não foi possível cadastrar o atleta.');
    } finally {
      setSalvandoRapido(false);
    }
  };

  return (
    <div className="space-y-6 pb-[120px]">
      {/* Topo do Módulo */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400">
            <Activity className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Testes Físicos & Antropometria
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Avaliação de velocidade (30m), impulsão vertical, resistência Yo-Yo e agilidade
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleAbrirNovoModelo}
            style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-extrabold hover:opacity-95 active:scale-98 rounded-xl shadow-xs transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 text-white" />
            <span>Adicionar Novo Teste</span>
          </button>

          <button
            type="button"
            onClick={() => handleAbrirNovoTeste()}
            style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-extrabold hover:bg-blue-700 active:scale-98 rounded-xl shadow-xs transition-all whitespace-nowrap cursor-pointer"
          >
            <Activity className="w-4 h-4 text-amber-300" />
            <span>Avaliar Atleta</span>
          </button>
        </div>
      </div>

      {/* LISTA DE TESTES SALVOS (DISPONÍVEIS PARA TODOS OS ATLETAS) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Testes Salvos ({4 + modelosTestes.length})
            </h3>
          </div>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Disponíveis para avaliar todos os atletas
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            { id: 'velocidade', nome: 'Velocidade 30m', tipoLabel: 'Cronômetro (s)', custom: false },
            { id: 'salto', nome: 'Salto Vertical', tipoLabel: 'Distância (cm)', custom: false },
            { id: 'yoyo', nome: 'Yo-Yo', tipoLabel: 'Cronômetro / Distância (m)', custom: false },
            { id: 'agilidade', nome: 'Agilidade', tipoLabel: 'Cronômetro (s)', custom: false },
          ].map((tPadrao) => (
            <button
              key={tPadrao.id}
              type="button"
              onClick={() => handleAbrirNovoTeste(undefined, tPadrao.id)}
              className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-600 hover:bg-blue-50/60 dark:hover:bg-blue-950/30 text-left transition cursor-pointer group"
            >
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {tPadrao.nome}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {tPadrao.tipoLabel}
                </div>
              </div>
              <span className="text-[11px] font-extrabold text-blue-600 dark:text-blue-400 shrink-0 group-hover:underline">
                Avaliar
              </span>
            </button>
          ))}

          {modelosTestes.map((modelo) => {
            const labelTipo =
              modelo.tipoMedida === 'cronometro'
                ? 'Cronômetro (s)'
                : modelo.tipoMedida === 'distancia'
                ? `Distância (${modelo.unidade || 'cm'})`
                : 'Número / Repetição';

            return (
              <div
                key={modelo.id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 hover:border-emerald-400 transition"
              >
                <button
                  type="button"
                  onClick={() => handleAbrirNovoTeste(undefined, modelo.id)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {modelo.nome}
                  </div>
                  <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 truncate">
                    {labelTipo}
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAbrirNovoTeste(undefined, modelo.id)}
                    className="px-2 py-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                  >
                    Testar
                  </button>
                  <button
                    type="button"
                    onClick={() => setModeloParaExcluir(modelo)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    title={`Excluir teste ${modelo.nome}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 1. ABAS DE CATEGORIA GRANDES (iguais às abas de DESEMPENHO DA EQUIPE no Painel) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategoriaFiltro('TODAS')}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-[14px] font-bold transition-all cursor-pointer shadow-2xs active:scale-98 ${
            categoriaFiltro === 'TODAS'
              ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-400/40'
              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
          }`}
          style={categoriaFiltro === 'TODAS' ? { backgroundColor: '#2563eb', color: '#ffffff' } : {}}
        >
          Todas as Categorias
        </button>

        {categoriasLimpas.map((cat) => {
          const ativo = categoriaFiltro === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoriaFiltro(cat)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-[14px] font-bold transition-all cursor-pointer shadow-2xs active:scale-98 ${
                ativo
                  ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-400/40'
                  : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
              }`}
              style={ativo ? { backgroundColor: '#2563eb', color: '#ffffff' } : {}}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Lista de Atletas com Testes Físicos */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Resultados dos Atletas ({testesFiltrados.length} testes registrados)
          </span>
        </div>

        {testesFiltrados.length === 0 ? (
          <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 text-slate-500 text-sm">
            Nenhum teste físico registrado nesta categoria. Clique em "Avaliar Atleta".
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {testesFiltrados.map((teste) => {
              const atleta = atletas.find((a) => a.id === teste.atletaId);
              const temDuasTentativas =
                teste.velocidadeTentativa1 !== undefined &&
                teste.velocidadeTentativa2 !== undefined;

              const customCards = modelosTestes.map((modelo) => {
                const salvo = teste.resultadosPersonalizados?.[modelo.id];
                return {
                  id: modelo.id,
                  nome: modelo.nome,
                  tipoMedida: modelo.tipoMedida,
                  unidade: modelo.unidade,
                  valor: salvo?.valor,
                };
              });

              if (teste.resultadosPersonalizados) {
                Object.values(teste.resultadosPersonalizados).forEach((res) => {
                  if (!customCards.some((c) => c.id === res.testeId)) {
                    customCards.push({
                      id: res.testeId,
                      nome: res.nome,
                      tipoMedida: res.tipoMedida,
                      unidade: res.unidade,
                      valor: res.valor,
                    });
                  }
                });
              }

              return (
                <div
                  key={teste.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4 hover:border-blue-500/40 transition-all"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center font-bold text-xs text-blue-700 dark:text-blue-300 overflow-hidden">
                        {atleta?.fotoUrl ? (
                          <img
                            src={atleta.fotoUrl}
                            alt={atleta.nome}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          atleta?.nome?.substring(0, 2).toUpperCase() || 'MS'
                        )}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {atleta?.apelido || atleta?.nome || 'Atleta'}
                        </h4>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold">{teste.categoria}</span>
                          <span>·</span>
                          <span className="font-mono">{formatarDataExibicao(teste.data)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleAbrirEditarTeste(teste)}
                        className="p-2 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="Editar teste físico"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onExcluirTeste(teste.id)}
                        className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        title="Excluir teste físico"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Grid de Índices Físicos (Padrões + Personalizados) */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold">
                        VELOCIDADE 30M
                      </span>
                      <span className="text-sm font-black font-mono text-blue-600 dark:text-blue-400">
                        {teste.velocidade30m !== undefined ? `${teste.velocidade30m}s` : '-'}
                      </span>
                      {temDuasTentativas && (
                        <span className="block text-[9px] font-mono text-slate-400 mt-0.5">
                          média ({teste.velocidadeTentativa1}s / {teste.velocidadeTentativa2}s)
                        </span>
                      )}
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold">
                        SALTO VERTICAL
                      </span>
                      <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                        {teste.saltoVertical !== undefined ? `${teste.saltoVertical} cm` : '-'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold">
                        YO-YO
                      </span>
                      <span className="text-sm font-black font-mono text-amber-600 dark:text-amber-400">
                        {teste.resistenciaYoYo !== undefined ? `${teste.resistenciaYoYo} m` : '-'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold">
                        AGILIDADE
                      </span>
                      <span className="text-sm font-black font-mono text-indigo-600 dark:text-indigo-400">
                        {teste.agilidadeShuttle !== undefined ? `${teste.agilidadeShuttle}s` : '-'}
                      </span>
                    </div>

                    {customCards.map((c) => {
                      const formatado =
                        c.valor === undefined
                          ? '-'
                          : c.tipoMedida === 'cronometro'
                          ? `${c.valor}s`
                          : c.tipoMedida === 'distancia'
                          ? `${c.valor} ${c.unidade || 'cm'}`
                          : `${c.valor}`;

                      return (
                        <div
                          key={c.id}
                          className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60"
                        >
                          <span className="text-[10px] text-slate-600 dark:text-slate-300 block font-bold uppercase truncate">
                            {c.nome}
                          </span>
                          <span className="text-sm font-black font-mono text-emerald-700 dark:text-emerald-300">
                            {formatado}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {teste.observacoes && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                      <strong className="text-slate-700 dark:text-slate-200">Parecer: </strong>
                      {teste.observacoes}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal de Lançamento / Edição de Teste Físico (1 teste por vez com abas e cronômetro) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-4 sm:my-6">
            {/* Cabeçalho */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50">
              <div className="flex items-center gap-2.5">
                <Activity className="w-5 h-5 text-blue-600" />
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  {testeEditando ? 'Editar Avaliação Física' : 'Avaliar Atleta'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvar} className="p-4 sm:p-6 space-y-5">
              {erro && (
                <div className="p-3 text-xs font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl">
                  {erro}
                </div>
              )}

              {/* 2. FILTRAR POR CATEGORIA + BUSCA INSTANTÂNEA DE ATLETA + DATA */}
              <div className="space-y-3 bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                {/* 1. PRIMEIRO: FILTRAR POR CATEGORIA */}
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    Categoria:
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCategoriaModalFiltro('TODAS');
                        setBuscaFocada(true);
                      }}
                      style={
                        categoriaModalFiltro === 'TODAS'
                          ? { backgroundColor: '#2563eb', color: '#ffffff' }
                          : undefined
                      }
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                        categoriaModalFiltro === 'TODAS'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      Todas
                    </button>
                    {categoriasLimpas.map((cat) => {
                      const ativa = categoriaModalFiltro === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setCategoriaModalFiltro(cat);
                            if (
                              atletaSelecionadoObj &&
                              (atletaSelecionadoObj.categoria || '').toUpperCase() !==
                                cat.toUpperCase()
                            ) {
                              setAtletaId('');
                            }
                            setBuscaFocada(true);
                          }}
                          style={
                            ativa
                              ? { backgroundColor: '#2563eb', color: '#ffffff' }
                              : undefined
                          }
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                            ativa
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. BUSCA POR NOME / APELIDO + DATA */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 relative">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                      Atleta Avaliado *
                    </label>

                    {atletaSelecionadoObj ? (
                      <div className="flex items-center justify-between gap-2.5 px-3 py-2.5 min-h-[44px] bg-blue-50 dark:bg-blue-950/50 border-2 border-blue-500 rounded-xl">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0 overflow-hidden">
                            {atletaSelecionadoObj.fotoUrl ? (
                              <img
                                src={atletaSelecionadoObj.fotoUrl}
                                alt={atletaSelecionadoObj.nome}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (atletaSelecionadoObj.apelido || atletaSelecionadoObj.nome)
                                .substring(0, 2)
                                .toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                              {atletaSelecionadoObj.apelido || atletaSelecionadoObj.nome}
                              {' — '}
                              <span className="text-blue-700 dark:text-blue-300">
                                {atletaSelecionadoObj.categoria || 'Sem categoria'}
                              </span>
                              {atletaSelecionadoObj.posicao
                                ? ` (${atletaSelecionadoObj.posicao})`
                                : ''}
                            </div>
                            {atletaSelecionadoObj.apelido &&
                              atletaSelecionadoObj.nome &&
                              normalizarBusca(atletaSelecionadoObj.apelido) !==
                                normalizarBusca(atletaSelecionadoObj.nome) && (
                                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                                  {atletaSelecionadoObj.nome}
                                </div>
                              )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAtletaId('');
                            setBuscaAtleta('');
                            setBuscaFocada(true);
                            window.setTimeout(() => inputBuscaRef.current?.focus(), 40);
                          }}
                          className="px-2.5 py-1.5 text-xs font-extrabold text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-700 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/50 shrink-0 cursor-pointer"
                        >
                          Trocar
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="relative">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            ref={inputBuscaRef}
                            type="text"
                            value={buscaAtleta}
                            onFocus={() => setBuscaFocada(true)}
                            onChange={(e) => {
                              setBuscaAtleta(e.target.value);
                              setBuscaFocada(true);
                              if (erro) setErro('');
                            }}
                            placeholder="Digite o nome ou apelido..."
                            className="w-full h-11 pl-9 pr-9 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                          {buscaAtleta && (
                            <button
                              type="button"
                              onClick={() => {
                                setBuscaAtleta('');
                                inputBuscaRef.current?.focus();
                              }}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                              aria-label="Limpar busca"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        {(buscaFocada || buscaAtleta.trim().length > 0) && (
                          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                            {atletasBuscaInstantanea.length === 0 ? (
                              <div className="p-3 text-center space-y-2">
                                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                  Nenhum atleta encontrado
                                  {categoriaModalFiltro !== 'TODAS'
                                    ? ` no ${categoriaModalFiltro}`
                                    : ''}
                                  .
                                </p>
                              </div>
                            ) : (
                              atletasBuscaInstantanea.map((a) => {
                                const nomePrincipal = a.apelido || a.nome;
                                const mostrarSubnome =
                                  Boolean(a.apelido) &&
                                  Boolean(a.nome) &&
                                  normalizarBusca(a.apelido || '') !== normalizarBusca(a.nome);

                                return (
                                  <button
                                    key={a.id}
                                    type="button"
                                    onClick={() => {
                                      setAtletaId(a.id);
                                      setBuscaAtleta('');
                                      setBuscaFocada(false);
                                      if (erro) setErro('');
                                    }}
                                    className="w-full px-3 py-2.5 text-left hover:bg-blue-50 dark:hover:bg-blue-950/50 transition flex items-center gap-2.5 cursor-pointer"
                                  >
                                    <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-black text-xs flex items-center justify-center shrink-0 overflow-hidden">
                                      {a.fotoUrl ? (
                                        <img
                                          src={a.fotoUrl}
                                          alt={a.nome}
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        nomePrincipal.substring(0, 2).toUpperCase()
                                      )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                        {nomePrincipal} — {a.categoria || 'Sem categoria'}
                                        {a.posicao ? ` (${a.posicao})` : ''}
                                      </div>
                                      {mostrarSubnome && (
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                          {a.nome}
                                        </div>
                                      )}
                                    </div>
                                  </button>
                                );
                              })
                            )}

                            {/* Botão para cadastrar atleta novo na hora */}
                            {onCadastrarAtletaRapido &&
                              buscaAtleta.trim().length > 0 &&
                              !temMatchExatoBusca && (
                                <button
                                  type="button"
                                  onClick={handleAbrirCadastroRapido}
                                  className="w-full px-3 py-3 text-left bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs sm:text-sm flex items-center gap-2 transition cursor-pointer"
                                >
                                  <UserPlus className="w-4 h-4 shrink-0" />
                                  <span>
                                    + Cadastrar novo atleta: "{buscaAtleta.trim()}"
                                  </span>
                                </button>
                              )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                      Data da Avaliação *
                    </label>
                    <input
                      type="text"
                      value={dataTeste}
                      onChange={(e) => setDataTeste(e.target.value)}
                      placeholder="DD/MM/AAAA"
                      className="w-full h-11 px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* 3. ABAS DOS TESTES - UM DE CADA VEZ (PADRÕES + CRIADOS PELO TREINADOR) */}
              <div className="space-y-3">
                <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Escolha o teste para lançar:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'velocidade', label: 'Velocidade 30m', custom: false },
                    { id: 'salto', label: 'Salto Vertical', custom: false },
                    { id: 'yoyo', label: 'Yo-Yo', custom: false },
                    { id: 'agilidade', label: 'Agilidade', custom: false },
                    ...modelosTestes.map((m) => ({
                      id: m.id,
                      label: m.nome,
                      custom: true,
                    })),
                  ].map((aba) => {
                    const ativa = abaTesteAtiva === aba.id;
                    return (
                      <button
                        key={aba.id}
                        type="button"
                        onClick={() => handleTrocarAbaTeste(aba.id)}
                        style={
                          ativa
                            ? { backgroundColor: '#2563eb', color: '#ffffff' }
                            : undefined
                        }
                        className={`min-h-[44px] px-2.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer text-center truncate ${
                          ativa
                            ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-400/40'
                            : aba.custom
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                            : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                        title={aba.label}
                      >
                        {aba.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CONTEÚDO DA ABA ATIVA (UM TESTE POR VEZ) */}
              {abaTesteAtiva === 'velocidade' && (
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border-2 border-blue-200 dark:border-blue-900/60 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                      <Timer className="w-4 h-4" />
                      Velocidade 30m — Cronômetro & 2 Tentativas
                    </span>
                  </div>

                  {/* Cronômetro Gigante no Centro */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 py-5 px-4 text-center shadow-2xs space-y-4">
                    <div className="text-5xl sm:text-6xl font-mono font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                      {formatarCronometro(cronoMs.velocidade)}
                    </div>

                    {/* Botões grandes INICIAR (azul), PARAR (vermelho), ZERAR */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => iniciarCronometro('velocidade')}
                        style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
                        className="min-h-[48px] px-3 py-2.5 rounded-xl text-sm font-black shadow-xs hover:opacity-95 active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>INICIAR</span>
                      </button>

                      <button
                        type="button"
                        onClick={pararCronometro}
                        style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
                        className="min-h-[48px] px-3 py-2.5 rounded-xl text-sm font-black shadow-xs hover:opacity-95 active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Square className="w-4 h-4 fill-current" />
                        <span>PARAR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => zerarCronometro('velocidade')}
                        className="min-h-[48px] px-3 py-2.5 rounded-xl text-sm font-black bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>ZERAR</span>
                      </button>
                    </div>

                    {/* Botões: Salvar como Tentativa 1 / Salvar como Tentativa 2 */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setVelocidadeTent1(obterSegundosCronometro('velocidade'))}
                        className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800 transition cursor-pointer"
                      >
                        Salvar como Tentativa 1
                      </button>
                      <button
                        type="button"
                        onClick={() => setVelocidadeTent2(obterSegundosCronometro('velocidade'))}
                        className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800 transition cursor-pointer"
                      >
                        Salvar como Tentativa 2
                      </button>
                    </div>
                  </div>

                  {/* Tentativa 1 e Tentativa 2 (começam VAZIOS) */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Tentativa 1 (seg)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={velocidadeTent1}
                        onChange={(e) => setVelocidadeTent1(e.target.value)}
                        placeholder="Ex: 3.92"
                        className="w-full h-11 px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Tentativa 2 (seg)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={velocidadeTent2}
                        onChange={(e) => setVelocidadeTent2(e.target.value)}
                        placeholder="Ex: 3.98"
                        className="w-full h-11 px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>

                  {/* Média Automática */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800">
                    <div>
                      <span className="text-xs font-extrabold uppercase text-blue-800 dark:text-blue-300 block">
                        Média Automática (Resultado Oficial)
                      </span>
                      <span className="text-[11px] text-blue-700/80 dark:text-blue-400">
                        Calculada automaticamente pelas tentativas lançadas
                      </span>
                    </div>
                    <span className="text-xl font-mono font-black text-blue-700 dark:text-blue-300">
                      {mediaVelocidadeCalculada !== undefined
                        ? `${mediaVelocidadeCalculada.toFixed(2)}s`
                        : '-'}
                    </span>
                  </div>
                </div>
              )}

              {abaTesteAtiva === 'salto' && (
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border-2 border-blue-200 dark:border-blue-900/60 space-y-3">
                  <span className="block text-xs font-black uppercase tracking-wider text-blue-700 dark:text-blue-300">
                    Salto Vertical — Teste Único
                  </span>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Salto Vertical (cm)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={saltoVertical}
                      onChange={(e) => setSaltoVertical(e.target.value)}
                      placeholder="Digite a altura em cm (ex: 46)"
                      className="w-full h-12 px-3.5 py-2 text-base font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
              )}

              {abaTesteAtiva === 'yoyo' && (
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border-2 border-blue-200 dark:border-blue-900/60 space-y-4">
                  <span className="text-xs font-black uppercase tracking-wider text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                    <Timer className="w-4 h-4" />
                    Resistência Yo-Yo — Cronômetro & Distância
                  </span>

                  {/* Cronômetro para controle de tempo do teste Yo-Yo */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 py-4 px-4 text-center shadow-2xs space-y-3">
                    <div className="text-4xl sm:text-5xl font-mono font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                      {formatarCronometro(cronoMs.yoyo)}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => iniciarCronometro('yoyo')}
                        style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
                        className="min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-black shadow-xs hover:opacity-95 active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>INICIAR</span>
                      </button>
                      <button
                        type="button"
                        onClick={pararCronometro}
                        style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
                        className="min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-black shadow-xs hover:opacity-95 active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Square className="w-4 h-4 fill-current" />
                        <span>PARAR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => zerarCronometro('yoyo')}
                        className="min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-black bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>ZERAR</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Resistência Yo-Yo (m)
                    </label>
                    <input
                      type="number"
                      step="10"
                      value={resistenciaYoYo}
                      onChange={(e) => setResistenciaYoYo(e.target.value)}
                      placeholder="Digite a distância em metros (ex: 1400)"
                      className="w-full h-12 px-3.5 py-2 text-base font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
              )}

              {abaTesteAtiva === 'agilidade' && (
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border-2 border-blue-200 dark:border-blue-900/60 space-y-4">
                  <span className="text-xs font-black uppercase tracking-wider text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                    <Timer className="w-4 h-4" />
                    Agilidade — Cronômetro & Tempo
                  </span>

                  {/* Cronômetro para Agilidade */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 py-4 px-4 text-center shadow-2xs space-y-3">
                    <div className="text-4xl sm:text-5xl font-mono font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                      {formatarCronometro(cronoMs.agilidade)}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => iniciarCronometro('agilidade')}
                        style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
                        className="min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-black shadow-xs hover:opacity-95 active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>INICIAR</span>
                      </button>
                      <button
                        type="button"
                        onClick={pararCronometro}
                        style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
                        className="min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-black shadow-xs hover:opacity-95 active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Square className="w-4 h-4 fill-current" />
                        <span>PARAR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => zerarCronometro('agilidade')}
                        className="min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-black bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>ZERAR</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAgilidadeSeg(obterSegundosCronometro('agilidade'))}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800 transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Salvar resultado do cronômetro</span>
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Agilidade (seg)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={agilidadeSeg}
                      onChange={(e) => setAgilidadeSeg(e.target.value)}
                      placeholder="Digite o tempo em segundos (ex: 4.75)"
                      className="w-full h-12 px-3.5 py-2 text-base font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
              )}

              {(() => {
                const modeloAtivo = modelosTestes.find((m) => m.id === abaTesteAtiva);
                if (!modeloAtivo) return null;

                const valorAtual = resultadosCustomInput[modeloAtivo.id] || '';
                const atualizarValor = (novoValor: string) =>
                  setResultadosCustomInput((prev) => ({
                    ...prev,
                    [modeloAtivo.id]: novoValor,
                  }));

                if (modeloAtivo.tipoMedida === 'cronometro') {
                  return (
                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border-2 border-emerald-200 dark:border-emerald-900/60 space-y-4">
                      <span className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                        <Timer className="w-4 h-4" />
                        {modeloAtivo.nome} — Cronômetro & Tempo
                      </span>

                      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 py-4 px-4 text-center shadow-2xs space-y-3">
                        <div className="text-4xl sm:text-5xl font-mono font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                          {formatarCronometro(cronoMs[modeloAtivo.id] || 0)}
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => iniciarCronometro(modeloAtivo.id)}
                            style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
                            className="min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-black shadow-xs hover:opacity-95 active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            <span>INICIAR</span>
                          </button>
                          <button
                            type="button"
                            onClick={pararCronometro}
                            style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
                            className="min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-black shadow-xs hover:opacity-95 active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Square className="w-4 h-4 fill-current" />
                            <span>PARAR</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => zerarCronometro(modeloAtivo.id)}
                            className="min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-black bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white active:scale-98 transition flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>ZERAR</span>
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => atualizarValor(obterSegundosCronometro(modeloAtivo.id))}
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Salvar resultado do cronômetro</span>
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          {modeloAtivo.nome} (seg)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={valorAtual}
                          onChange={(e) => atualizarValor(e.target.value)}
                          placeholder="Digite o tempo em segundos (ex: 4.50)"
                          className="w-full h-12 px-3.5 py-2 text-base font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </div>
                  );
                }

                if (modeloAtivo.tipoMedida === 'distancia') {
                  const unid = modeloAtivo.unidade || 'cm';
                  return (
                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border-2 border-emerald-200 dark:border-emerald-900/60 space-y-3">
                      <span className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                        <Ruler className="w-4 h-4" />
                        {modeloAtivo.nome} — Distância ({unid})
                      </span>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          {modeloAtivo.nome} ({unid})
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={valorAtual}
                          onChange={(e) => atualizarValor(e.target.value)}
                          placeholder={
                            unid === 'm'
                              ? 'Digite a distância em metros (ex: 2.35)'
                              : 'Digite a distância em cm (ex: 48)'
                          }
                          className="w-full h-12 px-3.5 py-2 text-base font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border-2 border-emerald-200 dark:border-emerald-900/60 space-y-3">
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <Hash className="w-4 h-4" />
                      {modeloAtivo.nome} — Número / Repetição
                    </span>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        {modeloAtivo.nome} (quantidade)
                      </label>
                      <input
                        type="number"
                        step="1"
                        value={valorAtual}
                        onChange={(e) => atualizarValor(e.target.value)}
                        placeholder="Digite a quantidade / repetições (ex: 30)"
                        className="w-full h-12 px-3.5 py-2 text-base font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                );
              })()}

              {/* RESUMO DOS RESULTADOS EMBAIXO */}
              <div className="space-y-2">
                <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Resumo dos Resultados deste Lançamento
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 block font-bold">
                      VELOCIDADE 30M
                    </span>
                    <span className="text-sm font-black font-mono text-blue-600 dark:text-blue-400">
                      {mediaVelocidadeCalculada !== undefined
                        ? `${mediaVelocidadeCalculada}s`
                        : '-'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 block font-bold">
                      SALTO VERTICAL
                    </span>
                    <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                      {parseNumeroOpcional(saltoVertical) !== undefined
                        ? `${parseNumeroOpcional(saltoVertical)} cm`
                        : '-'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 block font-bold">
                      YO-YO
                    </span>
                    <span className="text-sm font-black font-mono text-amber-600 dark:text-amber-400">
                      {parseNumeroOpcional(resistenciaYoYo) !== undefined
                        ? `${parseNumeroOpcional(resistenciaYoYo)} m`
                        : '-'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 block font-bold">
                      AGILIDADE
                    </span>
                    <span className="text-sm font-black font-mono text-indigo-600 dark:text-indigo-400">
                      {parseNumeroOpcional(agilidadeSeg) !== undefined
                        ? `${parseNumeroOpcional(agilidadeSeg)}s`
                        : '-'}
                    </span>
                  </div>

                  {modelosTestes.map((modelo) => {
                    const num = parseNumeroOpcional(resultadosCustomInput[modelo.id] || '');
                    const texto =
                      num === undefined
                        ? '-'
                        : modelo.tipoMedida === 'cronometro'
                        ? `${num}s`
                        : modelo.tipoMedida === 'distancia'
                        ? `${num} ${modelo.unidade || 'cm'}`
                        : `${num}`;

                    return (
                      <div
                        key={modelo.id}
                        className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800"
                      >
                        <span className="text-[10px] text-slate-600 dark:text-slate-300 block font-bold uppercase truncate">
                          {modelo.nome}
                        </span>
                        <span className="text-sm font-black font-mono text-emerald-700 dark:text-emerald-300">
                          {texto}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Parecer da Preparação Física */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Parecer da Preparação Física:
                </label>
                <textarea
                  rows={3}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Observações do condicionamento, potência e índices..."
                  className="w-full p-3 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Botões finais */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
                  className="px-5 py-2.5 text-xs sm:text-sm font-black rounded-xl shadow-sm hover:opacity-95 active:scale-98 transition cursor-pointer"
                >
                  Salvar Teste Físico
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Cadastro Rápido de Atleta Novo dentro do Novo Teste Físico */}
      {isCadastroRapidoOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                    Cadastrar Novo Atleta
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    Cadastro rápido para lançar o teste agora. Complete a ficha depois.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCadastroRapidoOpen(false)}
                disabled={salvandoRapido}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarCadastroRapido} className="p-5 space-y-4">
              {erroRapido && (
                <div className="p-3 text-xs font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl">
                  {erroRapido}
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Nome / Apelido *
                </label>
                <input
                  type="text"
                  value={rapidoNome}
                  onChange={(e) => setRapidoNome(e.target.value)}
                  placeholder="Ex: Pedrinho ou Pedro Henrique"
                  autoFocus
                  className="w-full h-11 px-3.5 py-2 text-sm font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Categoria *
                </label>
                <div className="flex flex-wrap gap-2">
                  {categoriasLimpas.map((cat) => {
                    const ativa = rapidoCategoria === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setRapidoCategoria(cat)}
                        style={
                          ativa
                            ? { backgroundColor: '#2563eb', color: '#ffffff' }
                            : undefined
                        }
                        className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                          ativa
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Posição (opcional)
                </label>
                <select
                  value={rapidoPosicao}
                  onChange={(e) => setRapidoPosicao(e.target.value as PosicaoAtleta | '')}
                  className="w-full h-11 px-3 py-2 text-sm font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">Deixar em branco</option>
                  {POSICOES_CAMPO_OPTIONS.map((pos) => (
                    <option key={pos.value} value={pos.value}>
                      {pos.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCadastroRapidoOpen(false)}
                  disabled={salvandoRapido}
                  className="py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoRapido || !rapidoNome.trim()}
                  style={{ backgroundColor: '#059669', color: '#ffffff' }}
                  className="py-2.5 px-4 rounded-xl text-xs font-extrabold hover:opacity-95 active:scale-98 transition shadow-xs disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{salvandoRapido ? 'Salvando...' : 'Salvar e Selecionar'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Criar Novo Teste Físico do Zero */}
      {isNovoModeloOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-4">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  Adicionar Novo Teste
                </h3>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  O teste salvo ficará disponível para todos os atletas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsNovoModeloOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarNovoModelo} className="p-5 space-y-5">
              {erroNovoModelo && (
                <div className="p-3 text-xs font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl">
                  {erroNovoModelo}
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Nome do Teste *
                </label>
                <input
                  type="text"
                  value={novoModeloNome}
                  onChange={(e) => {
                    setNovoModeloNome(e.target.value);
                    if (erroNovoModelo) setErroNovoModelo('');
                  }}
                  placeholder="Ex: Teste S, Impulsão Horizontal, Flexões..."
                  autoFocus
                  className="w-full h-11 px-3.5 py-2 text-sm font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                />
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Tipo de Medida *
                </label>

                <button
                  type="button"
                  onClick={() => setNovoModeloTipo('cronometro')}
                  className={`w-full p-3.5 rounded-xl border-2 text-left transition flex items-start gap-3 cursor-pointer ${
                    novoModeloTipo === 'cronometro'
                      ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`p-2 rounded-lg shrink-0 ${
                      novoModeloTipo === 'cronometro'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Timer className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      CRONÔMETRO
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Para testes de tempo (ex: velocidade, agilidade, Teste S)
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setNovoModeloTipo('distancia')}
                  className={`w-full p-3.5 rounded-xl border-2 text-left transition flex items-start gap-3 cursor-pointer ${
                    novoModeloTipo === 'distancia'
                      ? 'border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`p-2 rounded-lg shrink-0 ${
                      novoModeloTipo === 'distancia'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Ruler className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      DISTÂNCIA
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Caixinha para digitar distância (ex: salto em cm ou metros)
                    </div>
                  </div>
                </button>

                {novoModeloTipo === 'distancia' && (
                  <div className="pl-3 pt-1 flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      Unidade:
                    </span>
                    <button
                      type="button"
                      onClick={() => setNovoModeloUnidadeDist('cm')}
                      style={
                        novoModeloUnidadeDist === 'cm'
                          ? { backgroundColor: '#059669', color: '#ffffff' }
                          : undefined
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                        novoModeloUnidadeDist === 'cm'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      Centímetros (cm)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNovoModeloUnidadeDist('m')}
                      style={
                        novoModeloUnidadeDist === 'm'
                          ? { backgroundColor: '#059669', color: '#ffffff' }
                          : undefined
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                        novoModeloUnidadeDist === 'm'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      Metros (m)
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setNovoModeloTipo('numero')}
                  className={`w-full p-3.5 rounded-xl border-2 text-left transition flex items-start gap-3 cursor-pointer ${
                    novoModeloTipo === 'numero'
                      ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/40'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`p-2 rounded-lg shrink-0 ${
                      novoModeloTipo === 'numero'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Hash className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      NÚMERO / REPETIÇÃO
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Caixinha para digitar quantidade ou número de repetições
                    </div>
                  </div>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsNovoModeloOpen(false)}
                  className="py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                  className="py-2.5 px-4 rounded-xl text-xs font-black hover:opacity-95 active:scale-98 transition shadow-xs cursor-pointer"
                >
                  Salvar Novo Teste
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmação in-app para excluir modelo de teste personalizado */}
      {modeloParaExcluir && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div>
              <h4 className="text-base font-black text-slate-900 dark:text-white">
                Excluir teste "{modeloParaExcluir.nome}"?
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Ele sairá da lista de testes disponíveis, mas resultados já lançados nos atletas continuam preservados.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setModeloParaExcluir(null)}
                className="py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onExcluirModeloTeste(modeloParaExcluir.id);
                  setModeloParaExcluir(null);
                }}
                style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
                className="py-2.5 px-4 rounded-xl text-xs font-black hover:opacity-95 cursor-pointer"
              >
                Excluir Teste
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
