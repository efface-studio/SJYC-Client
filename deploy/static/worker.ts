// 현재 빌드의 공개 파일은 정적 저장소가 우선 응답한다. 여기에는 일치하지 않은 경로만 온다.
export function isPublicAsset(path: string): boolean {
  return (
    /^\/_next\/static\/chunks\/(?:turbopack-(?:worker-)?)?[a-z0-9_-]{13}\.(?:css|js)$/.test(path) ||
    /^\/_next\/static\/media\/PretendardVariable\.subset\.\d{1,3}\.[a-z0-9_-]{13}\.woff2$/.test(path)
  );
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (
      request.method !== 'GET' ||
      request.body !== null ||
      url.origin !== 'https://sjyc.efface.dev' ||
      !isPublicAsset(url.pathname) ||
      request.headers.has('range') ||
      request.headers.has('authorization')
    )
      return fetch(request);

    const deadline = Date.now() + 2000;
    let response = await fetch(request);
    // 교체 중인 이전 빌드의 해시 파일이 다른 원본에 있을 수 있다.
    for (let attempt = 1; attempt < 3; attempt++) {
      if (
        response.status !== 404 ||
        response.headers.has('set-cookie') ||
        response.headers.has('retry-after') ||
        request.signal.aborted ||
        Date.now() >= deadline
      )
        break;
      await response.body?.cancel();
      // 공개 파일의 재조회에는 쿠키, 인증 정보, 쿼리를 전달하지 않는다.
      response = await fetch(new Request(url.origin + url.pathname, { redirect: 'manual' }));
    }
    return response;
  },
};
