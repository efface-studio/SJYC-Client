'use client';
import { useEffect } from 'react';

/** 로그인한 화면의 동적 제목은 서버가 보낸 제목 요소를 갱신한다. */
export function BrowserTitle({ children }: { children: string }) {
  useEffect(() => {
    document.title = children;
  }, [children]);
  return null;
}
