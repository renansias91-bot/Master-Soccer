import React from 'react';
import { UniformeJogoConfig } from '../types';

export const CamisaPaduanoSvg: React.FC<{
  cor: 'azul' | 'branca';
  className?: string;
}> = ({ cor, className = 'w-24 h-24' }) => {
  const isAzul = cor === 'azul';

  return (
    <svg
      viewBox="0 0 120 124"
      className={className}
      role="img"
      aria-label={isAzul ? 'Camisa Azul Paduano EC (Frente)' : 'Camisa Branca Paduano EC (Frente)'}
    >
      <defs>
        <linearGradient
          id={isAzul ? 'paduanoAzulGrad' : 'paduanoBrancaGrad'}
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          {isAzul ? (
            <>
              <stop offset="0%" stopColor="#1959c8" />
              <stop offset="100%" stopColor="#0f3b8c" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#eef2f7" />
            </>
          )}
        </linearGradient>
      </defs>

      {/* Corpo principal (somente frente) */}
      <path
        d="M36 14 L46 10 Q60 18 74 10 L84 14 L112 32 L102 54 L90 48 L92 114 Q60 118 28 114 L30 48 L18 54 L8 32 Z"
        fill={`url(#${isAzul ? 'paduanoAzulGrad' : 'paduanoBrancaGrad'})`}
        stroke={isAzul ? '#0c2f70' : '#cbd5e1'}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {isAzul ? (
        <>
          {/* Painéis sutis nos ombros */}
          <path
            d="M36 14 L46 10 L44 26 L24 36 L14 28 Z"
            fill="#13459e"
            opacity="0.7"
          />
          <path
            d="M84 14 L74 10 L76 26 L96 36 L106 28 Z"
            fill="#13459e"
            opacity="0.7"
          />

          {/* Faixa branca dupla característica no peito */}
          <rect x="29.3" y="54" width="61.4" height="5.5" fill="#ffffff" />
          <rect x="29.2" y="61.8" width="61.6" height="2.6" fill="#ffffff" />

          {/* Punhos brancos das mangas */}
          <path d="M10 35 L20 53 L16 55 L7 36 Z" fill="#ffffff" />
          <path d="M110 35 L100 53 L104 55 L113 36 Z" fill="#ffffff" />

          {/* Gola V branca */}
          <path
            d="M44 10 L60 27 L76 10 L72 9 L60 21 L48 9 Z"
            fill="#ffffff"
          />
          <path d="M49 10 Q60 17 71 10 L60 20 Z" fill="#0b2861" />
        </>
      ) : (
        <>
          {/* Detalhes geométricos azuis nos ombros e mangas */}
          <path d="M35 14 L46 10 L43 27 L18 51 L9 32 Z" fill="#2563eb" />
          <path d="M28 21 L42 15 L36 30 L14 42 Z" fill="#60a5fa" opacity="0.6" />
          <path d="M85 14 L74 10 L77 27 L102 51 L111 32 Z" fill="#2563eb" />
          <path d="M92 21 L78 15 L84 30 L106 42 Z" fill="#60a5fa" opacity="0.6" />

          {/* Marcas d'água sutis no corpo branco */}
          <path
            d="M36 46 L52 38 L52 46 L36 54 Z M66 64 L84 55 L84 63 L66 72 Z M38 82 L56 73 L56 81 L38 90 Z"
            fill="#e2e8f0"
            opacity="0.75"
          />

          {/* Punhos brancos com filete azul */}
          <path d="M10 35 L20 53 L16 55 L7 36 Z" fill="#ffffff" stroke="#1d4ed8" strokeWidth="1" />
          <path d="M110 35 L100 53 L104 55 L113 36 Z" fill="#ffffff" stroke="#1d4ed8" strokeWidth="1" />

          {/* Gola V azul-marinho com filete branco */}
          <path d="M44 10 L60 27 L76 10 L72 9 L60 21 L48 9 Z" fill="#1e3a8a" />
          <path d="M49 10 Q60 17 71 10 L60 20 Z" fill="#cbd5e1" />
        </>
      )}

      {/* Escudo Paduano EC (lado esquerdo do peito / direita na visão frontal) */}
      <g transform="translate(74, 41)">
        <circle
          cx="0"
          cy="0"
          r="6.2"
          fill={isAzul ? '#ffffff' : '#1652bd'}
          stroke={isAzul ? '#0f3b8c' : '#0f3b8c'}
          strokeWidth="1.2"
        />
        <circle
          cx="0"
          cy="0"
          r="4.2"
          fill={isAzul ? '#1652bd' : '#ffffff'}
        />
        <text
          x="0"
          y="1.5"
          textAnchor="middle"
          fontSize="4.2"
          fontWeight="bold"
          fill={isAzul ? '#ffffff' : '#1652bd'}
        >
          PEC
        </text>
      </g>

      {/* Símbolo central no peito */}
      <polygon
        points="60,30 62.6,34 60,38.5 57.4,34"
        fill="#eab308"
        stroke={isAzul ? '#ffffff' : '#1e3a8a'}
        strokeWidth="0.8"
      />

      {/* Marca esportiva discreta no peito */}
      <rect
        x="38"
        y="39"
        width="12"
        height="2.6"
        rx="1.2"
        fill={isAzul ? '#ffffff' : '#1e3a8a'}
        opacity="0.9"
      />
    </svg>
  );
};

export const ShortPaduanoSvg: React.FC<{
  cor: 'azul' | 'branco' | 'preto';
  className?: string;
}> = ({ cor, className = 'w-12 h-11' }) => {
  const palette =
    cor === 'azul'
      ? { fill: '#1d4ed8', stroke: '#1e3a8a', trim: '#ffffff' }
      : cor === 'branco'
      ? { fill: '#f8fafc', stroke: '#cbd5e1', trim: '#1d4ed8' }
      : { fill: '#111827', stroke: '#374151', trim: '#4b5563' };

  return (
    <svg viewBox="0 0 64 56" className={className} role="img" aria-label={`Short ${cor}`}>
      <path
        d="M14 8 H50 L54 44 H35 L32 28 L29 44 H10 Z"
        fill={palette.fill}
        stroke={palette.stroke}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <line x1="14" y1="13" x2="50" y2="13" stroke={palette.trim} strokeWidth="2.5" />
    </svg>
  );
};

export const MeiaoPaduanoSvg: React.FC<{
  cor: 'azul' | 'branco' | 'preto';
  className?: string;
}> = ({ cor, className = 'w-12 h-11' }) => {
  const palette =
    cor === 'azul'
      ? { fill: '#1d4ed8', stroke: '#1e3a8a' }
      : cor === 'branco'
      ? { fill: '#f8fafc', stroke: '#cbd5e1' }
      : { fill: '#111827', stroke: '#374151' };

  return (
    <svg viewBox="0 0 64 56" className={className} role="img" aria-label={`Meião ${cor}`}>
      <path
        d="M22 6 H36 V34 L46 42 C48 44 48 49 43 50 L24 48 C21 47 20 44 20 40 Z"
        fill={palette.fill}
        stroke={palette.stroke}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
};

function drawCamisaOnCanvas(
  ctx: CanvasRenderingContext2D,
  cor: 'azul' | 'branca',
  x: number,
  y: number,
  size: number
) {
  const s = size / 120;
  const isAzul = cor === 'azul';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // Corpo
  ctx.beginPath();
  ctx.moveTo(36, 14);
  ctx.lineTo(46, 10);
  ctx.quadraticCurveTo(60, 18, 74, 10);
  ctx.lineTo(84, 14);
  ctx.lineTo(112, 32);
  ctx.lineTo(102, 54);
  ctx.lineTo(90, 48);
  ctx.lineTo(92, 114);
  ctx.quadraticCurveTo(60, 118, 28, 114);
  ctx.lineTo(30, 48);
  ctx.lineTo(18, 54);
  ctx.lineTo(8, 32);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 10, 0, 118);
  if (isAzul) {
    grad.addColorStop(0, '#1959c8');
    grad.addColorStop(1, '#0f3b8c');
  } else {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#eef2f7');
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = isAzul ? '#0c2f70' : '#cbd5e1';
  ctx.lineJoin = 'round';
  ctx.stroke();

  if (isAzul) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(29.3, 54, 61.4, 5.5);
    ctx.fillRect(29.2, 61.8, 61.6, 2.6);

    // Punhos
    ctx.beginPath();
    ctx.moveTo(10, 35);
    ctx.lineTo(20, 53);
    ctx.lineTo(16, 55);
    ctx.lineTo(7, 36);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(110, 35);
    ctx.lineTo(100, 53);
    ctx.lineTo(104, 55);
    ctx.lineTo(113, 36);
    ctx.closePath();
    ctx.fill();

    // Gola V
    ctx.beginPath();
    ctx.moveTo(44, 10);
    ctx.lineTo(60, 27);
    ctx.lineTo(76, 10);
    ctx.lineTo(72, 9);
    ctx.lineTo(60, 21);
    ctx.lineTo(48, 9);
    ctx.closePath();
    ctx.fill();
  } else {
    // Ombros azuis
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(35, 14);
    ctx.lineTo(46, 10);
    ctx.lineTo(43, 27);
    ctx.lineTo(18, 51);
    ctx.lineTo(9, 32);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(85, 14);
    ctx.lineTo(74, 10);
    ctx.lineTo(77, 27);
    ctx.lineTo(102, 51);
    ctx.lineTo(111, 32);
    ctx.closePath();
    ctx.fill();

    // Gola marinho
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.moveTo(44, 10);
    ctx.lineTo(60, 27);
    ctx.lineTo(76, 10);
    ctx.lineTo(72, 9);
    ctx.lineTo(60, 21);
    ctx.lineTo(48, 9);
    ctx.closePath();
    ctx.fill();
  }

  // Escudo PEC
  ctx.beginPath();
  ctx.arc(74, 41, 6, 0, Math.PI * 2);
  ctx.fillStyle = isAzul ? '#ffffff' : '#1652bd';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(74, 41, 4, 0, Math.PI * 2);
  ctx.fillStyle = isAzul ? '#1652bd' : '#ffffff';
  ctx.fill();

  // Losango central
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.moveTo(60, 30);
  ctx.lineTo(63, 34);
  ctx.lineTo(60, 38.5);
  ctx.lineTo(57, 34);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawShortOnCanvas(
  ctx: CanvasRenderingContext2D,
  cor: 'azul' | 'branco' | 'preto',
  x: number,
  y: number,
  size: number
) {
  const s = size / 64;
  const palette =
    cor === 'azul'
      ? { fill: '#1d4ed8', stroke: '#1e3a8a', trim: '#ffffff' }
      : cor === 'branco'
      ? { fill: '#f8fafc', stroke: '#cbd5e1', trim: '#1d4ed8' }
      : { fill: '#111827', stroke: '#374151', trim: '#4b5563' };

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(14, 8);
  ctx.lineTo(50, 8);
  ctx.lineTo(54, 44);
  ctx.lineTo(35, 44);
  ctx.lineTo(32, 28);
  ctx.lineTo(29, 44);
  ctx.lineTo(10, 44);
  ctx.closePath();
  ctx.fillStyle = palette.fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = palette.stroke;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(14, 13);
  ctx.lineTo(50, 13);
  ctx.strokeStyle = palette.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function drawMeiaoOnCanvas(
  ctx: CanvasRenderingContext2D,
  cor: 'azul' | 'branco' | 'preto',
  x: number,
  y: number,
  size: number
) {
  const s = size / 64;
  const palette =
    cor === 'azul'
      ? { fill: '#1d4ed8', stroke: '#1e3a8a' }
      : cor === 'branco'
      ? { fill: '#f8fafc', stroke: '#cbd5e1' }
      : { fill: '#111827', stroke: '#374151' };

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(22, 6);
  ctx.lineTo(36, 6);
  ctx.lineTo(36, 34);
  ctx.lineTo(46, 42);
  ctx.bezierCurveTo(48, 44, 48, 49, 43, 50);
  ctx.lineTo(24, 48);
  ctx.bezierCurveTo(21, 47, 20, 44, 20, 40);
  ctx.closePath();
  ctx.fillStyle = palette.fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = palette.stroke;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

export async function gerarImagemKitUniformeFile(
  cfg: UniformeJogoConfig,
  subtituloJogo?: string
): Promise<File | null> {
  if (cfg.todasAsBlusas) return null;

  type Peca =
    | { tipo: 'camisa'; cor: 'azul' | 'branca'; label: string }
    | { tipo: 'short'; cor: 'azul' | 'branco' | 'preto'; label: string }
    | { tipo: 'meiao'; cor: 'azul' | 'branco' | 'preto'; label: string };

  const pecas: Peca[] = [
    ...cfg.camisas.map((c) => ({
      tipo: 'camisa' as const,
      cor: c,
      label: c === 'azul' ? 'Camisa Azul' : 'Camisa Branca',
    })),
    ...cfg.shorts.map((s) => ({
      tipo: 'short' as const,
      cor: s,
      label: s === 'azul' ? 'Short Azul' : s === 'branco' ? 'Short Branco' : 'Short Preto',
    })),
    ...cfg.meioes.map((m) => ({
      tipo: 'meiao' as const,
      cor: m,
      label: m === 'azul' ? 'Meião Azul' : m === 'branco' ? 'Meião Branco' : 'Meião Preto',
    })),
  ];

  if (pecas.length === 0) return null;

  const width = Math.max(720, pecas.length * 165 + 90);
  const height = 390;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Fundo limpo em gradiente azul escuro profissional
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Cabeçalho
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('UNIFORME DE JOGO — PADUANO EC', width / 2, 48);

  if (subtituloJogo) {
    ctx.fillStyle = '#93c5fd';
    ctx.font = '600 16px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtituloJogo, width / 2, 76);
  }

  // Cartões de cada peça do kit
  const cardW = 148;
  const cardH = 220;
  const gap = 16;
  const totalW = pecas.length * cardW + (pecas.length - 1) * gap;
  const startX = (width - totalW) / 2;
  const cardY = 108;

  pecas.forEach((peca, idx) => {
    const cx = startX + idx * (cardW + gap);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.roundRect(cx, cardY, cardW, cardH, 16);
    ctx.fill();

    if (peca.tipo === 'camisa') {
      drawCamisaOnCanvas(ctx, peca.cor, cx + (cardW - 122) / 2, cardY + 24, 122);
    } else if (peca.tipo === 'short') {
      drawShortOnCanvas(ctx, peca.cor, cx + (cardW - 92) / 2, cardY + 46, 92);
    } else {
      drawMeiaoOnCanvas(ctx, peca.cor, cx + (cardW - 92) / 2, cardY + 46, 92);
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(peca.label, cx + cardW / 2, cardY + cardH - 22);
  });

  // Rodapé discreto
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 14px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Apresentar-se com o kit completo definido pela comissão técnica', width / 2, 362);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(null);
        return;
      }
      resolve(new File([blob], 'uniforme-paduano.png', { type: 'image/png' }));
    }, 'image/png');
  });
}
