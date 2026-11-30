import type { Metadata } from 'next';
import { CENTER } from '@/config/center';

import { siteOrigin } from '@/config/site-origin';

export const sections = {
  '/about': ['센터 안내', '중구청소년센터의 위치와 운영시간, 층별 시설과 이용 방법을 확인하세요.'],
  '/about/cafe-lala': [
    '카페 라라 · 센터 안내',
    '중구청소년센터 지하 1층 카페 라라의 공간 사진, 운영시간, 메뉴와 회원 혜택을 확인하세요.',
  ],
  '/programs': [
    '프로그램',
    '중구청소년센터의 교육·문화·체육 프로그램을 찾아보고 대상, 일정과 신청 방법을 확인하세요.',
  ],
  '/programs/calendar': ['프로그램 일정', '센터 프로그램의 운영 일정과 모집 기간을 달력에서 확인하세요.'],
  '/clubs': ['동아리', '중구청소년센터 청소년 동아리의 활동 분야, 모임과 모집 정보를 확인하세요.'],
  '/spaces': [
    '공간 예약',
    '이용할 수 있는 센터 공간을 살펴보고 장소별 수용 인원과 예약 가능 시간을 확인하세요.',
  ],
  '/notices': ['공지사항', '중구청소년센터의 운영 공지와 청소년 활동, 교육 소식을 확인하세요.'],
  '/gallery': ['센터 소식·갤러리', '중구청소년센터 활동 현장을 사진과 영상으로 만나보세요.'],
  '/kdream': [
    '중구 꿈드림',
    '학교 밖 청소년을 위한 상담, 검정고시, 진로 체험부터 건강과 급식까지. 중구 꿈드림의 프로그램과 이용 방법을 확인하세요.',
  ],
  '/qna': ['질문·문의', '센터 이용에 대해 자주 묻는 질문과 답변을 확인하고 담당자에게 문의하세요.'],
} as const;

export function pageMetadata(path: string, title: string, description: string): Metadata {
  const url = new URL(path, siteOrigin).href;
  const image = new URL('/media/center-exterior.webp', siteOrigin).href;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      locale: 'ko_KR',
      siteName: CENTER.name,
      url,
      title,
      description,
      images: [{ url: image, alt: '중구청소년센터 전경' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export function sectionMetadata(path: keyof typeof sections): Metadata {
  const [title, description] = sections[path];
  return pageMetadata(path, title, description);
}
