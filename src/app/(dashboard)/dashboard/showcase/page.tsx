import { Interactive3DShowcase } from '@/components/dashboard/showcase/Interactive3DShowcase';

export const metadata = {
  title: '3D Interactive Showcase Studio',
};

export default function ShowcasePage() {
  return (
    <div className="space-y-6">
      <Interactive3DShowcase />
    </div>
  );
}
