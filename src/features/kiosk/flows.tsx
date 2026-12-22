'use client';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { httpRequest } from '@/api/http';
import { errorMessage } from '@/api/errors';
import { companionSchema, readCompanions } from '@/domain/membership';
import { CompanionInput } from './membership';
import { Feedback, Party, total, useList } from './fields';
import type { PartyRow } from '@/domain/rental';
export type Kind =
  | 'enter'
  | 'leave'
  | 'reserve'
  | 'start'
  | 'end'
  | 'enroll'
  | 'attend'
  | 'cancelApplication'
  | 'rent'
  | 'board'
  | 'wifi';
export const titles: Record<Kind, string> = {
  enter: '입장하기',
  leave: '나가기',
  reserve: '빈 공간 현장 이용',
  start: '예약 방문 등록',
  end: '예약 취소 · 퇴실',
  enroll: '프로그램 안내 · 신청',
  attend: '출석 체크',
  cancelApplication: '프로그램 신청 취소',
  rent: '물품 대여',
  board: '이용 현황',
  wifi: '와이파이 안내',
};
export type Act = (body: Record<string, unknown>) => Promise<void>;
interface Space {
  branch: string;
  maxHours: number;
  id: string;
  name: string;
  floor: string;
  description: string;
  capacity: number;
  slots: { start: string; end: string; state: string }[];
}
interface Program {
  branch: string;
  id: string;
  title: string;
  target: string;
  place: string;
  description: string;
  summary: string;
  recruitStartsAt: string;
  recruitEndsAt: string;
  startsAt: string;
  endsAt: string;
  appliedCount: number;
  capacity: number;
  onsiteEnabled: boolean;
  waitlistEnabled: boolean;
  category: { name: string; group: string };
}
const getSpaces = () => httpRequest<Space[]>('GET', '/kiosk/spaces');
const getPrograms = () => httpRequest<Program[]>('GET', '/kiosk/programs');

export function Rooms({ board, act, token }: { board: boolean; act: Act; token: string }) {
  const rooms = useList(getSpaces, 15000),
    [filters, setFilters] = useState<string[]>([]),
    [id, setId] = useState(''),
    [times, setTimes] = useState<string[]>([]),
    [companions, setCompanions] = useState(''),
    [branch, setBranch] = useState('');
  const numbers = useMemo(() => readCompanions(companions), [companions]);
  const branches = [...new Set(rooms.value?.map((s) => s.branch))];
  const activeBranch = branch || branches[0];
  const contiguous = times.every(
    (time, i) => !i || Number(time.slice(0, 2)) === Number(times[i - 1]!.slice(0, 2)) + 1,
  );
  const [review, setReview] = useState(false);
  const selected = rooms.value?.find((s) => s.id === id),
    visible =
      rooms.value?.filter(
        (s) => s.branch === activeBranch && (!filters.length || filters.includes(s.floor)),
      ) ?? [];
  return (
    <Feedback error={rooms.error} loading={!rooms.value} retry={rooms.reload}>
      {!board && !selected && (
        <p className="ks-note">
          현장 시설 신청은 청소년 회원이 이용할 수 있어요. 성인 대관은 2층 사무실(02-2250-0538)에 문의해
          주세요.
        </p>
      )}
      {!selected ? (
        <>
          <fieldset className="ks-filter">
            <legend>지점</legend>
            {branches.map((b) => (
              <button
                key={b}
                aria-pressed={activeBranch === b}
                onClick={() => {
                  setBranch(b);
                  setFilters([]);
                }}
              >
                {b}
              </button>
            ))}
          </fieldset>
          <fieldset className="ks-filter">
            <legend>위치 선택</legend>
            <button aria-pressed={!filters.length} onClick={() => setFilters([])}>
              전체
            </button>
            {[...new Set(rooms.value?.filter((r) => r.branch === activeBranch).map((r) => r.floor))].map(
              (f) => (
                <button
                  key={f}
                  aria-pressed={filters.includes(f)}
                  onClick={() =>
                    setFilters(filters.includes(f) ? filters.filter((k) => k !== f) : [...filters, f])
                  }
                >
                  {f}
                </button>
              ),
            )}
          </fieldset>
          {!visible.length && <p className="ks-empty">표시할 시설이 없습니다.</p>}
          {visible.map((s) =>
            board ? (
              <article className="ks-record" key={s.id}>
                <small>{s.floor}</small>
                <h3>{s.name}</h3>
                <div className="ks-timegrid">
                  {s.slots.map((t) => (
                    <span key={t.start} data-state={t.state}>
                      {t.start} <b>{t.state}</b>
                    </span>
                  ))}
                  {!s.slots.length && <p>오늘 운영 시간이 없습니다.</p>}
                </div>
              </article>
            ) : (
              <button key={s.id} className="ks-row" onClick={() => setId(s.id)}>
                <span>
                  <small>
                    {s.floor} · 권장 {s.capacity}명 · 최대 {s.maxHours}시간
                  </small>
                  <strong>{s.name}</strong>
                </span>
                ›
              </button>
            ),
          )}
        </>
      ) : (
        <>
          <button
            className="ks-back"
            onClick={() => {
              setId('');
              setTimes([]);
              setReview(false);
            }}
          >
            ← 공간 선택
          </button>
          <h2>
            {selected.branch} · {selected.name}
          </h2>
          <p>{selected.description}</p>
          {!review ? (
            <>
              <h3>오늘 이용 시간 · 최대 {selected.maxHours}시간</h3>
              <p>연속된 시간을 선택하세요. 현재 시간대를 선택하면 즉시 입실합니다.</p>
              <div className="ks-timegrid">
                {selected.slots.map((t) => (
                  <button
                    key={t.start}
                    disabled={t.state !== '이용가능'}
                    aria-pressed={times.includes(t.start)}
                    onClick={() =>
                      setTimes(
                        times.includes(t.start)
                          ? times.filter((x) => x !== t.start)
                          : [...times, t.start].sort(),
                      )
                    }
                  >
                    {t.start}–{t.end}
                    <b>{t.state}</b>
                  </button>
                ))}
              </div>
              {!selected.slots.length && <p>오늘 이용 가능한 시간이 없습니다.</p>}
              <CompanionInput value={companions} change={setCompanions} capacity={selected.capacity} />
              {!contiguous && <p role="alert">연속된 시간만 선택해 주세요.</p>}
              {times.length > selected.maxHours && (
                <p role="alert">최대 {selected.maxHours}시간까지 선택할 수 있습니다.</p>
              )}
              <button
                className="ks-primary"
                disabled={
                  !times.length ||
                  times.some(
                    (time) => !selected.slots.some((s) => s.start === time && s.state === '이용가능'),
                  ) ||
                  !companionSchema.safeParse(numbers).success ||
                  times.length > selected.maxHours ||
                  !contiguous
                }
                onClick={() => setReview(true)}
              >
                신청 내용 확인
              </button>
            </>
          ) : (
            <RoomQuote
              token={token}
              id={id}
              starts={times}
              companionNos={numbers}
              act={act}
              back={() => setReview(false)}
            />
          )}
        </>
      )}
    </Feedback>
  );
}
function RoomQuote({
  token,
  id,
  starts,
  companionNos,
  act,
  back,
}: {
  token: string;
  id: string;
  starts: string[];
  companionNos: string[];
  act: Act;
  back: () => void;
}) {
  const get = useCallback(
    () =>
      httpRequest<{ remaining: number; free: number; cost: number; walkIn: boolean }>(
        'POST',
        '/kiosk/actions',
        { bearer: token, body: { kind: 'quote', id, starts, companionNos } },
      ),
    [token, id, starts, companionNos],
  );
  const q = useList(get);
  return (
    <>
      <button className="ks-back" onClick={back}>
        시간 다시 선택
      </button>
      <Feedback error={q.error} loading={!q.value} retry={q.reload}>
        <p>
          {starts.join(', ')} 시간대 · 총 {1 + companionNos.length}명
        </p>
        <p>동반 회원 {companionNos.length ? companionNos.join(', ') : '없음'}</p>
        <p>
          남은 예약 {q.value?.remaining}시간 · 현장 이용 {q.value?.free}회
        </p>
        <p>
          예약 시간에서 {q.value?.cost}시간을 사용합니다.
          {q.value?.walkIn ? ' 현재 시간대는 즉시 이용을 시작합니다.' : ''}
        </p>
        <button
          className="ks-primary"
          onClick={() => void act({ kind: 'reserve', id, starts, companionNos })}
        >
          {q.value?.walkIn ? '실제 인원 확인 및 입실' : '예약 확정'}
        </button>
      </Feedback>
    </>
  );
}
export function Programs({ identity, act }: { identity: ReactNode; act: Act }) {
  const programs = useList(getPrograms),
    [id, setId] = useState(''),
    [onsite, setOnsite] = useState(false),
    [party, setParty] = useState<PartyRow[]>([]),
    [agree, setAgree] = useState(false);
  const request = useRef('');
  const p = programs.value?.find((p) => p.id === id),
    now = Date.now();
  return (
    <Feedback error={programs.error} loading={!programs.value} retry={programs.reload}>
      {!p ? (
        <>
          <p className="ks-note">교육문화 강좌는 1층 안내 데스크에서 신청해 주세요.</p>
          {programs.value?.length ? (
            programs.value.map((p) => (
              <button
                key={p.id}
                className="ks-row"
                onClick={() => {
                  setId(p.id);
                  setOnsite(false);
                  setAgree(false);
                  request.current = crypto.randomUUID();
                }}
              >
                <span>
                  <small>
                    {p.branch} · {p.category.name} · {p.place}
                  </small>
                  <strong>{p.title}</strong>
                </span>
                ›
              </button>
            ))
          ) : (
            <p className="ks-empty">안내할 프로그램이 없습니다.</p>
          )}
        </>
      ) : (
        <>
          <button className="ks-back" onClick={() => setId('')}>
            ← 프로그램 목록
          </button>
          <h2>{p.title}</h2>
          <p>{p.summary}</p>
          <p className="ks-copy">{p.description}</p>
          <dl className="ks-facts">
            {[
              ['대상', p.target],
              ['장소', p.place],
              ['남은 자리', Math.max(0, p.capacity - p.appliedCount) + '명'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {onsite ? (
            <>
              <Party value={party} change={setParty} />
              <button
                className="ks-primary"
                disabled={!total(party)}
                onClick={() => void act({ kind: 'onsite', id, party, requestId: request.current })}
              >
                {total(party)}명 현장 신청 확정
              </button>
            </>
          ) : (
            <>
              {p.onsiteEnabled && Date.parse(p.startsAt) <= now && Date.parse(p.endsAt) > now && (
                <button onClick={() => setOnsite(true)}>현장 참가 인원 신청</button>
              )}
              {Date.parse(p.recruitStartsAt) <= now &&
              Date.parse(p.recruitEndsAt) >= now &&
              (p.capacity > p.appliedCount || p.waitlistEnabled) ? (
                identity || (
                  <>
                    <label>
                      <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />{' '}
                      신청을 위해 이름과 연락처를 사용하는 데 동의합니다.
                    </label>
                    <button
                      className="ks-primary"
                      disabled={!agree}
                      onClick={() =>
                        void act({ kind: 'enroll', id, wait: p.capacity <= p.appliedCount, agree })
                      }
                    >
                      {p.capacity <= p.appliedCount ? '대기 신청 확정' : '회원 신청 확정'}
                    </button>
                  </>
                )
              ) : (
                <p>현재 회원 신청 기간이 아니거나 정원이 마감되었습니다.</p>
              )}
            </>
          )}
        </>
      )}
    </Feedback>
  );
}
interface Choice {
  id: string;
  label: string;
  detail: string;
  started?: boolean;
  canStart?: boolean;
  canCancel?: boolean;
  planned?: string[];
}
export function MineAction({
  kind,
  token,
  act,
}: {
  kind: 'start' | 'end' | 'attend' | 'cancelApplication';
  token: string;
  act: Act;
}) {
  const get = useCallback(
    () =>
      httpRequest<Choice[]>('POST', '/kiosk/mine', {
        bearer: token,
        body: {
          kind: kind === 'attend' ? 'attendance' : kind === 'cancelApplication' ? 'applications' : 'bookings',
        },
      }),
    [kind, token],
  );
  const list = useList(get),
    [ids, setIds] = useState<string[]>([]);
  const [companions, setCompanions] = useState('');
  const numbers = readCompanions(companions);
  const rows =
    list.value?.filter((c) =>
      kind === 'start' ? c.canStart : kind === 'end' ? c.started || c.canCancel : true,
    ) ?? [];
  const selected = rows.find((c) => c.id === ids[0]);
  const targets = rows.filter((c) => ids.includes(c.id));
  const confirmTitle =
    kind !== 'end' || !targets.length
      ? titles[kind]
      : targets.every((c) => c.started)
        ? '퇴실'
        : targets.every((c) => !c.started)
          ? '예약 취소'
          : titles.end;
  return (
    <Feedback loading={!list.value} error={list.error} retry={list.reload}>
      {rows.length ? (
        <>
          {rows.map((c) => (
            <button
              className="ks-row"
              aria-pressed={ids.includes(c.id)}
              onClick={() => {
                setCompanions('');
                setIds(
                  kind === 'end'
                    ? ids.includes(c.id)
                      ? ids.filter((id) => id !== c.id)
                      : [...ids, c.id]
                    : [c.id],
                );
              }}
              key={c.id}
            >
              <span>
                <small>{c.detail}</small>
                <strong>{c.label}</strong>
              </span>
              {kind === 'end' ? (c.started ? '퇴실' : '취소') : '선택'}
            </button>
          ))}
          {kind === 'start' && selected && (
            <>
              <h3>실제 입실 인원 확인</h3>
              <CompanionInput value={companions} change={setCompanions} planned={selected.planned ?? []} />
            </>
          )}
          <button
            disabled={
              !ids.length || (kind === 'start' && (!selected || !companionSchema.safeParse(numbers).success))
            }
            className="ks-primary"
            onClick={() =>
              void act(
                kind === 'end'
                  ? { kind, ids }
                  : kind === 'start'
                    ? { kind, id: ids[0], companionNos: numbers }
                    : { kind, id: ids[0] },
              )
            }
          >
            {confirmTitle} 확정
          </button>
        </>
      ) : (
        <p className="ks-empty">
          현재 처리할 내역이 없습니다.
          {kind === 'start' ? ' 예약 30분 전부터 시작 후 10분 이내에 방문 등록해 주세요.' : ''}
        </p>
      )}
    </Feedback>
  );
}
export function GuestVisit({ act }: { act: Act }) {
  const [youth, setYouth] = useState<boolean | null>(null),
    [party, setParty] = useState<PartyRow[]>([]);
  const request = useRef('');
  return (
    <>
      <fieldset className="ks-filter">
        <legend>일행 중 청소년이 있나요?</legend>
        {[true, false].map((v) => (
          <button key={String(v)} aria-pressed={youth === v} onClick={() => setYouth(v)}>
            {v ? '포함' : '미포함'}
          </button>
        ))}
      </fieldset>
      <Party value={party} change={setParty} />
      <button
        className="ks-primary"
        disabled={youth === null || !total(party)}
        onClick={() => {
          request.current ||= crypto.randomUUID();
          void act({ kind: 'guestVisit', containsYouth: youth, party, requestId: request.current });
        }}
      >
        {total(party)}명 입장하기
      </button>
    </>
  );
}
export function MemberForm({ accept }: { accept: (v: { token: string; name: string }) => void }) {
  const [phone, setPhone] = useState(''),
    [password, setPassword] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  return (
    <form
      autoComplete="off"
      className="ks-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError('');
        try {
          accept(await httpRequest('POST', '/kiosk/login', { body: { phone, password } }));
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          setPassword('');
          setBusy(false);
        }
      }}
    >
      <h2>회원 로그인</h2>
      <p>센터 웹·앱에서 사용하는 전화번호와 비밀번호를 입력해 주세요.</p>
      <label>
        전화번호
        <input
          required
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={phone}
          placeholder="010-0000-0000"
          maxLength={13}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      <label>
        비밀번호
        <input
          required
          type="password"
          autoComplete="off"
          maxLength={256}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="ks-primary">
        {busy ? '확인 중…' : '로그인'}
      </button>
    </form>
  );
}
