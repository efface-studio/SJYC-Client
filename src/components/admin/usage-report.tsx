'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiBaseUrl } from '@/api/base-url';
import {
  bands,
  exportPath,
  facilityApi,
  reportName,
  type Period,
  type ReportFormat,
  type UsageGroup,
  type UsageRecord,
} from '@/api/facilities';
import { BranchFilter } from '@/components/site/branch-filter';
import { Button } from '@/components/ui/button';
import { TextField, FormError } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/states';
import { IS_MOCK } from '@/config/env';
import { can } from '@/domain/permissions';
import { useSession } from '@/features/auth/session';
import { formatDateTime, todayKst } from '@/lib/format';
import { QueryState } from './query-state';
import { useAdminSpaces } from './space-settings';
import { UsageCorrection } from './usage-correction';

const downloads = [
  ['daily', '월별 전체실적 XLSX'],
  ['integrated', '통합실적관리 XLSX'],
  ['csv', '기간별 집계 CSV'],
] as const;

function ReportDownloads({ range, ready }: { range: Period; ready: boolean }) {
  const download = useMutation({
    mutationFn: async (format: ReportFormat) => {
      const response = await fetch(apiBaseUrl() + exportPath(range, format), {
        credentials: 'include',
        cache: 'no-store',
      });
      const isCsv = format === 'csv';
      const type = response.headers.get('content-type') ?? '';
      if (!response.ok || !type.includes(isCsv ? 'text/csv' : 'spreadsheetml.sheet')) {
        const payload = await response.json().catch(() => null);
        throw new Error(
          typeof payload?.error?.message === 'string'
            ? payload.error.message
            : '보고서를 내려받을 수 없습니다. 잠시 후 다시 시도해 주세요.',
        );
      }
      const file = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = file;
      link.download = reportName(range, format);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(file), 30_000);
    },
  });
  return (
    <div className="mb-6 border-y border-line py-4">
      <div className="flex flex-wrap gap-2">
        {downloads.map(([format, label]) => (
          <Button
            key={format}
            size="sm"
            variant="secondary"
            disabled={download.isPending || (!ready && format !== 'csv')}
            loading={download.isPending && download.variables === format}
            onClick={() => download.mutate(format)}
          >
            {label}
          </Button>
        ))}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink-600">
        월별 전체실적은 종료일이 속한 {range.to.slice(0, 7)} 한 달 전체, 통합실적관리는 {range.to.slice(0, 4)}
        년 1월 1일부터 {range.to}까지입니다. CSV는 선택한 조회 기간을 따릅니다.
      </p>
      {!ready && (
        <p role="status" className="mt-2 text-sm text-ink-700">
          센터 엑셀 양식이 설치되면 XLSX도 내려받을 수 있습니다. 지금은 CSV를 이용해 주세요.
        </p>
      )}
      <FormError message={download.isError ? download.error.message : null} />
    </div>
  );
}

function groupName(group: UsageGroup) {
  return [group.branch, group.category, group.space].filter(Boolean).join(' · ') || '센터 전체';
}

function Summary({ groups }: { groups: UsageGroup[] }) {
  const [level, setLevel] = useState<UsageGroup['level']>('전체');
  const current = groups.filter((g) => g.level === level);
  return (
    <section aria-labelledby="usage-aggregates">
      <h2 id="usage-aggregates" className="text-lg font-bold">
        실제 이용 인원
      </h2>
      <p className="mt-1 text-sm text-ink-600">
        실인원은 같은 회원을 한 번만 세고 연인원은 입실할 때마다 셉니다. 성별과 거주 지역은 연인원 기준입니다.
      </p>
      <div className="my-3 flex flex-wrap gap-2" role="group" aria-label="집계 단위">
        {(['전체', '지점', '카테고리', '공간'] as const).map((item) => (
          <Button
            key={item}
            size="sm"
            variant={level === item ? 'primary' : 'secondary'}
            aria-pressed={level === item}
            onClick={() => setLevel(item)}
          >
            {item}
          </Button>
        ))}
      </div>
      <div
        tabIndex={0}
        role="region"
        aria-label="인원 집계표 가로 스크롤"
        className="relative overflow-x-auto border-y border-line"
      >
        <table className="w-full border-collapse text-right text-sm whitespace-nowrap tabular-nums [&_td]:px-3 [&_td]:py-3 [&_th]:px-3 [&_th]:py-2">
          <caption className="sr-only">{level} 이용 건수 및 연령·성별·거주 지역별 이용 실적</caption>
          <thead className="bg-surface-muted">
            <tr>
              <th scope="col" className="sticky left-0 bg-surface-muted text-left" rowSpan={2}>
                집계 대상
              </th>
              {['이용 건수', '실인원', '연인원', '중구', '타지역'].map((label) => (
                <th scope="col" rowSpan={2} key={label}>
                  {label}
                </th>
              ))}
              {bands.map((b) => (
                <th key={b} scope="colgroup" colSpan={2} className="border-l border-line text-center">
                  {b}
                </th>
              ))}
            </tr>
            <tr>
              {bands.flatMap((b) =>
                ['남', '여'].map((sex) => (
                  <th key={b + sex} scope="col" className={sex === '남' ? 'border-l border-line' : ''}>
                    <span className="sr-only">{b}</span>
                    {sex}
                  </th>
                )),
              )}
            </tr>
          </thead>
          <tbody>
            {current.map((g) => (
              <tr key={JSON.stringify([g.branch, g.category, g.spaceId])} className="border-t border-line">
                <th
                  className="sticky left-0 max-w-36 bg-surface text-left whitespace-normal sm:max-w-60"
                  scope="row"
                >
                  {groupName(g)}
                </th>
                <td>{g.visits}</td>
                <td>{g.unique}</td>
                <td className="font-bold">{g.total}</td>
                <td>{g.local}</td>
                <td>{g.other}</td>
                {g.counts.map((n, i) => (
                  <td key={i} className={i % 2 === 0 ? 'border-l border-line' : ''}>
                    {n}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Visits({ rows }: { rows: UsageRecord[] }) {
  const [target, setTarget] = useState<UsageRecord | null>(null);
  const [count, setCount] = useState(20);
  const allowed = can(useSession().data?.user, 'member.manage');
  return (
    <section className="mt-8" aria-labelledby="usage-visits">
      <h2 className="mb-3 text-lg font-bold" id="usage-visits">
        방문 기록 {rows.length}건
      </h2>
      <ul className="divide-y divide-line border-y border-line">
        {rows.slice(0, count).map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 py-4">
            <div className="min-w-48 flex-1">
              <p className="text-sm text-ink-600">
                {r.usedBranch} · {r.usedCategory}
              </p>
              <strong>{r.usedSpaceName}</strong> · {r.usedReportProgram}
              <p className="text-sm text-ink-600">
                입실 {formatDateTime(r.checkedInAt)} ·{' '}
                {r.checkedOutAt ? '퇴실 ' + formatDateTime(r.checkedOutAt) : '이용 중'}
              </p>
            </div>
            <strong>{r.count}명</strong>
            {allowed && (
              <Button variant="secondary" size="sm" onClick={() => setTarget(r)}>
                실적 정정
              </Button>
            )}
          </li>
        ))}
      </ul>
      {count < rows.length && (
        <Button variant="secondary" onClick={() => setCount((n) => n + 20)}>
          기록 더 보기
        </Button>
      )}
      {target && <UsageCorrection record={target} close={() => setTarget(null)} />}
    </section>
  );
}

export function UsageReport() {
  const today = todayKst();
  const [range, setRange] = useState<Period>({ from: today.slice(0, 7) + '-01', to: today, branch: '' });
  const [branch, setBranch] = useState('');
  const [error, setError] = useState('');
  const spaces = useAdminSpaces();
  const report = useQuery({
    queryKey: ['admin', 'usage', range],
    queryFn: () => facilityApi.usage(range),
    enabled: !IS_MOCK,
  });
  const items = [
    ...(spaces.data ?? []),
    ...(report.data?.records.map((r) => ({ branch: r.usedBranch })) ?? []),
  ];
  if (IS_MOCK) return <EmptyState title="시설 이용 실적은 서버 연결 후 조회할 수 있습니다." />;
  return (
    <>
      <form
        className="mb-5 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const values = new FormData(e.currentTarget);
          const from = String(values.get('from')),
            to = String(values.get('to'));
          if (from > to || Date.parse(to) - Date.parse(from) >= 366 * 86400000)
            return setError('시작일과 종료일을 확인해 주세요. 최대 1년씩 조회할 수 있습니다.');
          setError('');
          if (range.from === from && range.to === to && range.branch === branch) void report.refetch();
          else setRange({ from, to, branch });
        }}
      >
        <TextField
          type="date"
          name="from"
          className="min-w-36 flex-1"
          required
          defaultValue={range.from}
          label="시작일"
        />
        <TextField
          type="date"
          name="to"
          className="min-w-36 flex-1"
          required
          defaultValue={range.to}
          label="종료일"
        />
        <BranchFilter items={items} value={branch} onChange={setBranch} />
        <Button type="submit" loading={report.isFetching}>
          조회
        </Button>
      </form>
      <FormError message={error} />
      <QueryState query={report}>
        {(data) => (
          <>
            <h2 className="mb-3 font-bold">
              {range.from} ~ {range.to} · {range.branch || '전체 지점'}
            </h2>
            <ReportDownloads ready={data.templatesAvailable} range={range} key={JSON.stringify(range)} />
            {data.records.length ? (
              <>
                <Summary groups={data.groups} />
                <Visits key={JSON.stringify(range)} rows={data.records} />
              </>
            ) : (
              <EmptyState
                title="선택한 기간의 입실 기록이 없습니다"
                description="키오스크에서 이용을 시작하면 실적에 반영됩니다."
              />
            )}
          </>
        )}
      </QueryState>
    </>
  );
}
