import { notFound } from 'next/navigation';
import { POLICY_NAV } from '@/domain/labels';
import { pageMetadata } from '@/lib/seo';
import Screen from './screen';
type Props = { params: Promise<{ key: string }> };
export async function generateMetadata({ params }: Props) {
  const { key } = await params;
  const policy = POLICY_NAV.find((p) => p.key === key);
  if (!policy) notFound();
  // 동일한 문서 모음을 스크롤 위치만 바꾸어 보여준다.
  return pageMetadata(
    '/policies/privacy',
    policy.title,
    '중구청소년센터 온라인 서비스의 개인정보 처리방침, 이용약관과 이용자 권리를 확인하세요.',
  );
}
export default Screen;
