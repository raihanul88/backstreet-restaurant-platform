"use client";

import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Tab from "@mui/material/Tab";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useRef, useState } from "react";
import useSWR from "swr";
import { Add01Icon, Delete02Icon, Image01Icon, PencilEdit02Icon, Search01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { DishImage, Money } from "@/components/ui";
import { api, errorCode } from "@/lib/api";
import { money, nm } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { Category, MenuItem as Dish, PromoCode } from "@/lib/types";

export default function MenuAdminPage() {
  const { t } = useT();
  const [tab, setTab] = useState(0);
  return (
    <Box sx={{ p: { xs: 1.5, md: 2.5 }, maxWidth: 1400, mx: "auto", width: "100%" }}>
      <Typography variant="h5" sx={{ mb: 1 }}>{t("menu")}</Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label={t("dishes")} />
        <Tab label={t("categories")} />
        <Tab label={t("promo_codes")} />
      </Tabs>
      {tab === 0 && <DishesTab />}
      {tab === 1 && <CategoriesTab />}
      {tab === 2 && <PromosTab />}
    </Box>
  );
}

// ---------------- dishes ----------------

type DishForm = Partial<Omit<Dish, "price" | "old_price" | "stock_qty" | "low_stock_at">> & { price?: string; old_price?: string; stock_qty?: string; low_stock_at?: string };

function DishesTab() {
  const { t, te, lang } = useT();
  const toast = useToast();
  const { data: dishes = [], mutate } = useSWR<Dish[]>("/menu-items");
  const { data: cats = [] } = useSWR<Category[]>("/categories");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<DishForm | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadFor, setUploadFor] = useState<string | null>(null);

  const shown = dishes.filter((d) => !q || [d.name_en, d.name_bn, d.name_zh].some((s) => s.toLowerCase().includes(q.toLowerCase())));
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try { await fn(); mutate(); if (ok) toast(ok); } catch (e) { toast(te(errorCode(e)), "error"); }
  };

  const save = () => run(async () => {
    const f = edit!;
    const body = {
      name_en: f.name_en, name_bn: f.name_bn || f.name_en, name_zh: f.name_zh || f.name_en, category_id: f.category_id || null,
      description_en: f.description_en || null, description_bn: f.description_bn || null, description_zh: f.description_zh || null,
      price: Number(f.price), old_price: f.old_price ? Number(f.old_price) : null, featured: !!f.featured,
      is_available: f.is_available ?? true, stock_qty: f.stock_qty === "" || f.stock_qty == null ? null : Number(f.stock_qty),
      low_stock_at: Number(f.low_stock_at ?? 5),
    };
    if (f.id) await api.patch(`/menu-items/${f.id}`, body); else await api.post("/menu-items", body);
    setEdit(null);
  }, t("saved"));

  const upload = async (file: File) => {
    if (!uploadFor) return;
    const fd = new FormData();
    fd.append("file", await shrink(file));
    run(() => api.post(`/menu-items/${uploadFor}/image`, fd), t("saved"));
  };

  return (
    <>
      <Stack direction="row" spacing={1.5} sx={{ mb: 2 }}>
        <TextField placeholder={t("search")} value={q} onChange={(e) => setQ(e.target.value)} sx={{ maxWidth: 300 }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Icon icon={Search01Icon} size={18} /></InputAdornment> } }} />
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" startIcon={<Icon icon={Add01Icon} size={18} />} onClick={() => setEdit({ is_available: true, low_stock_at: "5" })}>{t("new_dish")}</Button>
      </Stack>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      <TableContainer component={Card}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{t("photo")}</TableCell>
              <TableCell>{t("name_en")}</TableCell>
              <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>{t("category")}</TableCell>
              <TableCell align="right">{t("price")}</TableCell>
              <TableCell align="center">{t("stock")}</TableCell>
              <TableCell align="center">{t("available")}</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.map((d) => (
              <TableRow key={d.id} hover>
                <TableCell sx={{ width: 72 }}>
                  <Box sx={{ width: 56, cursor: "pointer" }} onClick={() => { setUploadFor(d.id); fileRef.current?.click(); }} title={t("upload_photo")}>
                    <DishImage src={d.image_url} alt="" height={44} rounded={10} />
                  </Box>
                </TableCell>
                <TableCell>
                  <Typography sx={{ fontWeight: 700 }}>{nm(d, lang)}</Typography>
                  {d.featured && <Chip size="small" color="secondary" label="★" sx={{ height: 18 }} />}
                </TableCell>
                <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>{nm(cats.find((c) => c.id === d.category_id), lang) || "—"}</TableCell>
                <TableCell align="right">
                  <Money value={d.price} />
                  {d.old_price ? <Typography variant="caption" sx={{ display: "block", textDecoration: "line-through", opacity: 0.6 }}>{money(d.old_price)}</Typography> : null}
                </TableCell>
                <TableCell align="center" sx={{ width: 110 }}>
                  <TextField type="number" placeholder="∞" defaultValue={d.stock_qty ?? ""} size="small" sx={{ width: 84 }}
                    color={d.stock_qty != null && d.stock_qty <= d.low_stock_at ? "warning" : undefined} focused={d.stock_qty != null && d.stock_qty <= d.low_stock_at ? true : undefined}
                    onBlur={(e) => { const v = e.target.value === "" ? null : Number(e.target.value); if (v !== d.stock_qty) run(() => api.patch(`/menu-items/${d.id}`, { stock_qty: v })); }} />
                </TableCell>
                <TableCell align="center">
                  <Switch checked={d.is_available} onChange={(e) => run(() => api.patch(`/menu-items/${d.id}`, { is_available: e.target.checked }))} />
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                  <IconButton aria-label={t("edit")} onClick={() => setEdit({ ...d, price: String(d.price), old_price: d.old_price ? String(d.old_price) : "", stock_qty: d.stock_qty == null ? "" : String(d.stock_qty), low_stock_at: String(d.low_stock_at) })}>
                    <Icon icon={PencilEdit02Icon} size={18} />
                  </IconButton>
                  <IconButton aria-label={t("delete")} color="error" onClick={() => confirm(`${t("delete")} ${nm(d, lang)}?`) && run(() => api.del(`/menu-items/${d.id}`))}>
                    <Icon icon={Delete02Icon} size={18} />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={!!edit} onClose={() => setEdit(null)} fullWidth maxWidth="md">
        {edit && (
          <>
            <DialogTitle>{edit.id ? t("edit") : t("new_dish")}</DialogTitle>
            <DialogContent>
              <Grid container spacing={2} sx={{ mt: 0.5 }}>
                <Grid size={{ xs: 12, md: 4 }}><TextField label={t("name_en")} value={edit.name_en ?? ""} onChange={(e) => setEdit({ ...edit, name_en: e.target.value })} required /></Grid>
                <Grid size={{ xs: 12, md: 4 }}><TextField label={t("name_bn")} value={edit.name_bn ?? ""} onChange={(e) => setEdit({ ...edit, name_bn: e.target.value })} /></Grid>
                <Grid size={{ xs: 12, md: 4 }}><TextField label={t("name_zh")} value={edit.name_zh ?? ""} onChange={(e) => setEdit({ ...edit, name_zh: e.target.value })} /></Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField select label={t("category")} value={edit.category_id ?? ""} onChange={(e) => setEdit({ ...edit, category_id: e.target.value })}>
                    <MenuItem value="">—</MenuItem>
                    {cats.map((c) => <MenuItem key={c.id} value={c.id}>{nm(c, lang)}</MenuItem>)}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 6, md: 4 }}><TextField label={t("price")} type="number" value={edit.price ?? ""} onChange={(e) => setEdit({ ...edit, price: e.target.value })} required /></Grid>
                <Grid size={{ xs: 6, md: 4 }}><TextField label={t("old_price")} type="number" value={edit.old_price ?? ""} onChange={(e) => setEdit({ ...edit, old_price: e.target.value })} /></Grid>
                <Grid size={{ xs: 12, md: 4 }}><TextField label={`${t("description")} (EN)`} multiline minRows={2} value={edit.description_en ?? ""} onChange={(e) => setEdit({ ...edit, description_en: e.target.value })} /></Grid>
                <Grid size={{ xs: 12, md: 4 }}><TextField label={`${t("description")} (BN)`} multiline minRows={2} value={edit.description_bn ?? ""} onChange={(e) => setEdit({ ...edit, description_bn: e.target.value })} /></Grid>
                <Grid size={{ xs: 12, md: 4 }}><TextField label={`${t("description")} (ZH)`} multiline minRows={2} value={edit.description_zh ?? ""} onChange={(e) => setEdit({ ...edit, description_zh: e.target.value })} /></Grid>
                <Grid size={{ xs: 6, md: 4 }}><TextField label={t("stock")} type="number" value={edit.stock_qty ?? ""} onChange={(e) => setEdit({ ...edit, stock_qty: e.target.value })} helperText={t("stock_hint")} /></Grid>
                <Grid size={{ xs: 6, md: 4 }}><TextField label={t("low_stock")} type="number" value={edit.low_stock_at ?? "5"} onChange={(e) => setEdit({ ...edit, low_stock_at: e.target.value })} /></Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <FormControlLabel control={<Switch checked={edit.is_available ?? true} onChange={(e) => setEdit({ ...edit, is_available: e.target.checked })} />} label={t("available")} />
                  <FormControlLabel control={<Switch checked={!!edit.featured} onChange={(e) => setEdit({ ...edit, featured: e.target.checked })} />} label={t("featured")} />
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              {edit.id && <Button startIcon={<Icon icon={Image01Icon} size={18} />} onClick={() => { setUploadFor(edit.id!); fileRef.current?.click(); }}>{t("upload_photo")}</Button>}
              <Box sx={{ flex: 1 }} />
              <Button onClick={() => setEdit(null)} color="inherit">{t("cancel")}</Button>
              <Button variant="contained" onClick={save} disabled={!edit.name_en || !edit.price}>{t("save")}</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}

/** Resize photos client-side to max 1200px JPEG before upload. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.85));
  } catch {
    return file;
  }
}

// ---------------- categories ----------------

function CategoriesTab() {
  const { t, te } = useT();
  const toast = useToast();
  const { data: cats = [], mutate } = useSWR<Category[]>("/categories");
  const [edit, setEdit] = useState<Partial<Category> | null>(null);
  const run = async (fn: () => Promise<unknown>) => { try { await fn(); mutate(); setEdit(null); } catch (e) { toast(te(errorCode(e)), "error"); } };
  const save = () => run(() => {
    const body = { name_en: edit!.name_en, name_bn: edit!.name_bn || edit!.name_en, name_zh: edit!.name_zh || edit!.name_en, sort_order: Number(edit!.sort_order ?? cats.length) };
    return edit!.id ? api.patch(`/categories/${edit!.id}`, body) : api.post("/categories", body);
  });

  return (
    <>
      <Stack direction="row" sx={{ mb: 2, justifyContent: "flex-end" }}>
        <Button variant="contained" startIcon={<Icon icon={Add01Icon} size={18} />} onClick={() => setEdit({ sort_order: cats.length })}>{t("new_category")}</Button>
      </Stack>
      <Grid container spacing={1.5}>
        {cats.map((c) => (
          <Grid key={c.id} size={{ xs: 12, sm: 6, md: 4 }}>
            <Card sx={{ p: 2, display: "flex", alignItems: "center", gap: 1 }}>
              <Chip label={c.sort_order} size="small" />
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontWeight: 800 }}>{c.name_en}</Typography>
                <Typography variant="body2" color="text.secondary">{c.name_bn} · {c.name_zh}</Typography>
              </Box>
              <IconButton onClick={() => setEdit(c)}><Icon icon={PencilEdit02Icon} size={18} /></IconButton>
              <IconButton color="error" onClick={() => confirm(`${t("delete")} ${c.name_en}?`) && run(() => api.del(`/categories/${c.id}`))}><Icon icon={Delete02Icon} size={18} /></IconButton>
            </Card>
          </Grid>
        ))}
      </Grid>
      <Dialog open={!!edit} onClose={() => setEdit(null)} fullWidth maxWidth="xs">
        {edit && (
          <>
            <DialogTitle>{edit.id ? t("edit") : t("new_category")}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ mt: 1 }}>
                <TextField label={t("name_en")} value={edit.name_en ?? ""} onChange={(e) => setEdit({ ...edit, name_en: e.target.value })} />
                <TextField label={t("name_bn")} value={edit.name_bn ?? ""} onChange={(e) => setEdit({ ...edit, name_bn: e.target.value })} />
                <TextField label={t("name_zh")} value={edit.name_zh ?? ""} onChange={(e) => setEdit({ ...edit, name_zh: e.target.value })} />
                <TextField label="Sort" type="number" value={edit.sort_order ?? 0} onChange={(e) => setEdit({ ...edit, sort_order: Number(e.target.value) })} />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setEdit(null)} color="inherit">{t("cancel")}</Button>
              <Button variant="contained" onClick={save} disabled={!edit.name_en}>{t("save")}</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}

// ---------------- promo codes ----------------

type PromoForm = Partial<Omit<PromoCode, "value" | "min_order" | "max_discount" | "max_uses">> & { value?: string; min_order?: string; max_discount?: string; max_uses?: string };

function PromosTab() {
  const { t, te, lang } = useT();
  const toast = useToast();
  const { data: promos = [], mutate } = useSWR<PromoCode[]>("/promo-codes");
  const { data: dishes = [] } = useSWR<Dish[]>("/menu-items");
  const [edit, setEdit] = useState<PromoForm | null>(null);
  const run = async (fn: () => Promise<unknown>, close = true) => { try { await fn(); mutate(); if (close) setEdit(null); } catch (e) { toast(te(errorCode(e)), "error"); } };
  const toLocal = (s: string | null | undefined) => (s ? s.slice(0, 16) : "");
  const toISO = (s: string | null | undefined) => (s ? new Date(s).toISOString() : null);

  const save = () => run(() => {
    const f = edit!;
    const body = {
      code: f.code, kind: f.kind ?? "percent", value: Number(f.value), min_order: Number(f.min_order || 0),
      max_discount: f.max_discount ? Number(f.max_discount) : null, max_uses: f.max_uses ? Number(f.max_uses) : null,
      starts_at: toISO(f.starts_at), ends_at: toISO(f.ends_at), active: f.active ?? true, show_on_web: !!f.show_on_web,
      item_ids: f.item_ids ?? [], note: f.note || null,
    };
    return f.id ? api.patch(`/promo-codes/${f.id}`, body) : api.post("/promo-codes", body);
  });

  return (
    <>
      <Stack direction="row" sx={{ mb: 2, justifyContent: "flex-end" }}>
        <Button variant="contained" startIcon={<Icon icon={Add01Icon} size={18} />} onClick={() => setEdit({ kind: "percent", active: true, item_ids: [] })}>{t("new_promo")}</Button>
      </Stack>
      <Grid container spacing={1.5}>
        {promos.map((p) => (
          <Grid key={p.id} size={{ xs: 12, sm: 6, lg: 4 }}>
            <Card sx={{ p: 2, opacity: p.active ? 1 : 0.6 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Typography variant="h6" sx={{ letterSpacing: 1, flex: 1 }}>{p.code}</Typography>
                <Switch checked={p.active} onChange={(e) => run(() => api.patch(`/promo-codes/${p.id}`, { active: e.target.checked }), false)} />
              </Stack>
              <Typography sx={{ fontWeight: 800, color: "primary.main" }}>{p.kind === "percent" ? `${p.value}%` : money(p.value)} {t("off")}</Typography>
              <Typography variant="body2" color="text.secondary">
                {p.min_order ? t("min_order", { v: money(p.min_order) }) + " · " : ""}{t("uses", { n: p.uses })}{p.max_uses ? ` / ${p.max_uses}` : ""}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                {p.show_on_web && <Chip size="small" color="secondary" label={t("website")} />}
                {p.item_ids.length > 0 && <Chip size="small" label={`${p.item_ids.length} ${t("dishes").toLowerCase()}`} />}
                <Box sx={{ flex: 1 }} />
                <IconButton size="small" onClick={() => setEdit({ ...p, value: String(p.value), min_order: String(p.min_order), max_discount: p.max_discount ? String(p.max_discount) : "", max_uses: p.max_uses ? String(p.max_uses) : "" })}>
                  <Icon icon={PencilEdit02Icon} size={18} />
                </IconButton>
                <IconButton size="small" color="error" onClick={() => confirm(`${t("delete")} ${p.code}?`) && run(() => api.del(`/promo-codes/${p.id}`), false)}><Icon icon={Delete02Icon} size={18} /></IconButton>
              </Stack>
            </Card>
          </Grid>
        ))}
      </Grid>
      <Dialog open={!!edit} onClose={() => setEdit(null)} fullWidth maxWidth="sm">
        {edit && (
          <>
            <DialogTitle>{edit.id ? t("edit") : t("new_promo")}</DialogTitle>
            <DialogContent>
              <Grid container spacing={2} sx={{ mt: 0.5 }}>
                <Grid size={{ xs: 12, sm: 6 }}><TextField label={t("promo")} value={edit.code ?? ""} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} /></Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={edit.kind} onChange={(_, v) => v && setEdit({ ...edit, kind: v })} sx={{ height: 40 }}>
                    <ToggleButton value="percent">{t("kind_percent")}</ToggleButton>
                    <ToggleButton value="flat">{t("kind_flat")}</ToggleButton>
                  </ToggleButtonGroup>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}><TextField label={t("value")} type="number" value={edit.value ?? ""} onChange={(e) => setEdit({ ...edit, value: e.target.value })} /></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><TextField label={t("min_order", { v: "" })} type="number" value={edit.min_order ?? ""} onChange={(e) => setEdit({ ...edit, min_order: e.target.value })} /></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><TextField label={t("max_discount")} type="number" value={edit.max_discount ?? ""} onChange={(e) => setEdit({ ...edit, max_discount: e.target.value })} /></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><TextField label={t("max_uses")} type="number" value={edit.max_uses ?? ""} onChange={(e) => setEdit({ ...edit, max_uses: e.target.value })} /></Grid>
                <Grid size={{ xs: 12, sm: 6 }}><TextField label={t("starts")} type="datetime-local" value={toLocal(edit.starts_at)} onChange={(e) => setEdit({ ...edit, starts_at: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} /></Grid>
                <Grid size={{ xs: 12, sm: 6 }}><TextField label={t("ends_at")} type="datetime-local" value={toLocal(edit.ends_at)} onChange={(e) => setEdit({ ...edit, ends_at: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} /></Grid>
                <Grid size={12}>
                  <Autocomplete multiple options={dishes} getOptionLabel={(d) => nm(d, lang)} value={dishes.filter((d) => edit.item_ids?.includes(d.id))}
                    onChange={(_, v) => setEdit({ ...edit, item_ids: v.map((d) => d.id) })} renderInput={(p) => <TextField {...p} label={t("applies_to")} />} />
                </Grid>
                <Grid size={12}>
                  <FormControlLabel control={<Switch checked={edit.active ?? true} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />} label={t("active")} />
                  <FormControlLabel control={<Switch checked={!!edit.show_on_web} onChange={(e) => setEdit({ ...edit, show_on_web: e.target.checked })} />} label={t("show_on_web")} />
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setEdit(null)} color="inherit">{t("cancel")}</Button>
              <Button variant="contained" onClick={save} disabled={!edit.code || !edit.value}>{t("save")}</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}
