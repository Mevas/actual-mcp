// ----------------------------
// UPDATE CATEGORY GROUP TOOL
// ----------------------------

import { successWithJson, errorFromCatch } from '../../../utils/response.js';
import { getCategoryGroups, updateCategoryGroup } from '../../../actual-api.js';

export const schema = {
  name: 'update-category-group',
  description: 'Rename a category group, or hide or show it.',
  inputSchema: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        description: 'ID of the category group. Should be in UUID format.',
      },
      name: {
        type: 'string',
        description: 'New name for the category group',
      },
      hidden: {
        type: 'boolean',
        description: 'true hides the group, false shows it again.',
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

    const current = (await getCategoryGroups()).find((g) => g.id === args.id);
    if (!current) {
      return errorFromCatch(`No category group with id ${args.id}`);
    }

    // Reason: Actual's update upper-cases `name` unconditionally, so it must always be sent.
    const data: Record<string, unknown> = { name: typeof args.name === 'string' ? args.name : current.name };
    if (typeof args.hidden === 'boolean') {
      data.hidden = args.hidden;
    }

    await updateCategoryGroup(args.id, data);

    return successWithJson('Successfully updated category group ' + args.id);
  } catch (err) {
    return errorFromCatch(err);
  }
}
