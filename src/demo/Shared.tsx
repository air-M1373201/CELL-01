import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Folder, Inbox, X } from 'lucide-react';

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const current = ref.current!;
    current.showModal();
    return () => current.close();
  }, []);
  return <dialog ref={ref} aria-labelledby={id} className="demo-dialog" onCancel={close}
    onClick={e => { if (e.target === ref.current) close(); }}>
    <div className="dialog-body">
      <div className="flexline"><h2 id={id}>{title}</h2>
        <button type="button" className="icon-btn" onClick={close} aria-label="关闭"><X size={19}/></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function FolderIcon({ i }: { i: number }) {
  return <span className={'folder-ico color-' + (i % 5)}>
    <Folder size={20} fill="currentColor" fillOpacity=".2" aria-hidden />
  </span>;
}

export function Empty() {
  return <div className="demo-empty"><Inbox size={28}/>当前筛选范围暂无数据</div>;
}
