"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useStaff } from "@/features/staff/StaffProvider";

/** /staff → each role's home screen. */
export default function StaffHome() {
  const { staff } = useStaff();
  const router = useRouter();
  useEffect(() => {
    router.replace(staff.role === "kitchen" ? "/staff/kitchen" : "/staff/pos");
  }, [staff.role, router]);
  return null;
}
