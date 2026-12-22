'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, errorMessage } from '@/api';
import { facilityApi } from '@/api/facilities';
import { BranchFilter, branchName } from '@/components/site/branch-filter';
import { ConfirmDialog, Modal } from '@/components/ui/dialog';
import { SpaceBlocks } from './space-blocks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  CheckboxField,
  NumberField,
  SelectField,
  TextField,
  TextAreaField,
  FormError,
} from '@/components/ui/field';
import { EmptyState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { parseForm, spaceFormSchema, type FieldErrors, type SpaceFormInput } from '@/domain/schemas';
import type { Space } from '@/domain/types';
import { serverFieldErrors } from './form-utils';
import { QueryState } from './query-state';

export function useAdminSpaces() {
  return useQuery({ queryKey: ['admin', 'spaces'], queryFn: () => api.admin.spaces.list() });
}

function SpaceForm({ space, branch, close }: { space?: Space; branch: string; close: () => void }) {
  const programs = useQuery({
    queryKey: ['admin', 'report-programs'],
    queryFn: facilityApi.reportPrograms,
    staleTime: 3600000,
  });
  const qc = useQueryClient();
  const toast = useToast();
  const [errors, setErrors] = useState<FieldErrors>({});
  const save = useMutation({
    mutationFn: (input: SpaceFormInput) =>
      space ? api.admin.spaces.update(space.id, input) : facilityApi.create(input),
    onSuccess: (saved) => {
      void qc.invalidateQueries({ queryKey: ['admin', 'spaces'] });
      void qc.invalidateQueries({ queryKey: ['spaces'] });
      void qc.invalidateQueries({ queryKey: ['space', saved.id] });
      void qc.invalidateQueries({ queryKey: ['space-availability', saved.id] });
      toast.success(saved.name + ' 설정을 저장했습니다.');
      close();
    },
    onError: (e) => {
      setErrors(serverFieldErrors(e));
      toast.error(errorMessage(e));
    },
  });

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (save.isPending) return;
        const parsed = parseForm(spaceFormSchema, new FormData(e.currentTarget));
        if (!parsed.ok) {
          setErrors(parsed.errors);
          return;
        }
        setErrors({});
        save.mutate(parsed.data);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="지점"
          name="branch"
          required
          maxLength={60}
          defaultValue={space?.branch ?? (branch || '중구청소년센터')}
          error={errors.branch}
        />
        <TextField
          label="공간 카테고리"
          name="category"
          required
          maxLength={60}
          defaultValue={space?.category ?? '활동공간'}
          error={errors.category}
        />
        <TextField
          label="공간명"
          name="name"
          required
          maxLength={80}
          defaultValue={space?.name}
          error={errors.name}
        />
        <TextField
          label="층·위치"
          name="floor"
          required
          maxLength={40}
          defaultValue={space?.floor}
          error={errors.floor}
        />
        <NumberField
          label="권장 수용인원"
          name="capacity"
          min={1}
          max={1000}
          required
          defaultValue={space?.capacity}
          error={errors.capacity}
        />
        <NumberField
          label="최대 이용시간"
          name="maxHours"
          min={1}
          max={12}
          required
          defaultValue={space?.maxHours ?? 3}
          error={errors.maxHours}
          hint="1~12시간"
        />
      </div>
      <QueryState query={programs} rows={1}>
        {(names) => (
          <SelectField
            label="실적 보고 사업명"
            name="reportProgram"
            required
            defaultValue={space?.reportProgram ?? names[0]}
            options={names.map((value) => ({ value, label: value }))}
            error={errors.reportProgram}
            hint="방문 인원이 두 보고 양식의 이 사업으로 집계됩니다."
          />
        )}
      </QueryState>
      <div>
        <TextAreaField
          label="설명"
          name="description"
          required
          rows={3}
          maxLength={500}
          defaultValue={space?.description}
          error={errors.description}
        />
      </div>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CheckboxField
          label="예약 접수 (휴관·점검 시 해제)"
          name="reservable"
          defaultChecked={space?.reservable ?? true}
          error={errors.reservable}
        />
        <FormError message={save.isError ? errorMessage(save.error) : null} />
        <Button type="submit" disabled={!programs.data} loading={save.isPending}>
          저장
        </Button>
      </div>
    </form>
  );
}

type Tool = { kind: 'edit'; space?: Space } | { kind: 'blocks' | 'delete'; space: Space };
export function SpaceSettings() {
  const spaces = useAdminSpaces();
  const [branch, setBranch] = useState('');
  const [tool, setTool] = useState<Tool | null>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const remove = useMutation({
    mutationFn: facilityApi.remove,
    onSuccess: () => {
      setTool(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'spaces'] });
      void qc.invalidateQueries({ queryKey: ['spaces'] });
      void qc.invalidateQueries({ queryKey: ['space'] });
      toast.success('공간을 삭제했습니다. 이전 이용 실적은 유지됩니다.');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <section aria-labelledby="space-settings-title">
      <h2 className="sr-only" id="space-settings-title">
        시설 관리
      </h2>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <BranchFilter items={spaces.data ?? []} value={branch} onChange={setBranch} />
        <Button onClick={() => setTool({ kind: 'edit' })}>공간 등록</Button>
      </div>
      <QueryState query={spaces}>
        {(rows) => {
          const filtered = rows.filter((s) => !branch || branchName(s) === branch);
          if (!filtered.length) return <EmptyState title="등록된 공간이 없습니다" />;
          return (
            <ul className="console-surface divide-y divide-line px-4 md:px-6">
              {filtered.map((space) => (
                <li key={space.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
                  <div>
                    <p className="text-sm text-ink-600">
                      {branchName(space)} · {space.category ?? '활동공간'} · {space.floor}
                    </p>
                    <h3 className="my-1 flex items-center gap-2 text-base font-bold">
                      {space.name}
                      {space.reservable ? (
                        <Badge tone="success">예약 가능</Badge>
                      ) : (
                        <Badge tone="warning">예약 중지</Badge>
                      )}
                    </h3>
                    <p>
                      권장 {space.capacity}명 · 최대 {space.maxHours ?? 3}시간
                    </p>
                    <p className="mt-1 text-sm text-ink-600">
                      보고 사업 · {space.reportProgram ?? '시설 이용'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setTool({ kind: 'blocks', space })}>
                      이용불가 일정
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setTool({ kind: 'edit', space })}>
                      수정
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="text-danger-700"
                      onClick={() => setTool({ kind: 'delete', space })}
                    >
                      삭제
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          );
        }}
      </QueryState>
      <Modal
        open={tool?.kind === 'edit'}
        title={tool?.space ? '공간 수정' : '공간 등록'}
        className="max-w-2xl"
        onClose={() => setTool(null)}
      >
        {tool?.kind === 'edit' && (
          <SpaceForm space={tool.space} branch={branch} close={() => setTool(null)} />
        )}
      </Modal>
      <Modal
        open={tool?.kind === 'blocks'}
        title={(tool?.space?.name ?? '') + ' 이용불가 일정'}
        className="max-w-2xl"
        onClose={() => setTool(null)}
      >
        {tool?.kind === 'blocks' && <SpaceBlocks spaceId={tool.space.id} />}
      </Modal>
      <ConfirmDialog
        open={tool?.kind === 'delete'}
        title="공간을 삭제할까요?"
        description={(tool?.space?.name ?? '') + '을 목록에서 삭제합니다. 이용 기록은 보존됩니다.'}
        confirmLabel="삭제"
        destructive
        loading={remove.isPending}
        onClose={() => setTool(null)}
        onConfirm={() => tool?.kind === 'delete' && remove.mutate(tool.space.id)}
      />
    </section>
  );
}
