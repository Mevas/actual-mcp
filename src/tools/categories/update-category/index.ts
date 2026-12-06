// ----------------------------
// UPDATE CATEGORY TOOL
// ----------------------------

import { successWithJson, errorFromCatch } from '../../../utils/response.js';
import { getCategories, getCategoryGroups, updateCategory } from '../../../actual-api.js';

export const schema = {
  name: 'update-category',
  description:
    'Rename a category, move it to another group, or hide or show it. Moving it into the income group makes it ' +
    'an income category, and moving it out makes it an expense category.',
  inputSchema: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        description: 'ID of the category. Should be in UUID format.',
      },
      name: {
        type: 'string',
        description: 'New name for the category.',
      },
      groupId: {
        type: 'string',
        description: 'ID of the group to move it to. Should be in UUID format.',
      },
      hidden: {
        type: 'boolean',
        description: 'true hides the category, false shows it again.',
      },
    },
    required: ['id'],
  },
};

export async function handler(
  args: Record<string, unknown>
): Promise<ReturnType<typeof successWithJson> | ReturnType<typeof errorFromCatch>> {
  try {
    if (!args.id || typeof args.id !== 'string') {
      return errorFromCatch('id is required and must be a string');
    }
    const current = (await getCategories()).find((c) => c.id === args.id && 'group_id' in c);
    if (!current) {
      return errorFromCatch(`No category with id ${args.id}`);
    }

    // Reason: Actual's update trims `name` unconditionally, so it must always be sent.
    const data: Record<string, unknown> = { name: typeof args.name === 'string' ? args.name : current.name };
    if (typeof args.hidden === 'boolean') {
      data.hidden = args.hidden;
    }
    if (args.groupId !== undefined) {
      const group = (await getCategoryGroups()).find((g) => g.id === args.groupId);
      if (!group) {
        return errorFromCatch(`No category group with id ${String(args.groupId)}`);
      }
      data.group_id = group.id;
      data.is_income = group.is_income;
    }

    await updateCategory(args.id, data);

    return successWithJson('Successfully updated category ' + args.id);
  } catch (err) {
    return errorFromCatch(err);
  }
}
