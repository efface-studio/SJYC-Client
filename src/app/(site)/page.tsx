import { pageMetadata } from '@/lib/seo';
import { getSiteSearchSettings } from '@/lib/site-search-settings';
export async function generateMetadata() {
  const { title, description } = await getSiteSearchSettings();
  return { ...pageMetadata('/', title, description), title: { absolute: title } };
}
export { default } from './screen';
