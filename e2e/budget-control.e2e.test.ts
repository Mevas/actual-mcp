import { describe, it, expect, beforeAll, afterAll, inject } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createMcpClient, type McpClientHandle } from './helpers/mcp-client.js';

const ctx = inject('e2e');

interface Group {
  id: string;
  name: string;
  hidden: boolean;
  categories: Array<{ id: string; name: string; is_income: boolean; hidden: boolean; group_id: string }>;
}

describe.skipIf(!ctx.syncId)('categories, accounts, schedule links and queries (e2e)', () => {
  let mcp: McpClientHandle;

  const groups = async (): Promise<Group[]> =>
    JSON.parse((await mcp.callTool('get-grouped-categories', {})).text) as Group[];
  const category = async (id: string): Promise<Group['categories'][number] | undefined> =>
    (await groups()).flatMap((g) => g.categories).find((c) => c.id === id);
  const query = async (args: Record<string, unknown>): Promise<Array<Record<string, unknown>>> => {
    const res = await mcp.callTool('run-query', args);
    expect(res.isError, res.text).toBe(false);
    return JSON.parse(res.text) as Array<Record<string, unknown>>;
  };
  const createCategory = async (name: string, groupId: string): Promise<string> => {
    const res = await mcp.callTool('create-category', { name, groupId });
    expect(res.isError, res.text).toBe(false);
    return /created category (\S+?)"?$/.exec(res.text)![1];
  };
  const spend = async (categoryId: string, notes: string): Promise<void> => {
    const res = await mcp.callTool('create-transaction', {
      account: ctx.ids.accounts['Checking'],
      date: '2025-02-10',
      amount: -1_234,
      payee: ctx.ids.payees['Whole Foods'],
      category: categoryId,
      notes,
    });
    expect(res.isError, res.text).toBe(false);
  };

  beforeAll(async () => {
    mcp = await createMcpClient(ctx);
  });

  afterAll(async () => {
    await mcp?.close();
  });

  it('a category created or moved into the income group becomes an income category', async () => {
    const income = ctx.ids.categoryGroups['Income'];
    const created = await createCategory(`E2E Bonus ${randomUUID()}`, income);
    expect((await category(created))?.is_income).toBe(true);

    const moved = await createCategory(`E2E Side gig ${randomUUID()}`, ctx.ids.categoryGroups['Everyday']);
    expect((await category(moved))?.is_income).toBe(false);
    const update = await mcp.callTool('update-category', { id: moved, groupId: income });
    expect(update.isError, update.text).toBe(false);
    expect(await category(moved)).toMatchObject({ group_id: income, is_income: true });
  });

  it('hides a category and a group without renaming them', async () => {
    const name = `E2E Hidden ${randomUUID()}`;
    const id = await createCategory(name, ctx.ids.categoryGroups['Everyday']);
    expect((await mcp.callTool('update-category', { id, hidden: true })).isError).toBe(false);
    expect(await category(id)).toMatchObject({ name, hidden: true });

    const groupName = `E2E Group ${randomUUID()}`;
    const group = await mcp.callTool('create-category-group', { name: groupName });
    expect(group.isError, group.text).toBe(false);
    const groupId = (await groups()).find((g) => g.name === groupName)!.id;
    expect((await mcp.callTool('update-category-group', { id: groupId, hidden: true })).isError).toBe(false);
    expect((await groups()).find((g) => g.id === groupId)).toMatchObject({ name: groupName, hidden: true });
  });

  it('refuses to delete a used category without a target, and moves its transactions with one', async () => {
    const id = await createCategory(`E2E Old ${randomUUID()}`, ctx.ids.categoryGroups['Everyday']);
    const notes = `E2E delete ${randomUUID()}`;
    await spend(id, notes);

    const refused = await mcp.callTool('delete-category', { id });
    expect(refused.isError).toBe(true);
    expect(refused.text).toContain('transferCategoryId');
    expect(await category(id)).toBeDefined();

    const target = ctx.ids.categories['Groceries'];
    const deleted = await mcp.callTool('delete-category', { id, transferCategoryId: target });
    expect(deleted.isError, deleted.text).toBe(false);
    expect(await category(id)).toBeUndefined();
    const [row] = await query({ table: 'transactions', filter: { notes }, select: ['category'] });
    expect(row.category).toBe(target);
  });

  it('refuses to delete a group into one of its own categories', async () => {
    const groupName = `E2E Kids ${randomUUID()}`;
    expect((await mcp.callTool('create-category-group', { name: groupName })).isError).toBe(false);
    const groupId = (await groups()).find((g) => g.name === groupName)!.id;
    const used = await createCategory(`E2E Kids toys ${randomUUID()}`, groupId);
    const inside = await createCategory(`E2E Kids misc ${randomUUID()}`, groupId);
    await spend(used, `E2E kids ${randomUUID()}`);

    for (const transferCategoryId of [inside, 'no-such-category', ctx.ids.categories['Salary']]) {
      const res = await mcp.callTool('delete-category-group', { id: groupId, transferCategoryId });
      expect(res.isError, res.text).toBe(true);
    }
    expect(await category(used)).toBeDefined();
  });

  it('deletes an unused category without a target', async () => {
    const id = await createCategory(`E2E Unused ${randomUUID()}`, ctx.ids.categoryGroups['Everyday']);
    const res = await mcp.callTool('delete-category', { id });
    expect(res.isError, res.text).toBe(false);
    expect(await category(id)).toBeUndefined();
  });

  it('creates, renames, closes and reopens an account', async () => {
    const name = `E2E Card ${randomUUID()}`;
    const created = await mcp.callTool('create-account', { name, offBudget: true, initialBalance: -50_000 });
    expect(created.isError, created.text).toBe(false);
    const { id } = JSON.parse(created.text) as { id: string };
    const account = async (): Promise<Record<string, unknown> | undefined> =>
      (await query({ table: 'accounts', filter: { id }, select: ['name', 'offbudget', 'closed'] }))[0];
    expect(await account()).toMatchObject({ name, offbudget: true, closed: false });

    const renamed = `${name} renamed`;
    expect((await mcp.callTool('update-account', { id, name: renamed })).isError).toBe(false);
    expect((await account())?.name).toBe(renamed);

    const refused = await mcp.callTool('close-account', { id });
    expect(refused.isError).toBe(true);
    expect(refused.text).toContain('transferAccountId');

    const closed = await mcp.callTool('close-account', { id, transferAccountId: ctx.ids.accounts['Savings'] });
    expect(closed.isError, closed.text).toBe(false);
    expect((await account())?.closed).toBe(true);

    expect((await mcp.callTool('reopen-account', { id })).isError).toBe(false);
    expect((await account())?.closed).toBe(false);
  });

  it('links a payment to a schedule and unlinks it', async () => {
    const schedule = await mcp.callTool('create-schedule', {
      name: `E2E Gym ${randomUUID()}`,
      account: ctx.ids.accounts['Checking'],
      payee: ctx.ids.payees['Whole Foods'],
      amount: -1_234,
      date: { frequency: 'monthly', interval: 1, start: '2025-02-10', endMode: 'never' },
    });
    expect(schedule.isError, schedule.text).toBe(false);
    const scheduleId = (JSON.parse(schedule.text) as { id: string }).id;
    const notes = `E2E link ${randomUUID()}`;
    await spend(ctx.ids.categories['Groceries'], notes);
    const [txn] = await query({ table: 'transactions', filter: { notes }, select: ['id'] });

    const link = await mcp.callTool('update-transaction', { id: txn.id, schedule: scheduleId });
    expect(link.isError, link.text).toBe(false);
    expect((await query({ table: 'transactions', filter: { notes }, select: ['schedule'] }))[0].schedule).toBe(
      scheduleId
    );

    expect((await mcp.callTool('update-transaction', { id: txn.id, schedule: null })).isError).toBe(false);
    expect((await query({ table: 'transactions', filter: { notes }, select: ['schedule'] }))[0].schedule).toBeNull();
  });

  it('run-query filters, joins and sums', async () => {
    const rows = await query({
      table: 'transactions',
      filter: { 'payee.name': 'Employer' },
      select: ['amount', 'category.name'],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ amount: 300_000, 'category.name': 'Salary' });

    const total = await mcp.callTool('run-query', {
      table: 'transactions',
      filter: { 'payee.name': 'Employer' },
      calculate: { $sum: '$amount' },
    });
    expect(total.isError, total.text).toBe(false);
    expect(JSON.parse(total.text)).toBe(300_000);
  });

  it('run-query reports an unknown field as an error', async () => {
    const res = await mcp.callTool('run-query', { table: 'transactions', select: ['no_such_field'] });
    expect(res.isError).toBe(true);
  });
});
