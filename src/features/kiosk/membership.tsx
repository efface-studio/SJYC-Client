'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '@/api';
import { httpRequest } from '@/api/http';
import { ConfirmDialog } from '@/components/ui/dialog';
import {
  memberProfileSchema,
  memberName,
  realBirthDate,
  memberNoSchema,
  readCompanions,
  companionSchema,
  type MembershipResult,
} from '@/domain/membership';
import { parseForm, type FieldErrors } from '@/domain/schemas';
import { MemberFields } from '@/features/auth/member-fields';
import { todayKst } from '@/lib/format';
import { MemberCamera, validQr } from './member-qr';
import { Feedback, useList } from './fields';

const policies = () => Promise.all([api.policies.get('terms'), api.policies.get('privacy')]);

export function KioskSignup() {
  const docs = useList(policies);
  const [birth, setBirth] = useState('');
  const [fields, setFields] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MembershipResult | null>(null);
  if (result)
    return (
      <div className="ks-success" role="status">
        {result.pendingApproval ? (
          <>
            <h2>법정대리인 확인 대기</h2>
            <p>
              센터 직원에게 동의 증빙을 제출해 주세요. 확인 후 가입이 완료되면 회원번호를 안내해 드립니다.
            </p>
          </>
        ) : (
          <>
            <h2>가입을 완료했습니다</h2>
            <p>
              회원번호 <strong className="text-3xl tabular-nums">{result.memberNo}</strong>
            </p>
            <p>번호를 기록한 뒤 처음으로 돌아가 시설 이용을 선택해 주세요.</p>
          </>
        )}
      </div>
    );
  return (
    <form
      autoComplete="off"
      className="ks-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = new FormData(e.currentTarget);
        const parsed = parseForm(memberProfileSchema, data);
        const name = memberName.safeParse(data.get('name'));
        setFields(parsed.ok ? {} : parsed.errors);
        setError('');
        if (!name.success) return setError('실제 이용자 이름을 문자로 입력해 주세요.');
        if (!parsed.ok) return;
        if (!docs.value || !data.has('terms') || !data.has('privacy'))
          return setError('필수 약관을 확인하고 동의해 주세요.');
        setBusy(true);
        try {
          setResult(
            await httpRequest('POST', '/kiosk/membership/signup', {
              body: { ...parsed.data, name: name.data, agreeTerms: true, agreePrivacy: true },
            }),
          );
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <p>휴대전화 없이 가입할 수 있습니다. 이미 가입했다면 회원번호 또는 이름과 생년월일로 조회해 주세요.</p>
      <label>
        실제 이용자 이름
        <input name="name" minLength={2} maxLength={40} required />
      </label>
      <label>
        실제 이용자 생년월일
        <input
          type="date"
          name="birthDate"
          min="1920-01-01"
          max={todayKst()}
          value={birth}
          onChange={(e) => setBirth(e.target.value)}
          required
        />
      </label>
      {fields.birthDate && <p role="alert">{fields.birthDate}</p>}
      <MemberFields birth={birth} errors={fields} />
      <Feedback loading={!docs.value} error={docs.error} retry={docs.reload}>
        {docs.value?.map((doc) => (
          <div key={doc.key} className="border-t border-line pt-2">
            <details>
              <summary className="py-2 underline">{doc.title} 읽기</summary>
              <p className="max-h-56 overflow-y-auto text-sm whitespace-pre-line" tabIndex={0}>
                {doc.body}
              </p>
            </details>
            <label className="ks-consent">
              <input type="checkbox" name={doc.key} required /> [필수]{' '}
              {doc.key === 'terms' ? '이용약관' : '개인정보 수집·이용'} 동의
            </label>
          </div>
        ))}
      </Feedback>
      {error && <p role="alert">{error}</p>}
      <button className="ks-primary" disabled={busy || !docs.value || !!docs.error}>
        {busy ? '등록 중…' : '가입 신청'}
      </button>
    </form>
  );
}

type Method = 'memberNo' | 'qr' | 'identity';
type Match = { ticket: string; maskedName: string; maskedNumber: string };
type Member = { name: string; token: string };
const methods = [
  ['memberNo', '회원번호'],
  ['qr', '회원 QR'],
  ['identity', '이름·생년월일'],
] as const;

export function SpaceIdentity({
  accept,
  signup,
  login,
}: {
  accept: (member: Member) => void;
  signup: () => void;
  login?: () => void;
}) {
  const [method, setMethod] = useState<Method>('memberNo');
  const [error, setError] = useState('');
  const [match, setMatch] = useState<Match | null>(null);
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const locked = useRef(false);
  const submit = useCallback(async (body: Record<string, string>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    setCamera(false);
    try {
      const result = await httpRequest<Match>('POST', '/kiosk/membership/lookup', { body });
      setMatch(result);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      locked.current = false;
    }
  }, []);
  const scan = useCallback((code: string) => void submit({ method: 'qr', code }), [submit]);
  const reader = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (method === 'qr' && !camera && !match) reader.current?.focus();
  }, [method, camera, match]);
  return (
    <>
      <h2>회원 확인</h2>
      <div className="ks-filter">
        {methods.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === method}
            disabled={busy}
            onClick={() => {
              setCamera(false);
              setMethod(key);
              setError('');
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <form
        key={method}
        className="ks-form"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          if (method === 'qr') {
            const code = String(form.get('code') ?? '').trim();
            e.currentTarget.reset();
            if (!validQr(code)) return setError('앱에서 발급한 회원 QR을 다시 읽혀 주세요.');
            return scan(code);
          }
          if (method === 'memberNo') {
            const no = memberNoSchema.safeParse(form.get('number'));
            if (!no.success) return setError('회원번호 8자리를 입력해 주세요.');
            void submit({ method, memberNo: no.data });
          } else {
            const name = memberName.safeParse(form.get('name'));
            const date = realBirthDate.safeParse(form.get('birthDate'));
            if (!name.success || !date.success)
              return setError('이름은 숫자 없이 문자로, 생년월일은 실제 날짜로 입력해 주세요.');
            void submit({ method, name: name.data, birthDate: date.data });
          }
        }}
      >
        {method === 'memberNo' ? (
          <label>
            회원번호 8자리
            <input
              name="number"
              required
              inputMode="numeric"
              pattern="[0-9]{8}"
              maxLength={8}
              onInput={(e) => {
                e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '').slice(0, 8);
              }}
            />
          </label>
        ) : method === 'identity' ? (
          <>
            <label>
              이름
              <input
                name="name"
                minLength={2}
                maxLength={40}
                required
                onInput={(e) => {
                  e.currentTarget.value = e.currentTarget.value.replace(/[0-9]/g, '');
                }}
              />
            </label>
            <label>
              생년월일
              <input type="date" name="birthDate" required min="1920-01-01" max={todayKst()} />
            </label>
          </>
        ) : (
          <>
            <p>앱의 내 정보에서 회원 QR을 열고 리더기에 보여 주세요.</p>
            <label>
              QR 리더기 입력
              <input ref={reader} type="password" name="code" autoComplete="off" required maxLength={50} />
            </label>
            <button type="button" className="ks-row" onClick={() => setCamera(!camera)}>
              {camera ? '카메라 닫기' : '카메라로 인식하기'}
            </button>
            {camera && <MemberCamera onCode={scan} />}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="ks-primary" disabled={busy}>
          {busy ? '조회 중…' : '회원 조회'}
        </button>
        {login && (
          <button type="button" className="underline" onClick={login}>
            예약 취소를 위해 비밀번호로 로그인
          </button>
        )}
        <button type="button" className="underline" onClick={signup}>
          휴대전화 없이 회원가입
        </button>
      </form>
      <ConfirmDialog
        open={!!match}
        onClose={() => setMatch(null)}
        loading={busy}
        title="본인이 맞으신가요?"
        cancelLabel="다시 조회"
        confirmLabel="본인 확인"
        onConfirm={async () => {
          if (!match || busy) return;
          setBusy(true);
          try {
            const result = await httpRequest<Member>('POST', '/kiosk/membership/confirm', {
              body: { ticket: match.ticket, confirmed: true },
            });
            accept(result);
          } catch (err) {
            setMatch(null);
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="text-lg font-semibold">
          {match?.maskedName} · {match?.maskedNumber}
        </p>
        <p className="mt-2">본인의 이름과 회원번호를 확인해 주세요.</p>
      </ConfirmDialog>
    </>
  );
}

export function CompanionInput({
  value,
  change,
  planned,
  capacity,
}: {
  value: string;
  change: (value: string) => void;
  planned?: string[];
  capacity?: number;
}) {
  const numbers = readCompanions(value);
  const check = companionSchema.safeParse(numbers);
  return (
    <div className="ks-form border-t border-line pt-4">
      {planned && <p>예약 명단 · 대표자 본인{planned.length ? ' + ' + planned.join(', ') : ' 1명'}</p>}
      <label>
        동반자 회원번호
        <input
          autoComplete="off"
          value={value}
          onChange={(e) =>
            change(e.target.value.replace(/[^\d,\s]/g, '').replace(/\d{9,}/g, (v) => v.slice(0, 8)))
          }
          aria-describedby="companion-help"
        />
      </label>
      <p id="companion-help" className="text-sm">
        함께 이용할 회원의 번호 8자리를 쉼표나 공백으로 구분해 주세요. 혼자면 비워 두세요.
      </p>
      <p aria-live="polite">
        대표자 포함 총 {1 + numbers.length}명
        {capacity && 1 + numbers.length > capacity ? ' · 권장 ' + capacity + '명 초과' : ''}
      </p>
      {!check.success && <p role="alert">{check.error.issues[0]?.message}</p>}
    </div>
  );
}
