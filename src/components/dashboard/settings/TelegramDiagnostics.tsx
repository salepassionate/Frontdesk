'use client';

import { useState, useEffect } from 'react';
import { Activity, CheckCircle2, AlertCircle, RefreshCw, MessageSquare, Calendar, Users, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useToast } from '@/components/ui/Toast';

interface BotStats {
  totalChats: number;
  todayMessages: number;
  bookedAppointments: number;
  pausedChats: number;
}

interface TestResult {
  ok: boolean;
  botId?: number;
  username?: string;
  firstName?: string;
  isBot?: boolean;
  canJoinGroups?: boolean;
  canReadAllGroupMessages?: boolean;
}

export function TelegramDiagnostics({ botUsername }: { botUsername: string }) {
  const toast = useToast();
  const [stats, setStats] = useState<BotStats | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (botUsername) {
      loadStats();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botUsername]);

  async function loadStats() {
    try {
      const data = await api<{
        isConnected: boolean;
        botUsername: string;
        stats: BotStats;
      }>('/api/settings/telegram');
      setStats(data.stats);
    } catch {
      // Non-blocking
    }
  }

  async function runDiagnostics() {
    setTesting(true);
    setError('');
    setTestResult(null);

    try {
      const result = await api<TestResult>('/api/settings/telegram/test', {
        method: 'POST',
      });
      setTestResult(result);
      toast.success('Telegram Bot Connected', `Bot @${result.username} verified successfully with Telegram API`);
      await loadStats();
    } catch (err) {
      const msg = errorMessage(err);
      setError(msg);
      toast.error('Diagnostics Failed', msg);
    } finally {
      setTesting(false);
    }
  }

  return (
    <Card className="overflow-hidden border-ink-750 bg-ink-900 pb-5 shadow-lg">
      <CardHeader
        icon={Activity}
        tint="green"
        title="Telegram Bot Live Diagnostics & Activity"
        subtitle="Real-time monitoring of your bot's responsiveness, customer conversations, and bookings"
        action={
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void runDiagnostics()}
            loading={testing}
            className="text-xs"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Test Connection
          </Button>
        }
      />

      <div className="space-y-4 px-5 pt-4">
        {/* Real-time Bot Metrics Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-ink-800 bg-ink-850 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <Users className="h-3.5 w-3.5 text-blue-400" />
              <span>Total Chats</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold text-white">
              {stats?.totalChats ?? '—'}
            </div>
            <div className="text-[10px] text-gray-500">Unique customers on bot</div>
          </div>

          <div className="rounded-xl border border-ink-800 bg-ink-850 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
              <span>Today Messages</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold text-white">
              {stats?.todayMessages ?? '—'}
            </div>
            <div className="text-[10px] text-gray-500">Exchanged since midnight</div>
          </div>

          <div className="rounded-xl border border-ink-800 bg-ink-850 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <Calendar className="h-3.5 w-3.5 text-amber-400" />
              <span>Telegram Bookings</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold text-white">
              {stats?.bookedAppointments ?? '—'}
            </div>
            <div className="text-[10px] text-gray-500">Directly booked in chat</div>
          </div>

          <div className="rounded-xl border border-ink-800 bg-ink-850 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <ShieldAlert className="h-3.5 w-3.5 text-purple-400" />
              <span>Team Takeovers</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold text-white">
              {stats?.pausedChats ?? '0'}
            </div>
            <div className="text-[10px] text-gray-500">Human staff answering</div>
          </div>
        </div>

        {/* Live Diagnostics Status */}
        {testResult && (
          <div className="flex items-start gap-3 rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-xs">
            <CheckCircle2 className="mt-0.5 h-4 w-4 text-green-400 shrink-0" />
            <div className="space-y-1">
              <div className="font-semibold text-green-300">
                Telegram API verified: @{testResult.username} ({testResult.firstName})
              </div>
              <div className="text-gray-300 flex flex-wrap gap-x-4 gap-y-1">
                <span>Bot ID: <code className="font-mono text-white">{testResult.botId}</code></span>
                <span>Type: <span className="text-white">Official Telegram Bot</span></span>
                <span>Webhook: <span className="text-emerald-300">Long Polling Active</span></span>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-crimson/30 bg-crimson/10 p-4 text-xs text-crimson-bright">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-semibold">Telegram API Connection Error</div>
              <div className="mt-0.5">{error}</div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
