// ----------------------------
// CREATE ACCOUNT TOOL
// ----------------------------

import { createAccount } from '../../../actual-api.js';
import { successWithJson, errorFromCatch } from '../../../utils/response.js';

export const schema = {
  name: 'create-account',
  description:
    'Create an account. An off-budget account (a loan, a credit card in installments, an investment) is ' +
    'tracked without being part of the budget. Whether it is on or off budget cannot be changed later.',
  inputSchema: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Name of the account' },
      offBudget: { type: 'boolean', description: 'true for an off-budget account. Default false.' },
      initialBalance: {
        type: 'integer',
        description:
          'Starting balance as an integer without decimals (120.30 is 12030; negative for a debt). ' +
          'Adds a starting balance transaction dated today.',
      },
    },
    required: ['name'],
    additionalProperties: false,
  },
};

export async function handler(
  args: Record<string, unknown>
): Promise<ReturnType<typeof successWithJson> | ReturnType<typeof errorFromCatch>> {
  try {
    if (!args.name || typeof args.name !== 'string') {
      return errorFromCatch('name is required and must be a string');
    }
    if (args.initialBalance !== undefined && !Number.isInteger(args.initialBalance)) {
      return errorFromCatch('initialBalance must be an integer amount without decimals');
    }

    const id = await createAccount(
      { name: args.name, offbudget: args.offBudget === true },
      args.initialBalance as number | undefined
    );

    return successWithJson({ id, message: `Created account "${args.name}"` });
  } catch (err) {
    return errorFromCatch(err);
  }
}
