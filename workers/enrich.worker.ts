import { extractDimensions } from '../lib/extract/dimensions';
import { extractEnum } from '../lib/extract/enums';
import { extractLighting } from '../lib/extract/lighting';
import { parseParamSpec } from '../lib/parseParamSpec';
import { normalizeHeader } from '../lib/textNormalize';

type Row = Record<string, unknown>;

type WorkerInput = {
  rows: Row[];
  paramText: string;
  descriptionColumn?: string;
  titleColumn?: string;
};

self.onmessage = (event: MessageEvent<WorkerInput>) => {
  const { rows, paramText, descriptionColumn, titleColumn } = event.data;
  const spec = parseParamSpec(paramText);

  const result = rows.map((row) => {
    const desc = descriptionColumn ? String(row[descriptionColumn] ?? '') : '';
    const title = titleColumn ? String(row[titleColumn] ?? '') : '';
    const text = `${title} ${desc}`.trim();
    const enriched: Row = { ...row };

    if (spec.dimensions) {
      const dim = extractDimensions(text);
      enriched['Šířka (cm)'] = dim.width ?? '';
      enriched['Výška (cm)'] = dim.height ?? '';
      enriched['Hloubka (cm)'] = dim.depth ?? '';
      enriched['Rozměry_confidence'] = dim.confidence;
      enriched['Rozměry_evidence'] = dim.evidence;
    }

    for (const param of spec.enums) {
      if (normalizeHeader(param.name).includes('osvetleni')) {
        const lit = extractLighting(text);
        enriched[param.name] = lit.value ?? '';
        enriched[`${param.name}_confidence`] = lit.confidence;
        enriched[`${param.name}_evidence`] = lit.evidence;
        continue;
      }

      const enumResult = extractEnum(param.name, param.values, text);
      enriched[param.name] = enumResult.value ?? '';
      enriched[`${param.name}_confidence`] = enumResult.confidence;
      enriched[`${param.name}_evidence`] = enumResult.evidence;
    }

    return enriched;
  });

  self.postMessage({ rows: result });
};

export {};
