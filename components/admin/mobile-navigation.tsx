"use client";

import { useRef, type MouseEvent, type ReactNode } from "react";
import { Icon } from "./icons";

export function MobileNavigation({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  function handleNavigation(event: MouseEvent<HTMLDivElement>) {
    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey &&
      event.target instanceof Element && event.target.closest("a")) {
      dialog.current?.close();
    }
  }

  return (
    <div className="lg:hidden">
      <button ref={opener} type="button" aria-label="Open admin navigation" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()} className="grid size-11 place-items-center rounded-lg text-[#634632] hover:bg-[#f5ebdd] focus-visible:outline-2 focus-visible:outline-[#835027]">
        <Icon name="menu" />
      </button>
      <dialog ref={dialog} aria-labelledby="admin-menu-title" onClose={() => opener.current?.focus()} className="fixed inset-0 h-dvh max-h-none w-[min(19rem,calc(100%-2.5rem))] max-w-none overflow-y-auto bg-[#30241d] p-5 text-white backdrop:bg-black/50">
        <h2 id="admin-menu-title" className="sr-only">Admin navigation</h2>
        <button type="button" aria-label="Close admin navigation" onClick={() => dialog.current?.close()} className="absolute top-4 right-3 grid size-11 place-items-center rounded-lg hover:bg-[#45362b] focus-visible:outline-2 focus-visible:outline-[#f6c278]">
          <Icon name="close" />
        </button>
        <div className="pt-1" onClick={handleNavigation}>{children}</div>
      </dialog>
    </div>
  );
}
