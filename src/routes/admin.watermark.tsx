import { createFileRoute } from '@tanstack/react-router';
import { WatermarkPanel } from '@/components/admin/watermark-panel';

export const Route = createFileRoute('/admin/watermark')({
  head: () => ({ meta: [{ title: 'Product Image Watermark | Captain Marine Admin' }, { name: 'description', content: 'Watermark settings and processing for product images.' }, { property: 'og:title', content: 'Product Image Watermark | Captain Marine Admin' }, { property: 'og:description', content: 'Watermark settings and processing for product images.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: WatermarkPage,
});

function WatermarkPage() {
  return <WatermarkPanel />;
}
