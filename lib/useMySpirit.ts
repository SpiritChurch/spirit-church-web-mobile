"use client";

import { useEffect, useState } from "react";
import { getAccount, type AccountState } from "./mySpirit";

export type MySpiritState = AccountState | { status: "loading" };

let pending: Promise<AccountState> | null = null;

/** Asks MySpirit once per page load who is signed in; every component shares the answer. */
export function useMySpirit(): MySpiritState {
  const [state, setState] = useState<MySpiritState>({ status: "loading" });

  useEffect(() => {
    let live = true;
    pending ??= getAccount();
    pending.then((s) => {
      if (live) setState(s);
      if (s.status === "offline") pending = null;
    });
    return () => {
      live = false;
    };
  }, []);

  return state;
}
