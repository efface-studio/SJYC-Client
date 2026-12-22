'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/api';
import { Button } from '@/components/ui/button';
import { FormError, TextField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { memberProfileSchema } from '@/domain/membership';
import { parseForm, type FieldErrors } from '@/domain/schemas';
import type { User } from '@/domain/types';
import { todayKst } from '@/lib/format';
import { MemberFields } from './member-fields';
import { SESSION_KEY, useLogout } from './session';

export function MemberProfile({ user }: { user: User }) {
  const [birth, setBirth] = useState(user.birthDate ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const cache = useQueryClient();
  const toast = useToast();
  const logout = useLogout();
  const save = useMutation({
    mutationFn: api.me.completeMembership,
    onSuccess: (result) => {
      if (result.pendingApproval) {
        toast.success('신청을 접수했습니다. 센터에서 법정대리인 동의를 확인한 뒤 로그인할 수 있습니다.');
        logout.mutate();
        return;
      }
      void cache.invalidateQueries({ queryKey: SESSION_KEY });
      toast.success('시설 이용자 정보를 등록했습니다.');
    },
  });
  return (
    <section className="mb-6 border-b border-line pb-5" aria-labelledby="membership-heading">
      <h2 id="membership-heading" className="mb-2 text-lg font-bold">
        시설 이용자 정보
      </h2>
      {user.memberNo && (
        <p>
          회원번호 <strong className="ml-2 tabular-nums">{user.memberNo}</strong>
        </p>
      )}
      {user.memberNo && user.birthDate && user.sex && user.residence ? (
        <p className="mt-1 text-sm text-ink-600">
          {user.birthDate} · {user.sex} · {user.residence}
        </p>
      ) : (
        <form
          className="mt-3 grid gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (save.isPending) return;
            const parsed = parseForm(memberProfileSchema, new FormData(e.currentTarget));
            if (!parsed.ok) return setErrors(parsed.errors);
            setErrors({});
            save.mutate(parsed.data);
          }}
        >
          <p className="text-sm text-ink-600">처음 예약하기 전에 실제 이용자의 정보를 한 번 등록해 주세요.</p>
          <TextField
            label="실제 이용자 생년월일"
            type="date"
            required
            name="birthDate"
            min="1920-01-01"
            max={todayKst()}
            autoComplete="off"
            value={birth}
            readOnly={!!user.birthDate}
            onChange={(e) => setBirth(e.target.value)}
            error={errors.birthDate}
          />
          <MemberFields birth={birth} errors={errors} />
          <FormError message={save.error ? errorMessage(save.error) : null} />
          <Button type="submit" loading={save.isPending}>
            이용자 정보 등록
          </Button>
        </form>
      )}
    </section>
  );
}
