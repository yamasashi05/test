const fs = require("fs");
const path = require("path");

const sourceArg = process.argv[2];
if (!sourceArg) {
  console.error("Usage: node docs/manuals/generate-manual-doc.js <source-markdown>");
  process.exit(1);
}

const sourcePath = path.resolve(process.cwd(), sourceArg);
const sourceDir = path.dirname(sourcePath);
const outputArg = process.argv[3];
const outputPath = outputArg
  ? path.resolve(process.cwd(), outputArg)
  : sourcePath.replace(/\.md$/i, ".doc");

const raw = fs.readFileSync(sourcePath, "utf8");

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function inlineFormat(text = "") {
  let result = escapeHtml(text);
  result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, target) => {
    return `<span><strong>${escapeHtml(label)}</strong> <span style="color:#64748b">(${escapeHtml(target)})</span></span>`;
  });
  result = result.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  result = result.replace(/`([^`]+)`/g, "<code>$1</code>");
  return result;
}

function detectMimeType(imagePath) {
  const ext = path.extname(imagePath).toLowerCase();
  switch (ext) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".gif":
      return "image/gif";
    default:
      return "application/octet-stream";
  }
}

function imageToDataUri(target) {
  const absolutePath = path.resolve(sourceDir, target);
  const mime = detectMimeType(absolutePath);
  const content = fs.readFileSync(absolutePath);
  return `data:${mime};base64,${content.toString("base64")}`;
}

const lines = raw.split(/\r?\n/);
const html = [];
let inUl = false;
let inOl = false;
let inCode = false;

function closeLists() {
  if (inUl) {
    html.push("</ul>");
    inUl = false;
  }
  if (inOl) {
    html.push("</ol>");
    inOl = false;
  }
}

for (const line of lines) {
  if (line.startsWith("```")) {
    closeLists();
    if (!inCode) {
      html.push("<pre>");
      inCode = true;
    } else {
      html.push("</pre>");
      inCode = false;
    }
    continue;
  }

  if (inCode) {
    html.push(escapeHtml(line));
    continue;
  }

  if (!line.trim()) {
    closeLists();
    html.push("<p class=\"spacer\"></p>");
    continue;
  }

  const image = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
  if (image) {
    closeLists();
    const [, alt, target] = image;
    const dataUri = imageToDataUri(target);
    html.push(
      `<div class="figure"><img src="${dataUri}" alt="${escapeHtml(alt)}" /></div>`
    );
    continue;
  }

  const h1 = line.match(/^#\s+(.*)$/);
  if (h1) {
    closeLists();
    html.push(`<h1>${inlineFormat(h1[1])}</h1>`);
    continue;
  }

  const h2 = line.match(/^##\s+(.*)$/);
  if (h2) {
    closeLists();
    html.push(`<h2>${inlineFormat(h2[1])}</h2>`);
    continue;
  }

  const h3 = line.match(/^###\s+(.*)$/);
  if (h3) {
    closeLists();
    html.push(`<h3>${inlineFormat(h3[1])}</h3>`);
    continue;
  }

  const ol = line.match(/^\d+\.\s+(.*)$/);
  if (ol) {
    if (inUl) {
      html.push("</ul>");
      inUl = false;
    }
    if (!inOl) {
      html.push("<ol>");
      inOl = true;
    }
    html.push(`<li>${inlineFormat(ol[1])}</li>`);
    continue;
  }

  const ul = line.match(/^-\s+(.*)$/);
  if (ul) {
    if (inOl) {
      html.push("</ol>");
      inOl = false;
    }
    if (!inUl) {
      html.push("<ul>");
      inUl = true;
    }
    html.push(`<li>${inlineFormat(ul[1])}</li>`);
    continue;
  }

  closeLists();
  html.push(`<p>${inlineFormat(line)}</p>`);
}

closeLists();
if (inCode) {
  html.push("</pre>");
}

const documentHtml = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>OA Financial Automation User Manual</title>
  <style>
    @page { size: A4; margin: 0.8in; }
    body {
      font-family: "TH Sarabun New", "Sarabun", Tahoma, sans-serif;
      font-size: 12pt;
      color: #0f172a;
      line-height: 1.55;
    }
    h1 {
      font-size: 22pt;
      margin: 0 0 14pt 0;
      color: #0f172a;
      border-bottom: 2px solid #cbd5e1;
      padding-bottom: 6pt;
    }
    h2 {
      font-size: 17pt;
      margin: 18pt 0 8pt 0;
      color: #1e3a8a;
    }
    h3 {
      font-size: 14pt;
      margin: 12pt 0 6pt 0;
      color: #1e293b;
    }
    p { margin: 0 0 8pt 0; }
    ul, ol { margin: 0 0 8pt 22pt; }
    li { margin: 0 0 4pt 0; }
    pre {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 10pt;
      font-family: Consolas, "Courier New", monospace;
      font-size: 10pt;
      white-space: pre-wrap;
    }
    code {
      font-family: Consolas, "Courier New", monospace;
      background: #f1f5f9;
      padding: 1pt 4pt;
      border-radius: 4px;
    }
    .figure {
      margin: 12pt 0 6pt 0;
      text-align: center;
      page-break-inside: avoid;
    }
    .figure img {
      max-width: 100%;
      width: 520pt;
      border: 1px solid #dbe4f0;
      border-radius: 6px;
    }
    .spacer { margin: 0 0 4pt 0; }
  </style>
</head>
<body>
${html.join("\n")}
</body>
</html>`;

fs.writeFileSync(outputPath, documentHtml, "utf8");
console.log(`Generated ${outputPath}`);
