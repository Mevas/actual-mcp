// ----------------------------
// CREATE CATEGORY TOOL
// ----------------------------

import { successWithJson, errorFromCatch } from '../../../utils/response.js';
import { createCategory, getCategoryGroups } from '../../../actual-api.js';

export const schema = {
  name: 'create-category',
  description:
    'Create a new category. A category created in the income group is an income category; in any other group it is an expense category.',
  inputSchema: {
    type: 'object',
    properties: {
      name: {
        type: 'string',
        description: 'Name of the category',
      },
      groupId: {
        type: 'string',
        description: 'ID of the category group. Should be in UUID format.',
      },
      hidden: {
        type: 'boolean',
        description: 'Create it hidden. Default false.',
      },
    },
    required: ['name', 'groupId'],
  },
};

export async function handler(
  args: Record<string, unknown>
): Promise<ReturnType<typeof successWithJson> | ReturnType<typeof errorFromCatch>> {
  try {
    if (!args.name || typeof args.name !== 'string') {
      return errorFromCatch('name is required and must be a string');
    }
    const group = (await getCategoryGroups()).find((g) => g.id === args.groupId);
    if (!group) {
      return errorFromCatch(`No category group with id ${String(args.groupId)}`);
    }

    // Reason: Actual keeps is_income on the category itself and never derives it from the group,
    // so a category made in the income group without it would count as an expense.
    const id: string = await createCategory({
      name: args.name,
      group_id: group.id,
      is_income: group.is_income,
      hidden: args.hidden === true,
    });

    return successWithJson('Successfully created category ' + id);
  } catch (err) {
    return errorFromCatch(err);
  }
}
