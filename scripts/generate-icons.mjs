#!/usr/bin/env node
/**
 * Génère les icônes de la PWA dans public/ : favicon SVG, PNG 192 et 512,
 * PNG « maskable » (contenu dans la zone sûre de 80 %), icône Apple 180.
 *
 * Monogramme « JG » à l'encre sur le papier, dans un cadran de chrono : un
 * anneau fin, son arc de progression et le bouton du haut. Aucune librairie :
 * le SVG est converti en PNG par `sips`, fourni avec macOS. Police Georgia :
 * `sips` ne résout pas New York, et une liste de polices le fait passer en sans serif.
 *
 *   npm run icons
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PAPER = '#f7f3ea';
const INK = '#1f1d1a';
const LINE = '#ddd5c4';
const WORK = '#b3361f';

const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));

// Cadran : centre (256, 276), rayon 168 ; l'arc couvre les trois quarts du tour
const CX = 256;
const CY = 276;
const R = 168;
const ARC_END = { x: CX - R, y: CY };

/** Icône dans une boîte de 512 ; `contentScale` < 1 resserre le dessin (zone sûre du maskable). */
function iconSvg({ size, contentScale = 1 }) {
  const dimensions = size ? ` width="${size}" height="${size}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg"${dimensions} viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${PAPER}"/>
  <g transform="translate(256 256) scale(${contentScale}) translate(-256 -256)">
    <rect x="232" y="62" width="48" height="30" rx="6" fill="${INK}"/>
    <circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="${LINE}" stroke-width="22"/>
    <path d="M ${CX} ${CY - R} A ${R} ${R} 0 1 1 ${ARC_END.x} ${ARC_END.y}" fill="none" stroke="${WORK}" stroke-width="22" stroke-linecap="round"/>
    <text x="${CX}" y="${CY + 52}" font-family="Georgia" font-size="150" text-anchor="middle" fill="${INK}">JG</text>
  </g>
</svg>
`;
}

function renderPng(svg, output) {
  const workDir = mkdtempSync(join(tmpdir(), 'jg-icons-'));
  const source = join(workDir, 'icon.svg');
  writeFileSync(source, svg);
  execFileSync('sips', ['-s', 'format', 'png', source, '--out', join(PUBLIC_DIR, output)], {
    stdio: 'ignore',
  });
  rmSync(workDir, { recursive: true, force: true });
  console.log(`[icônes] ${output}`);
}

writeFileSync(join(PUBLIC_DIR, 'favicon.svg'), iconSvg({}));
console.log('[icônes] favicon.svg');
renderPng(iconSvg({ size: 192 }), 'pwa-192x192.png');
renderPng(iconSvg({ size: 512 }), 'pwa-512x512.png');
renderPng(iconSvg({ size: 512, contentScale: 0.78 }), 'maskable-512x512.png');
renderPng(iconSvg({ size: 180 }), 'apple-touch-icon-180x180.png');
