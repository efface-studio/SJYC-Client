import { sectionMetadata } from '@/lib/seo';
import { CenterGuide } from './center-guide';
import './about.css';

export const metadata = sectionMetadata('/about');
export default function AboutPage() {
  return <CenterGuide />;
}
