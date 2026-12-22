'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '@/api';
import { facilityApi, proofMethods, type PendingMember, type Evidence } from '@/api/facilities';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { CheckboxField, FormError } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { formatDateTime } from '@/lib/format';
import { QueryState } from './query-state';

export function MembershipApproval() {
  const pending = useQuery({
    queryKey: ['admin', 'membership', 'pending'],
    queryFn: facilityApi.pending,
    gcTime: 0,
  });
  const [target, setTarget] = useState<PendingMember | null>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const approval = useMutation({
    mutationFn: ({ id, method }: { id: string; method: Evidence }) => facilityApi.approve(id, method),
    onSuccess: ({ memberNo }) => {
      setTarget(null);
      toast.success('가입 승인 완료 · 회원번호 ' + memberNo);
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
  });
  return (
    <section aria-labelledby="approval-title" className="mb-6 border-b border-line pb-4">
      <h2 className="mb-2 text-lg font-bold" id="approval-title">
        법정대리인 확인 대기 {pending.data?.length ?? ''}
      </h2>
      <QueryState query={pending} rows={1}>
        {(rows) =>
          !rows.length ? (
            <p className="text-sm text-ink-600">가입 승인 대기자가 없습니다.</p>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <strong>{row.name}</strong> · {row.birthDate.slice(0, 10)} ·{' '}
                    {row.kioskOnly ? '키오스크' : '웹·앱'}
                    <p className="text-sm text-ink-600">동의 접수 {formatDateTime(row.guardianConsentAt)}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      approval.reset();
                      setTarget(row);
                    }}
                  >
                    증빙 확인
                  </Button>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
      <Modal
        open={!!target}
        onClose={() => {
          if (!approval.isPending) setTarget(null);
        }}
        title="법정대리인 동의 확인"
      >
        {target && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const method = proofMethods.find((m) => m === data.get('method'));
              if (!approval.isPending && data.has('verified') && method)
                approval.mutate({ id: target.id, method });
            }}
          >
            <div>
              <p>
                이용자 · {target.name} ({target.birthDate.slice(0, 10)})
              </p>
              <p>
                법정대리인 · {target.guardianName} ({target.guardianRelation})
              </p>
              <p>동의 일시 · {formatDateTime(target.guardianConsentAt)}</p>
            </div>
            <fieldset className="border-t border-line pt-2">
              <legend className="pr-2 font-semibold">확인 방법</legend>
              {proofMethods.map((method) => (
                <label key={method} className="mr-4 inline-flex min-h-11 items-center gap-2">
                  <input type="radio" name="method" value={method} required />
                  {method}
                </label>
              ))}
            </fieldset>
            <CheckboxField
              required
              name="verified"
              label="이용자와 법정대리인의 관계 및 동의 증빙을 직접 확인했습니다."
            />
            <FormError message={approval.isError ? errorMessage(approval.error) : null} />
            <Button type="submit" loading={approval.isPending} block>
              가입 승인 및 회원번호 발급
            </Button>
          </form>
        )}
      </Modal>
    </section>
  );
}
