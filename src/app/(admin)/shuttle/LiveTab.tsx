'use client';

import { useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import dayjs from 'dayjs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { TripLive } from '@/lib/shuttle';
import ShuttleMap from '@/components/ShuttleMap';
import { SectionCard, StatusBadge } from '@/components/ui';
import { color } from '@/theme/tokens';
import { useT } from '@/lib/i18n';

/** 운행 중인 셔틀 — 10초마다 갱신. 디자인 P2 Shuttle: 왼쪽 지도+차량 카드, 오른쪽 정류장 도착 예정 */
export default function LiveTab() {
  const tr = useT();
  const qc = useQueryClient();
  const { session, manager } = useSession();
  const instId = session?.institution?.institutionId;
  const [selected, setSelected] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['shuttle', 'live', instId], queryFn: () => api.get<TripLive[]>('shuttle/live'), enabled: !!instId, refetchInterval: 10_000 });
  const end = useMutation({
    mutationFn: (id: string) => api.post(`shuttle/trips/${id}/end`),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['shuttle'] }); },
  });
  const trips = useMemo(() => q.data ?? [], [q.data]);
  const trip = trips.find((t) => t.id === selected) ?? trips[0];
  const vehicles = useMemo(
    () => trips.filter((t) => t.position).map((t) => ({ id: t.id, lat: t.position!.lat, lng: t.position!.lng, label: t.vehicleName ?? t.routeName, stale: t.stale })),
    [trips],
  );
  const stops = useMemo(() => trip?.stops.map((s) => ({ ...s })) ?? [], [trip]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {(q.isError || end.isError) && <Alert severity="error">{errorMessage(q.error ?? end.error)}</Alert>}
      {q.isSuccess && trips.length === 0 && <Alert severity="info">{tr('지금 운행 중인 셔틀이 없습니다. 기사가 교사 앱 "셔틀 운행"에서 노선을 골라 출발하면 여기에 나타납니다.')}</Alert>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3, alignItems: 'stretch' }}>
        <SectionCard
          title={tr('실시간 셔틀 위치')}
          subtitle={q.dataUpdatedAt ? tr('{0} 갱신', { 0: dayjs(q.dataUpdatedAt).format('HH:mm') }) : undefined}
          menuId="ATT-009"
          sx={{ flex: '3 1 560px', display: 'flex', flexDirection: 'column', gap: 1.75 }}
        >
          <ShuttleMap stops={stops} vehicles={vehicles} fitKey={trip?.id ?? 'none'} height={360} />
          {trips.length > 0 && (
            <Box role="group" aria-label={tr('운행 중인 셔틀')} sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              {trips.map((t) => {
                const on = t.id === trip?.id;
                const next = t.stops.find((s) => !s.passed);
                return (
                  <ButtonBase
                    key={t.id}
                    aria-pressed={on}
                    onClick={() => setSelected(t.id)}
                    sx={{
                      p: 1.75,
                      borderRadius: '10px',
                      border: on ? `1.5px solid ${color.accent}` : `1px solid ${color.divider}`,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'stretch',
                      gap: 0.5,
                      textAlign: 'left',
                      font: 'inherit',
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                      <Box component="strong" sx={{ fontSize: 14 }}>{t.vehicleName ?? t.routeName}</Box>
                      {t.stale ? <StatusBadge tone="amber" label={tr('신호 없음')} /> : <StatusBadge tone="coral" label={tr('운행 중')} />}
                    </Box>
                    <Typography variant="body2" color="text.secondary">
                      {tr('{0} · {1} 출발', { 0: t.driverName, 1: dayjs(t.startedAt).format('HH:mm') })}
                      {t.position ? tr(' · {0} 갱신', { 0: dayjs(t.position.at).format('HH:mm:ss') }) : tr(' · 위치 대기')}
                    </Typography>
                    <Typography variant="body2">
                      {next ? (
                        <>
                          {tr('다음 정류장 {0}', { 0: next.name })}
                          {next.etaMinutes != null && <> · <strong>{tr('약 {0}분', { 0: next.etaMinutes })}</strong></>}
                        </>
                      ) : (
                        t.vehicleName && t.routeName
                      )}
                    </Typography>
                  </ButtonBase>
                );
              })}
            </Box>
          )}
        </SectionCard>

        <SectionCard
          title={trip ? `${trip.routeName}${trip.vehicleName ? ` · ${trip.vehicleName}` : ''}` : tr('정류장 도착 예정')}
          subtitle={trip?.plateNo ?? undefined}
          actions={trip && manager ? <Button size="small" variant="outlined" color="error" onClick={() => window.confirm(tr('이 운행을 종료할까요?')) && end.mutate(trip.id)}>{tr('운행 종료')}</Button> : undefined}
          sx={{ flex: '1 1 320px' }}
        >
          {!trip && <Typography variant="body2" color="text.secondary">{tr('운행을 고르면 정류장별 도착 예정이 보입니다.')}</Typography>}
          {trip && (
            <>
              {trip.position?.speedKmh != null && <Typography variant="body2" color="text.secondary" sx={{ mt: -0.75, mb: 1 }}>{Math.round(trip.position.speedKmh)} km/h</Typography>}
              {trip.stale && <Alert severity="warning" sx={{ mb: 1 }}>{tr('2분 넘게 위치가 들어오지 않았습니다. 기사 폰의 앱이 꺼졌거나 통신이 끊겼을 수 있어요.')}</Alert>}
              <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {trip.stops.map((s, i) => (
                  <Box
                    component="li"
                    key={s.id}
                    sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.5, fontSize: 14, borderBottom: i < trip.stops.length - 1 ? `1px solid ${color.rowDivider}` : 0 }}
                  >
                    <Typography variant="mono" sx={{ width: 24, fontSize: 13, color: 'text.secondary' }}>{s.seq}</Typography>
                    <Box sx={{ flex: 1, minWidth: 0, fontWeight: 600, color: s.passed ? 'text.secondary' : 'text.primary' }}>{s.name}</Box>
                    {s.passed ? <StatusBadge kind="ended" label={tr('지남')} /> : s.etaMinutes != null ? <StatusBadge kind="info" label={tr('약 {0}분', { 0: s.etaMinutes })} /> : <span>-</span>}
                  </Box>
                ))}
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>{tr('도착 예정은 직선거리와 평균 속도로 계산한 추정치입니다.')}</Typography>
            </>
          )}
        </SectionCard>
      </Box>
    </Box>
  );
}
