# -*- coding: utf-8 -*-
"""
ALTYAPI ÇEK — Paket 48 (14 Aralık 2026)
Kerem: "çalhanoglu'nun schalke'si sayılsın. ünlü oyuncu ve takımlar sayılsın."

Veri setimizde (players.json + Wikidata özgeçmişi) altyapı kulüpleri YOK.
Bu script ünlü oyuncuların (playerFame ≥ 93) İngilizce Wikipedia sayfasındaki
bilgi kutusundan "Youth career" satırlarını (youthclubs1, youthyears1 ...)
HAM olarak okur ve veri/altyapi_ham.json dosyasına yazar. Hiçbir uygulama
dosyasını DEĞİŞTİRMEZ — işleme işini scripts/altyapi_ekle.py yapar.

KULLANIM (PowerShell, proje klasöründe; internet gerekir, ~3-5 dakika):
    pip install requests
    python scripts/altyapi_cek.py

Yarıda kesilirse aynı komutu tekrar çalıştır: okuduğu oyuncuları atlar.
"""
import argparse, io, json, os, re, sys, time

try:
    import requests
except ImportError:
    print("requests kurulu degil:  pip install requests")
    sys.exit(1)

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLAYERS_YOLU = os.path.join(KOK, "lib", "players.json")
FAME_YOLU = os.path.join(KOK, "lib", "playerFame.json")
OZGECMIS_YOLU = os.path.join(KOK, "veri", "ozgecmis_ham.json")
CIKTI = os.path.join(KOK, "veri", "altyapi_ham.json")
API = "https://en.wikipedia.org/w/api.php"
UA = "OrtakFutbolcuBot/1.0 (kisisel mobil futbol bilgi oyunu; altyapi) python-requests"


def json_oku(yol, varsayilan):
    if not os.path.exists(yol):
        return varsayilan
    with io.open(yol, encoding="utf-8") as f:
        return json.load(f)


def json_yaz(yol, veri):
    os.makedirs(os.path.dirname(yol), exist_ok=True)
    gecici = yol + ".tmp"
    with io.open(gecici, "w", encoding="utf-8") as f:
        json.dump(veri, f, ensure_ascii=False)
    os.replace(gecici, yol)


def istek(oturum, params, bekleme):
    for i in range(5):
        try:
            r = oturum.get(API, params=params, timeout=40)
            if r.status_code in (429, 503):
                ra = r.headers.get("Retry-After")
                time.sleep(float(ra) if (ra or "").isdigit() else 5 * (i + 1))
                continue
            if r.status_code != 200:
                time.sleep(3 * (i + 1))
                continue
            time.sleep(bekleme)
            return r.json()
        except Exception:
            time.sleep(3 * (i + 1))
    return None


def alan_degerleri(wt, alan):
    """`| youthclubs1 = [[A|B]]` gibi alanları sıra no → ham metin olarak döndürür.
    Değerin içindeki [[..|..]] ve {{..|..}} boru işaretlerini atlar."""
    import re
    sonuc = {}
    for m in re.finditer(r"\|\s*%s(\d+)\s*=" % alan, wt, re.IGNORECASE):
        i, dk, ds, parca = m.end(), 0, 0, []
        while i < len(wt):
            if wt.startswith("[[", i): dk += 1; parca.append("[["); i += 2; continue
            if wt.startswith("]]", i): dk -= 1; parca.append("]]"); i += 2; continue
            if wt.startswith("{{", i): ds += 1; parca.append("{{"); i += 2; continue
            if wt.startswith("}}", i):
                if ds == 0: break
                ds -= 1; parca.append("}}"); i += 2; continue
            c = wt[i]
            if c in "|\n" and dk <= 0 and ds <= 0: break
            parca.append(c); i += 1
        sonuc[m.group(1)] = "".join(parca).strip()
    return sonuc


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--esik", type=float, default=93, help="playerFame eşiği (varsayılan 93)")
    ap.add_argument("--bekleme", type=float, default=1.0, help="istekler arası saniye")
    ap.add_argument("--yeniden", action="store_true", help="daha önce okunanları da baştan çek")
    a = ap.parse_args()

    oyuncular = json_oku(PLAYERS_YOLU, [])
    fame = json_oku(FAME_YOLU, {})
    ozg = json_oku(OZGECMIS_YOLU, {}).get("oyuncu", {})
    if not ozg:
        print("UYARI: veri/ozgecmis_ham.json bulunamadı — Wikipedia başlığı olarak oyuncu adı denenecek.")

    hedef = [p["name"] for p in oyuncular if (fame.get(p["name"]) or [0])[0] >= a.esik]
    hedef = list(dict.fromkeys(hedef))
    cikti = json_oku(CIKTI, {"surum": 3, "oyuncu": {}})
    if cikti.get("surum") != 3 or a.yeniden:
        # 15 Aralık: alan adı Wikipedia'da "youth_clubs1" (alt çizgili); script
        # "youthclubs1" arıyordu, 3.213 sayfanın hiçbirinde bulamadı. Düzeltildi,
        # eski (boş) dosya yok sayılıp baştan çekiliyor.
        cikti = {"surum": 3, "oyuncu": {}}
    kalan = [ad for ad in hedef if ad not in cikti["oyuncu"]]
    print("Ünlü oyuncu: %d  (okunacak: %d)" % (len(hedef), len(kalan)))

    oturum = requests.Session()
    oturum.headers.update({"User-Agent": UA, "Accept-Encoding": "gzip"})

    hatali = 0
    for n in range(0, len(kalan), 20):
        grup = kalan[n:n + 20]
        basliklar = {}
        for ad in grup:
            b = (ozg.get(ad) or {}).get("wp") or ad
            basliklar.setdefault(b, []).append(ad)
        d = istek(oturum, {"action": "query", "prop": "revisions", "rvprop": "content",
                           "rvslots": "main", "rvsection": 0, "titles": "|".join(basliklar),
                           "redirects": 1, "format": "json", "formatversion": 2}, a.bekleme)
        if not d or "error" in d:
            hatali += len(grup)
            print("  istek başarısız (%d-%d), sonra tekrar dene" % (n, n + len(grup)))
            continue
        q = d.get("query", {}) or {}
        norm = {x["from"]: x["to"] for x in q.get("normalized", []) or []}
        yon = {x["from"]: x["to"] for x in q.get("redirects", []) or []}
        sayfa = {}
        for p in q.get("pages", []) or []:
            try:
                sayfa[p["title"]] = p["revisions"][0]["slots"]["main"]["content"]
            except (KeyError, IndexError, TypeError):
                pass
        bulunan = {b: sayfa.get(yon.get(norm.get(b, b), norm.get(b, b))) for b in basliklar}
        if n == 0:
            # TEŞHİS: ilk grubun ham cevabı ve sayfa başları dosyaya yazılır
            json_yaz(os.path.join(KOK, "veri", "altyapi_teshis.json"),
                     {"cevap_ozet": {k: v for k, v in d.items() if k != "query"},
                      "sayfa_sayisi": len(sayfa),
                      "ornek": {b: (wt or "")[:4000] for b, wt in list(bulunan.items())[:3]}})
        if not any(wt and re.search(r"youth_?clubs\d", wt) for wt in bulunan.values()):
            # Toplu okuma işe yaramadıysa (20 ünlü oyuncunun hiçbirinde altyapı
            # satırı yok = şüpheli) sayfalar TEK TEK, kadro_guncelle.py'nin
            # sorunsuz çalışan yöntemiyle okunur.
            for b in basliklar:
                t = istek(oturum, {"action": "parse", "page": b, "prop": "wikitext", "section": 0,
                                   "redirects": 1, "format": "json", "formatversion": 2}, a.bekleme / 2)
                wt2 = ((t or {}).get("parse") or {}).get("wikitext")
                if isinstance(wt2, dict):
                    wt2 = wt2.get("*")
                if wt2:
                    bulunan[b] = wt2
            if n == 0:
                print("  NOT: toplu okuma altyapı satırı vermedi, sayfalar tek tek okunuyor (daha yavaş).")
        for b, adlar in basliklar.items():
            wt = bulunan.get(b)
            for ad in adlar:
                if wt is None:
                    cikti["oyuncu"][ad] = {"wp": b, "yok": True}
                    continue
                cikti["oyuncu"][ad] = {"wp": b,
                                       "kulup": alan_degerleri(wt, "youth_?clubs"),
                                       "yil": alan_degerleri(wt, "youth_?years")}
        if (n // 20) % 10 == 0:
            json_yaz(CIKTI, cikti)
            print("  %d/%d" % (min(n + 20, len(kalan)), len(kalan)))

    cikti["tarih"] = time.strftime("%Y-%m-%d %H:%M")
    json_yaz(CIKTI, cikti)
    dolu = sum(1 for v in cikti["oyuncu"].values() if v.get("kulup"))
    if cikti["oyuncu"] and dolu == 0:
        print("\n!!! HİÇBİR oyuncuda altyapı satırı bulunamadı. veri/altyapi_teshis.json dosyasını Claude'a gönder.")
    print("\nBİTTİ. %d oyuncunun altyapı satırı okundu (%d oyuncuda altyapı bilgisi var)." % (len(cikti["oyuncu"]), dolu))
    if hatali:
        print("%d oyuncu okunamadı — komutu bir kez daha çalıştır." % hatali)
    print("Çıktı: veri/altyapi_ham.json   Sıradaki adım:  python scripts/altyapi_ekle.py")


if __name__ == "__main__":
    main()
