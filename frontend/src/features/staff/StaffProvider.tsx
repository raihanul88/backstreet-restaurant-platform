"use client";

import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect } from "react";
import useSWR from "swr";
import { ApiError } from "@/lib/api";
import type { Branch, Role, Staff } from "@/lib/types";

type Session = { staff: Staff; branch: Branch };
type Ctx = Session & { reload: () => void; can: (...roles: Role[]) => boolean };

const StaffContext = createContext<Ctx | null>(null);

export function StaffProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { data, error, mutate } = useSWR<Session>("/auth/me", { refreshInterval: 5 * 60_000 });

  useEffect(() => {
    if (error instanceof ApiError && error.status === 401) router.replace("/staff/login");
  }, [error, router]);

  if (!data) {
    return <Box sx={{ minHeight: "100dvh", display: "grid", placeItems: "center" }}><CircularProgress /></Box>;
  }
  const can = (...roles: Role[]) => data.staff.role === "manager" || roles.includes(data.staff.role);
  return <StaffContext.Provider value={{ ...data, reload: () => mutate(), can }}>{children}</StaffContext.Provider>;
}

export function useStaff() {
  const ctx = useContext(StaffContext);
  if (!ctx) throw new Error("useStaff must be used inside <StaffProvider>");
  return ctx;
}
