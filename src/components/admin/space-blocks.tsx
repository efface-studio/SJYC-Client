'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '@/api';
import { facilityApi, type BlockInput, type SpaceBlock } from '@/api/facilities';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { TextField, FormError } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { addDays } from '@/domain/space';
import { todayKst } from '@/lib/format';
import { QueryState } from './query-state';

export function SpaceBlocks({ spaceId }: { spaceId: string }) {
  const [date, setDate] = useState(todayKst);
  const [target, setTarget] = useState<SpaceBlock | null>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const from = todayKst();
  const to = addDays(date || from, 90);
  const list = useQuery({
    queryKey: ['admin', 'blocks', spaceId, from, to],
    queryFn: () => facilityApi.blocks(spaceId, { from, to }),
  });
  const change = useMutation({
    mutationFn: (input: BlockInput | string) =>
      typeof input === 'string' ? facilityApi.unblock(spaceId, input) : facilityApi.block(spaceId, input),
    onSuccess: () => {
      setTarget(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'blocks', spaceId] });
      void qc.invalidateQueries({ queryKey: ['space-availability', spaceId] });
      toast.success('이용불가 일정을 반영했습니다.');
    },
    onError: () => setTarget(null),
  });
  return (
    <>
      <form
        className="grid grid-cols-2 gap-3 border-b border-line pb-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (change.isPending) return;
          const form = new FormData(e.currentTarget);
          change.mutate({
            date,
            startTime: String(form.get('startTime')),
            endTime: String(form.get('endTime')),
            reason: String(form.get('reason')),
          });
        }}
      >
        <TextField
          className="col-span-2"
          label="이용불가 날짜"
          required
          type="date"
          min={from}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <TextField label="시작" type="time" name="startTime" required />
        <TextField label="종료" type="time" name="endTime" required />
        <TextField
          className="col-span-2"
          label="사유"
          name="reason"
          required
          maxLength={120}
          placeholder="동아리 행사, 축제, 대관 등"
        />
        <div className="col-span-2">
          <FormError message={change.isError ? errorMessage(change.error) : null} />
          <Button block type="submit" loading={change.isPending && !target}>
            일정 등록
          </Button>
        </div>
      </form>
      <h3 className="mt-4 font-semibold">등록된 일정 · {to}까지</h3>
      <QueryState query={list}>
        {(blocks) =>
          blocks.length ? (
            <ul className="divide-y divide-line">
              {blocks.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 py-3">
                  <p className="break-all">
                    {b.date} · {b.startTime}–{b.endTime}
                    <br />
                    {b.reason}
                  </p>
                  <Button size="sm" variant="secondary" onClick={() => setTarget(b)}>
                    해제
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="my-3 text-ink-600">등록된 일정이 없습니다.</p>
          )
        }
      </QueryState>
      <ConfirmDialog
        open={!!target}
        title="이용불가 일정을 해제할까요?"
        description={target && target.date + ' · ' + target.reason}
        loading={change.isPending}
        confirmLabel="해제"
        onConfirm={() => target && change.mutate(target.id)}
        onClose={() => setTarget(null)}
      />
    </>
  );
}
