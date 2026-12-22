'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '@/api';
import {
  bands,
  facilityApi,
  emptyPerson,
  visitPeople,
  type PersonDraft,
  type UsageRecord,
  type VisitDetail,
} from '@/api/facilities';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { CheckboxField, TextField, FormError } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { QueryState } from './query-state';

const selectClass =
  'block mt-1 w-full min-h-11 rounded-md border border-line-strong bg-surface px-2 text-base';
type Props = { record: UsageRecord; close: () => void };

function CorrectionForm({
  record,
  close,
  detail,
  programs,
}: Props & { detail: VisitDetail; programs: string[] }) {
  const [people, setPeople] = useState<PersonDraft[]>(detail.people);
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState('');
  const qc = useQueryClient();
  const toast = useToast();
  const update = useMutation({
    mutationFn: (body: VisitDetail & { reason: string; void: boolean }) =>
      facilityApi.correct(record.id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'usage'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'reservations'] });
      toast.success('정정한 인원으로 실적을 다시 집계했습니다.');
      close();
    },
  });
  function change(i: number, values: Partial<PersonDraft>) {
    setPeople((old) => old.map((p, index) => (index === i ? { ...p, ...values } : p)));
  }
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (update.isPending) return;
        const form = new FormData(e.currentTarget);
        const checked = remove ? { success: true as const, data: [] } : visitPeople.safeParse(people);
        if (!checked.success)
          return setError('이용자의 연령대, 성별, 거주 지역과 회원번호 중복 여부를 확인해 주세요.');
        const reason = String(form.get('reason') ?? '').trim();
        if (reason.length < 2) return setError('정정 사유를 2자 이상 입력해 주세요.');
        setError('');
        update.mutate({
          revision: detail.revision,
          program: String(form.get('program')),
          people: checked.data,
          reason,
          void: remove,
        });
      }}
    >
      <p>
        {record.date} · {record.usedBranch} · {record.usedSpaceName} · 기존 {record.count}명
      </p>
      <label className="font-semibold">
        보고 사업
        <select className={selectClass} name="program" required defaultValue={detail.program}>
          {[...new Set([detail.program, ...programs])].map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      {!remove && (
        <div>
          <h3 className="font-bold">실제 이용자 {people.length}명</h3>
          <p className="mb-2 text-sm text-ink-600">이번 방문의 실적만 바뀌며 회원의 내 정보는 유지됩니다.</p>
          {people.map((person, i) => (
            <fieldset
              key={i}
              className="grid grid-cols-2 items-end gap-2 border-t border-line py-3 sm:grid-cols-[1.6fr_1fr_1fr_1fr_auto]"
            >
              <legend className="sr-only">이용자 {i + 1}</legend>
              <TextField
                label="회원번호"
                value={person.memberNo}
                onChange={(e) => change(i, { memberNo: e.target.value.replace(/\D/g, '').slice(0, 8) })}
                required
                inputMode="numeric"
                pattern="[0-9]{8}"
                autoComplete="off"
              />
              <label className="text-sm">
                연령대
                <select
                  className={selectClass}
                  value={person.ageGroup}
                  onChange={(e) => change(i, { ageGroup: bands.find((b) => b === e.target.value) ?? '' })}
                  required
                >
                  <option value="" disabled>
                    선택
                  </option>
                  {bands.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                성별
                <select
                  className={selectClass}
                  value={person.sex}
                  onChange={(e) => change(i, { sex: e.target.value === '남' ? '남' : '여' })}
                  required
                >
                  <option value="" disabled>
                    선택
                  </option>
                  <option>남</option>
                  <option>여</option>
                </select>
              </label>
              <label className="text-sm">
                거주 지역
                <select
                  className={selectClass}
                  value={person.residence}
                  onChange={(e) => change(i, { residence: e.target.value === '중구' ? '중구' : '타지역' })}
                  required
                >
                  <option value="" disabled>
                    선택
                  </option>
                  <option>중구</option>
                  <option>타지역</option>
                </select>
              </label>
              <Button
                variant="tertiary"
                aria-label={'이용자 ' + (i + 1) + ' 제외'}
                onClick={() => setPeople((old) => old.filter((_, index) => i !== index))}
              >
                제외
              </Button>
            </fieldset>
          ))}
          <Button
            variant="secondary"
            size="sm"
            disabled={people.length >= 300}
            onClick={() => setPeople((old) => [...old, emptyPerson])}
          >
            이용자 추가
          </Button>
        </div>
      )}
      <CheckboxField
        checked={remove}
        onChange={(e) => setRemove(e.target.checked)}
        label="잘못 등록한 방문 전체를 실적에서 제외합니다."
      />
      {remove && (
        <p role="alert" className="text-danger-700">
          이 방문은 모든 집계와 보고서에서 제외됩니다. 제외 후에는 이 화면에서 복구할 수 없습니다.
        </p>
      )}
      <TextField
        label="정정 사유"
        name="reason"
        required
        minLength={2}
        maxLength={150}
        hint="변경 전후의 기록과 처리자가 감사 로그에 남습니다."
      />
      <FormError message={error || (update.isError ? errorMessage(update.error) : null)} />
      <Button type="submit" variant={remove ? 'destructive' : 'primary'} loading={update.isPending}>
        {remove ? '방문 실적 제외' : '정정 후 다시 집계'}
      </Button>
    </form>
  );
}
export function UsageCorrection({ record, close }: Props) {
  const query = useQuery({
    queryKey: ['admin', 'usage', 'visit', record.id],
    queryFn: () => Promise.all([facilityApi.detail(record.id), facilityApi.reportPrograms()]),
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  return (
    <Modal open title="시설 이용 실적 정정" onClose={close} className="max-w-3xl">
      <QueryState query={query}>
        {([detail, programs]) => (
          <CorrectionForm record={record} close={close} detail={detail} programs={programs} />
        )}
      </QueryState>
    </Modal>
  );
}
