import type { Metadata } from "next";
import { StaffProvider } from "@/features/staff/StaffProvider";
import StaffShell from "@/features/staff/StaffShell";

export const metadata: Metadata = { title: "Staff", robots: { index: false } };

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <StaffProvider>
      <StaffShell>{children}</StaffShell>
    </StaffProvider>
  );
}
