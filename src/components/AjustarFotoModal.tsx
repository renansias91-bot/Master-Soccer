import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Minus, Move, Plus, X, ZoomIn } from 'lucide-react';

interface AjustarFotoModalProps {
  arquivo: File | null;
  onCancelar: () => void;
  onConfirmar: (fotoDataUrl: string) => void;
  textoConfirmar?: string;
}

const ZOOM_MIN = 1;
const ZOOM_MAX = 2.5;
const CROP_STAGE_SIZE = 280; // Tamanho em px do círculo de recorte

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
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  // Carrega Object URL do arquivo selecionado
  useEffect(() => {
    if (!arquivo) {
      setImageSrc(null);
      setNatSize(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setErroCarga(null);
      setProcessando(false);
      return;
    }

    const url = URL.createObjectURL(arquivo);
    setImageSrc(url);
    setNatSize(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setErroCarga(null);
    setProcessando(false);
    pointersRef.current.clear();
    pinchStartRef.current = null;

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [arquivo]);

  if (!arquivo) return null;

  // Cálculo de escala base ("cover" para cobrir todo o círculo em zoom 1x)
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
    const novoZoom = Number(clamp(proximoZoomBruto, ZOOM_MIN, ZOOM_MAX).toFixed(3));
    if (novoZoom === zoom) return;
    const fator = novoZoom / zoom;
    const novoOffset = clampOffset(offset.x * fator, offset.y * fator, novoZoom);
    setZoom(novoZoom);
    setOffset(novoOffset);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!natSize) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values()) as Array<{ x: number; y: number }>;
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(1, dist), zoom };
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
      const novoZoom = clamp(
        pinchStartRef.current.zoom * (distAtual / pinchStartRef.current.dist),
        ZOOM_MIN,
        ZOOM_MAX
      );
      const fator = novoZoom / zoom;
      const novoOffset = clampOffset(offset.x * fator, offset.y * fator, novoZoom);
      setZoom(Number(novoZoom.toFixed(3)));
      setOffset(novoOffset);
    } else if (pointersRef.current.size === 1) {
      const dx = currPt.x - prevPt.x;
      const dy = currPt.y - prevPt.y;
      setOffset((prev) => clampOffset(prev.x + dx, prev.y + dy, zoom));
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!natSize) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    aplicarNovoZoom(zoom + delta);
  };

  const handleConfirmarRecorte = async () => {
    if (!imgRef.current || !natSize || processando) return;
    setProcessando(true);

    try {
      const img = imgRef.current;
      // Garante tamanho final estilo WhatsApp: no máximo 800x800 JPEG qualidade 70%
      const tamanhoFonte = Math.round(CROP_STAGE_SIZE / (baseScale * zoom));
      const outSize = clamp(tamanhoFonte, 360, 800);
      const fatorCanvas = outSize / CROP_STAGE_SIZE;

      const dxPreview = (CROP_STAGE_SIZE - dispW) / 2 + offset.x;
      const dyPreview = (CROP_STAGE_SIZE - dispH) / 2 + offset.y;

      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Falha ao criar contexto gráfico.');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outSize, outSize);
      ctx.drawImage(
        img,
        dxPreview * fatorCanvas,
        dyPreview * fatorCanvas,
        dispW * fatorCanvas,
        dispH * fatorCanvas
      );

      const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
      onConfirmar(dataUrl);
    } catch {
      setErroCarga('Não foi possível processar a foto. Tente outra imagem.');
    } finally {
      setProcessando(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-ajustar-foto"
    >
      <div className="w-full max-w-md bg-slate-900 text-white rounded-3xl border border-slate-700 shadow-2xl overflow-hidden flex flex-col">
        {/* Topo */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h3 id="titulo-ajustar-foto" className="text-base font-black text-white">
              Ajustar Foto
            </h3>
            <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
              <Move className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>Arraste para centralizar o rosto e ajuste o zoom</span>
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

        {/* Palco de Recorte Circular estilo WhatsApp */}
        <div className="p-5 flex flex-col items-center justify-center bg-slate-950 space-y-4">
          {erroCarga ? (
            <div className="w-full p-6 text-center text-sm font-bold text-rose-300 bg-rose-950/40 rounded-2xl border border-rose-800">
              {erroCarga}
            </div>
          ) : (
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              onWheel={handleWheel}
              style={{ width: CROP_STAGE_SIZE, height: CROP_STAGE_SIZE }}
              className="relative rounded-2xl overflow-hidden bg-slate-900 select-none touch-none cursor-grab active:cursor-grabbing"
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

              {/* Máscara escura ao redor do círculo estilo WhatsApp */}
              <div
                className="absolute inset-0 rounded-full border-2 border-white/90 pointer-events-none"
                style={{ boxShadow: '0 0 0 9999px rgba(2, 6, 23, 0.72)' }}
              />
            </div>
          )}

          {/* Controles de Zoom Livre (1x até 2.5x) com - , Slider e + */}
          {!erroCarga && (
            <div className="w-full max-w-[300px] space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 px-1">
                <span className="inline-flex items-center gap-1">
                  <ZoomIn className="w-3.5 h-3.5 text-blue-400" />
                  Zoom
                </span>
                <span className="font-mono text-white">{zoom.toFixed(1).replace('.', ',')}x</span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={!natSize || zoom <= ZOOM_MIN}
                  onClick={() => aplicarNovoZoom(zoom - 0.15)}
                  aria-label="Diminuir zoom"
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
                  aria-label="Aumentar zoom"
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
        <div className="px-5 py-4 border-t border-slate-800 bg-slate-900 grid grid-cols-2 gap-3">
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
