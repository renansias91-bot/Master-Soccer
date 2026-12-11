import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, MapPin, Shield, CheckCircle2, Trophy, DollarSign, Shirt } from 'lucide-react';
import { JogoAgenda, ItemCompeticaoTaxa } from '../types';
import { formatarDataExibicao, obterDiaSemanaPtBr, calcularHoraChegada } from '../utils/dateUtils';
import { normalizarNomeCompeticao } from '../services/storage';
import { SeletorHorarioModal } from './SeletorHorarioModal';

interface JogoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (jogo: JogoAgenda) => void;
  jogoEditando?: JogoAgenda | null;
  categoriasDisponiveis: string[];
  categoriaPadrao?: string;
  competicoesFinanceiro?: ItemCompeticaoTaxa[];
  competicoesSistema?: string[];
}

const aplicarMascaraData = (valor: string): string => {
  const digitos = valor.replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
};

export const JogoModal: React.FC<JogoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  jogoEditando,
  categoriasDisponiveis,
  competicoesFinanceiro = [],
  competicoesSistema,
}) => {
  const [timeCasa, setTimeCasa] = useState('');
  const [adversario, setAdversario] = useState('');
  const [fase, setFase] = useState('');
  const [dataJogo, setDataJogo] = useState('');
  const [hora, setHora] = useState('');
  const [categoria, setCategoria] = useState('');
  const [local, setLocal] = useState('');
  const [tipo, setTipo] = useState('');
  const [taxaArbitragem, setTaxaArbitragem] = useState('');
  const [uniforme, setUniforme] = useState('');
  const [erro, setErro] = useState('');
  const [seletorHoraAberto, setSeletorHoraAberto] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (jogoEditando) {
      setTimeCasa(jogoEditando.timeCasa || '');
      setAdversario(jogoEditando.adversario || '');
      setFase(jogoEditando.fase || '');
      setDataJogo(formatarDataExibicao(jogoEditando.dataJogo) || '');
      setHora(jogoEditando.hora || '');
      setCategoria(jogoEditando.categoria || '');
      setLocal(jogoEditando.local || '');
      setTipo(jogoEditando.tipo || '');
      setTaxaArbitragem(
        jogoEditando.taxaArbitragem !== undefined && jogoEditando.taxaArbitragem !== null
          ? String(jogoEditando.taxaArbitragem)
          : ''
      );
      setUniforme(jogoEditando.uniforme || '');
    } else {
      // Todos os campos abrem completamente EM BRANCO ao cadastrar novo jogo
      setTimeCasa('');
      setAdversario('');
      setFase('');
      setDataJogo('');
      setHora('');
      setCategoria('');
      setLocal('');
      setTipo('');
      setTaxaArbitragem('');
      setUniforme('');
    }
    setErro('');
    setSeletorHoraAberto(false);
  }, [isOpen, jogoEditando]);

  if (!isOpen) return null;

  const opcoesCategoria = Array.from(
    new Set([
      ...(categoriasDisponiveis.length > 0 ? categoriasDisponiveis : ['SUB-15', 'SUB-16', 'SUB-17']),
      ...(jogoEditando?.categoria ? [jogoEditando.categoria] : []),
    ])
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adversario.trim()) {
      setErro('Por favor, informe o nome do adversário.');
      return;
    }
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(dataJogo.trim())) {
      setErro('Por favor, informe a data completa no formato DD/MM/AAAA.');
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora.trim())) {
      setErro('Por favor, informe a hora completa no formato HH:MM (ex: 15:30).');
      return;
    }
    if (!categoria.trim()) {
      setErro('Por favor, selecione a categoria.');
      return;
    }
    if (!tipo.trim()) {
      setErro('Por favor, informe a competição.');
      return;
    }

    const adversarioFormatado = adversario.trim().toLowerCase().startsWith('vs')
      ? adversario.trim()
      : `vs ${adversario.trim()}`;

    const taxaTrim = taxaArbitragem.trim();
    const taxaParsed = taxaTrim !== '' ? parseFloat(taxaTrim.replace(',', '.')) : NaN;
    const taxaValor =
      !isNaN(taxaParsed) && taxaParsed >= 0 ? Number(taxaParsed.toFixed(2)) : undefined;

    const novoJogo: JogoAgenda = {
      id: jogoEditando ? jogoEditando.id : `jogo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      adversario: adversarioFormatado,
      timeCasa: timeCasa.trim(),
      fase: fase.trim(),
      dataJogo: dataJogo.trim(),
      hora: hora.trim(),
      categoria: categoria.trim(),
      local: local.trim(),
      tipo: tipo.trim(),
      ...(taxaValor !== undefined ? { taxaArbitragem: taxaValor } : {}),
      uniforme: uniforme.trim(),
      ...(jogoEditando?.uniformeConfig &&
      uniforme.trim() === (jogoEditando?.uniforme || '').trim()
        ? { uniformeConfig: jogoEditando.uniformeConfig }
        : {}),
      placar: jogoEditando?.placar,
      realizado: Boolean(jogoEditando?.realizado),
      observacoesGerais: jogoEditando?.observacoesGerais,
      criadoEm: jogoEditando?.criadoEm || new Date().toISOString(),
      escalacao: jogoEditando?.escalacao || {},
      formacao: jogoEditando?.formacao,
    };

    onSave(novoJogo);
    onClose();
  };

  const diaSemanaPreview = obterDiaSemanaPtBr(dataJogo);
  const horaChegadaPreview = calcularHoraChegada(hora);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 my-auto">
        {/* Topo do Modal */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400">
              <Calendar className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {jogoEditando ? 'Editar Jogo da Agenda' : 'Cadastrar Novo Jogo'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Preencha os dados da partida na agenda do clube
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} noValidate className="p-5 sm:p-6 space-y-4">
          {erro && (
            <div className="p-3 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl">
              {erro}
            </div>
          )}

          {/* Time da Casa e Adversário */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Time da Casa
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={timeCasa}
                  onChange={(e) => setTimeCasa(e.target.value)}
                  placeholder="Ex: Master Soccer"
                  className="w-full h-10 pl-3.5 pr-10 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
                <button
                  type="button"
                  onClick={() => setTimeCasa('')}
                  title="Limpar time da casa"
                  aria-label="Limpar time da casa"
                  className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md transition cursor-pointer ${
                    timeCasa
                      ? 'text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                      : 'text-slate-300 dark:text-slate-600 cursor-default'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div data-tour="jogo-input-adversario">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Adversário *
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={adversario}
                  onChange={(e) => setAdversario(e.target.value)}
                  placeholder="Ex: Tigres ou Brescia"
                  className="w-full h-10 pl-3.5 pr-10 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
                <button
                  type="button"
                  onClick={() => setAdversario('')}
                  title="Limpar adversário"
                  aria-label="Limpar adversário"
                  className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md transition cursor-pointer ${
                    adversario
                      ? 'text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                      : 'text-slate-300 dark:text-slate-600 cursor-default'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Data e Hora */}
          <div data-tour="jogo-data-hora" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                Data do Jogo *
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={dataJogo}
                  onChange={(e) => setDataJogo(aplicarMascaraData(e.target.value))}
                  placeholder="DD/MM/AAAA"
                  className="w-full h-10 pl-3.5 pr-10 py-2 text-sm font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setDataJogo('')}
                  title="Limpar data"
                  aria-label="Limpar data"
                  className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md transition cursor-pointer ${
                    dataJogo
                      ? 'text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                      : 'text-slate-300 dark:text-slate-600 cursor-default'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {diaSemanaPreview && (
                <p className="text-[11px] font-bold text-blue-600 dark:text-blue-400 mt-1">
                  Dia: {diaSemanaPreview}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                Hora *
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <button
                  type="button"
                  onClick={() => setSeletorHoraAberto(true)}
                  className="w-full h-10 pl-9 pr-10 py-2 text-left text-sm font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer flex items-center"
                >
                  <span className={hora ? 'text-slate-900 dark:text-white' : 'text-slate-400'}>
                    {hora || 'HH:MM'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHora('');
                  }}
                  title="Limpar hora"
                  aria-label="Limpar hora"
                  className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md transition cursor-pointer ${
                    hora
                      ? 'text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                      : 'text-slate-300 dark:text-slate-600 cursor-default'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {horaChegadaPreview && (
                <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  Chegada (-1h): {horaChegadaPreview}
                </p>
              )}
            </div>
          </div>

          {/* Categoria (botões simples, sem dropdown) */}
          <div data-tour="jogo-categoria">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-blue-600" />
                <span>Categoria *</span>
              </label>
              <button
                type="button"
                onClick={() => setCategoria('')}
                title="Limpar categoria"
                aria-label="Limpar categoria"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                  categoria
                    ? 'text-slate-600 hover:text-rose-600 bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:text-slate-300'
                    : 'text-slate-300 dark:text-slate-600 cursor-default'
                }`}
              >
                <X className="w-3 h-3" />
                <span>Limpar</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {opcoesCategoria.map((cat) => {
                const selecionada = categoria === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoria(selecionada ? '' : cat)}
                    className={`h-10 px-2.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      selecionada
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Competição (campo de texto livre + botões clicáveis das competições do Financeiro) */}
          <div data-tour="jogo-competicao" className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
              <span className="text-sm leading-none">📝</span>
              <span>Competição *</span>
            </label>
            <input
              type="text"
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              placeholder="Ex: Copa do Mundo, Copa Rio de Janeiro, Campeonato, Amistoso..."
              className="w-full h-10 px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            />

            {(() => {
              const mapaComps = new Map<string, string>();
              const adicionarNome = (nome?: string) => {
                const limpo = (nome || '').trim();
                if (!limpo) return;
                const chave = normalizarNomeCompeticao(limpo);
                if (!mapaComps.has(chave)) {
                  mapaComps.set(chave, limpo);
                }
              };

              if (competicoesSistema && competicoesSistema.length > 0) {
                competicoesSistema.forEach((nome) => adicionarNome(nome));
              }
              competicoesFinanceiro.forEach((c) => {
                if (c.id === 'taxa-jogo-padrao') return;
                adicionarNome(c.nome);
              });

              const compsUnicas = Array.from(mapaComps.values());
              if (compsUnicas.length === 0) return null;

              return (
                <div className="pt-1">
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                    Competições do sistema:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {compsUnicas.map((nomeComp) => {
                      const selecionada =
                        normalizarNomeCompeticao(tipo) === normalizarNomeCompeticao(nomeComp);
                      return (
                        <button
                          key={nomeComp}
                          type="button"
                          onClick={() => setTipo(nomeComp)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                            selecionada
                              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-blue-50 hover:border-blue-400 dark:hover:bg-slate-700'
                          }`}
                        >
                          {nomeComp}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Fase */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              Fase
            </label>
            <div className="relative">
              <input
                type="text"
                value={fase}
                onChange={(e) => setFase(e.target.value)}
                placeholder="Ex: Fase de Grupos, Quartas de Final, Semifinal, Final..."
                className="w-full h-10 pl-3.5 pr-10 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
              />
              <button
                type="button"
                onClick={() => setFase('')}
                title="Limpar fase"
                aria-label="Limpar fase"
                className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md transition cursor-pointer ${
                  fase
                    ? 'text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                    : 'text-slate-300 dark:text-slate-600 cursor-default'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Local / Campo */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              Local / Campo
            </label>
            <div className="relative">
              <input
                type="text"
                value={local}
                onChange={(e) => setLocal(e.target.value)}
                placeholder="Ex: Estádio Municipal, Campo 1"
                className="w-full h-10 pl-3.5 pr-10 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setLocal('')}
                title="Limpar local"
                aria-label="Limpar local"
                className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md transition cursor-pointer ${
                  local
                    ? 'text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                    : 'text-slate-300 dark:text-slate-600 cursor-default'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Taxa de Arbitragem e Uniforme */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                Taxa de Arbitragem (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={taxaArbitragem}
                onChange={(e) => setTaxaArbitragem(e.target.value)}
                placeholder="Ex: 150.00"
                className="w-full h-10 px-3.5 py-2 text-sm font-mono font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                <Shirt className="w-3.5 h-3.5 text-blue-600" />
                Uniforme
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={uniforme}
                  onChange={(e) => setUniforme(e.target.value)}
                  placeholder="Ex: Azul, Branco..."
                  className="w-full h-10 pl-3.5 pr-10 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setUniforme('')}
                  title="Limpar uniforme"
                  aria-label="Limpar uniforme"
                  className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md transition cursor-pointer ${
                    uniforme
                      ? 'text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                      : 'text-slate-300 dark:text-slate-600 cursor-default'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Botões */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              data-tour="jogo-btn-salvar"
              className="px-5 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-lg shadow-xs transition-all flex items-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-amber-300" />
              <span>{jogoEditando ? 'Salvar Alterações' : 'Salvar Jogo'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Pop-up Selecionar Horário (estilo Relógio / Alarme do Android) */}
      <SeletorHorarioModal
        isOpen={seletorHoraAberto}
        valorInicial={hora}
        onClose={() => setSeletorHoraAberto(false)}
        onConfirm={(horaFormatada) => {
          setHora(horaFormatada);
          setSeletorHoraAberto(false);
        }}
      />
    </div>
  );
};

