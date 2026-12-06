// ----------------------------
// UPDATE ACCOUNT TOOL
// ----------------------------

import { updateAccount } from '../../../actual-api.js';
import { successWithJson, errorFromCatch } from '../../../utils/response.js';

export const schema = {
  name: 'update-account',
  description: 'Rename an account. Use update-note with target "account" for its note.',
  inputSchema: {
    type: 'object',
    properties: {
      id: { type: 'string', description: 'ID of the account. Should be in UUID format.' },
      name: { type: 'string', description: 'New name for the account' },
    },
    required: ['id', 'name'],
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
    if (!args.name || typeof args.name !== 'string') {
      return errorFromCatch('name is required and must be a string');
    }

    await updateAccount(args.id, { name: args.name });

    return successWithJson('Successfully renamed account ' + args.id);
  } catch (err) {
    return errorFromCatch(err);
  }
}
