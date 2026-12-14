'use client';
import { useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { httpRequest } from '@/api/http';
import { errorMessage } from '@/api/errors';
import { loanLabels, type RentalItem, type RentalRecord } from '@/domain/rental';
import { useList, Feedback } from '@/features/kiosk/fields';
import '@/features/kiosk/kiosk.css';
type Stock = Omit<RentalItem, 'id' | 'available'>;
const empty: Stock = {
  name: '',
  category: '',
  description: '',
  stock: 1,
  maxQuantity: 1,
  durationMinutes: 60,
  pickupMinutes: 15,
  pickup: '',
  returnPlace: '',
  linkedIds: [],
  published: true,
  membersOnly: false,
  selfService: false,
};
const get = () => httpRequest<{ items: RentalItem[]; loans: RentalRecord[] }>('GET', '/admin/rentals');
const modes = () =>
  httpRequest<{ id: string; title: string; onsiteEnabled: boolean; waitlistEnabled: boolean }[]>(
    'GET',
    '/kiosk/programs',
  );
export default function Page() {
  return (
    <AdminPage title="물품 대여" view="list" permission="space.manage" docTitle="물품 대여 관리">
      <Desk />
    </AdminPage>
  );
}
function Desk() {
  const data = useList(get),
    programs = useList(modes),
    [edit, setEdit] = useState<Stock | null>(null),
    [id, setId] = useState(''),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState('');
  async function run(job: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      await job();
      setEdit(null);
      data.reload();
      programs.reload();
      setNote('저장했습니다.');
    } catch (e) {
      setNote(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ks">
      <p role="status">{note}</p>
      <Feedback loading={!data.value} error={data.error} retry={data.reload}>
        <h2>대여 물품</h2>
        <button
          className="ks-primary"
          onClick={() => {
            setId('');
            setEdit({ ...empty });
          }}
        >
          물품 등록
        </button>
        {data.value?.items.map((i) => (
          <button
            key={i.id}
            className="ks-row"
            onClick={() => {
              setId(i.id);
              setEdit(i);
            }}
          >
            <strong>{i.name}</strong>재고 {i.available} / {i.stock} · 수정
          </button>
        ))}
        {edit && (
          <form
            className="ks-form"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() =>
                httpRequest(
                  id ? 'PUT' : 'POST',
                  '/admin/rentals/items' + (id ? '/' + encodeURIComponent(id) : ''),
                  { body: edit },
                ),
              );
            }}
          >
            <h3>{id ? '물품 수정' : '물품 등록'}</h3>
            {(
              [
                ['name', '물품명'],
                ['category', '분류'],
                ['description', '설명'],
                ['pickup', '수령 장소'],
                ['returnPlace', '반납 장소'],
              ] as const
            ).map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  required={k !== 'description'}
                  value={edit[k]}
                  onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
                />
              </label>
            ))}
            {(
              [
                ['stock', '전체 수량'],
                ['maxQuantity', '1인 최대 수량'],
                ['durationMinutes', '대여 시간(분)'],
                ['pickupMinutes', '수령 기한(분)'],
              ] as const
            ).map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  type="number"
                  required
                  min={k === 'stock' ? 0 : 1}
                  value={edit[k]}
                  onChange={(e) => setEdit({ ...edit, [k]: Number(e.target.value) })}
                />
              </label>
            ))}
            {(
              [
                ['published', '대여 목록에 공개'],
                ['membersOnly', '회원 전용'],
                ['selfService', '신청 즉시 대여 시작'],
              ] as const
            ).map(([k, label]) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={edit[k]}
                  onChange={(e) => setEdit({ ...edit, [k]: e.target.checked })}
                />{' '}
                {label}
              </label>
            ))}
            <fieldset>
              <legend>함께 대여할 수 있는 물품</legend>
              {data.value?.items
                .filter((i) => i.id !== id)
                .map((i) => (
                  <label key={i.id}>
                    <input
                      type="checkbox"
                      checked={edit.linkedIds.includes(i.id)}
                      onChange={(e) =>
                        setEdit({
                          ...edit,
                          linkedIds: e.target.checked
                            ? [...edit.linkedIds, i.id]
                            : edit.linkedIds.filter((x) => x !== i.id),
                        })
                      }
                    />{' '}
                    {i.name}
                  </label>
                ))}
            </fieldset>
            <button disabled={busy} className="ks-primary">
              저장
            </button>
            <button type="button" onClick={() => setEdit(null)}>
              닫기
            </button>
          </form>
        )}
        <h2 className="mt-8 text-xl font-bold">대여 접수 내역</h2>
        {data.value?.loans.length ? (
          data.value.loans.map((l) => (
            <article className="ks-record" key={l.id}>
              <small>
                {loanLabels[l.status]} · 접수 {l.id.slice(-8)}
              </small>
              <h3>{l.lines.map((i) => i.name + ' ' + i.quantity + '개').join(', ')}</h3>
              {(l.status === 'active' || l.status === 'pending') && (
                <button
                  disabled={busy}
                  onClick={() =>
                    void run(() =>
                      httpRequest('POST', '/admin/rentals/' + l.id + '/handover', {
                        body: { action: l.status === 'pending' ? 'issue' : 'return' },
                      }),
                    )
                  }
                >
                  {l.status === 'pending' ? '직원 수령 확인' : '반납 확인'}
                </button>
              )}
            </article>
          ))
        ) : (
          <p>접수된 대여가 없습니다.</p>
        )}
      </Feedback>
      <details>
        <summary>프로그램 현장 접수 설정</summary>
        <Feedback loading={!programs.value} error={programs.error} retry={programs.reload}>
          {programs.value?.map((p) => (
            <fieldset key={p.id}>
              <legend>{p.title}</legend>
              {(['onsiteEnabled', 'waitlistEnabled'] as const).map((k) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={p[k]}
                    onChange={(e) => {
                      const next = {
                        onsiteEnabled: p.onsiteEnabled,
                        waitlistEnabled: p.waitlistEnabled,
                        [k]: e.target.checked,
                      };
                      void run(() => httpRequest('PUT', '/admin/kiosk/programs/' + p.id, { body: next }));
                    }}
                  />
                  {k === 'onsiteEnabled' ? '현장 인원 접수' : '만석 시 대기 접수'}
                </label>
              ))}
            </fieldset>
          ))}
        </Feedback>
      </details>
    </div>
  );
}
