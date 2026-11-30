/** HTTP 요청의 Host 헤더 대신 배포 설정에서 검색용 대표 주소를 읽는다. */
export const siteOrigin = new URL(process.env.SITE_URL || 'https://sjyc.efface.dev').origin;
