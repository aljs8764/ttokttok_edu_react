'use client';

import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import type { ChannelSetting } from '@/lib/comm';
import { useSession } from '@/lib/session';
import { useT } from '@/lib/i18n';
import { SectionCard } from '@/components/ui';
import { color } from '@/theme/tokens';

/** 디자인 SET-004 매트릭스 — 기능 | 채널 칸 */
const ROW = { display: 'grid', gridTemplateColumns: '1.6fr repeat(2, minmax(72px, 0.6fr))', alignItems: 'center', gap: 1, py: 0.5, minHeight: 48, fontSize: 14 } as const;

/** SET-004 알림 종류별 채널(앱 푸시 / 알림톡) 켜기·끄기. 원장·실장만 바꿀 수 있다 */
export default function NotificationChannelsTab() {
  const t = useT();
  const qc = useQueryClient();
  const { session, manager } = useSession();
  const instId = session?.institution?.institutionId;
  const [rows, setRows] = useState<ChannelSetting[]>([]);

  const q = useQuery({ queryKey: ['notification-channels', instId], queryFn: () => api.get<{ categories: ChannelSetting[] }>('settings/notification-channels'), enabled: !!instId });
  useEffect(() => {
    if (q.data) setRows(q.data.categories);
  }, [q.data]);

  const save = useMutation({
    mutationFn: () => api.put('settings/notification-channels', { categories: Object.fromEntries(rows.map((r) => [r.category, { push: r.push, alimtalk: r.alimtalk }])) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notification-channels'] }),
  });
  const set = (cat: string, p: Partial<ChannelSetting>) => setRows((l) => l.map((r) => (r.category === cat ? { ...r, ...p } : r)));

  return (
    <Stack spacing={2} sx={{ maxWidth: 880 }}>
      {q.isError && <Alert severity="error">{errorMessage(q.error)}</Alert>}
      {save.isError && <Alert severity="error">{errorMessage(save.error)}</Alert>}
      {save.isSuccess && <Alert severity="success">{t('저장했습니다')}</Alert>}
      <SectionCard title={t('기능별 발송 채널')} menuId="SET-004" loading={q.isLoading}>
        <Typography variant="body2" color="text.secondary" sx={{ mt: -0.5, mb: 1.5 }}>
          {t('알림 종류마다 학부모에게 앱 푸시와 알림톡을 보낼지 정합니다. 알림톡은 앱을 설치하지 않았거나 푸시를 꺼 둔 보호자에게 대신 갑니다.')}
        </Typography>
        <Box role="table" aria-label={t('기능별 발송 채널')}>
          <Box role="row" sx={{ ...ROW, pt: 0, fontSize: 12, fontWeight: 600, color: 'text.secondary' }}>
            <span role="columnheader">{t('알림 종류')}</span>
            <Box component="span" role="columnheader" sx={{ textAlign: 'center' }}>{t('앱 푸시')}</Box>
            <Box component="span" role="columnheader" sx={{ textAlign: 'center' }}>{t('알림톡')}</Box>
          </Box>
          {rows.map((r, i) => (
            <Box role="row" key={r.category} sx={{ ...ROW, borderBottom: i < rows.length - 1 ? `1px solid ${color.rowDivider}` : 0 }}>
              <span role="rowheader">{t(r.label)}</span>
              <Box role="cell" sx={{ justifySelf: 'center' }}>
                <Checkbox checked={r.push} disabled={!manager} onChange={(e) => set(r.category, { push: e.target.checked })} slotProps={{ input: { 'aria-label': `${t(r.label)} ${t('앱 푸시')}` } }} />
              </Box>
              <Box role="cell" sx={{ justifySelf: 'center' }}>
                <Checkbox checked={r.alimtalk} disabled={!manager} onChange={(e) => set(r.category, { alimtalk: e.target.checked })} slotProps={{ input: { 'aria-label': `${t(r.label)} ${t('알림톡')}` } }} />
              </Box>
            </Box>
          ))}
        </Box>
        {manager && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
            <Button variant="contained" disabled={save.isPending || rows.length === 0} onClick={() => save.mutate()}>
              {t('저장')}
            </Button>
          </Box>
        )}
      </SectionCard>
    </Stack>
  );
}
