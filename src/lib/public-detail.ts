import { cache } from 'react';
import { notFound } from 'next/navigation';
import { isApiError } from '@/api/errors';
import { httpClient } from '@/api/http';
import { IS_MOCK } from '@/config/env';

function publicReader<T>(get: (id: string) => Promise<T>) {
  return cache(async (id: string) => {
    // 모의 데이터는 각 브라우저에서 편집할 수 있어 클라이언트가 읽는다.
    if (IS_MOCK) return;
    try {
      return await get(id);
    } catch (error) {
      if (isApiError(error, 'NOT_FOUND')) notFound();
      throw error;
    }
  });
}

export const publicProgram = publicReader(httpClient.programs.get);
export const publicNotice = publicReader(httpClient.notices.get);
export const publicClub = publicReader(httpClient.clubs.get);
export const publicSpace = publicReader(httpClient.spaces.get);
