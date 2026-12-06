// ----------------------------
// REOPEN ACCOUNT TOOL
// ----------------------------

import { reopenAccount } from '../../../actual-api.js';
import { successWithJson, errorFromCatch } from '../../../utils/response.js';

export const schema = {
  name: 'reopen-account',
  description: 'Reopen a closed account.',
  inputSchema: {
    type: 'object',
    properties: {
      id: { type: 'string', description: 'ID of the account. Should be in UUID format.' },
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

    await reopenAccount(args.id);

    return successWithJson('Successfully reopened account ' + args.id);
  } catch (err) {
    return errorFromCatch(err);
  }
}
