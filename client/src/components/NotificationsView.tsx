import React from 'react';
import { BarChart3, Bell, CalendarRange, ClipboardCheck, ShieldAlert } from 'lucide-react';
import type { AppNotification } from '../types/mindalega';

interface NotificationsViewProps {
  notifications: AppNotification[];
  onOpen: (n: AppNotification) => void;
  onMarkAllRead: () => void;
}

const ICONS: Record<AppNotification['type'], { icon: React.ReactNode; bg: string; fg: string }> = {
  hasil_konsultasi: { icon: <ClipboardCheck size={18} />, bg: '#E6EEFD', fg: '#2F6BE0' },
  rekap_mingguan: { icon: <BarChart3 size={18} />, bg: '#E3F5EC', fg: '#1F9D6B' },
  rekap_bulanan: { icon: <CalendarRange size={18} />, bg: '#EEE9FA', fg: '#6B54B8' },
  sinyal_risiko: { icon: <ShieldAlert size={18} />, bg: '#FCEBEB', fg: '#D64545' },
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return 'Baru saja';
  if (min < 60) return `${min} menit lalu`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  return `${days} hari lalu`;
}

export function NotificationsView({ notifications, onOpen, onMarkAllRead }: NotificationsViewProps) {
  const unread = notifications.filter((n) => !n.readAt).length;
  return (
    <div className="px-5 pt-4 pb-6 space-y-3 lg:px-10 lg:max-w-[760px]" data-testid="notifications-view">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-[#5F6C85]">{unread > 0 ? `${unread} belum dibaca` : 'Semua sudah dibaca'}</p>
        {unread > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="text-[12.5px] font-semibold text-[#2F6BE0] hover:underline cursor-pointer"
          >
            Tandai semua dibaca
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-[16px] bg-white border border-[#E3EAF5] p-6 text-center">
          <Bell size={26} className="mx-auto text-[#5F6C85]" strokeWidth={1.6} />
          <p className="text-[14px] font-semibold text-[#16213A] mt-2">Belum ada notifikasi</p>
        </div>
      ) : (
        notifications.map((n) => {
          const meta = ICONS[n.type];
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => onOpen(n)}
              className={`w-full text-left rounded-[16px] p-3.5 flex items-start gap-3 cursor-pointer transition-colors border ${
                n.readAt ? 'bg-white border-[#E3EAF5]' : 'bg-[#F3F7FE] border-[#BFD3F7]'
              }`}
            >
              <span
                className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                style={{ backgroundColor: meta.bg, color: meta.fg }}
              >
                {meta.icon}
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex items-start justify-between gap-2">
                  <span className="text-[13.5px] font-bold text-[#16213A]">{n.title}</span>
                  {!n.readAt && <span className="w-2 h-2 rounded-full bg-[#2F6BE0] shrink-0 mt-1.5" />}
                </span>
                <span className="block text-[12.5px] text-[#5F6C85] mt-0.5 leading-snug">{n.body}</span>
                <span className="block text-[11px] text-[#97A2B8] mt-1">{timeAgo(n.createdAt)}</span>
              </span>
            </button>
          );
        })
      )}
    </div>
  );
}
