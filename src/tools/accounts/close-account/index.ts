// ----------------------------
// CLOSE ACCOUNT TOOL
// ----------------------------

import { closeAccount } from '../../../actual-api.js';
import { successWithJson, errorFromCatch } from '../../../utils/response.js';

export const schema = {
  name: 'close-account',
  description:
    'Close an account, keeping its history. If its balance is not zero, pass transferAccountId: the balance ' +
    'moves there as a transfer dated today. An account with no transactions at all is deleted instead.',
  inputSchema: {
    type: 'object',
    properties: {
      id: { type: 'string', description: 'ID of the account to close. Should be in UUID format.' },
      transferAccountId: {
        type: 'string',
        description: 'ID of the account that receives the remaining balance.',
      },
      transferCategoryId: {
        type: 'string',
        description: 'Category for that transfer, needed when it moves money between on- and off-budget accounts.',
      },
    },
    required: ['id'],
    additionalProperties: false,
  },
};

export async function handler(
  args: Record<string, unknown>
): Promise<ReturnType<typeof successWithJson> | ReturnType<typeof errorFromCatch>> {
  try {
    if (!args.id || typeof args.id !== 'string') {
      return errorFromCatch('id is required and must be a string');
    }
    const optional = (key: string): string | undefined => (typeof args[key] === 'string' ? args[key] : undefined);

    await closeAccount(args.id, optional('transferAccountId'), optional('transferCategoryId'));

    return successWithJson('Successfully closed account ' + args.id);
  } catch (err) {
    return errorFromCatch(err);
  }
}
