import type { ReactNode } from 'react';

export type BubbleSpeaker = 'player' | 'cell' | 'researcher';

export const BUBBLE_SPEAKER_META: Record<
  BubbleSpeaker,
  { name: string; role: string; nameClass: string; dotClass: string }
> = {
  player: {
    name: '你',
    role: '见习研究员',
    nameClass: 'text-[#cfe6ff]',
    dotClass: 'bg-[#8fc7ff]',
  },
  cell: {
    name: 'CELL-01',
    role: 'AI 科研伙伴',
    nameClass: 'text-cyanx',
    dotClass: 'bg-cyanx',
  },
  researcher: {
    name: '研究员',
    role: '专业科研人员',
    nameClass: 'text-[#d3c6ff]',
    dotClass: 'bg-violetx',
  },
};

export type TailPos =
  | 'left'
  | 'right'
  | 'bottom-sm-left'
  | 'bottom-center'
  | 'bottom-sm-right'
  | 'bottom-sm-mid'
  | 'bottom-sm-cell';

export const TAIL_CLASS: Record<TailPos, string> = {
  left: 'left-[-8px] bottom-[34px] border-b border-l',
  right: 'right-[-8px] bottom-[34px] border-t border-r',
  'bottom-sm-left': 'left-[56px] bottom-[-8px] border-b border-r',
  'bottom-center': 'left-1/2 -ml-2 bottom-[-8px] border-b border-r',
  'bottom-sm-right': 'right-[52px] bottom-[-8px] border-b border-r',
  'bottom-sm-mid': 'right-[70px] bottom-[-8px] border-b border-r',
  'bottom-sm-cell': 'right-[88px] bottom-[-8px] border-b border-r',
};

export interface SpeechBubbleProps {
  speaker: BubbleSpeaker;
  /** 完整文本（供读屏器读取） */
  text: string;
  /** 打字机当前已显示的文本 */
  displayed: string;
  typing: boolean;
  alert?: boolean;
  /** 定位与最大宽度类名（由场景决定气泡相对角色的位置） */
  positionClass: string;
  tailMobile: TailPos;
  tailDesktop: TailPos;
  bodyClickable?: boolean;
  bodyTitle?: string;
  onBodyClick?: () => void;
  /** 气泡底部操作区（知识卡入口、继续按钮等） */
  children?: ReactNode;
}

/**
 * 可复用的场景对话气泡：带指向发言角色的尖角，宽度随文字长度自适应。
 */
export function SpeechBubble({
  speaker,
  text,
  displayed,
  typing,
  alert = false,
  positionClass,
  tailMobile,
  tailDesktop,
  bodyClickable = false,
  bodyTitle,
  onBodyClick,
  children,
}: SpeechBubbleProps): JSX.Element {
  const meta = BUBBLE_SPEAKER_META[speaker];
  return (
    <div
      role="group"
      aria-label={`${meta.name} 的对话`}
      data-speaker={speaker}
      data-bubble="true"
      data-alert={alert || undefined}
      className={`speech-bubble ${positionClass}`}
    >
      <span aria-hidden="true" className={`bubble-tail lg:hidden ${TAIL_CLASS[tailMobile]}`} />
      <span aria-hidden="true" className={`bubble-tail hidden lg:block ${TAIL_CLASS[tailDesktop]}`} />
      <div className="relative z-10">
        <div className="flex items-center gap-2">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${alert ? 'bg-alertx' : meta.dotClass}`} />
          <span
            className={`font-hud text-[12px] font-semibold leading-none tracking-[0.16em] ${
              alert ? 'text-[#ffb9c0]' : meta.nameClass
            }`}
          >
            {meta.name}
          </span>
          {alert && <span className="text-[10.5px] font-medium leading-none tracking-[0.12em] text-alertx/90">系统警报</span>}
          <span className="ml-auto hidden pl-4 text-[10.5px] leading-none tracking-[0.08em] text-frost/35 sm:inline">
            {meta.role}
          </span>
        </div>

        <div
          onClick={onBodyClick}
          title={bodyTitle}
          className={`mt-1.5 ${bodyClickable ? 'cursor-pointer' : ''}`}
        >
          <p className="sr-only">{text}</p>
          <p
            aria-hidden="true"
            className={`whitespace-pre-wrap text-[15px] leading-[1.8] sm:text-[15.5px] sm:leading-[1.85] ${
              alert ? 'text-[#ffd3d7]' : 'text-frost/90'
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
    </div>
  );
}
