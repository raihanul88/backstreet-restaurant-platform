"""
Import menu.json into Backstreet Rest through the API (so all business rules apply).

  python import_menu.py            # create/update categories and dishes from menu.json
  python import_menu.py --prune    # ...and remove dishes/categories that are not in menu.json
                                   #    (dishes with order history are archived, not deleted)
  python import_menu.py --photos   # re-upload every photo listed in menu.json, replacing current ones

Photos: an item's "photo" (path relative to this folder) is uploaded when the dish has no photo yet,
so photos set later in Staff -> Menu are not overwritten unless you pass --photos.

Safe to run again: categories and dishes are matched by their English name, and prices, names,
descriptions and the order of dishes follow the file. Stock and availability set in the staff app are kept.

Environment: API_URL (default http://localhost:8080), STAFF_EMAIL, STAFF_PASSWORD (a manager account).
"""
import http.cookiejar
import json
import os
import pathlib
import sys
import urllib.error
import urllib.request
import uuid

API = os.environ.get("API_URL", "http://localhost:8080").rstrip("/") + "/api/v1"
EMAIL = os.environ.get("STAFF_EMAIL", "manager@backstreet.local")
PASSWORD = os.environ.get("STAFF_PASSWORD", "ChangeMe123!")
PRUNE = "--prune" in sys.argv
FORCE_PHOTOS = "--photos" in sys.argv
HERE = pathlib.Path(__file__).parent

opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def call(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method, headers={"Content-Type": "application/json"})
    try:
        with opener.open(req) as res:
            raw = res.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{method} {path} failed: {e.code} {e.read().decode(errors='replace')}")


def upload_photo(item_id, path):
    """POST the image as multipart/form-data (field "file")."""
    boundary = uuid.uuid4().hex
    crlf = "\r\n"
    head = (f"--{boundary}{crlf}"
            f'Content-Disposition: form-data; name="file"; filename="{path.name}"{crlf}'
            f"Content-Type: image/jpeg{crlf}{crlf}")
    data = head.encode() + path.read_bytes() + f"{crlf}--{boundary}--{crlf}".encode()
    req = urllib.request.Request(f"{API}/menu-items/{item_id}/image", data=data, method="POST",
                                 headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
    try:
        with opener.open(req) as res:
            res.read()
    except urllib.error.HTTPError as e:
        raise SystemExit(f"photo upload for {path.name} failed: {e.code} {e.read().decode(errors='replace')}")


def names(triple, prefix="name"):
    return {f"{prefix}_en": triple[0], f"{prefix}_bn": triple[1], f"{prefix}_zh": triple[2]}


def main():
    menu = json.loads((HERE / "menu.json").read_text(encoding="utf8"))
    call("POST", "/auth/login", {"email": EMAIL, "password": PASSWORD})

    cats = {c["name_en"]: c for c in call("GET", "/categories")}
    dishes = call("GET", "/menu-items")
    by_key = {(d["category_id"], d["name_en"]): d for d in dishes}
    keep_items, keep_cats = set(), set()
    created = updated = photos = 0

    for order, cat in enumerate(menu["categories"]):
        cbody = {**names(cat["name"]), "sort_order": order}
        existing = cats.get(cat["name"][0])
        if existing:
            call("PATCH", f"/categories/{existing['id']}", cbody)
            cid = existing["id"]
        else:
            cid = call("POST", "/categories", cbody)["id"]
        keep_cats.add(cid)

        for pos, item in enumerate(cat["items"]):
            desc = item.get("desc") or cat.get("itemDesc")
            body = {**names(item["name"]), "category_id": cid, "price": item["price"], "sort_order": pos}
            body.update(names(desc, "description") if desc else {"description_en": None, "description_bn": None, "description_zh": None})
            found = by_key.get((cid, item["name"][0]))
            if found:
                call("PATCH", f"/menu-items/{found['id']}", body)
                dish_id, has_photo = found["id"], bool(found.get("image_url"))
                updated += 1
            else:
                dish_id, has_photo = call("POST", "/menu-items", body)["id"], False
                created += 1
            keep_items.add(dish_id)
            if item.get("photo") and (FORCE_PHOTOS or not has_photo):
                upload_photo(dish_id, HERE / item["photo"])
                photos += 1

    removed = 0
    if PRUNE:
        for d in dishes:
            if d["id"] not in keep_items:
                call("DELETE", f"/menu-items/{d['id']}")  # archived automatically if it has orders
                removed += 1
        for cid, c in [(c["id"], c) for c in cats.values()]:
            if cid not in keep_cats:
                call("DELETE", f"/categories/{cid}")
                removed += 1

    total = sum(len(c["items"]) for c in menu["categories"])
    print(f"{len(menu['categories'])} categories, {total} dishes: {created} created, {updated} updated, {photos} photos uploaded"
          + (f", {removed} old entries removed" if PRUNE else ""))


if __name__ == "__main__":
    main()
