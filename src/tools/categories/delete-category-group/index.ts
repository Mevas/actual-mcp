// ----------------------------
// DELETE CATEGORY GROUP TOOL
// ----------------------------

import { categoryInUse, deleteCategoryGroup, getCategoryGroups } from '../../../actual-api.js';
import { successWithJson, errorFromCatch } from '../../../utils/response.js';

export const schema = {
  name: 'delete-category-group',
  description:
    'Delete a category group and its categories. If any of them has transactions or budgeted amounts, pass ' +
    'transferCategoryId (a category outside the group): they move there.',
  inputSchema: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        description: 'ID of the category group. Should be in UUID format.',
      },
      transferCategoryId: {
        type: 'string',
        description: "ID of the category that takes over the group's transactions and budgeted amounts.",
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
    const transferCategoryId = typeof args.transferCategoryId === 'string' ? args.transferCategoryId : undefined;

    if (!transferCategoryId) {
      const group = (await getCategoryGroups()).find((g) => g.id === args.id);
      for (const category of group?.categories ?? []) {
        if (await categoryInUse(category.id)) {
          return errorFromCatch(
            `Category "${category.name}" in this group has transactions or budgeted amounts: ` +
              'pass transferCategoryId to move them'
          );
        }
      }
    }

    await deleteCategoryGroup(args.id, transferCategoryId);

    return successWithJson('Successfully deleted category group ' + args.id);
  } catch (err) {
    return errorFromCatch(err);
  }
}
