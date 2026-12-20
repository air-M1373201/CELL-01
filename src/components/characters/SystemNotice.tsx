import type { ReactNode } from 'react';
import { CHARACTER_ASSETS } from './assets';

export interface SystemNoticeProps {
  /** 完整文本（供读屏器读取） */
  text: string;
  /** 打字机当前已显示的文本 */
  displayed: string;
  typing: boolean;
  alert?: boolean;
  positionClass: string;
  bodyClickable?: boolean;
  bodyTitle?: string;
  onBodyClick?: () => void;
  /** 通知底部操作区（知识卡入口、继续按钮等） */
  children?: ReactNode;
}

/**
 * 系统消息以独立的科研终端通知呈现：不属于角色立绘，不使用对话气泡与尖角。
 */
export function SystemNotice({
  text,
  displayed,
  typing,
  alert = false,
  positionClass,
  bodyClickable = false,
  bodyTitle,
  onBodyClick,
  children,
}: SystemNoticeProps): JSX.Element {
  const system = CHARACTER_ASSETS.system;
  return (
    <div
      role="group"
      aria-label="科研终端系统通知"
      data-notice="true"
      data-alert={alert || undefined}
      className={`system-notice ${positionClass}`}
    >
      <div className="flex items-center gap-2">
        <img
          src={system.src}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`h-6 w-6 shrink-0 select-none object-contain ${alert ? 'drop-shadow-[0_0_10px_rgba(255,82,99,0.45)]' : 'drop-shadow-[0_0_10px_rgba(0,217,255,0.4)]'}`}
        />
        <span className="font-hud text-[12px] font-semibold leading-none tracking-[0.16em] text-frost/80">科研终端</span>
        <span className="text-frost/25">/</span>
        {alert ? (
          <span className="text-[11px] font-semibold leading-none tracking-[0.14em] text-alertx">系统警报</span>
        ) : (
          <span className="text-[11px] leading-none tracking-[0.14em] text-frost/55">系统通知</span>
        )}
        <span
          className={`ml-auto h-1.5 w-1.5 animate-pulse rounded-full ${alert ? 'bg-alertx' : 'bg-cyanx/80'}`}
          aria-hidden="true"
        />
      </div>

      <div
        onClick={onBodyClick}
        title={bodyTitle}
        className={`mt-2 ${bodyClickable ? 'cursor-pointer' : ''}`}
      >
        <p className="sr-only">{text}</p>
        <p
          aria-hidden="true"
          className={`whitespace-pre-wrap text-[15px] leading-[1.8] sm:text-[15.5px] sm:leading-[1.85] ${
            alert ? 'text-[#ffd3d7]' : 'text-frost/85'
          }`}
        >
          {displayed}
          {typing && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-blink bg-cyanx" />}
        </p>
      </div>

      {children != null && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">{children}</div>
      )}
    </div>
  );
}
