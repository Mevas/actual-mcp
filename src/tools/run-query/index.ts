// ----------------------------
// RUN QUERY TOOL
// ----------------------------

import { runQuery, type QuerySpec } from '../../actual-api.js';
import { successWithJson, errorFromCatch } from '../../utils/response.js';

export const schema = {
  name: 'run-query',
  description:
    'Read anything in the budget with an ActualQL query, for questions the other tools do not answer. ' +
    'Tables include transactions, accounts, categories, category_groups, payees, schedules and rules. ' +
    'Fields can follow links with dots ("payee.name", "category.name", "account.offbudget"). ' +
    'Amounts are integers without decimals. Read-only. Pass select and limit on transactions: without them ' +
    'every field of every line comes back.',
  inputSchema: {
    type: 'object',
    properties: {
      table: { type: 'string', description: 'Table to query, e.g. "transactions"' },
      filter: {
        type: 'object',
        description:
          'Conditions per field, e.g. {"account.name": "Revolut", "date": {"$gte": "2026-01-01"}, ' +
          '"amount": {"$lt": 0}}. Operators: $eq $ne $lt $lte $gt $gte $oneof $like $notlike $regexp; ' +
          'combine with $and / $or.',
      },
      select: {
        description: 'Fields to return, e.g. ["date", "amount", "payee.name"]. Default: every field.',
        anyOf: [{ type: 'string' }, { type: 'array', items: {} }],
      },
      calculate: {
        description: 'Return one value instead of rows, e.g. {"$sum": "$amount"} or {"$count": "$id"}.',
        anyOf: [{ type: 'string' }, { type: 'object' }],
      },
      groupBy: {
        description: 'Fields to group by; select aggregates such as {"total": {"$sum": "$amount"}} with it.',
        anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
      },
      orderBy: {
        description: 'Ordering, e.g. [{"date": "desc"}, "amount"].',
        anyOf: [{ type: 'string' }, { type: 'object' }, { type: 'array', items: {} }],
      },
      limit: { type: 'integer', description: 'Maximum number of rows' },
      offset: { type: 'integer', description: 'Rows to skip' },
      splits: {
        type: 'string',
        enum: ['inline', 'grouped', 'all', 'none'],
        description:
          'transactions only. inline (default): split lines without their parent; grouped: parents with ' +
          'subtransactions; all: both; none: parents only.',
      },
    },
    required: ['table'],
    additionalProperties: false,
  },
};

export async function handler(
  args: Record<string, unknown>
): Promise<ReturnType<typeof successWithJson> | ReturnType<typeof errorFromCatch>> {
  try {
    if (!args.table || typeof args.table !== 'string') {
      return errorFromCatch('table is required and must be a string');
    }
    if (args.select !== undefined && args.calculate !== undefined) {
      return errorFromCatch('Pass select or calculate, not both');
    }

    return successWithJson(await runQuery(args as unknown as QuerySpec));
  } catch (err) {
    return errorFromCatch(err);
  }
}
