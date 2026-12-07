/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/* O GitHub Pages serve arquivos: um endereço como /acervo/NRO-QMS-002
   chega como página inexistente. A cópia do index.html em 404.html
   devolve o app, e o roteador abre a tela pelo endereço. */
function paginaInexistente(): Plugin {
  return {
    name: 'nro-404',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (index?.type === 'asset') this.emitFile({ type: 'asset', fileName: '404.html', source: index.source });
    },
  };
}

/* A política de conteúdo vai só no build: no dev, o Vite injeta scripts
   em linha (o HMR e o React Refresh) que ela bloquearia. O GitHub Pages
   não deixa pôr cabeçalhos, então ela vai numa <meta>. */
function politicaDeConteudo(cascadia: string | undefined): Plugin {
  const conectar = ["'self'"];
  if (cascadia) {
    try {
      conectar.push(new URL(cascadia).origin);
    } catch {
      // endereço inválido: o app só fala com o próprio site
    }
  }
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    // o React escreve estilos pelo CSSOM; a prévia dos e-mails traz o <style> e as fontes do modelo
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    // miniaturas e PDFs gerados no navegador (data:, blob:) e o imagotipo dos e-mails, no brand
    "img-src 'self' data: blob: https:",
    `connect-src ${conectar.join(' ')}`,
    "worker-src 'self' blob:",
    "frame-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'nro-csp',
    apply: 'build',
    transformIndexHtml: html =>
      html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`),
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  return {
    base: '/',
    plugins: [react(), politicaDeConteudo(env.VITE_DOCS_API === 'cascadia' ? env.VITE_CASCADIA_URL : undefined), paginaInexistente()],
    server: { port: 5180 },
    preview: { port: 5180 },
    test: {
      include: ['src/**/*.test.ts'],
      environment: 'node',
    },
  };
});
