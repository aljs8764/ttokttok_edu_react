'use client';

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { CHURN_DEFAULT, CHURN_REASON_LABEL, CHURN_WEIGHT, type ChurnPolicy, type ChurnReason } from '@/lib/dashboard';

const PATH = 'dashboard/owner/churn-policy';
const REASONS = Object.keys(CHURN_WEIGHT) as ChurnReason[];
type NumberKey = 'threshold' | 'minAbsences' | 'absenceRisePct' | 'unreadPct';
const OPTIONS: Record<NumberKey, number[]> = {
  threshold: [15, 20, 25, 30, 40, 50, 60, 70, 80],
  minAbsences: [1, 2, 3, 4, 5, 6, 8, 10],
  absenceRisePct: [5, 10, 15, 20, 30, 40, 50],
  unreadPct: [30, 40, 50, 60, 70, 80, 90, 100],
};

function PolicyForm({ instId, initial, onClose }: { instId?: string; initial: ChurnPolicy; onClose: () => void }) {
  const t = useT();
  const qc = useQueryClient();
  const [form, setForm] = useState<ChurnPolicy>(initial);
  const save = useMutation({
    mutationFn: () => api.put<ChurnPolicy>(PATH, form),
    onSuccess: (p) => {
      qc.setQueryData(['owner', 'churn-policy', instId], p);
      void qc.invalidateQueries({ queryKey: ['owner', 'churn', instId] });
      onClose();
    },
  });
  const max = Math.min(form.reasons.reduce((sum, r) => sum + CHURN_WEIGHT[r], 0), 100);
  const reachable = form.reasons.length > 0 && max >= form.threshold;
  const toggle = (r: ChurnReason) =>
    setForm({ ...form, reasons: form.reasons.includes(r) ? form.reasons.filter((x) => x !== r) : [...form.reasons, r] });

  const select = (key: NumberKey, label: string, unit: string, disabled = false) => (
    <TextField select size="small" label={label} value={form[key]} disabled={disabled} onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}>
      {/* 목록에 없는 값이 저장돼 있어도 그대로 보여 준다 */}
      {[...new Set([...OPTIONS[key], form[key]])].sort((a, b) => a - b).map((n) => <MenuItem key={n} value={n}>{t(unit, { 0: n })}</MenuItem>)}
    </TextField>
  );

  return (
    <>
      <DialogContent>
        {save.error && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(save.error)}</Alert>}
        <Typography variant="subtitle2">{t('점수에 넣을 징후')}</Typography>
        <Stack sx={{ mb: 2 }}>
          {REASONS.map((r) => (
            <FormControlLabel
              key={r}
              control={<Checkbox size="small" checked={form.reasons.includes(r)} onChange={() => toggle(r)} />}
              label={`${t(CHURN_REASON_LABEL[r])} (+${CHURN_WEIGHT[r]})`}
            />
          ))}
        </Stack>
        <Stack spacing={2}>
          {select('threshold', t('목록에 올릴 점수'), '{0}점 이상')}
          {select('minAbsences', t('결석 증가: 최근 4주 결석'), '{0}회 이상', !form.reasons.includes('ABSENCE_UP'))}
          {select('absenceRisePct', t('결석 증가: 이전 4주보다 결석률'), '{0}%p 이상 높음', !form.reasons.includes('ABSENCE_UP'))}
          {select('unreadPct', t('알림장 미열람: 안 읽은 비율'), '{0}% 이상', !form.reasons.includes('UNREAD'))}
        </Stack>
        {!reachable && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {form.reasons.length === 0 ? t('이탈 징후를 하나 이상 골라 주세요') : t('고른 징후의 점수를 모두 더해도 {0}점이라 목록에 아무도 나오지 않습니다.', { 0: max })}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setForm(CHURN_DEFAULT)} sx={{ mr: 'auto' }}>{t('기본값으로')}</Button>
        <Button onClick={onClose}>{t('취소')}</Button>
        <Button variant="contained" disabled={!reachable || save.isPending} onClick={() => save.mutate()}>{t('저장')}</Button>
      </DialogActions>
    </>
  );
}

/** DASH-013 이탈 위험 기준 설정 (원장·실장) */
export default function ChurnPolicyDialog({ instId, onClose }: { instId?: string; onClose: () => void }) {
  const t = useT();
  const q = useQuery({ queryKey: ['owner', 'churn-policy', instId], queryFn: () => api.get<ChurnPolicy>(PATH), enabled: !!instId });
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('이탈 위험 기준')}</DialogTitle>
      {q.data ? (
        <PolicyForm instId={instId} initial={q.data} onClose={onClose} />
      ) : (
        <DialogContent>{q.error ? <Alert severity="error">{errorMessage(q.error)}</Alert> : <Skeleton variant="rounded" height={280} />}</DialogContent>
      )}
    </Dialog>
  );
}
