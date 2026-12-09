import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Camera, Check, Image as ImageIcon, Trash2 } from 'lucide-react';
import { Atleta, PernaDominante, PosicaoAtleta } from '../types';
import { CATEGORIAS_PADRAO } from '../services/storage';
import { firebaseService } from '../services/firebase';
import { AjustarFotoModal } from './AjustarFotoModal';
import { formatarRg } from '../utils/documentoUtils';

export { formatarRg };

export interface PosicaoOption {
  sigla: string;
  label: string;
  value: PosicaoAtleta;
}

export const POSICOES_CAMPO_OPTIONS: PosicaoOption[] = [
  { sigla: 'GOL', label: 'GOL - Goleiro', value: 'Goleiro' },
  { sigla: 'LD', label: 'LD - Lateral Direito', value: 'Lateral Direito' },
  { sigla: 'LE', label: 'LE - Lateral Esquerdo', value: 'Lateral Esquerdo' },
  { sigla: 'ZAG', label: 'ZAG - Zagueiro', value: 'Zagueiro' },
  { sigla: 'VOL', label: 'VOL - Volante', value: 'Volante' },
  { sigla: 'MEI', label: 'MEI - Meio-Campista', value: 'Meio-Campista' },
  { sigla: 'ATA', label: 'ATA - Atacante', value: 'Centroavante' },
  { sigla: 'PD', label: 'PD - Ponta Direita', value: 'Ponta Direita' },
  { sigla: 'PE', label: 'PE - Ponta Esquerda', value: 'Ponta Esquerda' },
];

export const PE_DOMINANTE_OPTIONS: { label: string; value: PernaDominante }[] = [
  { label: 'Direito', value: 'Destro' },
  { label: 'Esquerdo', value: 'Canhoto' },
  { label: 'Ambos', value: 'Ambidestro' },
];

export function formatarCpf(valor: string): string {
  const digits = valor.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function validarCpf(valor: string): boolean {
  const digits = valor.replace(/\D/g, '');
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(digits.charAt(i), 10) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(digits.charAt(9), 10)) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(digits.charAt(i), 10) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  return resto === parseInt(digits.charAt(10), 10);
}

export function validarArquivoFotoAtleta(file: File): string | null {
  const mime = (file.type || '').toLowerCase();
  const nome = (file.name || '').toLowerCase();
  const mimeAceito = mime === 'image/jpeg' || mime === 'image/jpg' || mime === 'image/png';
  const extAceita = nome.endsWith('.jpg') || nome.endsWith('.jpeg') || nome.endsWith('.png');

  if ((mime && !mimeAceito) || (!mime && !extAceita)) {
    return 'Formato inválido. Selecione apenas uma imagem JPG ou PNG.';
  }
  if (file.size === 0) {
    return 'O arquivo de imagem selecionado está vazio.';
  }
  return null;
}

export async function compactarFotoAtleta(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();

    img.onload = () => {
      try {
        const origW = img.naturalWidth || img.width || 800;
        const origH = img.naturalHeight || img.height || 800;
        const menorLado = Math.min(origW, origH);
        const destino = menorLado >= 800 ? 800 : Math.max(100, menorLado);
        const sx = Math.max(0, Math.round((origW - menorLado) / 2));
        const sy = Math.max(0, Math.round((origH - menorLado) / 2));

        const canvas = document.createElement('canvas');
        canvas.width = destino;
        canvas.height = destino;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Não foi possível processar a imagem.'));
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, destino, destino);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, menorLado, menorLado, 0, 0, destino, destino);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Arquivo de imagem inválido ou corrompido.'));
    };

    img.src = objectUrl;
  });
}

export function formatarTelefone(valor: string): string {
  const digits = valor.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function normalizarAlturaCm(valor: string): number | undefined {
  const limpo = valor.replace(',', '.').replace(/[^\d.]/g, '').trim();
  if (!limpo) return undefined;
  const num = Number(limpo);
  if (isNaN(num) || num <= 0) return undefined;
  // Se digitou em metros (ex: 1.74), converte para 174 cm
  if (num < 3) return Math.round(num * 100);
  return Math.round(num);
}

export function normalizarPesoKg(valor: string): number | undefined {
  const limpo = valor.replace(',', '.').replace(/[^\d.]/g, '').trim();
  if (!limpo) return undefined;
  const num = Number(limpo);
  if (isNaN(num) || num <= 0) return undefined;
  return Number(num.toFixed(1));
}

interface FormularioAtletaCadastroProps {
  categorias?: string[];
  dadosIniciais?: Partial<Atleta> | null;
  textoBotaoSalvar?: string;
  salvandoExterno?: boolean;
  onSalvar: (atleta: Atleta) => Promise<void> | void;
}

export const FormularioAtletaCadastro: React.FC<FormularioAtletaCadastroProps> = ({
  categorias,
  dadosIniciais,
  textoBotaoSalvar = 'Salvar e me cadastrar',
  salvandoExterno = false,
  onSalvar,
}) => {
  const opcoesCategoria = useMemo(() => {
    const base = categorias && categorias.length > 0 ? categorias : CATEGORIAS_PADRAO;
    const unicas = Array.from(new Set(base)).filter(
      (c) => c && c !== 'TODAS' && c !== 'GERAL'
    );
    return unicas;
  }, [categorias]);

  const [nomeCompleto, setNomeCompleto] = useState('');
  const [apelido, setApelido] = useState('');
  const [rg, setRg] = useState('');
  const [cpf, setCpf] = useState('');
  const [categoria, setCategoria] = useState('');
  const [posicao, setPosicao] = useState<PosicaoAtleta | ''>('');
  const [pernaDominante, setPernaDominante] = useState<PernaDominante>('Destro');
  const [altura, setAltura] = useState('');
  const [peso, setPeso] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [nomeResponsavel, setNomeResponsavel] = useState('');
  const [telefoneResponsavel, setTelefoneResponsavel] = useState('');
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState('');
  const [fotoBlob, setFotoBlob] = useState<Blob | null>(null);
  const [arquivoFotoAjustar, setArquivoFotoAjustar] = useState<File | null>(null);

  const [erro, setErro] = useState<string | null>(null);
  const [erroFotoUpload, setErroFotoUpload] = useState<string | null>(null);
  const [erroCpf, setErroCpf] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galeriaInputRef = useRef<HTMLInputElement | null>(null);
  const cpfInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!dadosIniciais) return;
    if (dadosIniciais.nome) setNomeCompleto(dadosIniciais.nome);
    if (dadosIniciais.apelido) setApelido(dadosIniciais.apelido);
    if (dadosIniciais.categoria) setCategoria(dadosIniciais.categoria);
    if (dadosIniciais.posicao) setPosicao(dadosIniciais.posicao);
    if (dadosIniciais.telefoneResponsavel) {
      setTelefoneResponsavel(formatarTelefone(dadosIniciais.telefoneResponsavel));
    }
    if (dadosIniciais.dataNascimento) setDataNascimento(dadosIniciais.dataNascimento);
  }, [dadosIniciais]);

  const limparFormulario = () => {
    setNomeCompleto('');
    setApelido('');
    setRg('');
    setCpf('');
    setCategoria('');
    setPosicao('');
    setPernaDominante('Destro');
    setAltura('');
    setPeso('');
    setDataNascimento('');
    setNomeResponsavel('');
    setTelefoneResponsavel('');
    setFotoPreviewUrl('');
    setFotoBlob(null);
    setArquivoFotoAjustar(null);
    setErro(null);
    setErroFotoUpload(null);
    setErroCpf(null);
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

    setErro(null);
    setErroFotoUpload(null);
    // NÃO salva direto: abre a tela de Ajustar Foto estilo WhatsApp
    setArquivoFotoAjustar(file);
  };

  const executarCadastro = async (ignorarFoto: boolean) => {
    setErro(null);
    setErroFotoUpload(null);
    setErroCpf(null);

    if (!nomeCompleto.trim()) {
      setErro('Informe o Nome Completo do Atleta.');
      return;
    }
    if (!validarCpf(cpf)) {
      setErro('CPF é obrigatório');
      setErroCpf('CPF é obrigatório');
      cpfInputRef.current?.focus();
      return;
    }
    if (!categoria) {
      setErro('Selecione a Categoria do atleta.');
      return;
    }
    if (!posicao) {
      setErro('Selecione a Posição em Campo.');
      return;
    }
    if (!nomeResponsavel.trim()) {
      setErro('Informe o Nome do Responsável Financeiro.');
      return;
    }

    const nomeTrim = nomeCompleto.trim();
    const rgTrim = rg.trim() ? formatarRg(rg) : '';
    const cpfTrim = cpf.trim();

    setSalvando(true);
    try {
      let fotoLinkStorage: string | undefined;
      if (!ignorarFoto && (fotoBlob || fotoPreviewUrl)) {
        setEnviandoFoto(true);
        try {
          fotoLinkStorage = await firebaseService.uploadFotoAtleta(
            fotoBlob || fotoPreviewUrl,
            nomeTrim
          );
        } catch (errFoto: any) {
          const motivo =
            errFoto?.message ||
            'Não foi possível processar a foto selecionada. Tente novamente.';
          setErroFotoUpload(motivo);
          return;
        } finally {
          setEnviandoFoto(false);
        }
      }

      const novoAtleta: Atleta = {
        id: '',
        nome: nomeTrim,
        nomeCompleto: nomeTrim,
        apelido: apelido.trim() || undefined,
        rg: rgTrim || undefined,
        cpf: cpfTrim,
        documento: rgTrim || cpfTrim,
        categoria,
        posicao,
        pernaDominante,
        altura: normalizarAlturaCm(altura),
        peso: normalizarPesoKg(peso),
        dataNascimento: dataNascimento || '',
        nomeResponsavel: nomeResponsavel.trim(),
        telefoneResponsavel: telefoneResponsavel.trim() || undefined,
        fotoUrl: fotoLinkStorage || undefined,
        status: 'Ativo',
        dataCadastro: new Date().toISOString().split('T')[0],
        ...(dadosIniciais?.docAtestadoOk !== undefined
          ? { docAtestadoOk: Boolean(dadosIniciais.docAtestadoOk) }
          : {}),
      };

      await onSalvar(novoAtleta);
      limparFormulario();
    } catch (err: any) {
      setErro(err?.message || 'Não foi possível concluir o cadastro. Tente novamente.');
    } finally {
      setEnviandoFoto(false);
      setSalvando(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executarCadastro(false);
  };

  const ocupado = salvando || salvandoExterno;

  return (
    <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5" noValidate>
      {erro && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200 text-xs sm:text-sm font-bold flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>{erro}</span>
        </div>
      )}

      {erroFotoUpload && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100 space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <p className="text-xs sm:text-sm font-black">
                Erro ao enviar a foto (os dados preenchidos foram mantidos)
              </p>
              <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 leading-relaxed">
                {erroFotoUpload}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={ocupado}
              onClick={() => void executarCadastro(true)}
              style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
              className="flex-1 min-h-[42px] px-4 py-2 rounded-xl text-xs font-black hover:opacity-95 transition cursor-pointer disabled:opacity-60"
            >
              Salvar atleta sem foto e adicionar depois
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => void executarCadastro(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-60"
            >
              Tentar enviar foto novamente
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* 1. Nome Completo do Atleta * */}
        <div className="sm:col-span-2">
          <label
            htmlFor="campo-nome-completo"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
          >
            Nome Completo do Atleta <span className="text-red-600">*</span>
          </label>
          <input
            id="campo-nome-completo"
            type="text"
            required
            placeholder="Ex: Gabriel Santos Ferreira"
            value={nomeCompleto}
            onChange={(e) => setNomeCompleto(e.target.value)}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {/* 2. Apelido */}
        <div className="sm:col-span-2">
          <label
            htmlFor="campo-apelido"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5 whitespace-nowrap"
          >
            Apelido
          </label>
          <input
            id="campo-apelido"
            type="text"
            placeholder="Ex: Biel"
            value={apelido}
            onChange={(e) => setApelido(e.target.value)}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {/* 3. Identidade / RG (Opcional) */}
        <div>
          <label
            htmlFor="campo-rg"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5 whitespace-nowrap"
          >
            Identidade / RG
          </label>
          <input
            id="campo-rg"
            type="text"
            inputMode="numeric"
            maxLength={12}
            placeholder="Ex: 12.345.678-9"
            value={rg}
            onChange={(e) => setRg(formatarRg(e.target.value))}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {/* 4. CPF * (Obrigatório) */}
        <div>
          <label
            htmlFor="campo-cpf"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5 whitespace-nowrap"
          >
            CPF <span className="text-red-600">*</span>
          </label>
          <input
            ref={cpfInputRef}
            id="campo-cpf"
            type="text"
            inputMode="numeric"
            required
            maxLength={14}
            placeholder="000.000.000-00"
            value={cpf}
            onChange={(e) => {
              const formatado = formatarCpf(e.target.value);
              setCpf(formatado);
              if (erroCpf) {
                setErroCpf(null);
              }
              if (erro === 'CPF é obrigatório') {
                setErro(null);
              }
            }}
            className={`w-full min-h-[46px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border rounded-xl text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 ${
              erroCpf
                ? 'border-red-500 focus:ring-red-500'
                : 'border-slate-300 dark:border-slate-700 focus:ring-blue-600'
            }`}
          />
          {erroCpf && (
            <p className="text-xs font-bold text-red-600 dark:text-red-400 mt-1">{erroCpf}</p>
          )}
        </div>

        {/* 5. Categoria * - botões para marcar */}
        <div className="sm:col-span-2">
          <span className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
            Categoria <span className="text-red-600">*</span>
          </span>
          <div className="grid grid-cols-3 gap-2">
            {opcoesCategoria.map((cat) => {
              const selecionada = categoria === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoria(cat)}
                  className={`min-h-[46px] px-3 py-2.5 rounded-xl text-xs sm:text-sm font-black border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    selecionada
                      ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  style={
                    selecionada
                      ? { backgroundColor: '#2563eb', borderColor: '#2563eb', color: '#ffffff' }
                      : {}
                  }
                >
                  {selecionada && <Check className="w-4 h-4 shrink-0" />}
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 6. Posição em Campo * - campo de seleção */}
        <div>
          <label
            htmlFor="campo-posicao"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
          >
            Posição em Campo <span className="text-red-600">*</span>
          </label>
          <select
            id="campo-posicao"
            required
            value={posicao}
            onChange={(e) => setPosicao(e.target.value as PosicaoAtleta | '')}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="">Selecione a posição...</option>
            {POSICOES_CAMPO_OPTIONS.map((op) => (
              <option key={op.value} value={op.value}>
                {op.label}
              </option>
            ))}
          </select>
        </div>

        {/* 7. Pé dominante (Direito, Esquerdo, Ambos) */}
        <div>
          <span className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            Pé dominante
          </span>
          <div className="grid grid-cols-3 gap-2">
            {PE_DOMINANTE_OPTIONS.map((op) => {
              const ativo = pernaDominante === op.value;
              return (
                <button
                  key={op.value}
                  type="button"
                  onClick={() => setPernaDominante(op.value)}
                  className={`min-h-[46px] px-2 py-2 rounded-xl text-xs font-black border transition-all cursor-pointer flex items-center justify-center ${
                    ativo
                      ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  style={
                    ativo
                      ? { backgroundColor: '#2563eb', borderColor: '#2563eb', color: '#ffffff' }
                      : {}
                  }
                >
                  {op.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 8. Altura */}
        <div>
          <label
            htmlFor="campo-altura"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
          >
            Altura (cm)
          </label>
          <input
            id="campo-altura"
            type="text"
            inputMode="decimal"
            placeholder="Ex: 174"
            value={altura}
            onChange={(e) => setAltura(e.target.value)}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {/* 9. Peso */}
        <div>
          <label
            htmlFor="campo-peso"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
          >
            Peso (kg)
          </label>
          <input
            id="campo-peso"
            type="text"
            inputMode="decimal"
            placeholder="Ex: 68"
            value={peso}
            onChange={(e) => setPeso(e.target.value)}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {/* 10. Data de nascimento */}
        <div className="sm:col-span-2">
          <label
            htmlFor="campo-data-nascimento"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
          >
            Data de nascimento
          </label>
          <input
            id="campo-data-nascimento"
            type="date"
            value={dataNascimento}
            onChange={(e) => setDataNascimento(e.target.value)}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {/* 11. Nome do Responsável Financeiro * */}
        <div>
          <label
            htmlFor="campo-nome-responsavel"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
          >
            Nome do Responsável Financeiro <span className="text-red-600">*</span>
          </label>
          <input
            id="campo-nome-responsavel"
            type="text"
            required
            placeholder="Ex: Maria Santos Ferreira"
            value={nomeResponsavel}
            onChange={(e) => setNomeResponsavel(e.target.value)}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {/* 12. Telefone do Responsável */}
        <div>
          <label
            htmlFor="campo-telefone-responsavel"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
          >
            Telefone do Responsável
          </label>
          <input
            id="campo-telefone-responsavel"
            type="tel"
            inputMode="tel"
            placeholder="(21) 99999-9999"
            value={telefoneResponsavel}
            onChange={(e) => setTelefoneResponsavel(formatarTelefone(e.target.value))}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {/* 13. Foto do Atleta (opcional) - por último, logo acima do botão de cadastrar */}
        <div className="sm:col-span-2">
          <span className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
            Foto do Atleta (opcional)
          </span>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
            Padrão automático: foto quadrada 800x800 em JPG leve (aceita JPG ou PNG).
          </p>

          {/* Inputs ocultos para Câmera e Galeria */}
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
                    Foto enquadrada pronta para salvar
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

      <div className="pt-2">
        <button
          type="submit"
          disabled={ocupado}
          className="w-full min-h-[50px] px-6 py-3.5 rounded-xl text-sm sm:text-base font-black text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed shadow-md transition cursor-pointer flex items-center justify-center gap-2"
          style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
        >
          {enviandoFoto
            ? 'Enviando foto...'
            : ocupado
            ? 'Salvando cadastro...'
            : textoBotaoSalvar}
        </button>
      </div>

      {/* Modal de Ajuste / Enquadramento Circular estilo WhatsApp */}
      <AjustarFotoModal
        arquivo={arquivoFotoAjustar}
        onCancelar={() => setArquivoFotoAjustar(null)}
        onConfirmar={(fotoEnquadrada, blob) => {
          setFotoPreviewUrl(fotoEnquadrada);
          setFotoBlob(blob || null);
          setErroFotoUpload(null);
          setArquivoFotoAjustar(null);
        }}
      />
    </form>
  );
};
