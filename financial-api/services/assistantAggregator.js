'use strict';

const fs = require('fs');
const path = require('path');
const pool = require('../db');

const promisePool = typeof pool?.promise === 'function' ? pool.promise() : pool;

const FRONTEND_ROOT = path.join(__dirname, '..', '..', 'Frontend');
const DOCS_ROOT = path.join(__dirname, '..', '..', 'docs');

const TEXT_FILE_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.md', '.mdx', '.txt', '.json', '.html']);

async function gatherAssistantContext(options = {}) {
  const contexts = [];
  const meta = { sources: [] };

  if (options.includeSiteMap) {
    const siteSummary = await collectFrontendSummaries(options.siteOptions);
    if (siteSummary) {
      contexts.push(siteSummary.text);
      meta.sources.push(...siteSummary.sources);
    }
  }

  if (options.includeDocs) {
    const docsSummary = await collectDocsSummaries(options.docsOptions);
    if (docsSummary) {
      contexts.push(docsSummary.text);
      meta.sources.push(...docsSummary.sources);
    }
  }

  if (options.includeDatabase) {
    const dbSummary = await collectDatabaseSnapshot(options.databaseOptions);
    if (dbSummary) {
      contexts.push(dbSummary.text);
      meta.sources.push(...dbSummary.sources);
    }
  }

  if (typeof options.additionalContext === 'string' && options.additionalContext.trim()) {
    contexts.push(options.additionalContext.trim());
  }

  return {
    context: contexts.filter(Boolean).join('\n\n'),
    meta,
  };
}

async function collectFrontendSummaries(options = {}) {
  const maxFiles = options.maxFiles || 10;
  const maxCharsPerFile = options.maxCharsPerFile || 800;
  const directories = options.directories || [
    path.join(FRONTEND_ROOT, 'src', 'pages'),
    path.join(FRONTEND_ROOT, 'src', 'Components'),
  ];

  const snippets = await collectTextSnippets(directories, maxFiles, maxCharsPerFile, FRONTEND_ROOT);
  if (!snippets.length) {
    return null;
  }

  const summaryText = ['Website content excerpts:'];
  const sources = [];
  for (const snippet of snippets) {
    summaryText.push(`- ${snippet.relativePath}: ${snippet.content}`);
    sources.push({
      type: 'page',
      path: snippet.relativePath,
    });
  }

  return {
    text: summaryText.join('\n'),
    sources,
  };
}

async function collectDocsSummaries(options = {}) {
  const maxFiles = options.maxFiles || 6;
  const maxCharsPerFile = options.maxCharsPerFile || 600;
  const directories = options.directories || [DOCS_ROOT];

  const snippets = await collectTextSnippets(directories, maxFiles, maxCharsPerFile, DOCS_ROOT);
  if (!snippets.length) {
    return null;
  }

  const summaryText = ['Documentation highlights:'];
  const sources = [];
  for (const snippet of snippets) {
    summaryText.push(`- ${snippet.relativePath}: ${snippet.content}`);
    sources.push({
      type: 'doc',
      path: snippet.relativePath,
    });
  }

  return {
    text: summaryText.join('\n'),
    sources,
  };
}

async function collectDatabaseSnapshot(options = {}) {
  if (!promisePool || typeof promisePool.query !== 'function') {
    return null;
  }

  const limit = options.limit || 5;

  try {
    const [tables] = await promisePool.query(
      `SELECT table_name AS name, table_rows AS rows
         FROM information_schema.tables
        WHERE table_schema = DATABASE()
        ORDER BY table_rows DESC
        LIMIT ?`,
      [limit],
    );

    if (!tables?.length) {
      return null;
    }

    const summaryText = ['Database table overview:'];
    const sources = [];
    for (const table of tables) {
      summaryText.push(`- ${table.name}: approx ${table.rows ?? 0} rows`);
      sources.push({
        type: 'database',
        table: table.name,
      });
    }

    return {
      text: summaryText.join('\n'),
      sources,
    };
  } catch (error) {
    return {
      text: `Database overview unavailable: ${error.message}`,
      sources: [{ type: 'database-error', message: error.message }],
    };
  }
}

async function safeReadDir(dir) {
  try {
    return await fs.promises.readdir(dir);
  } catch (_err) {
    return [];
  }
}

async function safeStat(fullPath) {
  try {
    return await fs.promises.stat(fullPath);
  } catch (_err) {
    return null;
  }
}

async function safeReadFile(fullPath, maxChars) {
  try {
    const data = await fs.promises.readFile(fullPath, 'utf8');
    const cleaned = stripNoise(data).slice(0, maxChars);
    return cleaned;
  } catch (_err) {
    return '';
  }
}

async function collectTextSnippets(directories, maxFiles, maxCharsPerFile, baseRoot) {
  const queue = Array.isArray(directories) ? [...directories] : [];
  const snippets = [];

  while (queue.length && snippets.length < maxFiles) {
    const currentDir = queue.shift();
    const entries = await safeReadDir(currentDir);
    for (const entry of entries) {
      if (snippets.length >= maxFiles) break;
      const fullPath = path.join(currentDir, entry);
      const stat = await safeStat(fullPath);
      if (!stat) continue;
      if (stat.isDirectory()) {
        queue.push(fullPath);
      } else if (isTextFile(fullPath)) {
        const content = await safeReadFile(fullPath, maxCharsPerFile);
        if (content) {
          snippets.push({
            fullPath,
            relativePath: baseRoot ? path.relative(baseRoot, fullPath) : fullPath,
            content,
          });
        }
      }
    }
  }

  return snippets;
}

function stripNoise(content) {
  return content
    .replace(/\r\n/g, '\n')
    .replace(/\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isTextFile(fullPath) {
  const ext = path.extname(fullPath).toLowerCase();
  return TEXT_FILE_EXTENSIONS.has(ext);
}

module.exports = {
  gatherAssistantContext,
};
