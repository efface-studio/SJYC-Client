# 운영 웹의 정적 파일 제공

서로 다른 배포본이 연결되어 있어도 현재 운영 빌드의 JavaScript, CSS, Pretendard 폰트를 같은 파일명으로 제공한다. 웹 페이지와 API는 기존 경로를 유지한다. 폰트나 빌드 도구를 바꾸면 허용하는 파일명과 실제 산출물이 일치하는지 먼저 확인한다.

## 준비

Node.js 24와 Wrangler 4를 사용한다. 운영 계정과 이 도메인에 등록된 기존 Worker 경로를 확인한다. 클라이언트 저장소 루트에서 `RELEASE_DIR`에 현재 서비스가 실행 중인 빌드 디렉터리를 지정한다. 소스의 최신 커밋과 실제 운영 빌드가 다를 수 있다.

```sh
node deploy/static/prepare.mjs "$RELEASE_DIR"
wrangler deploy --config deploy/static/wrangler.json --dry-run
```

준비 스크립트는 `.next/edge-static`을 새로 만든다. 이 디렉터리가 이미 있으면 중단한다. 준비한 파일은 커밋하지 않는다. 소스맵, TypeScript 원본, 심볼릭 링크, 인증 정보 및 사용자 업로드는 배포 대상에서 제외한다.

## 배포와 복구

1. 준비한 파일과 운영 원본의 실제 HTTP 응답을 바이트 단위로 비교한다.
2. `wrangler deploy --config deploy/static/wrangler.json`으로 두 정적 경로에만 적용한다.
3. 외부에서 첫 화면과 관리자 로그인에 필요한 파일을 받아 상태 코드, MIME 형식, 캐시 및 보안 헤더를 확인한다.
4. 문제가 생기면 이 Worker에 연결한 `/_next/static/chunks/*`와 `/_next/static/media/*` 두 경로만 해제해 원본으로 복구한다.

목록에 없는 파일은 기존 웹으로 전달한다. 형식이 일치하는 다른 빌드의 파일에서 404가 발생하면 최대 두 번 더 조회한다. 재조회에는 쿠키, 인증 헤더, 쿼리 문자열을 포함하지 않는다. 계속 찾을 수 없는 파일은 404를 유지한다.
