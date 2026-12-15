# -*- coding: utf-8 -*-
"""
ALTYAPI EKLE — Paket 47/48 (14 Aralık 2026)
Kerem: "kenan yıldız bayern münih altyapısı olduğu için bayern sayılsın."
       "çalhanoglu'nun schalke'si sayılsın. ünlü oyuncu ve takımlar sayılsın."

Veri setinde yalnız A takım kulüpleri var. Bu script ÜNLÜ oyuncuların ÜNLÜ
kulüplerdeki altyapı dönemlerini kariyerin BAŞINA ekler:
  * ünlü oyuncu = playerFame ≥ 95
  * ünlü kulüp  = ünlü oyuncu sayısına göre ilk 60 kulüp (B/U19/rezerv hariç)
  * kaynak      = veri/altyapi_ham.json (scripts/altyapi_cek.py üretir)
                  + aşağıdaki ELLE listesi
Oyuncu o kulüpte zaten A takımda oynadıysa hiçbir şey değişmez.

playerProfiles "k" satırlarındaki kulüp sıra numaraları kaydırılır; altyapı
dönemi [sıra, başlangıç, bitiş, null, null, "A"] olarak eklenir (mini profilde
"Altyapı" yazar). Tekrar çalıştırmak zararsız. Rapor: veri/altyapi_raporu.csv

KULLANIM (PowerShell, proje klasöründe):
    python scripts/altyapi_ekle.py            # uygula
    python scripts/altyapi_ekle.py --deneme   # hiçbir dosyayı değiştirme, sadece raporla
Sonra:
    python scripts/veri_paketle.py
"""
import argparse, collections, csv, io, json, os, re, unicodedata

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def yol(*p): return os.path.join(KOK, *p)

OYUNCU_ESIK = 95
UNLU_KULUP_SAYISI = 60

ELLE = {
    # "Oyuncu": [(kulüp, başlangıç yılı, bitiş yılı), ...]  — eskiden yeniye
    "Kenan Yıldız": [("Bayern Munich", 2019, 2022)],
}

# Wikipedia'da sık geçen, bizim adlarla birebir tutmayan yazımlar (normalize edilmiş)
EK_ESLEME = {
    "internazionale": "Inter Milan", "fc internazionale milano": "Inter Milan", "inter": "Inter Milan",
    "milan": "AC Milan", "la masia": "Barcelona", "fc bayern munchen": "Bayern Munich",
    "bayern munchen": "Bayern Munich", "bayern": "Bayern Munich", "psg": "Paris Saint-Germain",
    "paris sg": "Paris Saint-Germain", "atletico madrid": "Atlético Madrid", "man utd": "Manchester United",
    "spurs": "Tottenham Hotspur", "tottenham": "Tottenham Hotspur", "olympique de marseille": "Marseille",
    "olympique lyonnais": "Lyon", "as monaco": "Monaco", "sl benfica": "Benfica", "afc ajax": "Ajax",
    "psv eindhoven": "PSV", "borussia dortmund": "Borussia Dortmund", "dortmund": "Borussia Dortmund",
    "bayer leverkusen": "Bayer Leverkusen", "leverkusen": "Bayer Leverkusen", "schalke": "Schalke 04",
    "fenerbahce sk": "Fenerbahçe", "galatasaray sk": "Galatasaray", "besiktas jk": "Beşiktaş",
    "trabzonspor": "Trabzonspor", "istanbul basaksehir": "Başakşehir", "basaksehir": "Başakşehir",
    "sporting": "Sporting CP", "sporting lisbon": "Sporting CP", "fc porto": "Porto",
}

# Kulüp adının sonundaki altyapı/rezerv ekleri — "Real Madrid Castilla" → "Real Madrid"
ALTYAPI_EKI = re.compile(
    r"(\s+(youth( sector| academy| system| team)?|academy|reserves?( and academy)?|primavera|castilla|"
    r"next gen|juniors?|u\s?-?\d{2}|under[- ]\d{2}|ii|b|c|atletic|atlètic|jong|youth setup))+$", re.I)
SIRKET_EKI = re.compile(r"\b(f\.?c\.?|a\.?f\.?c\.?|c\.?f\.?|s\.?k\.?|j\.?k\.?|a\.?c\.?|s\.?c\.?|s\.?s\.?c\.?|s\.?l\.?|cfc|calcio|club|de futbol)\b", re.I)


def normalize(s):
    if not s:
        return ""
    s = s.replace("İ", "i").replace("ı", "i").replace("I", "i").lower()
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = re.sub(r"[^a-z0-9\s]", "", s)
    return re.sub(r"\s+", " ", s).strip()


def sade(s):
    """Şirket/altyapı eklerini atıp normalize eder: 'FC Bayern Munich II' → 'bayern munich'."""
    s = re.sub(r"\(.*?\)", " ", s or "")
    s = ALTYAPI_EKI.sub("", s.strip())
    s = SIRKET_EKI.sub(" ", s)
    s = ALTYAPI_EKI.sub("", s.strip())
    return normalize(s)


def takma_ad_haritasi():
    harita = {}
    try:
        metin = io.open(yol("lib", "clubAliases.js"), encoding="utf-8").read()
        bas = metin.index("CLUB_ALIAS_GROUPS = {")
        son = metin.index("\n};", bas)
        for satir in metin[bas:son].splitlines()[1:]:
            satir = satir.strip().rstrip(",")
            if not satir or satir.startswith("//") or ":" not in satir:
                continue
            kanonik, varyantlar = json.loads("{" + satir + "}").popitem()
            for v in varyantlar:
                harita[v] = kanonik
    except Exception as h:
        print("UYARI: clubAliases.js okunamadı (%s)" % h)
    return harita


def adaylar(ham):
    """`[[FC Schalke 04|Schalke 04]]` → ['Schalke 04', 'FC Schalke 04']"""
    s = re.sub(r"<ref[^>]*/>|<ref.*?</ref>", "", ham or "", flags=re.S)
    s = re.sub(r"<[^>]+>", "", s).replace("→", " ")
    s = re.sub(r"\{\{[^{}]*\}\}", " ", s)
    s = re.sub(r"\((loan|trial)\)", "", s, flags=re.I)
    out = []
    for ic in re.findall(r"\[\[([^\]]+)\]\]", s):
        if "|" in ic:
            hedef, etiket = ic.split("|", 1)
            out += [etiket.strip(), hedef.strip()]
        else:
            out.append(ic.strip())
    if not out:
        out.append(re.sub(r"[\[\]']", "", s).strip())
    return [x for x in out if x]


def yillar(ham):
    s = re.sub(r"\{\{0\|[^}]*\}\}", "", ham or "")
    y = [int(x) for x in re.findall(r"(?<!\d)(19\d\d|20\d\d)(?!\d)", s)]
    if not y:
        return None, None
    if len(y) == 1:
        return (None, y[0]) if re.match(r"^\s*[–—-]", s) else (y[0], y[0] if not re.search(r"[–—-]\s*$", s) else None)
    return y[0], y[1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--deneme", action="store_true", help="dosyaları değiştirme, sadece raporla")
    a = ap.parse_args()

    oyuncular = json.load(io.open(yol("lib", "players.json"), encoding="utf-8"))
    profiller = json.load(io.open(yol("lib", "playerProfiles.json"), encoding="utf-8"))
    fame = json.load(io.open(yol("lib", "playerFame.json"), encoding="utf-8"))
    ham_yol = yol("veri", "altyapi_ham.json")
    ham = json.load(io.open(ham_yol, encoding="utf-8")).get("oyuncu", {}) if os.path.exists(ham_yol) else {}
    if not ham:
        print("NOT: veri/altyapi_ham.json yok — sadece ELLE listesi uygulanacak (önce scripts/altyapi_cek.py).")
    takma = takma_ad_haritasi()
    kan = lambda k: takma.get(k, k)

    def unlu(p): return (fame.get(p["name"]) or [0])[0] >= OYUNCU_ESIK
    sayac = collections.Counter(kan(c) for p in oyuncular if unlu(p) for c in p["clubs"])
    unlu_kulup = [k for k, _ in sayac.most_common(200) if not ALTYAPI_EKI.search(k)][:UNLU_KULUP_SAYISI]
    anahtar = {}
    for k in unlu_kulup:
        for v in (k, sade(k)):
            anahtar.setdefault(normalize(v) if v == k else v, k)
    for v, k in takma.items():
        if k in unlu_kulup:
            anahtar.setdefault(normalize(v), k); anahtar.setdefault(sade(v), k)
    for v, k in EK_ESLEME.items():
        if k in unlu_kulup:
            anahtar.setdefault(v, k)

    def esle(ham_kulup):
        for c in adaylar(ham_kulup):
            for v in (normalize(kan(c)), sade(c)):
                if v in anahtar:
                    return anahtar[v]
        return None

    rapor, eslesmeyen = [], collections.Counter()
    eklenen_kulup = collections.Counter()
    degisen = 0
    for p in oyuncular:
        ad = p["name"]
        ek = [(k, b, s) for k, b, s in ELLE.get(ad, [])]
        h = ham.get(ad) or {}
        if unlu(p) and h.get("kulup"):
            for n in sorted(h["kulup"], key=lambda x: int(x)):
                k = esle(h["kulup"][n])
                if not k:
                    for c in adaylar(h["kulup"][n])[:1]:
                        eslesmeyen[c] += 1
                    continue
                b, s = yillar((h.get("yil") or {}).get(n, ""))
                if k not in [e[0] for e in ek]:
                    ek.append((k, b, s))
        mevcut = {kan(c) for c in p["clubs"]}
        yeni = [(k, b, s) for k, b, s in ek if kan(k) not in mevcut]
        if not yeni:
            continue
        n = len(yeni)
        p["clubs"] = [k for k, _, _ in yeni] + p["clubs"]
        pr = profiller.get(ad)
        if isinstance(pr, dict) and isinstance(pr.get("k"), list):
            pr["k"] = [[s[0] + n] + list(s[1:]) for s in pr["k"]]
            pr["k"] = [[i, b, s, None, None, "A"] for i, (_, b, s) in enumerate(yeni) if b] + pr["k"]
        degisen += 1
        for k, b, s in yeni:
            eklenen_kulup[k] += 1
            rapor.append([ad, k, b or "", s or "", " → ".join(p["clubs"][:n + 3])])

    print("Ünlü kulüp listesi (%d): %s" % (len(unlu_kulup), ", ".join(unlu_kulup)))
    print("\n%d oyuncuya altyapı kulübü eklendi (%d kayıt)." % (degisen, len(rapor)))
    print("En çok eklenen: " + ", ".join("%s %d" % x for x in eklenen_kulup.most_common(15)))
    for r in rapor[:25]:
        print("  %s: %s (%s–%s)" % tuple(r[:4]))
    os.makedirs(yol("veri"), exist_ok=True)
    with io.open(yol("veri", "altyapi_raporu.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["oyuncu", "eklenen_altyapi", "baslangic", "bitis", "yeni_kariyer_basi"])
        w.writerows(rapor)
        w.writerow([])
        w.writerow(["eslesmeyen (unlu sayilmayan) altyapi kulubu", "adet"])
        for k, v in eslesmeyen.most_common(80):
            w.writerow([k, v])
    print("Rapor: veri/altyapi_raporu.csv")

    if a.deneme:
        print("\n--deneme: hiçbir dosya değiştirilmedi.")
        return
    if degisen:
        io.open(yol("lib", "players.json"), "w", encoding="utf-8").write(json.dumps(oyuncular, ensure_ascii=False))
        io.open(yol("lib", "playerProfiles.json"), "w", encoding="utf-8").write(
            json.dumps(profiller, ensure_ascii=False, separators=(",", ":")))
        print("players.json ve playerProfiles.json güncellendi. Sıradaki:  python scripts/veri_paketle.py")


if __name__ == "__main__":
    main()
