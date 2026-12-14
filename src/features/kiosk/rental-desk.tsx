'use client';
import { useRef, useState, type ReactNode } from 'react';
import { errorMessage } from '@/api/errors';
import {
  loanLabels,
  rentalChoices,
  rentalTime,
  type RentalApi,
  type PartyRow,
  type RentalRecord,
  type RentalItem,
} from '@/domain/rental';
import { Party, Feedback, total, useList } from './fields';
type Props = {
  api: RentalApi;
  identity?: ReactNode;
  applicantDetails?: ReactNode;
  initialTab?: 'items' | 'mine';
  complete?: (text: string) => void;
};
export function RentalDesk({ api, identity, applicantDetails, initialTab = 'items', complete }: Props) {
  const [tab, setTab] = useState(initialTab),
    [filter, setFilter] = useState(''),
    [stock, setStock] = useState(false);
  const catalog = useList(api.catalog, 15000),
    [item, setItem] = useState<RentalItem | null>(null),
    [qty, setQty] = useState(1),
    [linked, setLinked] = useState('');
  const [replace, setReplace] = useState<RentalRecord | null>(null),
    [party, setParty] = useState<PartyRow[]>([]),
    [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState(''),
    [busy, setBusy] = useState(false);
  const lock = useRef(false),
    requestId = useRef('');
  function select(i: RentalItem) {
    setItem(i);
    setQty(1);
    setLinked('');
    setParty([]);
    setConfirm(false);
    setNote('');
    requestId.current = crypto.randomUUID();
  }
  function done(message: string) {
    catalog.reload();
    setItem(null);
    setReplace(null);
    setNote(message);
    setTab('mine');
    complete?.(message);
  }
  async function submit() {
    if (lock.current || !item) return;
    lock.current = true;
    setBusy(true);
    try {
      const r = await api.apply({
        requestId: requestId.current,
        itemId: item.id,
        quantity: qty,
        linkedId: linked || undefined,
        party,
        replaceId: replace?.id,
      });
      done(
        (r.status === 'active' ? '대여가 완료되었습니다.' : '대여 신청을 접수했습니다.') +
          ' 접수 ' +
          r.id.slice(-8) +
          '. 수령은 ' +
          r.pickup +
          ', 반납은 ' +
          r.returnPlace +
          '입니다.' +
          (r.dueAt
            ? ' 반납 기한 ' + rentalTime(r.dueAt)
            : r.expiresAt
              ? ' 수령 기한 ' + rentalTime(r.expiresAt)
              : ''),
      );
    } catch (e) {
      setNote(errorMessage(e));
      catalog.reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const rows = rentalChoices(catalog.value ?? [], replace),
    available = rows.find((row) => row.id === item?.id)?.available ?? 0,
    visible = rows.filter((i) => (!stock || i.available > 0) && (!filter || i.category === filter));
  return (
    <div className="ks-rent">
      {!item && (
        <div className="ks-tabs">
          {(['items', 'mine'] as const).map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                setReplace(null);
                setNote('');
              }}
            >
              {t === 'items' ? '대여 물품' : '나의 대여 현황'}
            </button>
          ))}
        </div>
      )}
      {note && (
        <p role="status" className="ks-note">
          {note}
        </p>
      )}
      {tab === 'mine' && !item ? (
        identity || (
          <RentalHistory
            api={api}
            complete={complete}
            change={(r) => {
              setReplace(r);
              setTab('items');
              setNote('변경할 새 물품을 선택해 주세요.');
            }}
          />
        )
      ) : (
        <Feedback error={catalog.error} loading={!catalog.value} retry={catalog.reload}>
          {!item ? (
            <>
              <div className="ks-filters">
                <label>
                  카테고리{' '}
                  <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                    <option value="">전체</option>
                    {[...new Set(rows.map((i) => i.category))].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <input type="checkbox" checked={stock} onChange={(e) => setStock(e.target.checked)} /> 대여
                  가능만 보기
                </label>
              </div>
              {visible.length ? (
                visible.map((i) => (
                  <button className="ks-row" key={i.id} onClick={() => select(i)}>
                    <span>
                      <small>{i.category}</small>
                      <strong>{i.name}</strong>
                    </span>
                    <span>{i.available ? '남은 수량 ' + i.available + '개' : '대여 불가'} ›</span>
                  </button>
                ))
              ) : (
                <p className="ks-empty">현재 표시할 대여 물품이 없습니다.</p>
              )}
            </>
          ) : (
            <>
              <button
                className="ks-back"
                onClick={() => {
                  setItem(null);
                  setNote('');
                }}
              >
                ← 물품 목록
              </button>
              <h2>{item.name}</h2>
              <p>{item.description}</p>
              <dl className="ks-facts">
                {[
                  ['대여 시간', item.durationMinutes + '분'],
                  ['수령 장소', item.pickup],
                  ['반납 장소', item.returnPlace],
                  ['대여 방식', item.selfService ? '즉시 대여' : '직원 확인 후 대여'],
                  ['이용 대상', item.membersOnly ? '회원' : '회원 · 비회원'],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              {!confirm ? (
                <>
                  <label>
                    대여 수량{' '}
                    <input
                      type="number"
                      min="1"
                      max={Math.min(item.maxQuantity, available)}
                      value={qty}
                      onChange={(e) => setQty(Number(e.target.value))}
                    />
                  </label>
                  {item.linkedIds.length > 0 && (
                    <label>
                      연계 물품{' '}
                      <select value={linked} onChange={(e) => setLinked(e.target.value)}>
                        <option value="">선택 안 함</option>
                        {rows
                          .filter((i) => item.linkedIds.includes(i.id))
                          .map((i) => (
                            <option key={i.id} value={i.id} disabled={!i.available}>
                              {i.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  )}
                  <details>
                    <summary>함께 이용하는 인원 · {total(party)}명</summary>
                    <Party value={party} change={setParty} />
                  </details>
                  <button
                    className="ks-primary"
                    disabled={
                      qty < 1 || !Number.isInteger(qty) || qty > Math.min(item.maxQuantity, available)
                    }
                    onClick={() => setConfirm(true)}
                  >
                    신청 내용 확인
                  </button>
                </>
              ) : (
                identity ||
                applicantDetails || (
                  <>
                    <p>
                      {item.name} {qty}개{linked ? ' · ' + rows.find((i) => i.id === linked)?.name : ''} · 총{' '}
                      {1 + total(party)}명
                    </p>
                    <button className="ks-back" disabled={busy} onClick={() => setConfirm(false)}>
                      수정
                    </button>
                    <button className="ks-primary" disabled={busy} onClick={() => void submit()}>
                      {busy ? '접수 중…' : replace ? '대여 변경 확정' : '대여 신청 확정'}
                    </button>
                  </>
                )
              )}
            </>
          )}
        </Feedback>
      )}
    </div>
  );
}
function RentalHistory({
  api,
  change,
  complete,
}: {
  api: RentalApi;
  change: (r: RentalRecord) => void;
  complete?: Props['complete'];
}) {
  const list = useList(api.mine, 15000),
    [target, setTarget] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function cancel() {
    if (busy) return;
    setBusy(true);
    try {
      await api.cancel(target);
      setTarget('');
      list.reload();
      complete?.('대여 신청을 취소했습니다.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Feedback error={list.error} loading={!list.value} retry={list.reload}>
      {error && <p role="alert">{error}</p>}
      {list.value?.length ? (
        list.value.map((r) => (
          <article key={r.id} className="ks-record">
            <small>
              {loanLabels[r.status]} · 접수 {r.id.slice(-8)}
            </small>
            <h3>{r.lines.map((l) => l.name + ' ' + l.quantity + '개').join(', ')}</h3>
            <p>
              수령 {r.pickup} · 반납 {r.returnPlace}
            </p>
            {(r.dueAt || r.expiresAt) && (
              <p>
                {r.dueAt ? '반납' : '수령'} 기한 {rentalTime((r.dueAt || r.expiresAt)!)}
              </p>
            )}
            {r.status === 'pending' &&
              (target === r.id ? (
                <>
                  <strong>신청을 취소할까요?</strong>
                  <button onClick={() => setTarget('')}>유지</button>
                  <button disabled={busy} onClick={() => void cancel()}>
                    취소 확정
                  </button>
                </>
              ) : (
                <>
                  <button onClick={() => change(r)}>물품 변경</button>
                  <button onClick={() => setTarget(r.id)}>신청 취소</button>
                </>
              ))}
          </article>
        ))
      ) : (
        <p className="ks-empty">대여 내역이 없습니다.</p>
      )}
    </Feedback>
  );
}
