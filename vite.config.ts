import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function singleFileInlinePlugin(): Plugin {
  return {
    name: 'singlefile-inline',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlAsset = bundle['index.html'];
      if (!htmlAsset || htmlAsset.type !== 'asset') return;

      let html = String(htmlAsset.source);
      let inlinedScript = '';

      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && fileName.endsWith('.css')) {
          const cssCode = String(item.source);
          const linkTagRe = new RegExp(
            `<link[^>]*href=["']\\.?/?${fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>`,
            'i'
          );
          if (linkTagRe.test(html)) {
            html = html.replace(linkTagRe, () => `<style>${cssCode}</style>`);
            delete bundle[fileName];
          }
        } else if (item.type === 'chunk' && item.isEntry) {
          const jsCode = item.code.replace(/<\/script>/gi, '<\\/script>');
          const scriptTagRe = new RegExp(
            `<script[^>]*src=["']\\.?/?${fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*><\\/script>`,
            'i'
          );
          if (scriptTagRe.test(html)) {
            html = html.replace(scriptTagRe, '');
            inlinedScript = `<script>\n${jsCode}\n</script>`;
            delete bundle[fileName];
          }
        }
      }

      if (inlinedScript) {
        html = html.replace('</body>', () => `${inlinedScript}\n  </body>`);
      }

      htmlAsset.source = html;
    },
  };
}

export default defineConfig({
  plugins: [react(), singleFileInlinePlugin()],
  base: './',
  build: {
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
      },
    },
  },
});
