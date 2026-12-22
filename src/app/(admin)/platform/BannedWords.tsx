'use client';

import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import { useT } from '@/lib/i18n';
import type { CommunityBannedWord } from '@/lib/community';

const PATH = 'platform/community/banned-words';
const KEY = ['platform', 'community-banned-words'];

/** COM-007 커뮤니티 금칙어 관리 */
export default function BannedWords() {
  const t = useT();
  const qc = useQueryClient();
  const [word, setWord] = useState('');
  const q = useQuery({ queryKey: KEY, queryFn: () => api.get<CommunityBannedWord[]>(PATH) });
  const add = useMutation({
    mutationFn: () => api.post<CommunityBannedWord[]>(PATH, { word }),
    onSuccess: (rows) => { qc.setQueryData(KEY, rows); setWord(''); },
  });
  const remove = useMutation({
    mutationFn: (w: string) => api.delete<void>(`${PATH}?word=${encodeURIComponent(w)}`),
    onSettled: () => { void qc.invalidateQueries({ queryKey: KEY }); },
  });
  const err = q.error ?? add.error ?? remove.error;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (word.trim() && !add.isPending) { remove.reset(); add.mutate(); }
  };
  const onDelete = (w: string) => {
    if (!window.confirm(t("금칙어 '{0}'을(를) 삭제할까요?", { 0: w }))) return;
    add.reset();
    remove.mutate(w);
  };

  return (
    <Paper variant="outlined" sx={{ px: 3, py: 2.5 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {t('금칙어가 들어간 글·댓글은 올릴 수 없습니다. 띄어쓰기와 기호는 무시하고 비교하며, 이미 올라온 글에는 적용되지 않습니다.')}
      </Typography>
      {err && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(err)}</Alert>}
      <Stack component="form" direction="row" spacing={1} onSubmit={submit} sx={{ mb: 2 }}>
        <TextField size="small" label={t('금칙어 (2~50자)')} value={word} onChange={(e) => setWord(e.target.value)} slotProps={{ htmlInput: { maxLength: 100 } }} />
        <Button type="submit" variant="contained" disabled={!word.trim() || add.isPending}>{t('추가')}</Button>
      </Stack>
      {q.data?.length === 0 && <Alert severity="info">{t('등록된 금칙어가 없습니다.')}</Alert>}
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        {q.data?.map((w) => (
          <Chip key={w.word} label={w.word} variant={w.builtIn ? 'outlined' : 'filled'} disabled={remove.isPending} onDelete={() => onDelete(w.word)} />
        ))}
      </Stack>
    </Paper>
  );
}
