'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { api, errorMessage } from '@/api';
import { reservationPhase } from '@/domain/space';
import { UsageReport } from '@/components/admin/usage-report';
import { TextField } from '@/components/ui/field';
import { AdminPage } from '@/components/admin/admin-page';
import { DataList, type Column } from '@/components/admin/data-list';
import { FilterBar, FilterDate, FilterSelect, optionsOf } from '@/components/admin/filter-bar';
import { ADMIN_PAGE_SIZE, oneOf, useListParams } from '@/components/admin/list-params';
import { QueryState } from '@/components/admin/query-state';
import { SpaceSettings, useAdminSpaces } from '@/components/admin/space-settings';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { RESERVATION_FILTERS, RESERVATION_PHASE } from '@/domain/labels';
import type { SpaceReservation } from '@/domain/types';
import { formatDate } from '@/lib/format';

interface Target {
  r: SpaceReservation;
  action: 'cancel' | 'checkout';
}

function ReservationList() {
  const lp = useListParams();
  const qc = useQueryClient();
  const toast = useToast();
  const spaces = useAdminSpaces();
  const [target, setTarget] = useState<Target | null>(null);
  const query = {
    q: lp.q || undefined,
    status: oneOf(lp.get('status'), RESERVATION_FILTERS) || undefined,
    spaceId: lp.get('spaceId') || undefined,
    date: lp.get('date') || undefined,
    sort: lp.sort,
    page: lp.page,
    pageSize: ADMIN_PAGE_SIZE,
  };
  const list = useQuery({
    queryKey: ['admin', 'reservations', query],
    queryFn: () => api.admin.spaces.reservations(query),
    refetchInterval: 30_000,
  });

  const update = useMutation({
    mutationFn: ({ r, action, reason }: Target & { reason: string }) =>
      api.admin.spaces.changeStatus(r.id, action, reason),
    onSuccess: () => {
      setTarget(null);
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['space-availability'] });
      toast.success('이용 상태를 변경했습니다.');
    },
    onError: (e) => {
      setTarget(null);
      toast.error(errorMessage(e));
    },
  });

  const columns: Column<SpaceReservation>[] = [
    {
      key: 'space',
      header: '공간',
      primary: true,
      sort: 'title',
      cell: (r) => (
        <>
          {r.branch}
          <br />
          <strong>{r.spaceName}</strong>
        </>
      ),
    },
    {
      key: 'when',
      header: '이용 일시',
      cell: (r) => `${formatDate(`${r.date}T00:00:00+09:00`)} ${r.startTime}~${r.endTime}`,
      className: 'tabular-nums whitespace-nowrap',
    },
    {
      key: 'name',
      header: '신청자',
      cell: (r) =>
        `${r.applicantName} · 예약 ${r.headcount}명${r.checkedInAt ? ' / 입실 ' + (r.actualCount ?? 0) + '명' : ''}`,
    },
    { key: 'phone', header: '연락처', cell: (r) => r.phone, className: 'tabular-nums whitespace-nowrap' },
    {
      key: 'purpose',
      header: '이용 목적',
      cell: (r) => (
        <span className="line-clamp-2 md:max-w-xs">
          {r.purpose}
          {r.reason && <span className="block text-ink-600">처리 사유 · {r.reason}</span>}
        </span>
      ),
    },
    {
      key: 'status',
      header: '상태',
      status: true,
      cell: (r) => {
        const phase = RESERVATION_PHASE[reservationPhase(r)];
        return <Badge tone={phase.tone}>{phase.text}</Badge>;
      },
    },
    {
      key: 'actions',
      header: '처리',
      cell: (r) =>
        ['reserved', 'inUse'].includes(reservationPhase(r)) ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setTarget({ r, action: r.checkedInAt ? 'checkout' : 'cancel' })}
          >
            {r.checkedInAt ? '퇴실 처리' : '예약 취소'}
          </Button>
        ) : (
          <span className="text-ink-600">-</span>
        ),
    },
  ];

  const spaceOptions = [
    { value: '', label: '전체 공간' },
    ...(spaces.data?.map((s) => ({ value: s.id, label: [s.branch, s.name].filter(Boolean).join(' · ') })) ??
      []),
  ];
  const summary =
    target &&
    `${target.r.spaceName} ${target.r.date} ${target.r.startTime}~${target.r.endTime} · ${target.r.applicantName}`;

  return (
    <>
      <FilterBar
        searchLabel="예약 검색"
        placeholder="신청자, 공간, 이용 목적"
        total={list.data?.total}
        primary={<FilterSelect label="상태" param="status" options={optionsOf(RESERVATION_FILTERS)} />}
        secondary={
          <>
            <FilterSelect label="공간" param="spaceId" options={spaceOptions} />
            <FilterDate label="이용 날짜" param="date" />
          </>
        }
      />
      <QueryState
        query={list}
        isEmpty={(d) => d.items.length === 0}
        empty={<EmptyState title="조건에 맞는 이용 내역이 없습니다" />}
      >
        {(d) => (
          <>
            <DataList
              caption="예약 및 현장 이용 목록"
              rows={d.items}
              columns={columns}
              rowLabel={(r) => `${r.spaceName} ${r.applicantName}`}
              sort={lp.sort}
              onSort={(sort) => lp.set({ sort: sort === 'newest' ? undefined : sort })}
            />
            <Pagination
              page={lp.page}
              total={d.total}
              pageSize={ADMIN_PAGE_SIZE}
              hrefFor={(p) => lp.hrefWith({ page: p })}
            />
          </>
        )}
      </QueryState>

      <Modal
        open={!!target}
        onClose={() => {
          if (!update.isPending) setTarget(null);
        }}
        title={target?.action === 'checkout' ? '퇴실 처리' : '예약 취소'}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const reason = String(new FormData(e.currentTarget).get('reason') ?? '').trim();
            if (target && !update.isPending && reason) update.mutate({ ...target, reason });
          }}
        >
          <p>{summary}</p>
          <TextField
            name="reason"
            label="처리 사유"
            required
            maxLength={150}
            hint="처리 사유는 예약자에게 전달됩니다."
          />
          <Button
            type="submit"
            block
            variant={target?.action === 'cancel' ? 'destructive' : 'primary'}
            loading={update.isPending}
          >
            {target?.action === 'checkout' ? '퇴실 완료' : '예약 취소'}
          </Button>
        </form>
      </Modal>
    </>
  );
}

function SpacesTabs() {
  const lp = useListParams();
  const tab = lp.get('tab') || 'requests';
  const tabs = [
    { id: 'requests', label: '예약·현장 이용', href: lp.pathname },
    { id: 'usage', label: '이용 실적', href: lp.pathname + '?tab=usage' },
    { id: 'settings', label: '시설 관리', href: `${lp.pathname}?tab=settings` },
  ] as const;
  return (
    <>
      <nav aria-label="시설 이용 관리 메뉴" className="console-tabs mb-5">
        <ul className="flex flex-wrap gap-1">
          {tabs.map((t) => (
            <li key={t.id}>
              <Link href={t.href} aria-current={tab === t.id ? 'page' : undefined}>
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {tab === 'settings' ? <SpaceSettings /> : tab === 'usage' ? <UsageReport /> : <ReservationList />}
    </>
  );
}

export default function AdminSpacesPage() {
  return (
    <AdminPage view="list" title="시설 이용" permission="space.manage" docTitle="시설 이용 관리">
      <SpacesTabs />
    </AdminPage>
  );
}
