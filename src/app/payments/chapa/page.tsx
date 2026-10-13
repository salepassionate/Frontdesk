import { ChapaReturn } from '@/components/payments/ChapaReturn';

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/** Chapa sends the customer back here after checkout (return_url). */
export default async function ChapaReturnPage({ searchParams }: Props) {
  const { tx_ref: txRef = '' } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink-950 p-4">
      <ChapaReturn txRef={txRef} />
    </main>
  );
}
