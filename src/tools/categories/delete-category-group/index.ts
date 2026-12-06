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

    const allGroups = await getCategoryGroups();
    const group = allGroups.find((g) => g.id === args.id);
    if (transferCategoryId) {
      // Reason: unlike a single category's delete, Actual checks nothing about the target here; a missing
      // target or one inside the group leaves the transactions pointing at a deleted category.
      const target = allGroups.flatMap((g) => g.categories ?? []).find((c) => c.id === transferCategoryId);
      if (!target || target.group_id === args.id) {
        return errorFromCatch('transferCategoryId must be an existing category outside this group');
      }
      if (group && target.is_income !== group.is_income) {
        return errorFromCatch('Cannot transfer between income and expense categories');
      }
    } else {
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
