type FilterValue = string | number | boolean | null;
type RestFilters = Record<string, FilterValue | { operator: string; value: FilterValue }>;

export interface SelectOptions {
  filters?: RestFilters;
  order?: string;
  limit?: number;
  offset?: number;
  select?: string;
}

export class DatabaseError extends Error {
  constructor(message: string, public readonly status?: number, public readonly code?: string) {
    super(message);
    this.name = 'DatabaseError';
  }
}

const getConfig = () => {
  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!baseUrl || !key) {
    throw new DatabaseError('SUPABASE_URL et SUPABASE_SECRET_KEY doivent être configurées.');
  }
  return { baseUrl, key };
};

const toCamel = (key: string) => key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
const toSnake = (key: string) => key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);

export const toApiRow = <T extends Record<string, any>>(row: Record<string, any>): T => {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(row)) result[toCamel(key)] = value;
  if (typeof row.id === 'string') {
    result._id = row.id;
    if (Array.isArray(result.variations)) {
      result.variations = result.variations.map((variation: Record<string, any>, index: number) => ({
        ...variation,
        _id: variation._id || `${row.id}-variation-${index + 1}`,
      }));
    }
  }
  return result as T;
};

const toDatabaseRow = (row: Record<string, any>) => {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(row)) {
    if (key === '_id' || value === undefined) continue;
    result[toSnake(key)] = value;
  }
  return result;
};

export interface ResponseMeta {
  /** Nombre total de lignes correspondant aux filtres, lu dans `Content-Range`. */
  total?: number;
}

const requestWithMeta = async <T>(
  table: string,
  params: Record<string, string> = {},
  init: RequestInit = {},
): Promise<{ body: T; meta: ResponseMeta }> => {
  const { baseUrl, key } = getConfig();
  const resourcePath = table.startsWith('rpc/')
    ? `rpc/${encodeURIComponent(table.slice(4))}`
    : encodeURIComponent(table);
  const url = new URL(`${baseUrl}/rest/v1/${resourcePath}`);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch (error: any) {
    // Échec réseau (URL invalide/injoignable) : journalisé avant relance
    console.error('[supabaseRest] échec réseau', {
      table: resourcePath,
      host: url.host,
      error: error?.message,
      cause: error?.cause?.message,
    });
    throw error;
  }

  const text = await response.text();
  let body: any = null;
  if (text) {
    try { body = JSON.parse(text); } catch { body = text; }
  }
  if (!response.ok) {
    // Journalisation diagnostique (visible dans les logs Vercel) :
    // hôte uniquement, jamais la clé.
    console.error('[supabaseRest] requête échouée', {
      table: resourcePath,
      status: response.status,
      code: body?.code,
      message: body?.message,
      hint: body?.hint,
    });
    throw new DatabaseError(
      typeof body?.message === 'string' ? body.message : 'Erreur de base de données.',
      response.status,
      body?.code
    );
  }
  // PostgREST renvoie « 0-19/137 » quand `Prefer: count=exact` est demandé :
  // le total est disponible sans seconde requête (P2-7).
  const range = response.headers.get('content-range') || '';
  const totalPart = range.split('/')[1];
  const total = totalPart && totalPart !== '*' ? Number(totalPart) : undefined;

  return { body: body as T, meta: { total: Number.isFinite(total) ? total : undefined } };
};

const request = async <T>(table: string, params: Record<string, string> = {}, init: RequestInit = {}): Promise<T> =>
  (await requestWithMeta<T>(table, params, init)).body;

/**
 * Page de résultats dont le total est compté par PostgreSQL (en-tête
 * `Content-Range`), et non par la longueur d'un tableau chargé entièrement.
 *
 * Utilisé par la liste des commandes du back-office (P2-7) : `getAllOrders`
 * rapatriait jusqu'à 1 000 commandes pour n'en afficher 20, et le compteur
 * « 137 commandes » était calculé sur cette tranche.
 */
export const selectPage = async <T extends Record<string, any> = Record<string, any>>(
  table: string,
  options: SelectOptions = {}
): Promise<{ rows: T[]; total: number }> => {
  const { body, meta } = await requestWithMeta<Record<string, any>[]>(table, buildParams(options), {
    headers: { Prefer: 'count=exact' },
  });
  const rows = (body || []).map(row => toApiRow<T>(row));
  return { rows, total: meta.total ?? rows.length };
};

const buildParams = (options: SelectOptions): Record<string, string> => {
  const params: Record<string, string> = { select: options.select || '*' };
  if (options.order) params.order = options.order;
  if (options.limit !== undefined) params.limit = String(options.limit);
  if (options.offset !== undefined) params.offset = String(options.offset);
  for (const [key, filter] of Object.entries(options.filters || {})) {
    if (filter && typeof filter === 'object') {
      // `or` est le seul opérateur dont le nom est le paramètre lui-même :
      // PostgREST attend `or=(colonne.op.valeur,...)`, sans clé de colonne.
      if (filter.operator === 'or') {
        params.or = String(filter.value ?? '');
        continue;
      }
      // L'opérateur `in` attend la liste entre parenthèses : `id=in.(a,b,c)`.
      params[toSnake(key)] =
        filter.operator === 'in'
          ? `in.(${filter.value ?? ''})`
          : `${filter.operator}.${filter.value ?? 'null'}`;
    } else params[toSnake(key)] = filter === null ? 'is.null' : `eq.${filter}`;
  }
  return params;
};

export const selectRows = async <T extends Record<string, any> = Record<string, any>>(
  table: string,
  options: SelectOptions = {}
): Promise<T[]> => {
  const rows = await request<Record<string, any>[]>(table, buildParams(options), {
    headers: { Prefer: 'count=exact' },
  });
  return rows.map(row => toApiRow<T>(row));
};

export const selectOne = async <T extends Record<string, any> = Record<string, any>>(
  table: string,
  filters: RestFilters,
  select = '*'
): Promise<T | null> => {
  const rows = await selectRows<T>(table, { filters, select, limit: 1 });
  return rows[0] || null;
};

export const insertRow = async <T extends Record<string, any> = Record<string, any>>(
  table: string,
  row: Record<string, any>
): Promise<T> => {
  const rows = await request<Record<string, any>[]>(table, { select: '*' }, {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(toDatabaseRow(row)),
  });
  if (!rows?.[0]) throw new DatabaseError('La base n’a pas retourné la ligne créée.');
  return toApiRow<T>(rows[0]);
};

export const updateRows = async <T extends Record<string, any> = Record<string, any>>(
  table: string,
  filters: RestFilters,
  changes: Record<string, any>
): Promise<T[]> => {
  const params: Record<string, string> = { select: '*' };
  for (const [key, value] of Object.entries(filters)) {
    params[toSnake(key)] = value === null ? 'is.null' : `eq.${value}`;
  }
  const rows = await request<Record<string, any>[]>(table, params, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(toDatabaseRow(changes)),
  });
  return (rows || []).map(row => toApiRow<T>(row));
};

export const deleteRows = async (table: string, filters: RestFilters): Promise<number> => {
  const params: Record<string, string> = { select: 'id' };
  for (const [key, value] of Object.entries(filters)) {
    params[toSnake(key)] = value === null ? 'is.null' : `eq.${value}`;
  }
  const rows = await request<Record<string, any>[]>(table, params, {
    method: 'DELETE',
    headers: { Prefer: 'return=representation' },
  });
  return rows?.length || 0;
};

export const upsertRow = async <T extends Record<string, any> = Record<string, any>>(
  table: string,
  row: Record<string, any>,
  conflictColumn: string
): Promise<T> => {
  const rows = await request<Record<string, any>[]>(table, {
    select: '*',
    on_conflict: toSnake(conflictColumn),
  }, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(toDatabaseRow(row)),
  });
  if (!rows?.[0]) throw new DatabaseError('La base n’a pas retourné la ligne enregistrée.');
  return toApiRow<T>(rows[0]);
};

export const callRpc = async <T>(functionName: string, args: Record<string, any>): Promise<T> =>
  request<T>(`rpc/${functionName}`, {}, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(toDatabaseRow(args)),
  });

export const healthCheck = async (): Promise<void> => {
  await selectRows('store_settings', { select: 'id', limit: 1 });
};
