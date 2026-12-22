'use client';

import { CheckboxField, SelectField, TextField } from '@/components/ui/field';
import { membershipGuide, needsGuardian } from '@/domain/membership';
import type { FieldErrors } from '@/domain/schemas';

export function MemberFields({ birth, errors }: { birth: string; errors: FieldErrors }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <SelectField
          required
          name="sex"
          label="성별"
          options={[
            { value: '남', label: '남성' },
            { value: '여', label: '여성' },
          ]}
          error={errors.sex}
        />
        <SelectField
          required
          name="residence"
          label="거주 지역"
          options={[
            { value: '중구', label: '중구' },
            { value: '타지역', label: '타지역' },
          ]}
          error={errors.residence}
        />
      </div>
      <p className="text-sm leading-relaxed text-ink-600">
        성별과 거주 지역은 시설 이용 실적 집계에 사용합니다. {membershipGuide}
      </p>
      {needsGuardian(birth) && (
        <fieldset className="grid gap-3 border-t border-line pt-3">
          <legend className="pr-2 font-bold">법정대리인 동의</legend>
          <TextField
            label="법정대리인 이름"
            name="guardianName"
            autoComplete="off"
            maxLength={40}
            required
            error={errors.guardianName}
          />
          <TextField
            label="이용자와의 관계"
            name="guardianRelation"
            autoComplete="off"
            maxLength={20}
            required
            error={errors.guardianRelation}
          />
          <CheckboxField
            name="guardianConsent"
            required
            label="[필수] 법정대리인으로서 이용자의 가입과 개인정보 수집·이용에 동의합니다."
            error={errors.guardianConsent}
          />
        </fieldset>
      )}
    </>
  );
}
