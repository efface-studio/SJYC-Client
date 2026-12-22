'use client';
import Image from 'next/image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  LogIn,
  LogOut,
  DoorOpen,
  CalendarDays,
  Package,
  UserRoundPlus,
  LayoutGrid,
  Wifi,
  Settings,
  Check,
} from 'lucide-react';
import { httpRequest } from '@/api/http';
import { errorMessage } from '@/api/errors';
import type { Guest, RentalApi } from '@/domain/rental';
import { rentalApi } from '@/api/rentals';
import { useList } from './fields';
import { Programs, Rooms, MineAction, GuestVisit, MemberForm, titles, type Kind } from './flows';
import { KioskSignup, SpaceIdentity } from './membership';
import { RentalDesk } from './rental-desk';
const deviceState = () => httpRequest<{ paired: boolean; wifi: string }>('GET', '/kiosk/device');
const groups = [
  { title: '시설 이용', icon: DoorOpen, actions: ['reserve', 'start', 'end'] },
  { title: '프로그램 참여', icon: CalendarDays, actions: ['enroll', 'attend', 'cancelApplication'] },
] as const;
function Clock() {
  const [time, setTime] = useState<Date | null>(null);
  useEffect(() => {
    setTime(new Date());
    const t = setInterval(() => setTime(new Date()), 15000);
    return () => clearInterval(t);
  }, []);
  return (
    <time>
      {time &&
        new Intl.DateTimeFormat('ko-KR', {
          timeZone: 'Asia/Seoul',
          month: 'long',
          day: 'numeric',
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }).format(time)}
    </time>
  );
}
export function Kiosk() {
  const [kind, setKind] = useState<Kind | 'pair' | 'signup' | null>(null),
    [done, setDone] = useState(''),
    [turn, setTurn] = useState(0);
  const [seconds, setSeconds] = useState(30),
    [key, setKey] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const device = useList(deviceState),
    heading = useRef<HTMLHeadingElement>(null);
  const reset = useCallback(() => {
    setKind(null);
    setDone('');
    setKey('');
    setError('');
    setBusy(false);
    setTurn((x) => x + 1);
  }, []);
  const complete = useCallback((message: string) => {
    setDone(message);
    setKind(null);
  }, []);
  useEffect(() => {
    if (!kind && !done) return;
    let end = Date.now() + (done ? 10000 : 30000);
    const renew = () => {
      if (!done) end = Date.now() + 30000;
    };
    setSeconds(done ? 10 : 30);
    const t = setInterval(() => {
      const remain = Math.ceil((end - Date.now()) / 1000);
      setSeconds(Math.max(0, remain));
      if (remain <= 0) reset();
    }, 250);
    const leave = () => reset(),
      hide = () => {
        if (document.hidden) reset();
      };
    for (const e of ['pointerdown', 'keydown', 'input', 'wheel']) window.addEventListener(e, renew);
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', hide);
    return () => {
      clearInterval(t);
      for (const e of ['pointerdown', 'keydown', 'input', 'wheel']) window.removeEventListener(e, renew);
      window.removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [kind, done, reset]);
  useEffect(() => {
    heading.current?.focus();
  }, [kind, done]);
  const home = !kind && !done;
  return (
    <main id="main" className="ks kiosk">
      <header className="ks-head">
        <Image src="/brand/header-wordmark.svg" alt="중구청소년센터" width={180} height={38} priority />
        <Clock />
      </header>
      <div className="ks-wrap">
        {home ? (
          <>
            <section className="ks-welcome">
              <div>
                <p>중구청소년센터 키오스크</p>
                <h1 ref={heading} tabIndex={-1}>
                  오늘도 반가워요!
                </h1>
                <p>센터에 도착하면 먼저 입장해 주세요.</p>
                <div className="ks-visit">
                  <button onClick={() => setKind('enter')}>
                    <LogIn />
                    입장하기
                  </button>
                  <button onClick={() => setKind('leave')}>
                    <LogOut />
                    나가기
                  </button>
                </div>
              </div>
              <div className="ks-photo">
                <Image
                  src="/media/center-exterior.webp"
                  alt="중구청소년센터 건물"
                  fill
                  sizes="(max-width: 650px) 0px, 400px"
                  priority
                />
              </div>
            </section>
            <div className="ks-groups">
              {groups.map((g) => (
                <section key={g.title}>
                  <h2>
                    <g.icon />
                    {g.title}
                  </h2>
                  {g.actions.map((k) => (
                    <button key={k} onClick={() => setKind(k)}>
                      {titles[k]}
                      <ArrowRight size={19} />
                    </button>
                  ))}
                </section>
              ))}
            </div>
            <nav className="ks-quick" aria-label="기타 이용">
              {(
                [
                  { kind: 'signup', label: '회원가입', icon: UserRoundPlus },
                  { kind: 'rent', label: '물품 대여', icon: Package },
                  { kind: 'board', label: '이용 현황', icon: LayoutGrid },
                  { kind: 'wifi', label: '와이파이', icon: Wifi },
                ] as const
              ).map((it) => (
                <button key={it.kind} onClick={() => setKind(it.kind)}>
                  <it.icon />
                  {it.label}
                  <ArrowUpRight size={17} />
                </button>
              ))}
            </nav>
            <footer className="ks-footer">
              <span>
                이용 문의 <b>02-2250-0500</b> · 2층 사무실
              </span>
              <span>평일 06–22시 · 토 06–21시 · 일 06–18시</span>
              {!device.value?.paired && (
                <button onClick={() => setKind('pair')}>
                  <Settings size={15} />
                  단말기 등록
                </button>
              )}
            </footer>
          </>
        ) : (
          <>
            <div className="ks-topline">
              <button onClick={reset}>
                <ArrowLeft size={18} />
                처음으로
              </button>
              <span>{seconds}초 후 처음으로</span>
            </div>
            <div className="ks-panel">
              <h1 ref={heading} tabIndex={-1}>
                {done
                  ? '이용 완료'
                  : kind === 'pair'
                    ? '단말기 등록'
                    : kind === 'signup'
                      ? '회원가입'
                      : kind
                        ? titles[kind]
                        : ''}
              </h1>
              {done ? (
                <div className="ks-success">
                  <Check size={44} />
                  <p role="status">{done}</p>
                  <button className="ks-primary" onClick={reset}>
                    확인
                  </button>
                </div>
              ) : kind === 'pair' ? (
                <form
                  className="ks-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true);
                    try {
                      await httpRequest('POST', '/kiosk/pair', { body: { key } });
                      device.reload();
                      reset();
                    } catch (err) {
                      setError(errorMessage(err));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <label>
                    센터 단말기 등록 키
                    <input
                      type="password"
                      autoComplete="off"
                      required
                      value={key}
                      onChange={(e) => setKey(e.target.value)}
                    />
                  </label>
                  {error && <p role="alert">{error}</p>}
                  <button className="ks-primary" disabled={busy}>
                    등록
                  </button>
                </form>
              ) : kind === 'signup' ? (
                <KioskSignup />
              ) : kind === 'wifi' ? (
                <p>{device.value?.wifi || '와이파이 접속 정보는 2층 사무실에 문의해 주세요.'}</p>
              ) : (
                kind && (
                  <Flow
                    key={turn + '-' + kind}
                    kind={kind}
                    complete={complete}
                    signup={() => setKind('signup')}
                  />
                )
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
type Member = { token: string; name: string };
function Flow({ kind, complete, signup }: { kind: Kind; complete: (m: string) => void; signup: () => void }) {
  const [passwordLogin, setPasswordLogin] = useState(false);
  const spaceAction = kind === 'reserve' || kind === 'start' || kind === 'end';
  const [member, setMember] = useState<Member | null>(null),
    [verified, setVerified] = useState(false),
    [guest, setGuest] = useState<Guest | null>(null);
  const [type, setType] = useState<'member' | 'guest' | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const live = useRef(true),
    token = useRef(''),
    lock = useRef(false),
    request = useRef('');
  const revoke = (t: string) => {
    if (t) void httpRequest('POST', '/kiosk/logout', { bearer: t }).catch(() => {});
  };
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      revoke(token.current);
    };
  }, []);
  const accept = (m: Member) => {
    if (!live.current) {
      revoke(m.token);
      return;
    }
    token.current = m.token;
    setMember(m);
  };
  async function act(body: Record<string, unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const r = await httpRequest<{ message: string }>('POST', '/kiosk/actions', {
        bearer: token.current,
        body,
      });
      if (live.current) complete(r.message);
    } catch (e) {
      if (live.current) setError(errorMessage(e));
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }
  const api = useMemo<RentalApi>(
    () => ({
      catalog: rentalApi.catalog,
      mine: () =>
        httpRequest('POST', '/kiosk/mine', {
          bearer: member?.token,
          body: { kind: 'rentals', guest: guest ?? undefined },
        }),
      apply: (loan) =>
        httpRequest('POST', '/kiosk/actions', {
          bearer: member?.token,
          body: { kind: 'rent', loan, guest: guest ?? undefined },
        }),
      cancel: (id) =>
        httpRequest('POST', '/kiosk/actions', {
          bearer: member?.token,
          body: { kind: 'cancelRental', id, guest: guest ?? undefined },
        }),
    }),
    [member, guest],
  );
  const choose = (kind === 'enter' || kind === 'rent') && !type;
  let identity = null;
  if (!verified && !guest) {
    if (choose)
      identity = (
        <div className="ks-choice">
          <h2>이용 유형을 선택해 주세요</h2>
          <button onClick={() => setType('member')}>회원으로 이용</button>
          <button onClick={() => setType('guest')}>비회원으로 이용</button>
        </div>
      );
    else if (type === 'guest' && kind === 'rent') identity = <GuestForm accept={setGuest} />;
    else if (member)
      identity = (
        <div className="ks-choice">
          <h2>{member.name}님이 맞으신가요?</h2>
          <button className="ks-primary" onClick={() => setVerified(true)}>
            본인 확인
          </button>
        </div>
      );
    else if (spaceAction && !passwordLogin)
      identity = (
        <SpaceIdentity
          accept={(m) => {
            accept(m);
            setVerified(true);
          }}
          signup={signup}
          login={kind === 'end' ? () => setPasswordLogin(true) : undefined}
        />
      );
    else identity = <MemberForm accept={accept} />;
  }
  let content;
  if (spaceAction && identity) content = identity;
  else if (kind === 'board' || kind === 'reserve')
    content = <Rooms token={member?.token ?? ''} board={kind === 'board'} act={act} />;
  else if (kind === 'enroll') content = <Programs act={act} identity={identity} />;
  else if (kind === 'rent')
    content = (
      <RentalDesk
        api={api}
        identity={identity}
        applicantDetails={
          guest &&
          !guest.sex && (
            <fieldset className="ks-choice">
              <legend>신청자 성별</legend>
              {(['남', '여'] as const).map((sex) => (
                <button key={sex} onClick={() => setGuest({ ...guest, sex })}>
                  {sex}
                </button>
              ))}
            </fieldset>
          )
        }
        complete={(m) => {
          if (live.current) complete(m);
        }}
      />
    );
  else if (kind === 'enter' && type === 'guest') content = <GuestVisit act={act} />;
  else if (identity) content = identity;
  else if (kind === 'enter' || kind === 'leave')
    content = (
      <div className="ks-choice">
        <p>
          {member?.name}님, {kind === 'enter' ? '입장' : '퇴장'}을 기록할까요?
        </p>
        <button
          className="ks-primary"
          onClick={() => {
            request.current ||= crypto.randomUUID();
            void act({ kind, requestId: request.current });
          }}
        >
          {titles[kind]} 확정
        </button>
      </div>
    );
  else if (kind === 'attend' || kind === 'start' || kind === 'end' || kind === 'cancelApplication')
    content = <MineAction kind={kind} token={member?.token ?? ''} act={act} />;
  return (
    <fieldset className="ks-flow" disabled={busy}>
      {error && (
        <p role="alert" className="ks-note">
          {error}
        </p>
      )}
      {content}
    </fieldset>
  );
}
function GuestForm({ accept }: { accept: (g: Guest) => void }) {
  const [name, setName] = useState(''),
    [birthDate, setDate] = useState(''),
    [phone, setPhone] = useState('');
  return (
    <form
      className="ks-form"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        accept({ name, birthDate, phone });
      }}
    >
      <h2>비회원 정보 확인</h2>
      <p>대여 내역을 확인할 때도 같은 정보를 입력해 주세요.</p>
      <label>
        이름
        <input required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        생년월일
        <input required type="date" value={birthDate} onChange={(e) => setDate(e.target.value)} />
      </label>
      <label>
        전화번호
        <input
          required
          type="tel"
          pattern="01[0-9]-?[0-9]{3,4}-?[0-9]{4}"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      <button className="ks-primary">확인</button>
    </form>
  );
}
