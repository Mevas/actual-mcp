// ----------------------------
// DELETE CATEGORY TOOL
// ----------------------------

import { categoryInUse, deleteCategory } from '../../../actual-api.js';
import { successWithJson, errorFromCatch } from '../../../utils/response.js';

export const schema = {
  name: 'delete-category',
  description:
    'Delete a category. If it has transactions or budgeted amounts, pass transferCategoryId: they move to that ' +
    'category (both must be income, or both expense), as the app asks when you delete one.',
  inputSchema: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        description: 'ID of the category. Should be in UUID format.',
      },
      transferCategoryId: {
        type: 'string',
        description: 'ID of the category that takes over its transactions and budgeted amounts.',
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

    // Reason: without a target Actual deletes it anyway and leaves its transactions uncategorized.
    if (!transferCategoryId && (await categoryInUse(args.id))) {
      return errorFromCatch(
        `Category ${args.id} has transactions or budgeted amounts: pass transferCategoryId to move them`
      );
    }

    await deleteCategory(args.id, transferCategoryId);

    return successWithJson('Successfully deleted category ' + args.id);
  } catch (err) {
    return errorFromCatch(err);
  }
}
