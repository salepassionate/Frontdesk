import { ItemDetailView } from '@/components/dashboard/catalog/ItemDetailView';

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ItemDetailView id={id} />;
}
