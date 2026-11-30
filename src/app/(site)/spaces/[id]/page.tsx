import { publicSpace } from '@/lib/public-detail';
import { pageMetadata, sections } from '@/lib/seo';
import Screen from './screen';

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const item = await publicSpace(id);
  const [section, fallback] = sections['/spaces'];
  if (!item) return { title: section, robots: { index: false } };
  return pageMetadata(
    '/spaces/' + encodeURIComponent(id),
    item.name,
    item.description.replace(/\s+/g, ' ').trim().slice(0, 160) || fallback,
  );
}
export default async function DetailPage({ params }: Props) {
  const { id } = await params;
  return <Screen initial={await publicSpace(id)} />;
}
