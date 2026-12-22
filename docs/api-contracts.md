# API 계약 초안

> SJYC-Server 저장소가 비어 있어(2026-10-17 확인) 프론트엔드 요구로 작성한 **초안**이다. 서버 확정 시 이 문서와 `src/api/client.ts`, `src/domain/types.ts` 를 함께 갱신한다. 실제 경로 매핑은 `src/api/http.ts`.

## 공통

- Base URL: `NEXT_PUBLIC_API_BASE_URL`
- 인증: HttpOnly 세션 쿠키, `credentials: 'include'`
- CSRF: GET 외 요청에 `X-XSRF-TOKEN` (쿠키 `XSRF-TOKEN` 값)
- 응답 envelope

```json
{ "success": true, "data": {} }
{ "success": false, "error": { "code": "CONFLICT", "message": "이미 신청한 프로그램입니다.", "reason": "DUPLICATE", "fieldErrors": { "phone": "..." } } }
```

- 오류 코드: `UNAUTHENTICATED`(401) `FORBIDDEN`(403) `NOT_FOUND`(404) `VALIDATION`(400/422) `CONFLICT`(409, reason: `DUPLICATE|CAPACITY_FULL|RECRUIT_CLOSED|EMAIL_TAKEN|CANCEL_DEADLINE_PASSED|INVALID_STATE`) `RATE_LIMITED`(429) `SERVER`(5xx)
- `message` 는 사용자에게 그대로 보여줄 수 있는 문장이어야 하며 스택·내부 정보를 담지 않는다.
- 목록: `?q=&status=&sort=newest|oldest|title&page=1&pageSize=10` → `{ items, total, page, pageSize }`
- 날짜: ISO 8601(UTC). 날짜만 필요한 입력(예약일·폼의 날짜)은 `YYYY-MM-DD`(서울 기준).

## 인증

| 메서드 | 경로                                                        | 설명                                                                                                                                                                |
| ------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/auth/session`                                             | 현재 세션 `{ user, expiresAt }`, 없으면 401                                                                                                                         |
| POST   | `/auth/login`                                               | `{ email, password }` → 세션. 실패 메시지는 원인을 특정하지 않는다                                                                                                  |
| POST   | `/auth/logout`                                              | 세션 폐기                                                                                                                                                           |
| POST   | `/auth/signup`                                              | 이름·이메일·비밀번호·실제 생년월일·성별·중구 거주 여부·휴대전화·약관 및 만 14세 미만 법정대리인 동의을 검증하고 휴대전화 인증을 시작한다. HttpOnly 쿠키를 발급한다. |
| GET    | `/auth/phone-verification`                                  | 현재 번호와 재발송 가능 시각, 코드 만료 시각을 조회한다.                                                                                                            |
| POST   | `/auth/phone-verification/resend`                           | 같은 번호는 30초 뒤 다시 요청한다. 새 번호를 전달하면 즉시 변경할 수 있다. 성공하면 이전 코드를 무효화한다.                                                         |
| POST   | `/auth/phone-verification/confirm`                          | 여섯 자리 코드를 확인한 뒤 계정을 만든다. 소셜 가입은 세션도 발급한다.                                                                                              |
| POST   | `/auth/email-verification/resend`                           | `{ email }` (요청 제한)                                                                                                                                             |
| POST   | `/auth/password-reset`                                      | `{ email }` — 가입 여부와 무관하게 같은 응답                                                                                                                        |
| POST   | `/auth/password-reset/confirm`                              | `{ token, password }`                                                                                                                                               |
| GET    | `/auth/oauth/{kakao\|naver\|apple\|google}/start?redirect=` | 서버 주도 OAuth 시작 (architecture.md 참고)                                                                                                                         |

## 사용자

| 메서드 | 경로                                                         | 설명                                                                                                                                           |
| ------ | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| PATCH  | `/me/profile`                                                | `{ name, phone, agreeMarketing }` → User                                                                                                       |
| DELETE | `/me`                                                        | 탈퇴                                                                                                                                           |
| GET    | `/me/applications`, `/me/applications/{id}`                  | 본인 신청만 (타인 id 는 404)                                                                                                                   |
| POST   | `/me/applications/{id}/cancel`                               | 취소 기한 검사                                                                                                                                 |
| GET    | `/me/clubs`, `/me/club-applications`                         |                                                                                                                                                |
| GET    | `/me/reservations` · POST `/me/reservations/{id}/cancel`     |                                                                                                                                                |
| GET    | `/me/inquiries`, `/me/inquiries/{id}`                        | 본인 문의만                                                                                                                                    |
| GET    | `/me/notifications`                                          | 본인 알림 `Notification[]`, 최신순. 읽지 않은 수는 `readAt === null` 개수                                                                      |
| POST   | `/me/notifications/read`                                     | `{ ids?: string[] }` — 생략하면 본인 알림 전체 읽음. 타인 id 는 무시                                                                           |
| GET    | `/media`                                                     | 센터 공식 채널 사진·영상 `MediaItem[]`, 최신순                                                                                                 |
| GET    | `/program-categories`                                        | `[{ id, name, group }]`                                                                                                                        |
| GET    | `/programs?month=YYYY-MM`, `/programs/{id}`                  | 게시 상태만. `recruitStatus` 는 서버 계산                                                                                                      |
| POST   | `/programs/{id}/applications`                                | `{ phone, note, agreePrivacy }` → 접수번호(`receiptNo`) 발급                                                                                   |
| GET    | `/notices`, `/notices/{id}`                                  | 게시 상태만, 고정 공지 우선                                                                                                                    |
| GET    | `/clubs`, `/clubs/{id}`                                      |                                                                                                                                                |
| GET    | `/clubs/{id}/members`, `/clubs/{id}/posts`                   | 동아리원만. 명단은 마스킹된 이름                                                                                                               |
| POST   | `/clubs/{id}/applications`                                   | `{ motivation, agreePrivacy }`                                                                                                                 |
| GET    | `/spaces`, `/spaces/{id}`, `/spaces/{id}/availability?date=` | 1시간 단위 슬롯                                                                                                                                |
| POST   | `/spaces/{id}/reservations`                                  | `{ date, startTime, endTime, headcount, companionNos, phone, purpose, agreePrivacy }` 인원은 대표자 1명과 동반 회원 수의 합이며 즉시 확정한다. |
| POST   | `/inquiries`                                                 | `{ category, title, body, agreePrivacy }`                                                                                                      |
| GET    | `/faqs`                                                      | 게시된 FAQ                                                                                                                                     |
| GET    | `/policies/{terms\|privacy\|no-email}`                       | `{ title, body, confirmed, effectiveAt }`                                                                                                      |

### 시설 이용

- 기존 계정은 `PUT /me/membership`으로 실제 이용자 정보를 한 번 보완한다. 신청 결과는 `{ memberNo, pendingApproval }`이다. 회원번호는 맨 앞의 0을 포함한 8자리 문자열이다.
- `POST /me/membership/qr`은 유효기간이 90초인 일회용 회원 QR을 발급한다. 이전 코드는 새로 발급할 때 무효가 된다.
- 등록 단말에서 `POST /kiosk/membership/signup`으로 휴대전화 없이 가입한다. 조회와 본인 확인은 `POST /kiosk/membership/lookup`, `POST /kiosk/membership/confirm` 순서로 처리한다. 확인 후 발급되는 토큰은 시설 이용에만 쓴다.
- `GET /admin/usage?from=YYYY-MM-DD&to=YYYY-MM-DD&branch=...`의 지점은 선택 항목이다. `/export`에 같은 조건과 `format=csv|daily|integrated`를 보내면 파일 본문으로 응답한다. CSV는 선택 기간, 전체실적은 종료일이 속한 달 전체, 통합실적은 해당 연도 1월 1일부터 종료일까지다.
- 실적을 정정할 때는 조회한 버전 `revision`과 보고 사업 `program`, 명단 `people`, 제외 여부 `void`, 정정 사유 `reason`을 보낸다. 동시에 다른 담당자가 수정했으면 다시 조회한다.

## 관리자 (모두 서버 권한 검사 필수)

| 메서드    | 경로                                                                                                                                           | 권한                                     |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| GET       | `/admin/dashboard?periodDays=`                                                                                                                 | admin.access                             |
| CRUD      | `/admin/notices`                                                                                                                               | notice.write                             |
| CRUD      | `/admin/programs` (신청 이력이 있으면 삭제 불가 → 비공개 전환)                                                                                 | program.write                            |
| GET       | `/admin/applications`, `/admin/applications/{id}`                                                                                              | application.decide                       |
| POST      | `/admin/applications/decisions` `{ ids, decision, reason }` → `{ succeeded, failed[] }`                                                        | application.decide                       |
| GET/PATCH | `/admin/members`, `/admin/members/{id}` `{ roles?, status? }` (본인 변경 불가, `developer` 역할 부여·개발자 계정 변경은 developer.access 필요) | member.read / member.manage              |
| CRUD      | `/admin/clubs`, GET `/admin/club-applications`, POST `/admin/club-applications/{id}/decision`                                                  | club.manage                              |
| GET/POST  | `/admin/spaces` · PUT/DELETE `/admin/spaces/{id}`                                                                                              | space.manage                             |
| GET/POST  | `/admin/spaces/{id}/blocks` · DELETE `/admin/spaces/{id}/blocks/{blockId}`                                                                     | space.manage                             |
| GET       | `/admin/reservations` · POST `/admin/reservations/{id}/status`                                                                                 | space.manage, 취소·퇴실과 사유           |
| GET       | `/admin/membership/pending` · POST `/admin/membership/{id}/approve`                                                                            | member.manage, 법정대리인 증빙 확인 필수 |
| GET       | `/admin/usage`, `/admin/usage/export`, `/admin/spaces/report-programs`                                                                         | space.manage                             |
| GET/PATCH | `/admin/usage/{id}`                                                                                                                            | space.manage와 member.manage 모두 필요   |
| GET/PUT   | `/admin/inquiries`, `/admin/inquiries/{id}/answer`                                                                                             | inquiry.answer                           |
| CRUD      | `/admin/faqs`                                                                                                                                  | inquiry.answer                           |
| GET/PUT   | `/admin/policies`, `/admin/policies/{key}` `{ body, effectiveAt }`                                                                             | policy.manage                            |
| GET       | `/admin/audit-events`                                                                                                                          | audit.read                               |

회원 목록의 `status=awaiting`은 법정대리인 확인 대기 중인 신청, `status=active`는 승인 대기를 제외한 정상 회원이다. 회원번호로 정확히 검색할 수 있으며 키오스크 전용 회원은 이메일과 비밀번호를 사용하지 않는다.

시설 예약 목록의 `status`에는 `reserved`(입실 전), `inUse`(이용 중), `checkedOut`(퇴실 완료), `unclaimed`(미입실), `cancelled`(취소)를 사용한다. 기존 `approved`는 당일 대시보드에서 취소되지 않은 확정 건 전체를 조회할 때 사용한다. 시작 후 10분 동안 입실하지 않으면 현장 이용에 개방한다. 자동 개방 처리 시 `status=cancelled`와 `noShowAt`을 함께 저장한다. `noShowAt`이 있으면 처리 직전과 동일하게 미입실 목록에 표시하고 일반 취소에서 제외한다.

모든 관리자 변경은 서버가 감사 이벤트(`actor, action, target, summary, at`)를 남긴다. 개인정보 원문은 summary 에 넣지 않는다.

### 동아리 운영 (club.manage 또는 그 동아리 담당자 — 서버가 동아리별로 검사)

- 세션 사용자에 `managedClubIds`(담당 동아리 ID)를 내려준다. 담당자가 있으면 관리자 화면에는 동아리 운영·출석 메뉴만 보인다.
- 담당자 지정(club.manage): GET/POST `/admin/clubs/{id}/managers` `{ email }`(가입된 활동 회원만, 중복 CONFLICT), DELETE `/admin/clubs/{id}/managers/{userId}`. 지정 시 본인에게 `club_manager` 알림.

| 메서드       | 경로                                                                           | 비고                          |
| ------------ | ------------------------------------------------------------------------------ | ----------------------------- |
| GET          | `/manage/clubs`                                                                | 담당 동아리(직원 이상은 전체) |
| GET          | `/manage/clubs/{id}/members`                                                   | 연락처 포함 명단 + 출석률     |
| PATCH/DELETE | `/manage/clubs/{id}/members/{userId}` `{ role }`                               | 대표·동아리원 변경 / 제외     |
| GET          | `/manage/clubs/{id}/applications`                                              | 대기 먼저                     |
| POST         | `/manage/clubs/{id}/applications/{appId}/decision` `{ decision, reason }`      | 반려는 사유 필수              |
| PATCH        | `/manage/clubs/{id}/intro` `{ summary, description, meetingInfo, recruiting }` | 사진·활동·출처는 직원 전용    |
| POST/DELETE  | `/manage/clubs/{id}/posts` `{ kind, title, body }`                             | 동아리 소식                   |

### 출석 (`attendance.manage` 또는 동아리 담당자 — 서버가 대상별 권한 재검사)

| 메서드     | 경로                                                                                   | 비고                                                                                                  |
| ---------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| GET        | `/attendance/targets`                                                                  | 관리 가능한 동아리·프로그램 `{ type, id, name, rosterCount, sessionCount }`                           |
| GET/POST   | `/attendance/sessions?targetType=&targetId=` / `{ targetType, targetId, date, title }` | 생성 시 명단(동아리원 / 승인된 신청자) 스냅샷                                                         |
| GET/DELETE | `/attendance/sessions/{id}`                                                            |                                                                                                       |
| PUT        | `/attendance/sessions/{id}/records` `{ marks: [{ userId, status, note? }] }`           | 명단 밖 회원이면 VALIDATION                                                                           |
| POST       | `/attendance/sessions/{id}/check-in` `{ open }`                                        | 열면 서버가 4자리 코드 발급(암호학적 난수, 열린 회차끼리 중복 없음), 10분 후 자동 마감                |
| GET        | `/attendance/stats?targetType=&targetId=`                                              | 회원별 출석·지각·결석·공결, 출석률 = (출석+지각)/(출석+지각+결석)                                     |
| GET        | `/me/attendance`                                                                       | 본인 기록                                                                                             |
| POST       | `/me/attendance/check-in` `{ code }`                                                   | 본인이 명단에 있는 열린 회차만. 5회 틀리면 10분 RATE_LIMITED. 담당자가 이미 체크한 기록은 바꾸지 않음 |

### 알림 생성 (서버 책임)

서버는 다음 처리 시점에 대상 회원에게 `Notification` 을 만든다. 클라이언트는 만들지 않는다 (mock 은 같은 시점에 흉내 낸다).

| 처리                                                      | kind               | link                               |
| --------------------------------------------------------- | ------------------ | ---------------------------------- |
| 프로그램 신청 승인·반려 (`/admin/applications/decisions`) | `application`      | `/my/applications/{id}`            |
| 공간 예약 즉시 확정·관리자 취소                           | `reservation`      | `/my#reservations`                 |
| 동아리 가입 승인·반려                                     | `club_application` | 승인 `/clubs/{clubId}`, 반려 `/my` |
| 1:1 문의 답변 등록·수정                                   | `inquiry`          | `/qna/{id}`                        |
| 공지 (서버 정책에 따라 선택)                              | `notice`           | `/notices/{id}`                    |

반려 사유가 있으면 `body` 에 함께 넣는다. `link` 는 서비스 내부 경로만 허용한다.

### 동아리 등록·수정 본문 (`POST/PUT /admin/clubs`)

`{ name, field, summary, description, meetingInfo, recruiting, status, target?, photos?, activities?, sourceUrls? }`

- `target`: 문자열 또는 `null`(빈 값). `photos`: `[{ url, caption, sourceUrl, date: 'YYYY-MM-DD' | null }]` (최대 20), `activities`: `[{ date: 'YYYY-MM-DD' | 'YYYY-MM', title, url | null }]` (최대 30), `sourceUrls`: `string[]` (최대 10).
- 모든 주소는 `https:` 만 허용 (서버도 재검증).
- 선택 필드를 **보내지 않으면 기존 값을 유지**한다 (이전 버전 클라이언트 호환). 비우려면 `null` / `[]` 를 보낸다.

## 도메인 모델

`src/domain/types.ts` 참고: User, ConsentRecord, Session, ProgramCategory, Program, ProgramApplication(+StatusHistoryEntry), Notice, Attachment, Club(+MediaPhoto, ClubActivity), ClubMember, ClubPost, ClubApplication, Space, TimeSlot, SpaceReservation, Inquiry, Faq, PolicyDoc, Notification, MediaItem, AuditEvent, DashboardSummary, BulkResult.

- `Notification`: `{ id, userId, kind: 'application'|'reservation'|'club_application'|'inquiry'|'notice', title, body, link, createdAt, readAt | null }`
- `MediaItem`: `{ kind: 'photo'|'video', title, url, thumbnailUrl, sourceUrl, date | null }` — `sourceUrl` 은 원 게시물 주소, 화면에 "출처" 로 노출한다.
