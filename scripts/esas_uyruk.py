"""
ESAS UYRUK — Paket 47 (14 Aralık 2026)
Kerem: "hakimi ispanyol sayılıyor ya mesela sayılmasın, esas vatandaşlığı
sayılsın. 1 sadece."

Ülke eşleşmeleri (Kulüp × Ülke, XOX ülke satırları, Kim Bu ÜLKE ipucu, kadro
ipucu) artık her oyuncu için TEK bir "esas" ülke kullanıyor. Kural
(lib/esasUyruk.js):
  1. A milli takımda oynadıysa: oynadığı SON milli takım
     (Hakimi → Fas, Brahim Díaz → Fas, Diego Costa → İspanya, Kenan Yıldız → Türkiye).
  2. Milli takımı yoksa ve tek vatandaşlığı varsa: o.
  3. Milli takımı yok, birden çok vatandaşlığı var (~1.500 oyuncu): kulüplerinin
     en çok hangi ülkede olduğuna bakılır (Almanya doğumlu, kariyeri Türkiye'de
     geçen oyuncu → Türkiye). Eşitlikte listedeki ilk ülke.
Bu script yalnız 3. durumu önceden hesaplayıp lib/esasUyruk.json'a yazar
(uygulama kulüp-ülke tablosunu bunun için yüklemesin). ELLE DÜZELTME de oraya:
ELLE sözlüğüne "Ad Soyad": "Ülke" ekle, script'i yeniden çalıştır.

Çalıştırma:  python scripts/esas_uyruk.py
"""
import json, re, os
from collections import Counter

KOK = os.path.join(os.path.dirname(__file__), "..")
def yol(*p): return os.path.join(KOK, *p)

ELLE = {
    # "Oyuncu Adı": "Ülke",
}

def js_nesne(dosya):
    s = open(dosya, encoding="utf-8").read()
    return json.loads(s[s.index("{"): s.rindex("}") + 1])

uyruk = js_nesne(yol("lib", "playerNationality.js"))
milli = json.load(open(yol("lib", "playerNationalTeams.json"), encoding="utf-8"))
kulup_ulke = json.load(open(yol("lib", "clubCountries.json"), encoding="utf-8"))
oyuncular = json.load(open(yol("lib", "players.json"), encoding="utf-8"))
kulupler = {p["name"]: p["clubs"] for p in oyuncular}

BIRLESIK = {"England", "Scotland", "Wales", "Northern Ireland"}

def ulke_eslesir(kulup_ulkesi, ulke):
    if kulup_ulkesi == ulke: return True
    return kulup_ulkesi == "United Kingdom" and ulke in BIRLESIK

cikti = {}
for ad, liste in uyruk.items():
    if milli.get(ad) or not liste or len(liste) < 2:
        continue
    sayac = Counter()
    for k in kulupler.get(ad, []):
        ku = kulup_ulke.get(k)
        if not ku: continue
        for u in liste:
            if ulke_eslesir(ku, u): sayac[u] += 1
    if sayac:
        en = max(sayac.values())
        secim = next(u for u in liste if sayac[u] == en)
    else:
        secim = liste[0]
    cikti[ad] = secim
cikti.update(ELLE)

with open(yol("lib", "esasUyruk.json"), "w", encoding="utf-8") as f:
    json.dump(dict(sorted(cikti.items())), f, ensure_ascii=False, separators=(",", ":"))
print(f"lib/esasUyruk.json: {len(cikti)} oyuncu (çok vatandaşlıklı, milli takımsız)")
