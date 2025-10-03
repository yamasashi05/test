'use strict';

const { generateJson, resolveApiKey } = require('./geminiClient');

const SAFE_LOG_LEVELS = new Set(['info', 'warning', 'success', 'error']);

const safeString = (value) => {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
};

const coerceArray = (value) => (Array.isArray(value) ? value : []);

const dedupeStrings = (values = []) => {
  const seen = new Set();
  const result = [];
  values.forEach((value) => {
    const str = safeString(value);
    if (!str) return;
    if (seen.has(str)) return;
    seen.add(str);
    result.push(str);
  });
  return result;
};

const safeLevel = (level) => {
  const normalized = safeString(level).toLowerCase();
  return SAFE_LOG_LEVELS.has(normalized) ? normalized : 'info';
};

const formatCompanies = (companies = [], limit = 20) => {
  if (!Array.isArray(companies) || !companies.length) {
    return 'No companies available.';
  }
  const lines = companies.slice(0, limit).map((company) => {
    const id = safeString(company.id || company.company_id || company.companyId);
    const name = safeString(company.name || company.company_name || company.companyName) || `Company ${id || '?'}`;
    const taxId = safeString(company.taxId || company.tax_id);
    const focus = safeString(company.focus) ? ` • Focus: ${company.focus}` : '';
    return `- ${id || '?'}: ${name}${taxId ? ` (Tax: ${taxId})` : ''}${focus}`;
  });
  if (companies.length > limit) {
    lines.push(`... and ${companies.length - limit} more companies.`);
  }
  return lines.join('\n');
};

const formatSummary = (summary = {}, limit = 12) => {
  const entries = Object.entries(summary || {}).slice(0, limit);
  if (!entries.length) return 'No contract summary data.';
  return entries
    .map(([companyId, data]) => {
      const total = Number(data?.total ?? data?.sum ?? data?.amount ?? 0);
      const status = safeString(data?.status || data?.state);
      const missingItems = safeString(data?.missing || data?.notes);
      const count = Number(data?.item_count ?? data?.count ?? (Array.isArray(data?.items) ? data.items.length : 0));
      const parts = [`total=${total.toLocaleString(undefined, { maximumFractionDigits: 2 })}`];
      if (count) parts.push(`items=${count}`);
      if (status) parts.push(`status=${status}`);
      if (missingItems) parts.push(`note=${missingItems}`);
      return `- ${companyId}: ${parts.join(', ')}`;
    })
    .join('\n');
};

const formatDetailItems = (details = {}, companyLimit = 5, itemLimit = 5) => {
  const entries = Object.entries(details || {}).slice(0, companyLimit);
  if (!entries.length) return 'No detail items available.';
  const lines = entries.map(([companyId, data]) => {
    const items = coerceArray(data?.items).slice(0, itemLimit);
    if (!items.length) return `- Company ${companyId}: no contract items.`;
    const itemLines = items.map((item) => {
      const code = safeString(item?.product_code || item?.code) || 'unknown-code';
      const name = safeString(item?.product_name || item?.name);
      const amount = Number(item?.amount ?? item?.value ?? 0);
      const qty = Number(item?.quantity ?? item?.qty ?? 0);
      const note = safeString(item?.note || item?.remark);
      const fragments = [
        `${code}${name ? ` (${name})` : ''}`,
        `amount=${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
      ];
      if (qty) fragments.push(`qty=${qty}`);
      if (note) fragments.push(`note=${note}`);
      return `  • ${fragments.join(', ')}`;
    });
    return [`- Company ${companyId}:`, ...itemLines].join('\n');
  });
  if (Object.keys(details || {}).length > companyLimit) {
    lines.push(`... truncated ${Object.keys(details).length - companyLimit} additional companies.`);
  }
  return lines.join('\n');
};

const computeTopTotals = (details = {}, companies = [], topN = 5) => {
  const companyMap = new Map(
    companies.map((company) => [String(company.id), company])
  );

  return Object.entries(details || {})
    .map(([companyId, data]) => {
      const total = coerceArray(data?.items).reduce(
        (sum, item) => sum + Number(item?.amount ?? item?.value ?? 0),
        0,
      );
      return {
        companyId,
        total,
        company: companyMap.get(String(companyId)) || null,
      };
    })
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, topN)
    .map((entry) => {
      const name = entry.company
        ? safeString(entry.company.name || entry.company.company_name)
        : `Company ${entry.companyId}`;
      return `- ${name}: total ${entry.total.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
    })
    .join('\n');
};

const sanitizePlan = (rawPlan = {}, { companies = [] } = {}) => {
  const logs = coerceArray(rawPlan.logs).map((entry) => ({
    level: safeLevel(entry?.level),
    message: safeString(entry?.message || entry?.text),
  })).filter((entry) => entry.message);

  const companyIndex = new Map(
    companies.map((company) => [String(company.id), company])
  );

  const actionPlan = coerceArray(rawPlan.actionPlan).map((item, index) => {
    const companyId = safeString(item?.companyId || item?.company_id || item?.id);
    const company = companyIndex.get(companyId || '') || null;
    const fallbackTitle = company
      ? safeString(company.name || company.company_name)
      : safeString(item?.title) || `Task ${index + 1}`;
    const subtitle = safeString(item?.subtitle)
      || (company && safeString(company.taxId || company.tax_id) ? `Tax ID: ${safeString(company.taxId || company.tax_id)}` : '');

    return {
      id: companyId || `task-${index + 1}`,
      companyId: companyId || (company ? String(company.id) : ''),
      title: fallbackTitle || `Task ${index + 1}`,
      subtitle,
      reason: safeString(item?.reason || item?.summary || item?.note),
      steps: coerceArray(item?.steps).map(safeString).filter(Boolean),
      productCodes: dedupeStrings([
        ...coerceArray(item?.productCodes),
        ...coerceArray(item?.products),
      ]),
      amountNotes: coerceArray(item?.amountNotes || item?.amounts || item?.amountHints)
        .map(safeString)
        .filter(Boolean),
    };
  }).filter((item) => item.title);

  const workflow = {
    preparation: coerceArray(rawPlan?.workflow?.preparation || rawPlan?.workflow?.steps)
      .map(safeString)
      .filter(Boolean),
    printing: coerceArray(rawPlan?.workflow?.printing || rawPlan?.workflow?.print || rawPlan?.workflow?.printSteps)
      .map(safeString)
      .filter(Boolean),
  };

  const recommendedProductCodes = dedupeStrings([
    ...coerceArray(rawPlan?.recommendedProductCodes),
    ...coerceArray(rawPlan?.recommendedProducts),
    ...coerceArray(rawPlan?.products),
  ]);

  return {
    logs,
    actionPlan,
    workflow,
    recommendedProductCodes,
  };
};

async function buildAutomationPlan({
  period = {},
  companies = [],
  selectedProductCodes = [],
  summary = {},
  details = {},
  user = {},
} = {}) {
  resolveApiKey();

  const year = safeString(period.year || period?.Year);
  const month = safeString(period.month || period?.Month);

  const companySummary = formatCompanies(companies);
  const contractSummary = formatSummary(summary);
  const contractDetails = formatDetailItems(details);
  const topTotals = computeTopTotals(details, companies);

  const focusProducts = dedupeStrings(selectedProductCodes).join(', ') || 'none';
  const userDescriptor = [safeString(user?.username), safeString(user?.role)]
    .filter(Boolean)
    .join(' • ') || 'authenticated user';

  const prompt = `You are an AI operations assistant that prepares monthly employment contract tasks for an accounting team.
Generate a structured action plan that helps a human operator complete the workflow for the given period.
Focus on:
1) Selecting the right companies.
2) Recommending which contract products (COA codes) to apply.
3) Providing amount or allocation hints when possible.
4) Guiding the operator to create invoices, generate receipts, and produce printable outputs.

Return ONLY JSON with the following structure:
{
  "logs": [
    { "level": "info"|"warning"|"success"|"error", "message": string }
  ],
  "actionPlan": [
    {
      "id": string,
      "companyId": string,
      "title": string,
      "subtitle": string,
      "reason": string,
      "steps": [string],
      "productCodes": [string],
      "amountNotes": [string]
    }
  ],
  "workflow": {
    "preparation": [string],
    "printing": [string]
  },
  "recommendedProductCodes": [string]
}
- Limit actionPlan to the most relevant companies (maximum 10 items).
- Steps must be sequential and explain how to select the company, choose contract items, input amounts, create the invoice, issue the receipt, and prepare printing.
- If there is nothing urgent, return an empty actionPlan and add a success log explaining that everything is up to date.
- Do not include markdown or explanations outside of the JSON format.

Context for period ${month || '?'} / ${year || '?'} (requested by ${userDescriptor}):
Selected products requested by user: ${focusProducts}.
Companies:
${companySummary}

Contract summary snapshot:
${contractSummary}

Detailed items sample:
${contractDetails}

Top totals by company:
${topTotals || 'No totals available.'}
`;

  const rawPlan = await generateJson(prompt, {
    generationConfig: {
      maxOutputTokens: 2048,
      temperature: 0.4,
    },
  });

  return sanitizePlan(rawPlan, { companies });
}

module.exports = {
  buildAutomationPlan,
};
