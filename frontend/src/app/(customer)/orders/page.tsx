"use client";

import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import useSWR from "swr";
import { ShoppingBag01Icon } from "@hugeicons/core-free-icons";
import { EmptyState, StatusChip } from "@/components/ui";
import { useCustomer } from "@/features/customer/CustomerProvider";
import { LoginPrompt, PageContainer } from "@/features/customer/pieces";
import { dateTimeOf, money, nm } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { PublicOrder } from "@/lib/types";

export default function MyOrdersPage() {
  const { me } = useCustomer();
  const { t, lang } = useT();
  const { data } = useSWR<PublicOrder[]>(me ? "/public/orders" : null, { refreshInterval: 15000 });

  return (
    <PageContainer>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>{t("my_orders")}</Typography>
      {me === null && (
        <Card sx={{ p: 2.5, maxWidth: 480 }}>
          <LoginPrompt />
        </Card>
      )}
      {me && data?.length === 0 && <EmptyState icon={ShoppingBag01Icon} title={t("no_orders")} />}
      <Stack spacing={1.5}>
        {data?.map((o) => (
          <Card key={o.public_id}>
            <CardActionArea component={Link} href={`/orders/${o.public_id}`} sx={{ p: 2 }}>
              <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <Typography sx={{ fontWeight: 800 }}>{t("order_no", { n: o.order_no })}</Typography>
                  <Typography variant="body2" color="text.secondary">{dateTimeOf(o.created_at)} · {t(o.type === "delivery" ? "delivery" : "pickup")}</Typography>
                  <Typography variant="body2" color="text.secondary" noWrap sx={{ maxWidth: { xs: 200, sm: 420 } }}>
                    {o.items.map((i) => `${i.qty}× ${nm(i, lang)}`).join(", ")}
                  </Typography>
                </div>
                <Stack spacing={0.5} sx={{ alignItems: "flex-end" }}>
                  <StatusChip status={o.status} />
                  <Typography sx={{ fontWeight: 800 }}>{money(o.total)}</Typography>
                </Stack>
              </Stack>
            </CardActionArea>
          </Card>
        ))}
      </Stack>
    </PageContainer>
  );
}
