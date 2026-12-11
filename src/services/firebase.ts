import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  enableIndexedDbPersistence,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  getDocFromServer,
} from 'firebase/firestore';

import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { Atleta, AvaliacaoJogo, ItemCompeticaoTaxa, RegistroFinanceiroAtleta, LancamentoArbitragemJogo, JogoAgenda, TesteFisicoAtleta, ModeloTesteFisico, ResultadoTestePersonalizado, CandidatoPeneira, PosicaoPeneira } from '../types';
import { normalizarCompeticao, normalizarRegistroFinanceiro } from './storage';
import { isAdmPrincipalEmail } from './financeiroAuth';
import { formatarRg } from '../utils/documentoUtils';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Inicialização com suporte a cache offline IndexedDB (multi-aba)
let firestoreInstance;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  try {
    enableIndexedDbPersistence(firestoreInstance).catch((err) => {
      console.warn('Persistência IndexedDB aviso:', err?.message || err);
    });
  } catch {
    // Modo de fallback seguro
  }
}

export const db = firestoreInstance;

export const PADRAO_FOTO_ATLETA_PX = 800;
export const QUALIDADE_FOTO_ATLETA_JPEG = 0.7; // 70% JPEG
export const MAX_FOTO_ATLETA_BYTES = 750 * 1024; // Limite seguro para caber com folga no documento de 1 MB do Firestore
const TIPOS_IMAGEM_ATLETA = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export function dataUrlParaBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binStr = atob(base64 || '');
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function blobParaDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    reader.readAsDataURL(blob);
  });
}

export async function normalizarFotoAtleta800JpgBase64(
  arquivoOuDataUrl: Blob | string
): Promise<string> {
  const ehString = typeof arquivoOuDataUrl === 'string';
  const blobOrigem = ehString ? dataUrlParaBlob(arquivoOuDataUrl) : arquivoOuDataUrl;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return ehString ? arquivoOuDataUrl : await blobParaDataUrl(blobOrigem);
  }

  const objectUrl = URL.createObjectURL(blobOrigem);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Arquivo de imagem inválido ou corrompido.'));
      el.src = objectUrl;
    });

    const origW = img.naturalWidth || img.width || PADRAO_FOTO_ATLETA_PX;
    const origH = img.naturalHeight || img.height || PADRAO_FOTO_ATLETA_PX;
    const mimeOrigem = (blobOrigem.type || 'image/jpeg').toLowerCase();

    // Se já está no padrão quadrado <= 800x800 JPEG e dentro do limite seguro do Firestore, reaproveita sem recomprimir
    if (
      ehString &&
      arquivoOuDataUrl.startsWith('data:image/jpeg;base64,') &&
      origW === origH &&
      origW <= PADRAO_FOTO_ATLETA_PX &&
      arquivoOuDataUrl.length <= MAX_FOTO_ATLETA_BYTES
    ) {
      return arquivoOuDataUrl;
    }

    if (
      !ehString &&
      origW === origH &&
      origW <= PADRAO_FOTO_ATLETA_PX &&
      (mimeOrigem === 'image/jpeg' || mimeOrigem === 'image/jpg')
    ) {
      const dataUrlDireta = await blobParaDataUrl(blobOrigem);
      if (dataUrlDireta.length <= MAX_FOTO_ATLETA_BYTES) {
        return dataUrlDireta;
      }
    }

    const menorLado = Math.min(origW, origH);
    const destino =
      menorLado >= PADRAO_FOTO_ATLETA_PX ? PADRAO_FOTO_ATLETA_PX : Math.max(100, menorLado);
    const sx = Math.max(0, Math.round((origW - menorLado) / 2));
    const sy = Math.max(0, Math.round((origH - menorLado) / 2));

    const canvas = document.createElement('canvas');
    canvas.width = destino;
    canvas.height = destino;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return ehString ? arquivoOuDataUrl : await blobParaDataUrl(blobOrigem);
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, destino, destino);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, menorLado, menorLado, 0, 0, destino, destino);

    const qualidades = [QUALIDADE_FOTO_ATLETA_JPEG, 0.58, 0.45, 0.35];
    let dataUrlFinal = '';
    for (const q of qualidades) {
      dataUrlFinal = canvas.toDataURL('image/jpeg', q);
      if (dataUrlFinal.length <= MAX_FOTO_ATLETA_BYTES) {
        break;
      }
    }

    if (!dataUrlFinal || dataUrlFinal.length > 900 * 1024) {
      throw new Error('A foto ficou muito grande para salvar no banco de dados. Escolha outra imagem.');
    }

    return dataUrlFinal;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Remove recursivamente qualquer chave undefined ou null para garantir que o Firestore não rejeite
export function cleanFirestoreData<T extends Record<string, any>>(obj: T): Record<string, any> {
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined && value !== null) {
      if (Array.isArray(value)) {
        cleaned[key] = value
          .filter((item) => item !== undefined && item !== null)
          .map((item) =>
            typeof item === 'object' && !Array.isArray(item) && !(item instanceof Date)
              ? cleanFirestoreData(item)
              : item
          );
      } else if (typeof value === 'object' && !(value instanceof Date)) {
        cleaned[key] = cleanFirestoreData(value);
      } else {
        cleaned[key] = value;
      }
    }
  }
  return cleaned;
}

// Teste inicial de conexão ao servidor (não bloqueante)
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Master Soccer RJ: Modo offline ativo. Dados serão salvos localmente no IndexedDB.');
    }
    return false;
  }
}

export interface AvaliacaoFirestoreDoc {
  id: string;
  atletaId: string;
  nomeAtleta: string;
  categoria: string;
  data: string;
  dataJogo: string;
  nota: number;
  notaGeral: number;
  observacoes: string;
  observacoesPorPilar?: {
    tecnica?: string;
    tatica?: string;
    fisica?: string;
    mental?: string;
    disciplinar?: string;
  };
  nomeProfessor: string;
  avaliador: string;
  adversario: string;
  competicao: string;
  minutosJogados: number;
  minutos1Tempo?: number;
  minutos2Tempo?: number;
  resultado?: string;
  titular?: boolean;
  posicaoJogo?: string;
  gols?: number;
  assistencias?: number;
  cartoesAmarelos?: number;
  cartaoVermelho?: boolean;
  jogoAgendaId?: string;
  notas: {
    tecnica: number;
    tatica: number;
    fisica: number;
    mental: number;
    disciplinar: number;
  };
  pontosFortes?: string[];
  pontosMelhoria?: string[];
  pontosPositivosTexto?: string;
  pontosMelhorarTexto?: string;
  atualizadoEm: string;
}

export const firebaseService = {
  // Processa a foto do atleta no padrão quadrado 800x800 JPEG 70% em base64 para salvar direto no Firestore
  async uploadFotoAtleta(arquivoOuDataUrl: Blob | string, _nomeAtleta?: string): Promise<string> {
    if (typeof arquivoOuDataUrl === 'string') {
      const limpa = arquivoOuDataUrl.trim();
      if (!limpa.startsWith('data:image/')) {
        return limpa;
      }
      return await normalizarFotoAtleta800JpgBase64(limpa);
    }

    const mimeBruto = (arquivoOuDataUrl.type || 'image/jpeg').toLowerCase();
    if (!TIPOS_IMAGEM_ATLETA.has(mimeBruto)) {
      throw new Error('Formato não aceito. Envie apenas imagens JPG ou PNG.');
    }

    return await normalizarFotoAtleta800JpgBase64(arquivoOuDataUrl);
  },

  // Cadastrar novo atleta no Firestore com addDoc na coleção 'athletes'
  async cadastrarAtleta(atletaData: Omit<Atleta, 'id'> | Atleta): Promise<string> {
    const path = 'athletes';

    let fotoUrlFinal = (atletaData.fotoUrl || '').trim();
    if (fotoUrlFinal.startsWith('data:image/')) {
      fotoUrlFinal = await this.uploadFotoAtleta(fotoUrlFinal, atletaData.nome);
    }

    const rawData = {
      nome: (atletaData.nome || '').trim(),
      ...(atletaData.nomeCompleto && atletaData.nomeCompleto.trim()
        ? { nomeCompleto: atletaData.nomeCompleto.trim() }
        : {}),
      categoria: atletaData.categoria !== undefined && atletaData.categoria !== null ? atletaData.categoria : 'SUB-15',
      posicao: atletaData.posicao !== undefined && atletaData.posicao !== null ? atletaData.posicao : 'Meio-Campista',
      dataNascimento: atletaData.dataNascimento || '',
      pernaDominante: atletaData.pernaDominante || 'Destro',
      status: atletaData.status || 'Ativo',
      dataCadastro: atletaData.dataCadastro || new Date().toISOString().split('T')[0],
      ...(atletaData.apelido && atletaData.apelido.trim() ? { apelido: atletaData.apelido.trim() } : {}),
      ...(atletaData.rg && atletaData.rg.trim() ? { rg: formatarRg(atletaData.rg) } : {}),
      ...(atletaData.cpf && atletaData.cpf.trim() ? { cpf: atletaData.cpf.trim() } : {}),
      ...(atletaData.documento && atletaData.documento.trim()
        ? {
            documento:
              atletaData.rg && atletaData.rg.trim()
                ? formatarRg(atletaData.rg)
                : atletaData.documento.trim(),
          }
        : atletaData.rg && atletaData.rg.trim()
        ? { documento: formatarRg(atletaData.rg) }
        : atletaData.cpf && atletaData.cpf.trim()
        ? { documento: atletaData.cpf.trim() }
        : {}),
      ...(atletaData.altura && !isNaN(Number(atletaData.altura)) ? { altura: Number(atletaData.altura) } : {}),
      ...(atletaData.peso && !isNaN(Number(atletaData.peso)) ? { peso: Number(atletaData.peso) } : {}),
      ...(atletaData.nomeResponsavel && atletaData.nomeResponsavel.trim()
        ? { nomeResponsavel: atletaData.nomeResponsavel.trim() }
        : {}),
      ...(atletaData.telefoneResponsavel && atletaData.telefoneResponsavel.trim()
        ? { telefoneResponsavel: atletaData.telefoneResponsavel.trim() }
        : {}),
      ...(atletaData.numeroCamisa && !isNaN(Number(atletaData.numeroCamisa))
        ? { numeroCamisa: Number(atletaData.numeroCamisa) }
        : {}),
      ...(fotoUrlFinal ? { fotoUrl: fotoUrlFinal } : {}),
      docAtestadoOk: Boolean(atletaData.docAtestadoOk),
      docRgAutenticadaOk: Boolean(atletaData.docRgAutenticadaOk),
      criadoEm: new Date().toISOString(),
    };

    const payload = cleanFirestoreData(rawData);

    try {
      const docRef = await addDoc(collection(db, 'athletes'), payload);
      return docRef.id;
    } catch (error) {
      console.error('Erro no addDoc de athlete:', error);
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  // Atualizar atleta existente na coleção 'athletes'
  async atualizarAtleta(id: string, atletaData: Partial<Atleta>): Promise<void> {
    const path = `athletes/${id}`;
    const { id: _, ...rest } = atletaData;

    if (typeof rest.fotoUrl === 'string' && rest.fotoUrl.trim().startsWith('data:image/')) {
      rest.fotoUrl = await this.uploadFotoAtleta(rest.fotoUrl.trim(), rest.nome);
    }

    if (typeof rest.rg === 'string') {
      rest.rg = rest.rg.trim() ? formatarRg(rest.rg) : '';
    }

    const rawData = {
      ...rest,
      atualizadoEm: new Date().toISOString(),
    };
    const payload = cleanFirestoreData(rawData);

    try {
      await setDoc(doc(db, 'athletes', id), payload, { merge: true });
    } catch (error) {
      console.error('Erro no update de athlete:', error);
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // Salvar atleta: roteador entre cadastrar (addDoc) e atualizar (setDoc merge)
  async salvarAtleta(atleta: Atleta): Promise<string> {
    if (atleta.id && !atleta.id.startsWith('atl-')) {
      await this.atualizarAtleta(atleta.id, atleta);
      return atleta.id;
    } else {
      return await this.cadastrarAtleta(atleta);
    }
  },

  // Excluir atleta no Firestore (coleção 'athletes') e TODAS as avaliações dele vinculadas
  async excluirAtleta(id: string): Promise<void> {
    const path = `athletes/${id}`;
    try {
      // 1. Apaga o atleta da coleção 'athletes'
      await deleteDoc(doc(db, 'athletes', id));
    } catch (error) {
      console.error('Erro no deleteDoc de athlete:', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }

    // 2. Apaga todas as avaliações deste atleta no Firestore para não deixar avaliação órfã
    try {
      const q = query(collection(db, 'avaliacoes'), where('atletaId', '==', id));
      const snap = await getDocs(q);
      const promessasExclusao = snap.docs.map((docSnap) =>
        deleteDoc(doc(db, 'avaliacoes', docSnap.id))
      );
      await Promise.all(promessasExclusao);
    } catch (err) {
      console.warn('Aviso ao excluir avaliações vinculadas do atleta:', err);
    }

    // 3. Apaga registro financeiro do atleta no Firestore
    try {
      await deleteDoc(doc(db, 'financeiro_atletas', id));
    } catch (err) {
      console.warn('Aviso ao excluir financeiro do atleta:', err);
    }
  },


  // Salvar avaliação no Firestore
  async salvarAvaliacao(avaliacao: AvaliacaoJogo, nomeAtleta?: string): Promise<void> {
    const path = `avaliacoes/${avaliacao.id}`;
    const rawData: AvaliacaoFirestoreDoc = {
      id: avaliacao.id,
      atletaId: avaliacao.atletaId,
      nomeAtleta: nomeAtleta || '',
      categoria: avaliacao.categoria,
      data: avaliacao.dataJogo,
      dataJogo: avaliacao.dataJogo,
      nota: avaliacao.notaGeral,
      notaGeral: avaliacao.notaGeral,
      observacoes: avaliacao.observacoes || '',
      ...(avaliacao.observacoesPorPilar ? { observacoesPorPilar: avaliacao.observacoesPorPilar } : {}),
      nomeProfessor: avaliacao.avaliador || 'Comissão Técnica',
      avaliador: avaliacao.avaliador || 'Comissão Técnica',
      adversario: avaliacao.adversario || '',
      competicao: avaliacao.competicao || '',
      minutosJogados: avaliacao.minutosJogados || 0,
      minutos1Tempo: avaliacao.minutos1Tempo || 0,
      minutos2Tempo: avaliacao.minutos2Tempo || 0,
      resultado: avaliacao.resultado || '',
      titular: avaliacao.titular ?? true,
      posicaoJogo: avaliacao.posicaoJogo || '',
      gols: avaliacao.gols || 0,
      assistencias: avaliacao.assistencias || 0,
      cartoesAmarelos: avaliacao.cartoesAmarelos || 0,
      cartaoVermelho: Boolean(avaliacao.cartaoVermelho),
      jogoAgendaId: avaliacao.jogoAgendaId || '',
      notas: avaliacao.notas,
      pontosFortes: avaliacao.pontosFortes || [],
      pontosMelhoria: avaliacao.pontosMelhoria || [],
      pontosPositivosTexto: avaliacao.pontosPositivosTexto || '',
      pontosMelhorarTexto: avaliacao.pontosMelhorarTexto || '',
      atualizadoEm: new Date().toISOString(),
    };

    const payload = cleanFirestoreData(rawData);

    try {
      await setDoc(doc(db, 'avaliacoes', avaliacao.id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // Excluir avaliação no Firestore
  async excluirAvaliacao(id: string): Promise<void> {
    const path = `avaliacoes/${id}`;
    try {
      await deleteDoc(doc(db, 'avaliacoes', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Buscar todos os dados do Firestore
  async buscarDados(): Promise<{ atletas: Atleta[]; avaliacoes: AvaliacaoJogo[] }> {
    const atletas: Atleta[] = [];
    const avaliacoes: AvaliacaoJogo[] = [];

    try {
      let snapAtletas = await getDocs(collection(db, 'athletes'));
      if (snapAtletas.empty) {
        // Fallback para atletas se houver registros anteriores
        const snapLegado = await getDocs(collection(db, 'atletas'));
        if (!snapLegado.empty) {
          snapAtletas = snapLegado;
        }
      }

      snapAtletas.forEach((docSnap) => {
        const d = docSnap.data();
        atletas.push({
          id: docSnap.id,
          nome: d.nome || '',
          nomeCompleto: d.nomeCompleto || '',
          apelido: d.apelido || '',
          documento: d.documento || (d.rg ? formatarRg(d.rg) : '') || d.cpf || '',
          rg: d.rg ? formatarRg(d.rg) : '',
          cpf: d.cpf || '',
          categoria: d.categoria !== undefined && d.categoria !== null ? d.categoria : 'SUB-15',
          posicao: d.posicao !== undefined && d.posicao !== null ? d.posicao : 'Meio-Campista',
          numeroCamisa: d.numeroCamisa || undefined,
          dataNascimento: d.dataNascimento || '',
          pernaDominante: d.pernaDominante || 'Destro',
          altura: d.altura || undefined,
          peso: d.peso || undefined,
          nomeResponsavel: d.nomeResponsavel || '',
          telefoneResponsavel: d.telefoneResponsavel || '',
          status: d.status || 'Ativo',
          dataCadastro: d.dataCadastro || new Date().toISOString().split('T')[0],
          fotoUrl: d.fotoUrl || '',
          docAtestadoOk: Boolean(d.docAtestadoOk),
          docRgAutenticadaOk: Boolean(d.docRgAutenticadaOk),
        });
      });
    } catch (error) {
      console.warn('Aviso ao buscar atletas do Firestore (pode estar offline):', error);
    }

    try {
      const snapAvaliacoes = await getDocs(collection(db, 'avaliacoes'));
      snapAvaliacoes.forEach((docSnap) => {
        const d = docSnap.data();
        avaliacoes.push({
          id: d.id || docSnap.id,
          atletaId: d.atletaId || '',
          categoria: d.categoria || 'SUB-15',
          dataJogo: d.dataJogo || d.data || new Date().toISOString().split('T')[0],
          adversario: d.adversario || '',
          competicao: d.competicao || 'Campeonato',
          minutosJogados: d.minutosJogados || 0,
          minutos1Tempo: d.minutos1Tempo || 0,
          minutos2Tempo: d.minutos2Tempo || 0,
          resultado: d.resultado || '',
          titular: d.titular ?? true,
          posicaoJogo: d.posicaoJogo || undefined,
          gols: d.gols ?? 0,
          assistencias: d.assistencias ?? 0,
          cartoesAmarelos: d.cartoesAmarelos ?? 0,
          cartaoVermelho: Boolean(d.cartaoVermelho),
          jogoAgendaId: d.jogoAgendaId || undefined,
          notas: d.notas || { tecnica: 7, tatica: 7, fisica: 7, mental: 7, disciplinar: 7 },
          notaGeral: d.notaGeral ?? d.nota ?? 7,
          observacoes: d.observacoes || '',
          observacoesPorPilar: d.observacoesPorPilar || undefined,
          pontosFortes: d.pontosFortes || [],
          pontosMelhoria: d.pontosMelhoria || [],
          pontosPositivosTexto: d.pontosPositivosTexto || undefined,
          pontosMelhorarTexto: d.pontosMelhorarTexto || undefined,
          avaliador: d.avaliador || d.nomeProfessor || 'Comissão Técnica',
        });
      });
    } catch (error) {
      console.warn('Aviso ao buscar avaliações do Firestore (pode estar offline):', error);
    }

    return { atletas, avaliacoes };
  },

  // Observador em tempo real (onSnapshot na coleção 'athletes' e 'avaliacoes')
  observarDados(
    onAtletas: (atletas: Atleta[]) => void,
    onAvaliacoes: (avaliacoes: AvaliacaoJogo[]) => void
  ): () => void {
    const unsubAtletas = onSnapshot(
      collection(db, 'athletes'),
      (snapshot) => {
        const atls: Atleta[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          atls.push({
            id: docSnap.id,
            nome: d.nome || '',
            nomeCompleto: d.nomeCompleto || '',
            apelido: d.apelido || '',
            documento: d.documento || (d.rg ? formatarRg(d.rg) : '') || d.cpf || '',
            rg: d.rg ? formatarRg(d.rg) : '',
            cpf: d.cpf || '',
            categoria: d.categoria !== undefined && d.categoria !== null ? d.categoria : 'SUB-15',
            posicao: d.posicao !== undefined && d.posicao !== null ? d.posicao : 'Meio-Campista',
            numeroCamisa: d.numeroCamisa || undefined,
            dataNascimento: d.dataNascimento || '',
            pernaDominante: d.pernaDominante || 'Destro',
            altura: d.altura || undefined,
            peso: d.peso || undefined,
            nomeResponsavel: d.nomeResponsavel || '',
            telefoneResponsavel: d.telefoneResponsavel || '',
            status: d.status || 'Ativo',
            dataCadastro: d.dataCadastro || new Date().toISOString().split('T')[0],
            fotoUrl: d.fotoUrl || '',
            docAtestadoOk: Boolean(d.docAtestadoOk),
            docRgAutenticadaOk: Boolean(d.docRgAutenticadaOk),
          });
        });
        onAtletas(atls);
      },
      (error) => {
        console.error('Erro no onSnapshot athletes:', error);
        alert(`Erro de conexão no Firestore (athletes): ${error.message}`);
      }
    );

    const unsubAvaliacoes = onSnapshot(
      collection(db, 'avaliacoes'),
      (snapshot) => {
        const avs: AvaliacaoJogo[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          avs.push({
            id: d.id || docSnap.id,
            atletaId: d.atletaId || '',
            categoria: d.categoria || 'SUB-15',
            dataJogo: d.dataJogo || d.data || new Date().toISOString().split('T')[0],
            adversario: d.adversario || '',
            competicao: d.competicao || 'Campeonato',
            minutosJogados: d.minutosJogados || 0,
            minutos1Tempo: d.minutos1Tempo || 0,
            minutos2Tempo: d.minutos2Tempo || 0,
            resultado: d.resultado || '',
            titular: d.titular ?? true,
            posicaoJogo: d.posicaoJogo || undefined,
            gols: d.gols ?? 0,
            assistencias: d.assistencias ?? 0,
            cartoesAmarelos: d.cartoesAmarelos ?? 0,
            cartaoVermelho: Boolean(d.cartaoVermelho),
            jogoAgendaId: d.jogoAgendaId || undefined,
            notas: d.notas || { tecnica: 7, tatica: 7, fisica: 7, mental: 7, disciplinar: 7 },
            notaGeral: d.notaGeral ?? d.nota ?? 7,
            observacoes: d.observacoes || '',
            observacoesPorPilar: d.observacoesPorPilar || undefined,
            pontosFortes: d.pontosFortes || [],
            pontosMelhoria: d.pontosMelhoria || [],
            pontosPositivosTexto: d.pontosPositivosTexto || undefined,
            pontosMelhorarTexto: d.pontosMelhorarTexto || undefined,
            avaliador: d.avaliador || d.nomeProfessor || 'Comissão Técnica',
          });
        });
        onAvaliacoes(avs);
      },
      (error) => {
        console.warn('Snapshot avaliacoes offline ou pausado:', error.message);
      }
    );

    return () => {
      unsubAtletas();
      unsubAvaliacoes();
    };
  },

  // ==========================================
  // SINCRONIZAÇÃO FINANCEIRA NA NUVEM
  // ==========================================

  // Salvar ou atualizar competição / taxa no Firestore
  async salvarCompeticao(comp: ItemCompeticaoTaxa): Promise<void> {
    const normalizada = normalizarCompeticao(comp);
    const path = `financeiro_competicoes/${normalizada.id}`;
    const payload = cleanFirestoreData({
      id: normalizada.id,
      nome: normalizada.nome,
      valor: normalizada.valorInscricao,
      valorInscricao: normalizada.valorInscricao,
      valorJogo: normalizada.valorJogo,
      tipo: normalizada.tipo || 'competicao',
      categoria: normalizada.categoria || 'TODAS',
      descricao: normalizada.descricao || '',
      criadoEm: normalizada.criadoEm || new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
    });

    try {
      await setDoc(doc(db, 'financeiro_competicoes', normalizada.id), payload, { merge: true });
    } catch (error) {
      console.error('Erro ao salvar competicao no Firestore:', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // Excluir competição / taxa no Firestore
  async excluirCompeticao(id: string): Promise<void> {
    const path = `financeiro_competicoes/${id}`;
    try {
      await deleteDoc(doc(db, 'financeiro_competicoes', id));
    } catch (error) {
      console.error('Erro ao excluir competicao no Firestore:', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Salvar registro financeiro do atleta (mensalidades, inscrições e taxas de jogo)
  async salvarRegistroFinanceiroAtleta(registro: RegistroFinanceiroAtleta): Promise<void> {
    const path = `financeiro_atletas/${registro.atletaId}`;
    const payload = cleanFirestoreData({
      atletaId: registro.atletaId,
      ...(registro.valorMensalidadePadrao !== undefined
        ? { valorMensalidadePadrao: registro.valorMensalidadePadrao }
        : {}),
      ...(registro.valorMensalidadeEspecifico !== undefined
        ? { valorMensalidadeEspecifico: registro.valorMensalidadeEspecifico }
        : {}),
      mensalidadeIsenta: Boolean(registro.mensalidadeIsenta),
      mensalidadesPagas: registro.mensalidadesPagas || [],
      competicoesPagas: registro.competicoesPagas || {},
      inscricoes: registro.inscricoes || [],
      taxasJogo: registro.taxasJogo || [],
      atualizadoEm: new Date().toISOString(),
    });

    try {
      await setDoc(doc(db, 'financeiro_atletas', registro.atletaId), payload);
    } catch (error) {
      console.error('Erro ao salvar financeiro do atleta no Firestore:', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // Observador em tempo real para dados financeiros
  observarFinanceiro(
    onCompeticoes: (comps: ItemCompeticaoTaxa[]) => void,
    onRegistros: (registros: Record<string, RegistroFinanceiroAtleta>) => void
  ): () => void {
    let ultimasComps: ItemCompeticaoTaxa[] = [];

    const unsubCompeticoes = onSnapshot(
      collection(db, 'financeiro_competicoes'),
      (snapshot) => {
        const comps: ItemCompeticaoTaxa[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const precisaMigrar = d.valorInscricao === undefined || d.valorJogo === undefined;
          const normalizada = normalizarCompeticao({
            id: docSnap.id,
            nome: d.nome || '',
            valor: d.valor !== undefined ? Number(d.valor) : 0,
            valorInscricao: d.valorInscricao !== undefined ? Number(d.valorInscricao) : undefined,
            valorJogo: d.valorJogo !== undefined ? Number(d.valorJogo) : undefined,
            tipo: d.tipo || 'competicao',
            categoria: d.categoria || 'TODAS',
            descricao: d.descricao || '',
            criadoEm: d.criadoEm || '',
          });
          comps.push(normalizada);

          if (precisaMigrar) {
            setDoc(
              doc(db, 'financeiro_competicoes', docSnap.id),
              cleanFirestoreData({
                valorInscricao: normalizada.valorInscricao,
                valorJogo: normalizada.valorJogo,
                atualizadoEm: new Date().toISOString(),
              }),
              { merge: true }
            ).catch(() => {});
          }
        });
        ultimasComps = comps;
        if (comps.length > 0) {
          onCompeticoes(comps);
        }
      },
      (error) => {
        console.warn('Snapshot financeiro_competicoes offline ou pausado:', error.message);
      }
    );

    const unsubRegistros = onSnapshot(
      collection(db, 'financeiro_atletas'),
      (snapshot) => {
        const registros: Record<string, RegistroFinanceiroAtleta> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const bruto: RegistroFinanceiroAtleta = {
            atletaId: docSnap.id,
            valorMensalidadePadrao:
              d.valorMensalidadePadrao !== undefined &&
              d.valorMensalidadePadrao !== null &&
              !isNaN(Number(d.valorMensalidadePadrao))
                ? Number(d.valorMensalidadePadrao)
                : undefined,
            valorMensalidadeEspecifico:
              d.valorMensalidadeEspecifico !== undefined &&
              d.valorMensalidadeEspecifico !== null &&
              !isNaN(Number(d.valorMensalidadeEspecifico))
                ? Number(d.valorMensalidadeEspecifico)
                : undefined,
            mensalidadeIsenta: Boolean(d.mensalidadeIsenta),
            mensalidadesPagas: Array.isArray(d.mensalidadesPagas) ? d.mensalidadesPagas : [],
            competicoesPagas:
              d.competicoesPagas && typeof d.competicoesPagas === 'object' ? d.competicoesPagas : {},
            inscricoes: Array.isArray(d.inscricoes) ? d.inscricoes : undefined,
            taxasJogo: Array.isArray(d.taxasJogo) ? d.taxasJogo : undefined,
            atualizadoEm: d.atualizadoEm || '',
          };
          registros[docSnap.id] = normalizarRegistroFinanceiro(bruto, ultimasComps);
        });
        onRegistros(registros);
      },
      (error) => {
        console.warn('Snapshot financeiro_atletas offline ou pausado:', error.message);
      }
    );

    return () => {
      unsubCompeticoes();
      unsubRegistros();
    };
  },

  // ==========================================
  // LANÇAMENTOS DE ARBITRAGEM POR JOGO (FINANCEIRO)
  // ==========================================
  async salvarLancamentoArbitragem(lancamento: LancamentoArbitragemJogo): Promise<void> {
    const path = `financeiro_arbitragem/${lancamento.jogoId}`;
    const payload = cleanFirestoreData({
      id: lancamento.id,
      jogoId: lancamento.jogoId,
      competicaoNome: (lancamento.competicaoNome || '').trim(),
      fase: (lancamento.fase || '').trim(),
      categoria: lancamento.categoria || '',
      timeCasa: (lancamento.timeCasa || '').trim(),
      adversario: (lancamento.adversario || '').trim(),
      dataJogo: lancamento.dataJogo || '',
      hora: lancamento.hora || '',
      local: (lancamento.local || '').trim(),
      valor: Math.max(0, Number(lancamento.valor) || 0),
      pago: Boolean(lancamento.pago),
      criadoEm: lancamento.criadoEm || new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
      ...(lancamento.pagoEm ? { pagoEm: lancamento.pagoEm } : {}),
    });

    try {
      await setDoc(doc(db, 'financeiro_arbitragem', lancamento.jogoId), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async excluirLancamentoArbitragem(jogoId: string): Promise<void> {
    const path = `financeiro_arbitragem/${jogoId}`;
    try {
      await deleteDoc(doc(db, 'financeiro_arbitragem', jogoId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  observarLancamentosArbitragem(onLista: (lista: LancamentoArbitragemJogo[]) => void): () => void {
    const unsub = onSnapshot(
      collection(db, 'financeiro_arbitragem'),
      (snapshot) => {
        const lista: LancamentoArbitragemJogo[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          lista.push({
            id: d.id || `arb-${docSnap.id}`,
            jogoId: d.jogoId || docSnap.id,
            competicaoNome: d.competicaoNome || '',
            fase: d.fase || '',
            categoria: d.categoria || '',
            timeCasa: d.timeCasa || '',
            adversario: d.adversario || '',
            dataJogo: d.dataJogo || '',
            hora: d.hora || '',
            local: d.local || '',
            valor: Math.max(0, Number(d.valor) || 0),
            pago: Boolean(d.pago),
            criadoEm: d.criadoEm || '',
            atualizadoEm: d.atualizadoEm || '',
            pagoEm: d.pagoEm || undefined,
          });
        });
        onLista(lista);
      },
      (error) => {
        console.warn('Snapshot financeiro_arbitragem offline ou pausado:', error.message);
      }
    );
    return unsub;
  },

  // ==========================================
  // JOGOS DA AGENDA
  // ==========================================
  async salvarJogo(jogo: JogoAgenda): Promise<void> {
    const path = `jogos/${jogo.id}`;
    const payload = cleanFirestoreData({
      id: jogo.id,
      adversario: (jogo.adversario || '').trim(),
      timeCasa: (jogo.timeCasa || '').trim(),
      fase: (jogo.fase || '').trim(),
      dataJogo: jogo.dataJogo || '',
      hora: jogo.hora || '',
      categoria: jogo.categoria || 'SUB-15',
      local: jogo.local || '',
      tipo: jogo.tipo || 'Campeonato',
      ...(jogo.taxaArbitragem !== undefined && !isNaN(Number(jogo.taxaArbitragem))
        ? { taxaArbitragem: Math.max(0, Number(jogo.taxaArbitragem)) }
        : {}),
      uniforme: (jogo.uniforme || '').trim(),
      ...(jogo.uniformeConfig ? { uniformeConfig: jogo.uniformeConfig } : {}),
      placar: jogo.placar || '',
      realizado: Boolean(jogo.realizado),
      observacoesGerais: jogo.observacoesGerais || '',
      escalacao: jogo.escalacao || {},
      ...(jogo.formacao ? { formacao: jogo.formacao } : {}),
      criadoEm: jogo.criadoEm || new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
    });

    try {
      await setDoc(doc(db, 'jogos', jogo.id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async excluirJogo(id: string): Promise<void> {
    const path = `jogos/${id}`;
    try {
      await deleteDoc(doc(db, 'jogos', id));

      // Exclui avaliações filhas vinculadas a esse jogo no Firestore
      try {
        const snap = await getDocs(query(collection(db, 'avaliacoes'), where('jogoAgendaId', '==', id)));
        for (const docSnap of snap.docs) {
          await deleteDoc(doc(db, 'avaliacoes', docSnap.id)).catch(() => {});
        }
      } catch (errAv) {
        console.warn('Aviso ao apagar avaliações vinculadas ao jogo:', errAv);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  observarJogos(onJogos: (jogos: JogoAgenda[]) => void): () => void {
    const unsub = onSnapshot(
      collection(db, 'jogos'),
      (snapshot) => {
        const jogos: JogoAgenda[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          jogos.push({
            id: d.id || docSnap.id,
            adversario: d.adversario || '',
            timeCasa: d.timeCasa || '',
            fase: d.fase || '',
            dataJogo: d.dataJogo || '',
            hora: d.hora || '',
            categoria: d.categoria || 'SUB-15',
            local: d.local || '',
            tipo: d.tipo || 'Campeonato',
            taxaArbitragem:
              d.taxaArbitragem !== undefined &&
              d.taxaArbitragem !== null &&
              !isNaN(Number(d.taxaArbitragem))
                ? Number(d.taxaArbitragem)
                : undefined,
            uniforme: d.uniforme || '',
            uniformeConfig: d.uniformeConfig || undefined,
            placar: d.placar || '',
            realizado: Boolean(d.realizado),
            observacoesGerais: d.observacoesGerais || '',
            escalacao: d.escalacao || {},
            formacao: d.formacao || undefined,
            criadoEm: d.criadoEm || '',
          });
        });
        if (jogos.length > 0) {
          onJogos(jogos);
        }
      },
      (error) => {
        console.warn('Snapshot jogos offline ou pausado:', error.message);
      }
    );
    return unsub;
  },

  // ==========================================
  // TESTES FÍSICOS
  // ==========================================
  async salvarTesteFisico(teste: TesteFisicoAtleta): Promise<void> {
    const path = `testes_fisicos/${teste.id}`;
    const payload = cleanFirestoreData({
      id: teste.id,
      atletaId: teste.atletaId,
      data: teste.data,
      categoria: teste.categoria,
      ...(teste.velocidade30m !== undefined ? { velocidade30m: Number(teste.velocidade30m) } : {}),
      ...(teste.velocidadeTentativa1 !== undefined
        ? { velocidadeTentativa1: Number(teste.velocidadeTentativa1) }
        : {}),
      ...(teste.velocidadeTentativa2 !== undefined
        ? { velocidadeTentativa2: Number(teste.velocidadeTentativa2) }
        : {}),
      ...(teste.saltoVertical !== undefined ? { saltoVertical: Number(teste.saltoVertical) } : {}),
      ...(teste.resistenciaYoYo !== undefined ? { resistenciaYoYo: Number(teste.resistenciaYoYo) } : {}),
      ...(teste.agilidadeShuttle !== undefined ? { agilidadeShuttle: Number(teste.agilidadeShuttle) } : {}),
      ...(teste.flexibilidadeBanco !== undefined ? { flexibilidadeBanco: Number(teste.flexibilidadeBanco) } : {}),
      ...(teste.estatura !== undefined ? { estatura: Number(teste.estatura) } : {}),
      ...(teste.massaCorporal !== undefined ? { massaCorporal: Number(teste.massaCorporal) } : {}),
      ...(teste.resultadosPersonalizados &&
      Object.keys(teste.resultadosPersonalizados).length > 0
        ? { resultadosPersonalizados: teste.resultadosPersonalizados }
        : {}),
      observacoes: teste.observacoes || '',
      avaliador: teste.avaliador || 'Preparação Física',
      atualizadoEm: new Date().toISOString(),
    });

    try {
      await setDoc(doc(db, 'testes_fisicos', teste.id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async excluirTesteFisico(id: string): Promise<void> {
    const path = `testes_fisicos/${id}`;
    try {
      await deleteDoc(doc(db, 'testes_fisicos', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  observarTestesFisicos(onTestes: (testes: TesteFisicoAtleta[]) => void): () => void {
    const unsub = onSnapshot(
      collection(db, 'testes_fisicos'),
      (snapshot) => {
        const testes: TesteFisicoAtleta[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          testes.push({
            id: d.id || docSnap.id,
            atletaId: d.atletaId || '',
            data: d.data || '',
            categoria: d.categoria || 'SUB-15',
            velocidade30m: d.velocidade30m !== undefined ? Number(d.velocidade30m) : undefined,
            velocidadeTentativa1:
              d.velocidadeTentativa1 !== undefined ? Number(d.velocidadeTentativa1) : undefined,
            velocidadeTentativa2:
              d.velocidadeTentativa2 !== undefined ? Number(d.velocidadeTentativa2) : undefined,
            saltoVertical: d.saltoVertical !== undefined ? Number(d.saltoVertical) : undefined,
            resistenciaYoYo: d.resistenciaYoYo !== undefined ? Number(d.resistenciaYoYo) : undefined,
            agilidadeShuttle: d.agilidadeShuttle !== undefined ? Number(d.agilidadeShuttle) : undefined,
            flexibilidadeBanco: d.flexibilidadeBanco !== undefined ? Number(d.flexibilidadeBanco) : undefined,
            estatura: d.estatura !== undefined ? Number(d.estatura) : undefined,
            massaCorporal: d.massaCorporal !== undefined ? Number(d.massaCorporal) : undefined,
            resultadosPersonalizados:
              d.resultadosPersonalizados && typeof d.resultadosPersonalizados === 'object'
                ? (d.resultadosPersonalizados as Record<string, ResultadoTestePersonalizado>)
                : undefined,
            observacoes: d.observacoes || '',
            avaliador: d.avaliador || 'Preparação Física',
          });
        });
        if (testes.length > 0) {
          onTestes(testes);
        }
      },
      (error) => {
        console.warn('Snapshot testes_fisicos offline ou pausado:', error.message);
      }
    );
    return unsub;
  },

  // ==========================================
  // MODELOS DE TESTES FÍSICOS PERSONALIZADOS (configuracoes/testes_fisicos_modelos)
  // ==========================================
  async salvarModelosTestesFisicos(modelos: ModeloTesteFisico[]): Promise<void> {
    const path = 'configuracoes/testes_fisicos_modelos';
    const payload = cleanFirestoreData({
      lista: (modelos || []).map((m) => ({
        id: m.id,
        nome: (m.nome || '').trim(),
        tipoMedida: m.tipoMedida,
        unidade: m.unidade || '',
        criadoEm: m.criadoEm || new Date().toISOString(),
      })),
      atualizadoEm: new Date().toISOString(),
    });

    try {
      await setDoc(doc(db, 'configuracoes', 'testes_fisicos_modelos'), payload);
    } catch (error) {
      console.error('Erro ao salvar modelos de testes físicos no Firestore:', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async buscarModelosTestesFisicosServidor(): Promise<ModeloTesteFisico[] | null | undefined> {
    try {
      const snap = await getDocFromServer(doc(db, 'configuracoes', 'testes_fisicos_modelos'));
      if (!snap.exists()) return null;
      const d = snap.data();
      if (!Array.isArray(d?.lista)) return null;
      return d.lista.filter(
        (m: any): m is ModeloTesteFisico =>
          Boolean(m && typeof m.id === 'string' && typeof m.nome === 'string' && typeof m.tipoMedida === 'string')
      );
    } catch {
      return undefined;
    }
  },

  observarModelosTestesFisicos(onModelos: (modelos: ModeloTesteFisico[]) => void): () => void {
    const unsub = onSnapshot(
      doc(db, 'configuracoes', 'testes_fisicos_modelos'),
      (docSnap) => {
        if (!docSnap.exists()) return;
        const d = docSnap.data();
        if (!Array.isArray(d?.lista)) return;
        const lista = d.lista.filter(
          (m: any): m is ModeloTesteFisico =>
            Boolean(m && typeof m.id === 'string' && typeof m.nome === 'string' && typeof m.tipoMedida === 'string')
        );
        onModelos(lista);
      },
      (error) => {
        console.warn('Snapshot testes_fisicos_modelos offline ou pausado:', error.message);
      }
    );
    return unsub;
  },

  // ==========================================
  // CATEGORIAS DO CLUBE (configuracoes/categorias)
  // ==========================================
  async salvarCategorias(categorias: string[]): Promise<void> {
    const path = 'configuracoes/categorias';
    const listaLimpa = Array.from(
      new Set(
        (categorias || [])
          .map((c) => (c || '').trim().toUpperCase())
          .filter((c) => c && c !== 'TODAS' && c !== 'GERAL')
      )
    );

    const payload = cleanFirestoreData({
      lista: listaLimpa,
      atualizadoEm: new Date().toISOString(),
    });

    try {
      await setDoc(doc(db, 'configuracoes', 'categorias'), payload);
    } catch (error) {
      console.error('Erro ao salvar categorias no Firestore:', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async buscarCategoriasServidor(): Promise<string[] | null | undefined> {
    try {
      const snap = await getDocFromServer(doc(db, 'configuracoes', 'categorias'));
      if (!snap.exists()) return null;
      const d = snap.data();
      if (!Array.isArray(d?.lista)) return null;
      const lista = Array.from(
        new Set(
          d.lista
            .map((c: unknown) => (typeof c === 'string' ? c.trim().toUpperCase() : ''))
            .filter((c: string) => c && c !== 'TODAS' && c !== 'GERAL')
        )
      ) as string[];
      return lista.length > 0 ? lista : null;
    } catch {
      return undefined;
    }
  },

  async buscarCategorias(): Promise<string[] | null> {
    try {
      const snap = await getDoc(doc(db, 'configuracoes', 'categorias'));
      if (!snap.exists()) return null;
      const d = snap.data();
      if (!Array.isArray(d?.lista)) return null;
      const lista = Array.from(
        new Set(
          d.lista
            .map((c: unknown) => (typeof c === 'string' ? c.trim().toUpperCase() : ''))
            .filter((c: string) => c && c !== 'TODAS' && c !== 'GERAL')
        )
      ) as string[];
      return lista.length > 0 ? lista : null;
    } catch (error) {
      console.warn('Aviso ao buscar categorias do Firestore:', error);
      return null;
    }
  },

  observarCategorias(onCategorias: (categorias: string[]) => void): () => void {
    const unsub = onSnapshot(
      doc(db, 'configuracoes', 'categorias'),
      (docSnap) => {
        if (!docSnap.exists()) return;
        const d = docSnap.data();
        if (!Array.isArray(d?.lista)) return;
        const lista = Array.from(
          new Set(
            d.lista
              .map((c: unknown) => (typeof c === 'string' ? c.trim().toUpperCase() : ''))
              .filter((c: string) => c && c !== 'TODAS' && c !== 'GERAL')
          )
        ) as string[];
        if (lista.length > 0) {
          onCategorias(lista);
        }
      },
      (error) => {
        console.warn('Snapshot configuracoes/categorias offline ou pausado:', error.message);
      }
    );
    return unsub;
  },

  // ==========================================
  // TEMPORADA ATUAL DO CLUBE (configuracoes/temporada)
  // ==========================================
  async salvarTemporadaAtual(ano: number): Promise<void> {
    const path = 'configuracoes/temporada';
    const anoValido = !isNaN(ano) && ano >= 2020 && ano <= 2100 ? Math.round(ano) : 2026;
    const payload = cleanFirestoreData({
      temporadaAtual: anoValido,
      atualizadoEm: new Date().toISOString(),
    });

    try {
      await setDoc(doc(db, 'configuracoes', 'temporada'), payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async buscarTemporadaAtualServidor(): Promise<number | null | undefined> {
    try {
      const snap = await getDocFromServer(doc(db, 'configuracoes', 'temporada'));
      if (!snap.exists()) return null;
      const d = snap.data();
      const ano = Number(d?.temporadaAtual);
      return !isNaN(ano) && ano >= 2020 && ano <= 2100 ? Math.round(ano) : null;
    } catch {
      return undefined;
    }
  },

  observarTemporadaAtual(onTemporada: (ano: number) => void): () => void {
    const unsub = onSnapshot(
      doc(db, 'configuracoes', 'temporada'),
      (docSnap) => {
        if (!docSnap.exists()) return;
        const d = docSnap.data();
        const ano = Number(d?.temporadaAtual);
        if (!isNaN(ano) && ano >= 2020 && ano <= 2100) {
          onTemporada(Math.round(ano));
        }
      },
      (error) => {
        console.warn('Snapshot configuracoes/temporada offline ou pausado:', error.message);
      }
    );
    return unsub;
  },

  // ==========================================
  // AVALIAÇÃO / PENEIRA - TESTE
  // ==========================================
  async salvarPeneira(candidato: CandidatoPeneira): Promise<void> {
    const path = `peneiras/${candidato.id}`;
    const payload = cleanFirestoreData({
      id: candidato.id,
      nome: (candidato.nome || '').trim(),
      posicao: candidato.posicao || 'MEI',
      anoNascimento: (candidato.anoNascimento || '').trim(),
      categoria: candidato.categoria || 'SUB-15',
      dataTeste: candidato.dataTeste || '',
      telefoneResponsavel: (candidato.telefoneResponsavel || '').trim(),
      apresentouAtestado: Boolean(candidato.apresentouAtestado),
      observacao: (candidato.observacao || '').trim(),
      aprovado: Boolean(candidato.aprovado),
      criadoEm: candidato.criadoEm || new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
    });

    try {
      await setDoc(doc(db, 'peneiras', candidato.id), payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async excluirPeneira(id: string): Promise<void> {
    const path = `peneiras/${id}`;
    try {
      await deleteDoc(doc(db, 'peneiras', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  observarPeneiras(onPeneiras: (lista: CandidatoPeneira[]) => void): () => void {
    const unsub = onSnapshot(
      collection(db, 'peneiras'),
      (snapshot) => {
        const lista: CandidatoPeneira[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          lista.push({
            id: d.id || docSnap.id,
            nome: d.nome || '',
            posicao: (d.posicao || 'MEI') as PosicaoPeneira,
            anoNascimento: d.anoNascimento || '',
            categoria: d.categoria || 'SUB-15',
            dataTeste: d.dataTeste || '',
            telefoneResponsavel: d.telefoneResponsavel || '',
            apresentouAtestado: Boolean(d.apresentouAtestado),
            observacao: d.observacao || '',
            aprovado: Boolean(d.aprovado),
            criadoEm: d.criadoEm || '',
          });
        });
        lista.sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
        onPeneiras(lista);
      },
      (error) => {
        console.warn('Snapshot peneiras offline ou pausado:', error.message);
      }
    );
    return unsub;
  },

  // ==========================================
  // ACESSO EXCLUSIVO DO FINANCEIRO (configuracoes/financeiro_acesso)
  // ==========================================
  async salvarHashSenhaFinanceiro(hashSenha: string): Promise<void> {
    const path = 'configuracoes/financeiro_acesso';
    const payload = cleanFirestoreData({
      hashSenha,
      atualizadoEm: new Date().toISOString(),
    });
    try {
      await setDoc(doc(db, 'configuracoes', 'financeiro_acesso'), payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async buscarHashSenhaFinanceiro(): Promise<string | null> {
    try {
      const snap = await getDoc(doc(db, 'configuracoes', 'financeiro_acesso'));
      if (!snap.exists()) return null;
      const d = snap.data();
      return typeof d?.hashSenha === 'string' && d.hashSenha.trim() ? d.hashSenha.trim() : null;
    } catch (error) {
      console.warn('Aviso ao buscar acesso financeiro no Firestore:', error);
      return null;
    }
  },

  observarHashSenhaFinanceiro(onHash: (hash: string | null) => void): () => void {
    const unsub = onSnapshot(
      doc(db, 'configuracoes', 'financeiro_acesso'),
      (docSnap) => {
        if (!docSnap.exists()) return;
        const d = docSnap.data();
        if (typeof d?.hashSenha === 'string' && d.hashSenha.trim()) {
          onHash(d.hashSenha.trim());
        }
      },
      (error) => {
        console.warn('Snapshot configuracoes/financeiro_acesso offline ou pausado:', error.message);
      }
    );
    return unsub;
  },

  async autenticarAdmGoogle(): Promise<{ ok: boolean; email?: string; erro?: string }> {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const res = await signInWithPopup(auth, provider);
      const email = res.user?.email || '';
      if (!isAdmPrincipalEmail(email)) {
        return {
          ok: false,
          email,
          erro: 'Esta conta Google não pertence ao ADM principal do clube.',
        };
      }
      return { ok: true, email };
    } catch (error: any) {
      const msg = error?.code || error?.message || 'Não foi possível abrir o login Google.';
      return {
        ok: false,
        erro:
          msg === 'auth/popup-closed-by-user'
            ? 'Login cancelado.'
            : 'Não foi possível validar via pop-up Google. Use a confirmação por e-mail do ADM abaixo.',
      };
    }
  },
};
