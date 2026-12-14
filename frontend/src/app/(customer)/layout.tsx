import { CustomerProvider } from "@/features/customer/CustomerProvider";
import CustomerShell from "@/features/customer/CustomerShell";

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <CustomerProvider>
      <CustomerShell>{children}</CustomerShell>
    </CustomerProvider>
  );
}
