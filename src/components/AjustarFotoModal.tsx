import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Minus, Move, Plus, RotateCcw, X, ZoomIn } from 'lucide-react';
import {
  dataUrlParaBlob,
  MAX_FOTO_ATLETA_BYTES,
  PADRAO_FOTO_ATLETA_PX,
  QUALIDADE_FOTO_ATLETA_JPEG,
} from '../services/firebase';

interface AjustarFotoModalProps {
  arquivo: File | null;
  onCancelar: () => void;
  onConfirmar: (fotoDataUrl: string, fotoBlob?: Blob) => void;
  textoConfirmar?: string;
}

const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const CROP_STAGE_SIZE = 280; // Diâmetro em px do círculo de recorte

function clamp(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor));
}

export const AjustarFotoModal: React.FC<AjustarFotoModalProps> = ({
  arquivo,
  onCancelar,
  onConfirmar,
  textoConfirmar = 'Usar Foto',
}) => {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [natSize, setNatSize] = useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [processando, setProcessando] = useState(false);
  const [erroCarga, setErroCarga] = useState<string | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    zoom: number;
    offset: { x: number; y: number };
  } | null>(null);

  // Mantém estado sempre atualizado para gestos rápidos de pinça e arraste sem closure obsoleta
  const liveStateRef = useRef<{ zoom: number; offset: { x: number; y: number } }>({
    zoom: 1,
    offset: { x: 0, y: 0 },
  });
  liveStateRef.current = { zoom, offset };

  // Carrega Object URL do arquivo selecionado
  useEffect(() => {
    if (!arquivo) {
      setImageSrc(null);
      setNatSize(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      liveStateRef.current = { zoom: 1, offset: { x: 0, y: 0 } };
      setErroCarga(null);
      setProcessando(false);
      return;
    }

    const url = URL.createObjectURL(arquivo);
    setImageSrc(url);
    setNatSize(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    liveStateRef.current = { zoom: 1, offset: { x: 0, y: 0 } };
    setErroCarga(null);
    setProcessando(false);
    pointersRef.current.clear();
    pinchStartRef.current = null;

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [arquivo]);

  // Escala base ("cover" para cobrir todo o círculo em zoom 1x)
  const baseScale = natSize
    ? Math.max(CROP_STAGE_SIZE / natSize.width, CROP_STAGE_SIZE / natSize.height)
    : 1;
  const baseW = natSize ? natSize.width * baseScale : CROP_STAGE_SIZE;
  const baseH = natSize ? natSize.height * baseScale : CROP_STAGE_SIZE;

  const dispW = baseW * zoom;
  const dispH = baseH * zoom;

  const getMaxOffsets = (z: number) => ({
    maxX: Math.max(0, (baseW * z - CROP_STAGE_SIZE) / 2),
    maxY: Math.max(0, (baseH * z - CROP_STAGE_SIZE) / 2),
  });

  const clampOffset = (x: number, y: number, z: number) => {
    const { maxX, maxY } = getMaxOffsets(z);
    return {
      x: clamp(x, -maxX, maxX),
      y: clamp(y, -maxY, maxY),
    };
  };

  const aplicarNovoZoom = (proximoZoomBruto: number) => {
    const atual = liveStateRef.current;
    const novoZoom = Number(clamp(proximoZoomBruto, ZOOM_MIN, ZOOM_MAX).toFixed(3));
    if (novoZoom === atual.zoom) return;
    const fator = novoZoom / atual.zoom;
    const novoOffset = clampOffset(atual.offset.x * fator, atual.offset.y * fator, novoZoom);
    liveStateRef.current = { zoom: novoZoom, offset: novoOffset };
    setZoom(novoZoom);
    setOffset(novoOffset);
  };

  // Wheel no desktop com { passive: false } para evitar rolagem da página atrás do modal
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !arquivo) return;
    const onWheel = (e: WheelEvent) => {
      if (!natSize) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      aplicarNovoZoom(liveStateRef.current.zoom + delta);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  });

  if (!arquivo) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!natSize) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Alguns navegadores móveis ignoram capture em multi-toque
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values()) as Array<{ x: number; y: number }>;
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = {
        dist: Math.max(1, dist),
        zoom: liveStateRef.current.zoom,
        offset: { ...liveStateRef.current.offset },
      };
    } else {
      pinchStartRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!natSize || !pointersRef.current.has(e.pointerId)) return;

    const prevPt = pointersRef.current.get(e.pointerId)!;
    const currPt = { x: e.clientX, y: e.clientY };
    pointersRef.current.set(e.pointerId, currPt);

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values()) as Array<{ x: number; y: number }>;
      const distAtual = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const novoZoom = Number(
        clamp(
          pinchStartRef.current.zoom * (distAtual / pinchStartRef.current.dist),
          ZOOM_MIN,
          ZOOM_MAX
        ).toFixed(3)
      );
      const fator = novoZoom / pinchStartRef.current.zoom;
      const novoOffset = clampOffset(
        pinchStartRef.current.offset.x * fator,
        pinchStartRef.current.offset.y * fator,
        novoZoom
      );
      liveStateRef.current = { zoom: novoZoom, offset: novoOffset };
      setZoom(novoZoom);
      setOffset(novoOffset);
    } else if (pointersRef.current.size === 1) {
      const dx = currPt.x - prevPt.x;
      const dy = currPt.y - prevPt.y;
      const atual = liveStateRef.current;
      const novoOffset = clampOffset(atual.offset.x + dx, atual.offset.y + dy, atual.zoom);
      liveStateRef.current = { zoom: atual.zoom, offset: novoOffset };
      setOffset(novoOffset);
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
  };

  const menorLadoOriginal = natSize
    ? Math.min(natSize.width, natSize.height)
    : PADRAO_FOTO_ATLETA_PX;
  const tamanhoRecortePreview = natSize
    ? Math.round(CROP_STAGE_SIZE / (baseScale * zoom))
    : PADRAO_FOTO_ATLETA_PX;
  const outSizePreview =
    menorLadoOriginal >= PADRAO_FOTO_ATLETA_PX
      ? PADRAO_FOTO_ATLETA_PX
      : Math.max(100, Math.min(menorLadoOriginal, tamanhoRecortePreview));

  const handleConfirmarRecorte = async () => {
    if (!imgRef.current || !natSize || processando) return;
    setProcessando(true);

    try {
      const img = imgRef.current;
      const atual = liveStateRef.current;
      const curDispW = baseW * atual.zoom;
      const curDispH = baseH * atual.zoom;

      // Padrão quadrado 800x800; se a foto original for menor que 800px, mantém sem estourar
      const menorLadoOrig = Math.min(natSize.width, natSize.height);
      const tamanhoFonte = Math.round(CROP_STAGE_SIZE / (baseScale * atual.zoom));
      const outSize =
        menorLadoOrig >= PADRAO_FOTO_ATLETA_PX
          ? PADRAO_FOTO_ATLETA_PX
          : Math.max(100, Math.min(menorLadoOrig, tamanhoFonte));
      const fatorCanvas = outSize / CROP_STAGE_SIZE;

      const dxPreview = (CROP_STAGE_SIZE - curDispW) / 2 + atual.offset.x;
      const dyPreview = (CROP_STAGE_SIZE - curDispH) / 2 + atual.offset.y;

      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Falha ao criar contexto gráfico.');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outSize, outSize);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        img,
        dxPreview * fatorCanvas,
        dyPreview * fatorCanvas,
        curDispW * fatorCanvas,
        curDispH * fatorCanvas
      );

      let dataUrl = '';
      let blobFinal: Blob | undefined;
      const qualidades = [QUALIDADE_FOTO_ATLETA_JPEG, 0.58, 0.45, 0.35];

      for (const qualidade of qualidades) {
        dataUrl = canvas.toDataURL('image/jpeg', qualidade);
        const tentativaBlob = await new Promise<Blob | undefined>((resolve) => {
          canvas.toBlob((b) => resolve(b || undefined), 'image/jpeg', qualidade);
        });
        blobFinal = tentativaBlob || dataUrlParaBlob(dataUrl);
        if (dataUrl.length <= MAX_FOTO_ATLETA_BYTES) {
          break;
        }
      }

      if (!dataUrl || dataUrl.length > 900 * 1024 || !blobFinal) {
        setErroCarga('A foto ficou muito grande mesmo em JPG 800x800. Escolha outra imagem.');
        return;
      }

      onConfirmar(dataUrl, blobFinal);
    } catch {
      setErroCarga('Não foi possível processar a foto. Tente outra imagem JPG ou PNG.');
    } finally {
      setProcessando(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/85 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-ajustar-foto"
    >
      <div className="w-full max-w-md max-h-[94dvh] bg-slate-900 text-white rounded-3xl border border-slate-700 shadow-2xl overflow-y-auto flex flex-col">
        {/* Topo */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 shrink-0">
          <div>
            <h3 id="titulo-ajustar-foto" className="text-base font-black text-white">
              Ajustar Foto
            </h3>
            <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
              <Move className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>Centralize o rosto · Padrão {outSizePreview}×{outSizePreview} JPG</span>
            </p>
          </div>
          <button
            type="button"
            disabled={processando}
            onClick={onCancelar}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer disabled:opacity-40"
            aria-label="Cancelar ajuste de foto"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Palco de Recorte Circular estilo WhatsApp / Instagram */}
        <div className="p-4 sm:p-5 flex flex-col items-center justify-center bg-slate-950 space-y-4">
          {erroCarga ? (
            <div className="w-full p-6 text-center text-sm font-bold text-rose-300 bg-rose-950/40 rounded-2xl border border-rose-800">
              {erroCarga}
            </div>
          ) : (
            <div
              ref={stageRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              style={{ width: CROP_STAGE_SIZE, height: CROP_STAGE_SIZE }}
              className="relative rounded-2xl overflow-hidden bg-slate-900 select-none touch-none cursor-grab active:cursor-grabbing shrink-0"
            >
              {imageSrc && (
                <img
                  ref={imgRef}
                  src={imageSrc}
                  alt="Prévia para ajuste"
                  draggable={false}
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    setNatSize({
                      width: el.naturalWidth || el.width || 800,
                      height: el.naturalHeight || el.height || 800,
                    });
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                    liveStateRef.current = { zoom: 1, offset: { x: 0, y: 0 } };
                  }}
                  onError={() => {
                    setErroCarga('Arquivo de imagem inválido ou corrompido.');
                  }}
                  style={{
                    width: dispW,
                    height: dispH,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    left: '50%',
                    top: '50%',
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                  }}
                  className="absolute pointer-events-none select-none"
                />
              )}

              {/* Máscara escura ao redor do círculo de prévia estilo WhatsApp */}
              <div
                className="absolute inset-0 rounded-full border-2 border-white/95 pointer-events-none"
                style={{ boxShadow: '0 0 0 9999px rgba(2, 6, 23, 0.74)' }}
              />
            </div>
          )}

          {/* Controles de Zoom (1x até 3x) com -, Slider, + e Recentralizar */}
          {!erroCarga && (
            <div className="w-full max-w-[310px] space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 px-1">
                <span className="inline-flex items-center gap-1">
                  <ZoomIn className="w-3.5 h-3.5 text-blue-400" />
                  Zoom ({zoom.toFixed(1).replace('.', ',')}x)
                </span>
                {(zoom > 1 || offset.x !== 0 || offset.y !== 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setOffset({ x: 0, y: 0 });
                      liveStateRef.current = { zoom: 1, offset: { x: 0, y: 0 } };
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-400 hover:text-blue-300 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Centralizar</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={!natSize || zoom <= ZOOM_MIN}
                  onClick={() => aplicarNovoZoom(zoom - 0.15)}
                  aria-label="Afastar zoom"
                  title="Afastar (-)"
                  className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white flex items-center justify-center border border-slate-700 transition cursor-pointer shrink-0"
                >
                  <Minus className="w-4 h-4" />
                </button>

                <input
                  type="range"
                  min={ZOOM_MIN}
                  max={ZOOM_MAX}
                  step={0.01}
                  value={zoom}
                  disabled={!natSize}
                  onChange={(e) => aplicarNovoZoom(Number(e.target.value))}
                  aria-label="Controle de zoom livre"
                  className="flex-1 accent-blue-500 cursor-pointer h-2"
                />

                <button
                  type="button"
                  disabled={!natSize || zoom >= ZOOM_MAX}
                  onClick={() => aplicarNovoZoom(zoom + 0.15)}
                  aria-label="Aproximar zoom"
                  title="Aproximar (+)"
                  className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white flex items-center justify-center border border-slate-700 transition cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé com [Cancelar] e [Usar Foto] */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-900 grid grid-cols-2 gap-3 shrink-0">
          <button
            type="button"
            disabled={processando}
            onClick={onCancelar}
            className="min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={!natSize || Boolean(erroCarga) || processando}
            onClick={handleConfirmarRecorte}
            className="min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-black text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer flex items-center justify-center gap-2 shadow-sm"
            style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
          >
            <Check className="w-4 h-4" />
            <span>{processando ? 'Aplicando...' : textoConfirmar}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
