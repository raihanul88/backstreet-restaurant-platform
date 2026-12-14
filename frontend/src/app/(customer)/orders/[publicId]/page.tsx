"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useParams } from "next/navigation";
import OrderTracker from "@/features/customer/OrderTracker";
import { PageContainer } from "@/features/customer/pieces";
import { useT } from "@/lib/i18n/LanguageProvider";

export default function TrackOrderPage() {
  const { publicId } = useParams<{ publicId: string }>();
  const { t } = useT();
  return (
    <PageContainer>
      <Box sx={{ maxWidth: 640, mx: "auto" }}>
        <Typography variant="h4" component="h1" sx={{ mb: 2 }}>{t("track_order")}</Typography>
        <OrderTracker publicId={publicId} />
        <Button component={Link} href="/menu" sx={{ mt: 2 }}>{t("browse_menu")}</Button>
      </Box>
    </PageContainer>
  );
}
