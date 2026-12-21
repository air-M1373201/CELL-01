import type { ReactNode } from 'react';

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
 * 系统消息以简洁提示呈现：不属于角色立绘，不使用对话气泡与尖角。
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
  return (
    <div
      role="group"
      aria-label={alert ? '系统警报' : '系统提示'}
      data-notice="true"
      data-alert={alert || undefined}
      className={`system-notice ${positionClass}`}
    >
      {alert && (
        <div className="mb-1.5 text-[11px] font-semibold leading-none tracking-[0.14em] text-alertx">系统警报</div>
      )}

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
