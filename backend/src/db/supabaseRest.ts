import { logger } from '../utils/logger';
import { getRequestContext } from '../middleware/RequestLoggingMiddleware';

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

export const getSafeSupabaseHost = (rawUrl: string | undefined): string | null => {
  if (!rawUrl) return null;
  try {
    const normalized = rawUrl.trim().replace(/\/$/, '');
    const parsed = new URL(normalized);
    const cloudProjectHost = /^[a-z0-9]{20}\.supabase\.co$/i.test(parsed.hostname);
    const localDevelopmentHost = process.env.NODE_ENV !== 'production' &&
      ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname);
    const validProtocol = cloudProjectHost ? parsed.protocol === 'https:' :
      localDevelopmentHost && ['http:', 'https:'].includes(parsed.protocol);
    if (
      !validProtocol || (!cloudProjectHost && !localDevelopmentHost) ||
      parsed.pathname !== '/' || parsed.search || parsed.hash || parsed.username || parsed.password
    ) return null;
    return parsed.host.toLowerCase();
  } catch {
    return null;
  }
};

const getConfig = () => {
  const rawUrl = process.env.SUPABASE_URL?.trim();
  const baseUrl = rawUrl?.replace(/\/$/, '');
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = secretKey || serviceRoleKey;

  if (!baseUrl || !key) {
    const missing = [
      !baseUrl ? 'SUPABASE_URL' : null,
      !key ? 'SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY' : null,
    ].filter(Boolean);
    logger.error('Supabase configuration missing', {
      requestId: getRequestContext()?.requestId,
      missing,
      hasSupabaseUrl: Boolean(baseUrl),
      hasSupabaseSecretKey: Boolean(secretKey),
      hasSupabaseServiceRoleKey: Boolean(serviceRoleKey),
      nodeEnv: process.env.NODE_ENV,
    });
    throw new DatabaseError(
      `Supabase configuration missing: set ${missing.join(' and ')} in the Vercel environment.`,
      503,
      'SUPABASE_CONFIG_MISSING'
    );
  }

  if (!getSafeSupabaseHost(baseUrl)) {
    // Never include or log the supplied URL: it may accidentally contain a key.
    logger.error('Supabase URL invalid', {
      requestId: getRequestContext()?.requestId,
      supabaseUrlPresent: true,
      nodeEnv: process.env.NODE_ENV,
    });
    throw new DatabaseError(
      'SUPABASE_URL doit être l’URL du projet (https://<project-ref>.supabase.co), séparée de la clé API.',
      503,
      'SUPABASE_URL_INVALID'
    );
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

const request = async <T>(table: string, params: Record<string, string> = {}, init: RequestInit = {}): Promise<T> => {
  const { baseUrl, key } = getConfig();
  const resourcePath = table.startsWith('rpc/')
    ? `rpc/${encodeURIComponent(table.slice(4))}`
    : encodeURIComponent(table);
  const url = new URL(`${baseUrl}/rest/v1/${resourcePath}`);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);

  const method = (init.method || 'GET').toUpperCase();
  const canRetry = method === 'GET' || method === 'HEAD';
  const maxAttempts = canRetry ? 3 : 1;
  let response: Response | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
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
      break;
    } catch (error: any) {
      const requestId = getRequestContext()?.requestId;
      const details = {
        requestId,
        resource: resourcePath,
        method,
        host: url.host,
        attempt,
        maxAttempts,
        errorName: error?.name || 'Error',
        errorMessage: error?.message || 'Unknown error',
        cause: error?.cause?.message,
        causeCode: error?.cause?.code,
      };

      if (attempt < maxAttempts) {
        logger.warn('Supabase network request failed; retrying safe read', details);
        await new Promise(resolve => setTimeout(resolve, 120 * attempt));
        continue;
      }

      logger.error('Supabase network request failed', details);
      throw error;
    }
  }

  if (!response) throw new DatabaseError('La requête Supabase a échoué sans réponse.', 503, 'SUPABASE_NO_RESPONSE');

  const text = await response.text();
  let body: any = null;
  if (text) {
    try { body = JSON.parse(text); } catch { body = text; }
  }
  if (!response.ok) {
    // Journalisation diagnostique (visible dans les logs Vercel) :
    // hôte uniquement, jamais la clé.
    logger.error('Supabase PostgREST request failed', {
      requestId: getRequestContext()?.requestId,
      resource: resourcePath,
      method: init.method || 'GET',
      host: url.host,
      upstreamStatus: response.status,
      supabaseCode: body?.code,
      supabaseMessage: body?.message,
      supabaseHint: body?.hint,
    });
    throw new DatabaseError(
      typeof body?.message === 'string' ? body.message : 'Erreur de base de données.',
      response.status,
      body?.code
    );
  }
  return body as T;
};

export const selectRows = async <T extends Record<string, any> = Record<string, any>>(
  table: string,
  options: SelectOptions = {}
): Promise<T[]> => {
  const params: Record<string, string> = { select: options.select || '*' };
  if (options.order) params.order = options.order;
  if (options.limit !== undefined) params.limit = String(options.limit);
  if (options.offset !== undefined) params.offset = String(options.offset);
  for (const [key, filter] of Object.entries(options.filters || {})) {
    if (filter && typeof filter === 'object') params[toSnake(key)] = `${filter.operator}.${filter.value ?? 'null'}`;
    else params[toSnake(key)] = filter === null ? 'is.null' : `eq.${filter}`;
  }
  const rows = await request<Record<string, any>[]>(table, params, {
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
