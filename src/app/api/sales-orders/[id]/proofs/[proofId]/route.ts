import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fail, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string; proofId: string }> };

// Payment screenshots live in ./private/payment-proofs (never public): only the
// owner of the order's business can open them.
const PROOF_FILE = /^[a-f0-9]{24}\.(jpg|png|webp|pdf)$/;
const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { id, proofId } = await params;
    const business = await requireBusiness(await requireUser());
    const [proof] = await query<{ file_name: string }>(
      `select p.file_name from payment_proofs p join sales_orders o on o.id = p.order_id
       where p.id = $1 and p.order_id = $2 and o.business_id = $3 and p.business_id = $3`,
      [proofId, id, business.id],
    );
    if (!proof || !PROOF_FILE.test(proof.file_name)) return new Response('Not found', { status: 404 });
    let bytes: Buffer;
    try { bytes = await readFile(path.join(process.cwd(), 'private', 'payment-proofs', proof.file_name)); }
    catch { return new Response('Not found', { status: 404 }); }
    const type = TYPES[proof.file_name.split('.').pop()!];
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': type,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        ...(type === 'application/pdf' ? { 'Content-Disposition': `attachment; filename="${proof.file_name}"` } : {}),
      },
    });
  } catch (error) { return fail(error); }
}
