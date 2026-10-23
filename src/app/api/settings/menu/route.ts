import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { menuForEditor, parseChoices, resetMenu, saveMenu } from '@/lib/menu';

// Settings -> Menu: which dashboard pages the business sees, in which section and order (db/menu.sql).
// Owner and managers. PUT replaces the business's own choices; DELETE goes back to the industry default.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    return ok(await menuForEditor(business.id));
  } catch (error) { return fail(error); }
}

export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    await saveMenu(business.id, parseChoices(await request.json().catch(() => null)));
    return ok(await menuForEditor(business.id));
  } catch (error) { return fail(error); }
}

export async function DELETE() {
  try {
    const business = await requireBusiness(await requireUser());
    await resetMenu(business.id);
    return ok(await menuForEditor(business.id));
  } catch (error) { return fail(error); }
}
