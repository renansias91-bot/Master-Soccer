import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  User,
  AlertCircle,
  Check,
  Camera,
  Image as ImageIcon,
  Trash2,
  Link2,
  Copy,
  CheckCircle2,
} from 'lucide-react';
import { Atleta, CategoriaBase, PernaDominante, PosicaoAtleta, StatusAtleta } from '../types';
import { CATEGORIAS_PADRAO } from '../services/storage';
import { firebaseService } from '../services/firebase';
import { AjustarFotoModal } from './AjustarFotoModal';
import {
  POSICOES_CAMPO_OPTIONS,
  PE_DOMINANTE_OPTIONS,
  formatarCpf,
  formatarTelefone,
  normalizarAlturaCm,
  normalizarPesoKg,
  validarArquivoFotoAtleta,
} from './FormularioAtletaCadastro';
import { formatarRg, obterRgFormatadoAtleta } from '../utils/documentoUtils';

interface AtletaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (atleta: Atleta) => Promise<void> | void;
  atletaEditando?: Atleta | null;
  dadosIniciais?: Partial<Atleta> | null;
  peneiraId?: string | null;
  categoriasDisponiveis: string[];
  categoriaPadrao?: string;
}

const STATUS_LIST: StatusAtleta[] = ['Ativo', 'Departamento Médico', 'Transição', 'Suspenso'];

export const AtletaModal: React.FC<AtletaModalProps> = ({
  isOpen,
  onClose,
  onSave,
  atletaEditando,
  dadosIniciais,
  peneiraId,
  categoriasDisponiveis,
  categoriaPadrao = 'SUB-15',
}) => {
  const [nome, setNome] = useState('');
  const [apelido, setApelido] = useState('');
  const [rg, setRg] = useState('');
  const [cpf, setCpf] = useState('');
  const [categoria, setCategoria] = useState<CategoriaBase>(categoriaPadrao);
  const [posicao, setPosicao] = useState<PosicaoAtleta | ''>('Meio-Campista');
  const [pernaDominante, setPernaDominante] = useState<PernaDominante>('Destro');
  const [altura, setAltura] = useState<string>('');
  const [peso, setPeso] = useState<string>('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [nomeResponsavel, setNomeResponsavel] = useState('');
  const [telefoneResponsavel, setTelefoneResponsavel] = useState('');
  const [status, setStatus] = useState<StatusAtleta>('Ativo');

  const [fotoPreviewUrl, setFotoPreviewUrl] = useState('');
  const [fotoBlob, setFotoBlob] = useState<Blob | null>(null);
  const [arquivoFotoAjustar, setArquivoFotoAjustar] = useState<File | null>(null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  const [linkCopiado, setLinkCopiado] = useState(false);
  const [erro, setErro] = useState('');
  const [erroFotoUpload, setErroFotoUpload] = useState('');
  const [salvando, setSalvando] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galeriaInputRef = useRef<HTMLInputElement | null>(null);

  const opcoesCategoria = useMemo(() => {
    const base = categoriasDisponiveis && categoriasDisponiveis.length > 0 ? categoriasDisponiveis : CATEGORIAS_PADRAO;
    return Array.from(new Set(base)).filter(
      (c) => c && c !== 'TODAS' && c !== 'GERAL'
    );
  }, [categoriasDisponiveis]);

  const linkCadastroPublico = useMemo(() => {
    let baseUrl = 'https://master-soccer.vercel.app';
    if (typeof window !== 'undefined' && window.location?.origin) {
      const origin = window.location.origin;
      const ehPreviewInterno =
        origin.includes('run.app') ||
        origin.includes('localhost') ||
        origin.includes('127.0.0.1');
      if (!ehPreviewInterno) {
        baseUrl = origin;
      }
    }

    const params = new URLSearchParams();
    if (peneiraId) params.set('peneiraId', peneiraId);
    if (nome.trim()) params.set('nome', nome.trim());
    if (categoria.trim()) params.set('categoria', categoria.trim());
    if (posicao) params.set('posicao', posicao);
    if (telefoneResponsavel.trim()) params.set('telefone', telefoneResponsavel.trim());
    if (dadosIniciais?.docAtestadoOk) params.set('atestado', '1');

    const qs = params.toString();
    return qs ? `${baseUrl}/cadastro-atleta?${qs}` : `${baseUrl}/cadastro-atleta`;
  }, [peneiraId, nome, categoria, posicao, telefoneResponsavel, dadosIniciais]);

  const whatsappHref = useMemo(() => {
    const digitsTel = (telefoneResponsavel || '').replace(/\D/g, '');
    const foneWhats =
      digitsTel.length >= 10 && !digitsTel.startsWith('55') ? `55${digitsTel}` : digitsTel;
    const primeiroNome = (nome || 'atleta').trim().split(' ')[0];
    const msgWhats = `Olá! Parabéns pela aprovação na avaliação do Master Soccer${
      categoria ? ` (${categoria})` : ''
    }! Para concluir a entrada de ${primeiroNome} no plantel, preencha o cadastro completo pelo link:\n\n${linkCadastroPublico}`;
    return foneWhats.length >= 12
      ? `https://wa.me/${foneWhats}?text=${encodeURIComponent(msgWhats)}`
      : `https://wa.me/?text=${encodeURIComponent(msgWhats)}`;
  }, [telefoneResponsavel, nome, categoria, linkCadastroPublico]);

  useEffect(() => {
    if (atletaEditando) {
      setNome(atletaEditando.nome);
      setApelido(atletaEditando.apelido || '');
      setRg(obterRgFormatadoAtleta(atletaEditando));
      setCpf(atletaEditando.cpf || '');
      setCategoria(atletaEditando.categoria);
      setPosicao(atletaEditando.posicao);
      setPernaDominante(atletaEditando.pernaDominante);
      setAltura(atletaEditando.altura ? String(atletaEditando.altura) : '');
      setPeso(atletaEditando.peso ? String(atletaEditando.peso) : '');
      setDataNascimento(atletaEditando.dataNascimento || '');
      setNomeResponsavel(atletaEditando.nomeResponsavel || '');
      setTelefoneResponsavel(atletaEditando.telefoneResponsavel || '');
      setStatus(atletaEditando.status);
      setFotoPreviewUrl(atletaEditando.fotoUrl || '');
    } else if (dadosIniciais) {
      setNome(dadosIniciais.nome || '');
      setApelido(dadosIniciais.apelido || '');
      setRg(obterRgFormatadoAtleta(dadosIniciais));
      setCpf(dadosIniciais.cpf || '');
      setCategoria(
        dadosIniciais.categoria ||
          (categoriaPadrao && categoriaPadrao !== 'TODAS' ? categoriaPadrao : '')
      );
      setPosicao(dadosIniciais.posicao || '');
      setPernaDominante(dadosIniciais.pernaDominante || 'Destro');
      setAltura(dadosIniciais.altura ? String(dadosIniciais.altura) : '');
      setPeso(dadosIniciais.peso ? String(dadosIniciais.peso) : '');
      setDataNascimento(dadosIniciais.dataNascimento || '');
      setNomeResponsavel(dadosIniciais.nomeResponsavel || '');
      setTelefoneResponsavel(dadosIniciais.telefoneResponsavel || '');
      setStatus('Ativo');
      setFotoPreviewUrl(dadosIniciais.fotoUrl || '');
    } else {
      setNome('');
      setApelido('');
      setRg('');
      setCpf('');
      setCategoria(categoriaPadrao && categoriaPadrao !== 'TODAS' ? categoriaPadrao : '');
      setPosicao('');
      setPernaDominante('Destro');
      setAltura('');
      setPeso('');
      setDataNascimento('');
      setNomeResponsavel('');
      setTelefoneResponsavel('');
      setStatus('Ativo');
      setFotoPreviewUrl('');
    }
    setFotoBlob(null);
    setArquivoFotoAjustar(null);
    setEnviandoFoto(false);
    setLinkCopiado(false);
    setErro('');
    setErroFotoUpload('');
    setSalvando(false);
  }, [atletaEditando, dadosIniciais, isOpen, categoriaPadrao]);

  const handleCopiarLinkCadastro = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(linkCadastroPublico);
      } else {
        throw new Error('Clipboard indisponível');
      }
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = linkCadastroPublico;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand('copy');
      } catch {
        // Fallback silencioso
      }
      document.body.removeChild(textArea);
    }
    setLinkCopiado(true);
    setTimeout(() => setLinkCopiado(false), 4000);
  };

  const handleSelecionarFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const erroArquivo = validarArquivoFotoAtleta(file);
    if (erroArquivo) {
      setErro(erroArquivo);
      return;
    }

    setErro('');
    setErroFotoUpload('');
    setArquivoFotoAjustar(file);
  };

  if (!isOpen) return null;

  const executarSalvamento = async (ignorarFotoNova: boolean) => {
    setErro('');
    setErroFotoUpload('');

    if (!nome.trim()) {
      setErro('Informe o Nome Completo do Atleta.');
      return;
    }
    if (!categoria) {
      setErro('Selecione a Categoria.');
      return;
    }
    if (!posicao) {
      setErro('Selecione a Posição em Campo.');
      return;
    }
    if (!atletaEditando && !nomeResponsavel.trim()) {
      setErro('Informe o Nome do Responsável Financeiro.');
      return;
    }

    const nomeTrim = nome.trim();
    const rgTrim = rg.trim() ? formatarRg(rg) : '';
    const cpfTrim = cpf.trim();

    const atletaSalvo: Atleta = {
      id: atletaEditando ? atletaEditando.id : '',
      nome: nomeTrim,
      nomeCompleto: nomeTrim,
      categoria,
      posicao,
      dataNascimento,
      pernaDominante,
      status,
      dataCadastro: atletaEditando ? atletaEditando.dataCadastro : new Date().toISOString().split('T')[0],
    };

    if (apelido.trim()) atletaSalvo.apelido = apelido.trim();
    if (rgTrim) {
      atletaSalvo.rg = rgTrim;
    } else if (atletaEditando) {
      atletaSalvo.rg = '';
    }
    if (cpfTrim) atletaSalvo.cpf = cpfTrim;
    if (rgTrim || cpfTrim) atletaSalvo.documento = rgTrim || cpfTrim;

    const altNorm = normalizarAlturaCm(altura);
    if (altNorm) atletaSalvo.altura = altNorm;
    const pesoNorm = normalizarPesoKg(peso);
    if (pesoNorm) atletaSalvo.peso = pesoNorm;

    if (nomeResponsavel.trim()) atletaSalvo.nomeResponsavel = nomeResponsavel.trim();
    if (telefoneResponsavel.trim()) atletaSalvo.telefoneResponsavel = telefoneResponsavel.trim();
    if (atletaEditando?.numeroCamisa && !isNaN(Number(atletaEditando.numeroCamisa))) {
      atletaSalvo.numeroCamisa = Number(atletaEditando.numeroCamisa);
    }
    if (atletaEditando?.docAtestadoOk !== undefined) {
      atletaSalvo.docAtestadoOk = atletaEditando.docAtestadoOk;
    } else if (dadosIniciais?.docAtestadoOk !== undefined) {
      atletaSalvo.docAtestadoOk = dadosIniciais.docAtestadoOk;
    }
    if (atletaEditando?.docRgAutenticadaOk !== undefined) {
      atletaSalvo.docRgAutenticadaOk = atletaEditando.docRgAutenticadaOk;
    }

    setSalvando(true);

    try {
      const temNovaFoto = Boolean(
        fotoBlob || (fotoPreviewUrl && fotoPreviewUrl.startsWith('data:image/'))
      );

      if (!ignorarFotoNova && temNovaFoto) {
        setEnviandoFoto(true);
        try {
          const fotoUrlStorage = await firebaseService.uploadFotoAtleta(
            fotoBlob || fotoPreviewUrl,
            nomeTrim
          );
          atletaSalvo.fotoUrl = fotoUrlStorage;
        } catch (errFoto: any) {
          const motivo =
            errFoto?.message ||
            'Não foi possível processar a foto selecionada. Tente novamente.';
          setErroFotoUpload(motivo);
          return;
        } finally {
          setEnviandoFoto(false);
        }
      } else if (ignorarFotoNova) {
        if (atletaEditando?.fotoUrl && !atletaEditando.fotoUrl.startsWith('data:image/')) {
          atletaSalvo.fotoUrl = atletaEditando.fotoUrl;
        }
      } else if (fotoPreviewUrl) {
        atletaSalvo.fotoUrl = fotoPreviewUrl;
      } else if (atletaEditando) {
        atletaSalvo.fotoUrl = '';
      }

      await onSave(atletaSalvo);
      onClose();
    } catch (error: any) {
      console.error('Erro ao cadastrar atleta:', error);
      setErro(error?.message || 'Erro ao cadastrar atleta no Firestore.');
    } finally {
      setEnviandoFoto(false);
      setSalvando(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executarSalvamento(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {atletaEditando ? 'Editar Atleta' : 'Novo Cadastro de Atleta'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {peneiraId
                  ? 'Aprovado na Peneira · Master Soccer'
                  : 'Ficha de identificação · Master Soccer'}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto" noValidate>
          {erro && (
            <div className="flex items-center gap-2 p-3 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{erro}</span>
            </div>
          )}

          {erroFotoUpload && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100 space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-black">
                    Erro ao enviar a foto (dados do atleta mantidos)
                  </p>
                  <p className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 leading-relaxed">
                    {erroFotoUpload}
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => void executarSalvamento(true)}
                  style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                  className="flex-1 min-h-[38px] px-3 py-2 rounded-lg text-xs font-black hover:opacity-95 transition cursor-pointer disabled:opacity-60"
                >
                  Salvar atleta sem foto e adicionar depois
                </button>
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => void executarSalvamento(false)}
                  className="min-h-[38px] px-3 py-2 rounded-lg text-xs font-bold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-60"
                >
                  Tentar enviar novamente
                </button>
              </div>
            </div>
          )}

          {/* ENVIAR LINK DE CADASTRO VIA WHATSAPP (igual Gestão de Atletas > Link de Cadastro) */}
          {!atletaEditando && (
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Link2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                    Enviar Link de Cadastro
                  </h4>
                  <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-snug">
                    Envie para o atleta ou responsável preencher os dados sozinho. Ao enviar, ele já cai aprovado no plantel.
                  </p>
                </div>
              </div>

              <div className="w-full px-3 py-2 text-[11px] font-mono font-bold bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl text-slate-700 dark:text-slate-200 break-all select-all">
                {linkCadastroPublico}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    void handleCopiarLinkCadastro();
                  }}
                  style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-black hover:opacity-95 active:scale-98 shadow-xs transition flex items-center justify-center gap-2 cursor-pointer no-underline"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-4 h-4 fill-current shrink-0"
                    aria-hidden="true"
                  >
                    <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.46 0 .1 5.36.1 11.96c0 2.11.55 4.17 1.6 5.98L0 24l6.23-1.63a11.92 11.92 0 0 0 5.83 1.49h.01c6.6 0 11.96-5.36 11.96-11.96 0-3.19-1.24-6.19-3.51-8.42ZM12.07 21.84h-.01a9.89 9.89 0 0 1-5.04-1.38l-.36-.21-3.7.97.99-3.61-.24-.37a9.9 9.9 0 0 1-1.52-5.28c0-5.47 4.45-9.92 9.93-9.92 2.65 0 5.14 1.03 7.01 2.9a9.85 9.85 0 0 1 2.91 7.02c0 5.47-4.45 9.92-9.97 9.92Zm5.44-7.43c-.3-.15-1.76-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.76-1.66-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
                  </svg>
                  <span>Enviar Link (WhatsApp)</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopiarLinkCadastro}
                  style={{
                    backgroundColor: linkCopiado ? '#059669' : '#2563eb',
                    color: '#ffffff',
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-black hover:opacity-95 active:scale-98 shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {linkCopiado ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Link copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" />
                      <span>Copiar Link</span>
                    </>
                  )}
                </button>
              </div>

              {linkCopiado && (
                <div className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Link copiado! Agora é só enviar no WhatsApp para o atleta ou responsável.</span>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. Nome Completo do Atleta * */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nome Completo do Atleta *
              </label>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Gabriel Santos Ferreira"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            {/* 2. Apelido (Campinho / Estratégia) */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Apelido (Campinho / Estratégia)
              </label>
              <input
                type="text"
                value={apelido}
                onChange={(e) => setApelido(e.target.value)}
                placeholder="Ex: Biel"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 3. Identidade / RG */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Identidade / RG
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={12}
                value={rg}
                onChange={(e) => setRg(formatarRg(e.target.value))}
                placeholder="Ex: 12.345.678-9"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 4. CPF */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                CPF
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={cpf}
                onChange={(e) => setCpf(formatarCpf(e.target.value))}
                placeholder="000.000.000-00"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 5. Categoria * */}
            <div className="md:col-span-2">
              <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Categoria *
              </span>
              <div className="grid grid-cols-3 gap-2">
                {opcoesCategoria.map((cat) => {
                  const sel = categoria === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoria(cat)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-black border transition cursor-pointer flex items-center justify-center gap-1 ${
                        sel
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                      style={
                        sel
                          ? { backgroundColor: '#2563eb', borderColor: '#2563eb', color: '#ffffff' }
                          : {}
                      }
                    >
                      {sel && <Check className="w-3.5 h-3.5" />}
                      <span>{cat}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6. Posição em Campo * */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Posição em Campo *
              </label>
              <select
                value={posicao}
                onChange={(e) => setPosicao(e.target.value as PosicaoAtleta | '')}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Selecione a posição...</option>
                {POSICOES_CAMPO_OPTIONS.map((pos) => (
                  <option key={pos.value} value={pos.value}>
                    {pos.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 7. Pé dominante */}
            <div>
              <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Pé dominante
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {PE_DOMINANTE_OPTIONS.map((p) => {
                  const ativo = pernaDominante === p.value;
                  return (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setPernaDominante(p.value)}
                      className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                        ativo
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                      style={
                        ativo
                          ? { backgroundColor: '#2563eb', borderColor: '#2563eb', color: '#ffffff' }
                          : {}
                      }
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 8. Altura */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Altura (cm)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 174"
                value={altura}
                onChange={(e) => setAltura(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 9. Peso */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Peso (kg)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 68"
                value={peso}
                onChange={(e) => setPeso(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 10. Data de nascimento */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Data de nascimento
              </label>
              <input
                type="date"
                value={dataNascimento}
                onChange={(e) => setDataNascimento(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 11. Nome do Responsável Financeiro * */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nome do Responsável Financeiro *
              </label>
              <input
                type="text"
                value={nomeResponsavel}
                onChange={(e) => setNomeResponsavel(e.target.value)}
                placeholder="Ex: Maria Santos Ferreira"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 12. Telefone do Responsável */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Telefone do Responsável
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={telefoneResponsavel}
                onChange={(e) => setTelefoneResponsavel(formatarTelefone(e.target.value))}
                placeholder="(21) 99999-9999"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Status (apenas em edição) */}
            {atletaEditando && (
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Status no Plantel
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as StatusAtleta)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {STATUS_LIST.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {/* Foto do Atleta (opcional) - igual ao cadastro da Gestão de Atletas */}
            <div className="md:col-span-2">
              <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Foto do Atleta (opcional)
              </span>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                Padrão automático: foto quadrada 800x800 em JPG leve (aceita JPG ou PNG).
              </p>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/png"
                capture="environment"
                onChange={handleSelecionarFoto}
                className="hidden"
              />
              <input
                ref={galeriaInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleSelecionarFoto}
                className="hidden"
              />

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                {fotoPreviewUrl && (
                  <div className="flex items-center gap-4">
                    <img
                      src={fotoPreviewUrl}
                      alt="Prévia da foto do atleta"
                      className="w-20 h-20 rounded-full object-cover border-2 border-blue-500 shadow-sm shrink-0 bg-white"
                    />
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        {fotoBlob || fotoPreviewUrl.startsWith('data:image/')
                          ? 'Foto enquadrada pronta para salvar'
                          : 'Foto atual do atleta'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setFotoPreviewUrl('');
                          setFotoBlob(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remover foto</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Camera className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>{fotoPreviewUrl ? 'Tirar Outra Foto' : 'Tirar Foto'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => galeriaInputRef.current?.click()}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer flex items-center justify-center gap-2"
                  >
                    <ImageIcon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>{fotoPreviewUrl ? 'Trocar da Galeria' : 'Escolher da Galeria'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="px-5 py-2.5 text-xs font-black text-white bg-blue-600 hover:bg-blue-700 active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-sm transition-all cursor-pointer"
              style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
            >
              {enviandoFoto
                ? 'Enviando foto...'
                : salvando
                ? 'Salvando no Firestore...'
                : atletaEditando
                ? 'Salvar Alterações'
                : 'Cadastrar Atleta'}
            </button>
          </div>
        </form>
      </div>

      {/* Modal de Ajuste / Enquadramento Circular estilo WhatsApp */}
      <AjustarFotoModal
        arquivo={arquivoFotoAjustar}
        onCancelar={() => setArquivoFotoAjustar(null)}
        onConfirmar={(fotoEnquadrada, blob) => {
          setFotoPreviewUrl(fotoEnquadrada);
          setFotoBlob(blob || null);
          setErroFotoUpload('');
          setArquivoFotoAjustar(null);
        }}
      />
    </div>
  );
};
