/**
 * Plugin Docusaurus care expune conținutul curat .md al paginilor și articolelor
 * pentru copiere / vizualizare ca Markdown pentru LLM-uri și generează fișierele .md + llms.txt la build.
 */

const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');

const SITE_URL = 'https://geo-spatial.org';

function normalizeRoute(route) {
  if (!route) return '/';
  const cleaned = ('/' + route).replace(/\/+/g, '/').replace(/\/$/, '');
  return cleaned || '/';
}

function cleanMdxToMarkdown(rawContent, meta = {}) {
  let md = rawContent;

  // Eliminăm importurile ESM și <!-- truncate -->
  md = md.replace(/^import\s+.*?;?\s*$/gm, '');
  md = md.replace(/<!--\s*truncate\s*-->/g, '');

  // Convertim <figure> cu <img> și <figcaption> în Markdown curat
  md = md.replace(
    /<figure[^>]*>([\s\S]*?)<\/figure>/gi,
    (_, inner) => {
      const imgMatch = inner.match(
        /<img[^>]*src=\{useBaseUrl\(['"]([^'"]+)['"]\)\}[^>]*alt=['"]([^'"]*)['"][^>]*\/?>/i
      ) || inner.match(/<img[^>]*src=['"]([^'"]+)['"][^>]*alt=['"]([^'"]*)['"][^>]*\/?>/i);
      const capMatch = inner.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i);
      const lines = [];
      if (imgMatch) {
        const src = imgMatch[1].startsWith('http') ? imgMatch[1] : `${SITE_URL}${imgMatch[1]}`;
        lines.push(`![${imgMatch[2]}](${src})`);
      }
      if (capMatch) {
        const cap = capMatch[1].replace(/<\/?em>/gi, '').trim();
        if (cap) lines.push(`*${cap}*`);
      }
      return lines.length > 0 ? `\n\n${lines.join('\n')}\n\n` : '';
    }
  );

  // Convertim <a href={useBaseUrl('...')}>text</a> în link Markdown
  md = md.replace(
    /<a[^>]*href=\{useBaseUrl\(['"]([^'"]+)['"]\)\}[^>]*>([\s\S]*?)<\/a>/gi,
    (_, href, text) => {
      const cleanText = text.replace(/<\/?code>/gi, '`').trim();
      const fullUrl = href.startsWith('http')
        ? href
        : `${SITE_URL}${href.startsWith('/') ? '' : '/'}${href}`;
      return `[${cleanText}](${fullUrl})`;
    }
  );

  // Convertim <iframe src="..."> în link
  md = md.replace(
    /<div[^>]*>\s*<iframe[^>]*src=['"]([^'"]+)['"][^>]*title=['"]([^'"]*)['"][^>]*><\/iframe>\s*<\/div>/gi,
    (_, src, title) => `\n\n[${title || 'Video'}](${src})\n\n`
  );

  // Convertim blocul MathML în LaTeX lizibil pentru LLM-uri
  md = md.replace(
    /<div[^>]*>\s*<math[^>]*>([\s\S]*?)<\/math>\s*<\/div>/gi,
    (_, inner) => {
      const plainMath = inner.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      return `\n\n$$\n${plainMath}\n$$\n\n`;
    }
  );

  // Convertim admonitions :::tip[Titlu] ... ::: în blockquote
  md = md.replace(
    /^:::(?:tip|info|note|warning|danger|caution)(?:\[([^\]]+)\])?\s*([^\n]*)\n([\s\S]*?)^:::\s*$/gm,
    (_, bracketTitle, inlineTitle, body) => {
      const header = (bracketTitle || inlineTitle || '').trim();
      const lines = body
        .trim()
        .split('\n')
        .map((l) => (l.trim() ? `> ${l}` : '>'));
      if (header) {
        lines.unshift(`> **${header}**\n>`);
      }
      return `\n\n${lines.join('\n')}\n\n`;
    }
  );

  // Detectăm dacă au rămas componente JSX custom (ex: <ListaLimiteAdministrative />)
  const hasCustomJsx = /<[A-Z][A-Za-z0-9]*\b[^>]*\/?>/.test(md);

  // Eliminăm tagurile JSX custom goale
  md = md.replace(/<[A-Z][A-Za-z0-9]*\b[^>]*\/>/g, '');

  md = md.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  const headerParts = [];
  const hasH1 = /^#\s+/m.test(md);
  if (meta.title && !hasH1) {
    headerParts.push(`# ${meta.title}`);
  }
  if (meta.route) {
    headerParts.push(`> Sursă: ${SITE_URL}${meta.route}`);
  }
  if (meta.description && !md.startsWith(meta.description.trim())) {
    headerParts.push(`> ${meta.description}`);
  }

  const finalMd =
    headerParts.length > 0 ? `${headerParts.join('\n\n')}\n\n${md}` : md;

  return {
    markdown: finalMd.replace(/\n{3,}/g, '\n\n').trim(),
    hasCustomJsx: hasCustomJsx && md.length < 400,
  };
}

function walkFiles(dir, baseDir = dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, baseDir));
    } else if (/\.(md|mdx)$/i.test(entry.name)) {
      results.push({
        fullPath,
        relPath: path.relative(baseDir, fullPath),
      });
    }
  }
  return results;
}

function extractTitle(data, content, fallback) {
  if (data.title) return data.title;
  const h1Match = content.match(/^#\s+(.+)$/m);
  return h1Match ? h1Match[1].trim() : fallback;
}

module.exports = function llmMarkdownPlugin(context) {
  const { siteDir } = context;

  function collectAllMarkdown() {
    const markdownByRoute = {};

    // 1. Bloguri: cunostinte & noutati
    for (const blogId of ['cunostinte', 'noutati']) {
      const blogDir = path.join(siteDir, blogId);
      for (const file of walkFiles(blogDir)) {
        const raw = fs.readFileSync(file.fullPath, 'utf-8');
        const { data, content } = matter(raw);
        const folderName = path.dirname(file.relPath);
        const defaultSlug = folderName.replace(/^\d{4}-\d{2}-\d{2}-/, '');
        const slug = (data.slug || defaultSlug).replace(/^\//, '');
        const route = normalizeRoute(`/${blogId}/${slug}`);
        const title = extractTitle(data, content, slug);
        const { markdown, hasCustomJsx } = cleanMdxToMarkdown(content, {
          title,
          description: data.description,
          route,
        });
        markdownByRoute[route] = {
          title,
          description: data.description || '',
          route,
          markdown,
          hasCustomJsx,
        };
      }
    }

    // 2. Docs: ghiduri & descarcare
    for (const docPlugin of ['ghiduri', 'descarcare']) {
      const docDir = path.join(siteDir, docPlugin);
      for (const file of walkFiles(docDir)) {
        const raw = fs.readFileSync(file.fullPath, 'utf-8');
        const { data, content } = matter(raw);
        const relWithoutExt = file.relPath
          .replace(/\\/g, '/')
          .replace(/\.(md|mdx)$/i, '')
          .replace(/\/index$/i, '');
        const slug = data.slug
          ? data.slug.replace(/^\//, '')
          : relWithoutExt;
        const route = normalizeRoute(`/${docPlugin}/${slug}`);
        const title = extractTitle(data, content, path.basename(relWithoutExt));
        const { markdown, hasCustomJsx } = cleanMdxToMarkdown(content, {
          title,
          description: data.description,
          route,
        });
        markdownByRoute[route] = {
          title,
          description: data.description || '',
          route,
          markdown,
          hasCustomJsx,
        };
      }
    }

    // 3. Pagini Markdown în src/pages
    const pagesDir = path.join(siteDir, 'src', 'pages');
    for (const file of walkFiles(pagesDir)) {
      const raw = fs.readFileSync(file.fullPath, 'utf-8');
      const { data, content } = matter(raw);
      const relWithoutExt = file.relPath
        .replace(/\\/g, '/')
        .replace(/\.(md|mdx)$/i, '')
        .replace(/\/index$/i, '');
      const route = normalizeRoute(`/${relWithoutExt}`);
      const title = extractTitle(data, content, path.basename(relWithoutExt));
      const { markdown, hasCustomJsx } = cleanMdxToMarkdown(content, {
        title,
        description: data.description,
        route,
      });
      markdownByRoute[route] = {
        title,
        description: data.description || '',
        route,
        markdown,
        hasCustomJsx,
      };
    }

    return markdownByRoute;
  }

  return {
    name: 'docusaurus-plugin-llm-markdown',

    async contentLoaded({ actions }) {
      const { setGlobalData } = actions;
      const markdownByRoute = collectAllMarkdown();
      setGlobalData({ markdownByRoute });
    },

    async postBuild({ outDir }) {
      const markdownByRoute = collectAllMarkdown();
      const llmsLines = [
        '# geo-spatial.org',
        '',
        '> An elegant place for sharing geoKnowledge & geoData — Comunitate care promovează soluții geospațiale open-source și acces liber la date geografice.',
        '',
        '## Pagini și articole disponibile în format Markdown',
        '',
      ];

      for (const [route, item] of Object.entries(markdownByRoute)) {
        if (!route || route === '/') continue;
        const mdFileRel = `${route.replace(/^\//, '')}.md`;
        const mdFilePath = path.join(outDir, mdFileRel);
        fs.mkdirSync(path.dirname(mdFilePath), { recursive: true });
        fs.writeFileSync(mdFilePath, item.markdown + '\n', 'utf-8');
        llmsLines.push(
          `- [${item.title}](${SITE_URL}/${mdFileRel})${
            item.description ? `: ${item.description}` : ''
          }`
        );
      }

      fs.writeFileSync(
        path.join(outDir, 'llms.txt'),
        llmsLines.join('\n') + '\n',
        'utf-8'
      );
    },
  };
};
