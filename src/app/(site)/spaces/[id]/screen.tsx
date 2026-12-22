'use client';
import { BrowserTitle } from '@/components/browser-title';
import type { Space as PublicRecord } from '@/domain/types';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { api, errorMessage, isApiError } from '@/api';
import { Button, buttonClass } from '@/components/ui/button';
import {
  CheckboxField,
  DateField,
  FieldMessages,
  FormError,
  TextAreaField,
  TextField,
} from '@/components/ui/field';
import '@/components/site/directories.css';
import { SpacePhoto } from '@/components/site/space-photo';
import { PageHeader } from '@/components/ui/page-header';
import { Callout, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/states';
import { ConfirmDialog, Modal } from '@/components/ui/dialog';
import { readCompanions } from '@/domain/membership';
import type { ReservationInput } from '@/domain/schemas';
import { parseForm, reservationSchema, type FieldErrors } from '@/domain/schemas';
import {
  addDays,
  firstReservableDate,
  RESERVATION_MAX_DAYS_AHEAD,
  RESERVATION_MAX_HOURS,
} from '@/domain/space';
import type { Space, TimeSlot } from '@/domain/types';
import { useSession } from '@/features/auth/session';
import { cn } from '@/lib/cn';
import { todayKst } from '@/lib/format';

interface Range {
  start: number;
  end: number;
}

/** 탭 한 번 = 시작, 같은 날 뒤쪽 칸을 탭 = 끝. 중간에 예약된 칸이 있거나 최대 시간을 넘으면 새로 시작 */
function nextRange(slots: TimeSlot[], current: Range | null, i: number, maxHours: number): Range | null {
  if (current && current.start === i && current.end === i) return null;
  if (!current || current.start !== current.end || i < current.start) return { start: i, end: i };
  const span = slots.slice(current.start, i + 1);
  if (span.every((s) => s.available) && span.length <= maxHours) return { start: current.start, end: i };
  return { start: i, end: i };
}

function SlotPicker({
  slots,
  maxHours,
  range,
  onChange,
  error,
}: {
  slots: TimeSlot[];
  maxHours: number;
  range: Range | null;
  onChange: (r: Range | null) => void;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[15px] font-semibold">
        이용 시간 <span className="text-danger-700">*</span>
      </legend>
      <p className="mb-2 text-sm text-ink-600">
        시작 시간을 누른 뒤 끝 시간을 누르세요. (최대 {maxHours}시간)
      </p>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
        {slots.map((s, i) => {
          const selected = !!range && i >= range.start && i <= range.end;
          return (
            <button
              key={s.start}
              type="button"
              disabled={!s.available}
              aria-pressed={selected}
              aria-label={`${s.start}부터 ${s.end}까지 ${s.available ? (selected ? '선택됨' : '예약 가능') : '이용 불가'}`}
              onClick={() => onChange(nextRange(slots, range, i, maxHours))}
              className={cn(
                'h-12 rounded-sm border text-[15px] font-semibold tabular-nums',
                selected && 'border-ink-900 bg-ink-900 text-white',
                !selected && s.available && 'border-line-strong bg-surface hover:border-ink-900',
                !s.available && 'cursor-not-allowed border-line bg-surface-muted text-ink-600 line-through',
              )}
            >
              {s.start}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-2 text-[15px] font-semibold tabular-nums">
        {range
          ? `${slots[range.start]?.start} – ${slots[range.end]?.end} (${range.end - range.start + 1}시간)`
          : '선택한 시간이 없습니다.'}
      </p>
      <FieldMessages error={error} errorId={error ? 'slot-error' : undefined} />
    </fieldset>
  );
}

function ReservationForm({ space }: { space: Space }) {
  const qc = useQueryClient();
  const { data: session, isPending } = useSession();
  const minDate = todayKst();
  const [review, setReview] = useState<ReservationInput | null>(null);
  const [guide, setGuide] = useState(false);
  const [companions, setCompanions] = useState('');
  const count = 1 + readCompanions(companions).length;
  const maxHours = space.maxHours ?? RESERVATION_MAX_HOURS;
  const maxDate = addDays(todayKst(), RESERVATION_MAX_DAYS_AHEAD);
  const [date, setDate] = useState(() => firstReservableDate(todayKst()));
  const [range, setRange] = useState<Range | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  const slots = useQuery({
    queryKey: ['space-availability', space.id, date],
    queryFn: () => api.spaces.availability(space.id, date),
    enabled: !!date && !!session?.user.memberNo,
    refetchInterval: 60_000,
  });

  const reserve = useMutation({
    mutationFn: (input: Parameters<typeof api.spaces.reserve>[1]) => api.spaces.reserve(space.id, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['my-reservations'] });
      void qc.invalidateQueries({ queryKey: ['space-availability', space.id] });
      setReview(null);
    },
    onError: (e) => {
      setReview(null);
      if (isApiError(e) && e.fieldErrors) setErrors(e.fieldErrors);
      if (isApiError(e, 'CONFLICT')) void slots.refetch();
    },
  });

  if (isPending) return <ListSkeleton rows={1} />;
  if (
    !session?.user.memberNo ||
    !session.user.birthDate ||
    !session.user.sex ||
    !session.user.residence ||
    session.user.pendingApproval
  ) {
    return (
      <>
        <p className="mb-4 text-sm text-ink-600">
          가입을 완료한 회원은 오늘 남은 시간부터 바로 예약할 수 있습니다.
        </p>
        <Button block size="lg" onClick={() => setGuide(true)}>
          {session ? '시설 이용자 정보 확인' : '로그인하고 예약하기'}
        </Button>
        <Modal open={guide} onClose={() => setGuide(false)} title="회원 확인">
          <p className="mb-4">
            예약은 회원번호 발급 후 이용할 수 있습니다. 만 14세 미만은 법정대리인 동의와 센터의 승인이
            필요합니다.
          </p>
          {session ? (
            <Link href="/my/profile" className={buttonClass({ block: true })}>
              내 정보 확인하기
            </Link>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link href="/signup" className={buttonClass({ variant: 'secondary' })}>
                회원가입
              </Link>
              <Link
                href={'/login?next=' + encodeURIComponent('/spaces/' + space.id)}
                className={buttonClass({})}
              >
                로그인
              </Link>
            </div>
          )}
        </Modal>
      </>
    );
  }
  if (reserve.isSuccess) {
    const booking = reserve.data;
    return (
      <div className="space-y-4" role="status">
        <p className="text-lg font-bold">예약이 확정되었습니다</p>
        <p>
          {booking.date} · {booking.startTime}–{booking.endTime} · 총 {booking.headcount}명
        </p>
        <Callout>
          도착하면 키오스크에서 실제 이용자를 확인하고 입실해 주세요. 시작 10분 후까지 입실하지 않으면 현장
          이용으로 전환됩니다.
        </Callout>
        <Link className={buttonClass({ block: true })} href="/my#reservations">
          예약 내역 및 취소
        </Link>
      </div>
    );
  }

  const selectedStart = range ? slots.data?.[range.start]?.start : undefined;
  const selectedEnd = range ? slots.data?.[range.end]?.end : undefined;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (reserve.isPending) return;
        const parsed = parseForm(reservationSchema, new FormData(e.currentTarget));
        if (!parsed.ok) {
          setErrors(parsed.errors);
          return;
        }
        setErrors({});
        if (parsed.data.companionNos?.includes(session.user.memberNo ?? '')) {
          setErrors({ companionNos: '대표자 본인은 이미 포함되어 있습니다.' });
          return;
        }
        setReview(parsed.data);
      }}
      className="space-y-5"
    >
      <DateField
        label="이용 날짜"
        name="date"
        required
        min={minDate}
        max={maxDate}
        value={date}
        onValueChange={(next) => {
          setDate(next);
          setRange(null);
        }}
        error={errors.date}
      />
      <input type="hidden" name="startTime" value={selectedStart ?? ''} />
      <input type="hidden" name="endTime" value={selectedEnd ?? ''} />

      {slots.isPending ? (
        <ListSkeleton rows={1} label="예약 가능 시간 확인 중" />
      ) : slots.isError ? (
        <ErrorState error={slots.error} onRetry={() => void slots.refetch()} />
      ) : slots.data.length === 0 ? (
        <Callout tone="warning">선택한 날짜는 예약할 수 없는 날입니다. (일요일 등)</Callout>
      ) : (
        <SlotPicker
          slots={slots.data}
          maxHours={maxHours}
          range={range}
          onChange={setRange}
          error={errors.startTime ?? errors.endTime}
        />
      )}

      <section className="space-y-3 border-t border-line pt-4">
        <h3 className="flex justify-between gap-2 font-bold">
          이용자 등록 <span aria-live="polite">총 {count}명</span>
        </h3>
        <p>
          대표자 · {session.user.name} ({session.user.memberNo})
        </p>
        <input name="headcount" type="hidden" value={count} />
        <TextField
          label="동반자 회원번호"
          name="companionNos"
          autoComplete="off"
          value={companions}
          onChange={(e) => setCompanions(e.target.value)}
          hint="회원번호 8자리를 쉼표나 공백으로 구분해 주세요. 혼자 이용하면 비워 두세요."
          error={errors.companionNos || errors.headcount}
        />
        {count > space.capacity && (
          <Callout tone="warning">
            권장 수용인원 {space.capacity}명을 초과했습니다. 공간이 충분한지 확인해 주세요.
          </Callout>
        )}
      </section>
      <TextField
        label="연락처"
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        required
        defaultValue={session.user.phone ?? ''}
        placeholder="010-1234-5678"
        error={errors.phone}
      />
      <TextAreaField
        label="이용 목적"
        name="purpose"
        rows={3}
        maxLength={300}
        required
        error={errors.purpose}
      />
      <CheckboxField
        name="agreePrivacy"
        label="[필수] 예약 확인·연락을 위해 이름과 연락처를 수집·이용하는 데 동의합니다."
        error={errors.agreePrivacy}
      />
      <FormError message={reserve.isError ? errorMessage(reserve.error) : null} />
      <Button type="submit" size="lg" block loading={reserve.isPending}>
        예약 내용 확인
      </Button>
      <ConfirmDialog
        open={!!review}
        title="이대로 예약할까요?"
        confirmLabel="예약 확정"
        cancelLabel="다시 확인"
        loading={reserve.isPending}
        onClose={() => setReview(null)}
        onConfirm={() => review && reserve.mutate(review)}
      >
        {review && (
          <div className="space-y-2 break-words">
            <strong>
              {space.branch ?? '중구청소년센터'} · {space.name}
            </strong>
            <p>
              {review.date} · {review.startTime}–{review.endTime}
            </p>
            <p>
              {session.user.name} · 총 {review.headcount}명
            </p>
            {!!review.companionNos?.length && <p>동반자 {review.companionNos.join(', ')}</p>}
            <p>예약 연락처 {review.phone} · 개인정보 수집·이용 동의 완료</p>
            <p className="border-t border-line pt-3 text-sm text-ink-600">
              예약 즉시 확정됩니다. 방문 당일 시작 10분 안에 키오스크에서 입실해 주세요.
            </p>
          </div>
        )}
      </ConfirmDialog>
    </form>
  );
}

export default function SpaceDetailPage({ initial }: { initial?: PublicRecord }) {
  const { id } = useParams<{ id: string }>();
  const space = useQuery({
    queryKey: ['space', id],
    initialData: initial,
    queryFn: () => api.spaces.get(id),
  });

  return (
    <div className="directory-detail directory-spaces">
      <div className="directory-content">
        {space.isPending ? (
          <ListSkeleton rows={2} />
        ) : space.isError ? (
          isApiError(space.error, 'NOT_FOUND') ? (
            <EmptyState title="공간을 찾을 수 없습니다" />
          ) : (
            <ErrorState error={space.error} onRetry={() => void space.refetch()} />
          )
        ) : (
          <>
            {!initial && <BrowserTitle>{`${space.data.name} 예약 | 중구청소년센터`}</BrowserTitle>}
            <PageHeader
              breadcrumbs={[{ label: '공간 예약', href: '/spaces' }, { label: space.data.floor }]}
              title={space.data.name}
              description={`${space.data.branch ?? '중구청소년센터'} · ${space.data.floor} · 권장 ${space.data.capacity}명 · 최대 ${space.data.maxHours ?? RESERVATION_MAX_HOURS}시간 · ${space.data.description}`}
            />
            <div className="reserve-layout">
              <SpacePhoto space={space.data} />
              <section className="reserve-panel" aria-label="공간 예약">
                <h2>공간 예약</h2>
                {space.data.reservable ? (
                  <ReservationForm space={space.data} />
                ) : (
                  <Callout tone="warning" title="현재 예약을 받지 않는 공간입니다">
                    시설 점검 등으로 예약이 중지되었습니다. 자세한 내용은 공지사항을 확인해 주세요.
                  </Callout>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
