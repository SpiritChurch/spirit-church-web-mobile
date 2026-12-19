"use client";

import { useEffect } from "react";
import { releaseScrollRoom } from "./noteMotion";

const isTextField = (el: Element | null) =>
  !!el &&
  (el instanceof HTMLTextAreaElement ||
    (el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit"].includes(el.type)) ||
    (el as HTMLElement).isContentEditable);

/**
 * Puts `keyboard-open` on <html> while a text field has focus, so fixed bars
 * can slide out of the way (see globals.css). Focus moving from one field to
 * another (the Add note hand-off) keeps it on, so nothing flickers.
 */
export function useKeyboardOpen() {
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      const typing = isTextField(document.activeElement);
      root.classList.toggle("keyboard-open", typing);
      if (!typing) releaseScrollRoom();
    };
    const onIn = (e: FocusEvent) => {
      if (isTextField(e.target as Element)) root.classList.add("keyboard-open");
    };
    // Wait a tick: during a hand-off focus is briefly on <body>.
    const onOut = () => setTimeout(sync, 0);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    sync();
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
      root.classList.remove("keyboard-open");
    };
  }, []);
}
