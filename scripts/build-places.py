"""Build Sewa's compact Sri Lanka places file from GeoNames dumps.

Download from https://download.geonames.org/export/dump/ (CC BY 4.0) into an
empty folder outside the repo: LK.zip (unzip to geo/LK.txt),
alternatenames/LK.zip (unzip to alt/LK.txt) and admin2Codes.txt. Then:

  python3 -I scripts/build-places.py <geo/LK.txt> <alt/LK.txt> <admin2Codes.txt> src/data/lk-places.json

The GeoNames files are treated as untrusted: every field is checked and
cleaned, nothing from them is executed or used as a path.
"""
import json
import math
import re
import sys
import unicodedata

GEO, ALT, ADMIN2, OUT = sys.argv[1:5]

LAT_MIN, LAT_MAX, LNG_MIN, LNG_MAX = 5.7, 10.0, 79.4, 82.1

WEIGHT = {"PPLC": 5, "PPLA": 4, "PPLA2": 3, "PPLA3": 3, "PPLA4": 3, "PPLA5": 3,
          "PPL": 2, "PPLF": 2, "PPLL": 2, "PPLS": 2, "PPLR": 2, "PPLX": 1}

CTRL = re.compile(r"[\x00-\x1f\x7f​  ﻿]")


def clean(s, max_len=80):
    s = CTRL.sub("", s or "")
    s = re.sub(r"\s+", " ", s).strip()
    if not s or len(s) > max_len:
        return ""
    if any(c in s for c in "<>{}[]\\|`\"$"):
        return ""
    return s


def fold(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = re.sub(r"[̀-ͯ]", "", s)
    s = s.replace("‍", "").replace("‌", "")
    s = re.sub(r"\b0+(\d)", r"\1", s)
    s = re.sub(r"[^\w]+", " ", s).strip()
    return s


def num(s, lo, hi):
    try:
        v = float(s)
    except ValueError:
        return None
    if not math.isfinite(v) or v < lo or v > hi:
        return None
    return round(v, 5)


def km(a, b):
    dlat = math.radians(b[0] - a[0])
    dlng = math.radians(b[1] - a[1])
    x = math.sin(dlat / 2) ** 2 + math.cos(math.radians(a[0])) * math.cos(math.radians(b[0])) * math.sin(dlng / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(min(1, x)))


def is_sinhala(s):
    return bool(re.fullmatch(r"[඀-෿‍\s,.\-()]+", s))


def is_tamil(s):
    return bool(re.fullmatch(r"[஀-௿\s,.\-()]+", s))


def starts_ok(s):
    # A name starting with a vowel sign is a broken encoding (seen in the data).
    return unicodedata.category(s[0]) not in ("Mn", "Mc")


def latin(s):
    return bool(re.fullmatch(r"[A-Za-zÀ-ɏ' .\-()]+", s))


# --- districts (admin2) ---------------------------------------------------------
districts = {}  # "36.11" -> {"en", "gid"}
with open(ADMIN2, encoding="utf-8", errors="replace") as f:
    for line in f:
        parts = line.rstrip("\n").split("\t")
        if len(parts) < 4 or not parts[0].startswith("LK."):
            continue
        m = re.fullmatch(r"LK\.(\d{1,3})\.(\d{1,3})", parts[0])
        name = clean(parts[2] or parts[1])
        if not m or not name or not parts[3].isdigit():
            continue
        en = re.sub(r"\s+District$", "", name)
        districts[f"{m.group(1)}.{m.group(2)}"] = {"en": en, "gid": parts[3]}

# --- features ------------------------------------------------------------------
rows = []
adm4 = {}
with open(GEO, encoding="utf-8", errors="replace") as f:
    for line in f:
        p = line.rstrip("\n").split("\t")
        if len(p) < 19 or not p[0].isdigit():
            continue
        lat = num(p[4], LAT_MIN, LAT_MAX)
        lng = num(p[5], LNG_MIN, LNG_MAX)
        name = clean(p[1])
        if lat is None or lng is None or not name:
            continue
        pop = int(p[14]) if p[14].isdigit() and len(p[14]) < 9 else 0
        feat = {"gid": p[0], "name": name, "lat": lat, "lng": lng, "cls": p[6], "code": p[7],
                "a1": p[10] if p[10].isdigit() else "", "a2": p[11] if p[11].isdigit() else "", "pop": pop}
        if p[6] == "P" and p[7] in WEIGHT:
            rows.append(feat)
        elif p[6] == "A" and p[7] == "ADM4":
            adm4[p[0]] = feat

# --- alternate names -----------------------------------------------------------
alt = {}
with open(ALT, encoding="utf-8", errors="replace") as f:
    for line in f:
        p = line.rstrip("\n").split("\t")
        if len(p) < 8 or not p[1].isdigit():
            continue
        if p[7] == "1":  # historic
            continue
        lang, name = p[2], clean(p[3], 60)
        if not name:
            continue
        a = alt.setdefault(p[1], {"si": [], "ta": [], "lat": [], "n": 0})
        a["n"] += 1
        pref = p[4] == "1"
        if lang == "si" and is_sinhala(name) and starts_ok(name):
            a["si"].append((pref, name))
        elif lang == "ta" and is_tamil(name) and starts_ok(name):
            a["ta"].append((pref, name))
        elif lang in ("", "en") and latin(name) and "District" not in name:
            a["lat"].append(name)


def pick(cands):
    if not cands:
        return ""
    pref = [n for ok, n in cands if ok]
    # Without a preferred name, the shortest (longer ones add "ancient city" and the like).
    return pref[-1] if pref else min((n for _, n in cands), key=len)


# The 25 districts' Sinhala and Tamil names (GeoNames has gaps and odd spellings here).
DISTRICT_NAMES = {
    "Ampara": ("අම්පාර", "அம்பாறை"), "Anuradhapura": ("අනුරාධපුර", "அனுராதபுரம்"),
    "Badulla": ("බදුල්ල", "பதுளை"), "Batticaloa": ("මඩකලපුව", "மட்டக்களப்பு"),
    "Colombo": ("කොළඹ", "கொழும்பு"), "Galle": ("ගාල්ල", "காலி"), "Gampaha": ("ගම්පහ", "கம்பஹா"),
    "Hambantota": ("හම්බන්තොට", "அம்பாந்தோட்டை"), "Jaffna": ("යාපනය", "யாழ்ப்பாணம்"),
    "Kalutara": ("කළුතර", "களுத்துறை"), "Kandy": ("මහනුවර", "கண்டி"), "Kegalle": ("කෑගල්ල", "கேகாலை"),
    "Kilinochchi": ("කිලිනොච්චිය", "கிளிநொச்சி"), "Kurunegala": ("කුරුණෑගල", "குருநாகல்"),
    "Mannar": ("මන්නාරම", "மன்னார்"), "Matale": ("මාතලේ", "மாத்தளை"), "Matara": ("මාතර", "மாத்தறை"),
    "Moneragala": ("මොණරාගල", "மொனராகலை"), "Mullaitivu": ("මුලතිව්", "முல்லைத்தீவு"),
    "Nuwara Eliya": ("නුවරඑළිය", "நுவரெலியா"), "Polonnaruwa": ("පොළොන්නරුව", "பொலன்னறுவை"),
    "Puttalam": ("පුත්තලම", "புத்தளம்"), "Ratnapura": ("රත්නපුර", "இரத்தினபுரி"),
    "Trincomalee": ("ත්\u200dරිකුණාමලය", "திருகோணமலை"), "Vavuniya": ("වවුනියාව", "வவுனியா"),
}
dist_list = []
dist_index = {}
for code, d in sorted(districts.items(), key=lambda kv: kv[1]["en"]):
    si, ta = DISTRICT_NAMES[d["en"]]
    dist_index[code] = len(dist_list)
    dist_list.append([d["en"], si, ta])

# Fill in missing districts from the nearest place that has one (same province first).
known = [r for r in rows if f"{r['a1']}.{r['a2']}" in dist_index]


def district_of(r):
    code = f"{r['a1']}.{r['a2']}"
    if code in dist_index:
        return dist_index[code]
    same = [k for k in known if k["a1"] == r["a1"]] or known
    best = min(same, key=lambda k: (k["lat"] - r["lat"]) ** 2 + (k["lng"] - r["lng"]) ** 2)
    return dist_index[f"{best['a1']}.{best['a2']}"]


def aliases_for(gid, name):
    out = []
    seen = {fold(name)}
    for n in alt.get(gid, {}).get("lat", []):
        k = fold(n)
        if k and k not in seen:
            seen.add(k)
            out.append(n)
    return out[:4]


# --- Colombo 01 to 15 -----------------------------------------------------------
ZONES = [
    (1, "Fort", "1246686"), (2, "Slave Island", "1227667"), (3, "Kollupitiya", "1239613"),
    (4, "Bambalapitiya", "1250447"), (5, "Havelock Town", "1244582"), (6, "Wellawatte", "1223573"),
    (7, "Cinnamon Gardens", "1249028"), (8, "Borella", "7545331"), (9, "Dematagoda", "1248301"),
    (10, "Maradana", "1236097"), (11, "Pettah", "1230317"), (12, "Hulftsdorp", None),
    (13, "Kotahena", "7545307"), (14, "Grandpass", "1245277"), (15, "Mattakkuliya", "1235821"),
]
# Sinhala and Tamil names of the zones' areas, where GeoNames has none.
ZONE_NAMES = {
    1: ("කොටුව", "கோட்டை"), 2: ("කොම්පඤ්ඤ වීදිය", "கொம்பனித்தெரு"), 3: ("කොල්ලුපිටිය", "கொள்ளுப்பிட்டி"),
    4: ("බම්බලපිටිය", "பம்பலப்பிட்டி"), 5: ("තිඹිරිගස්යාය", "ஹெவ்லொக் நகரம்"), 6: ("වැල්ලවත්ත", "வெள்ளவத்தை"),
    7: ("කුරුඳුවත්ත", "கறுவாத்தோட்டம்"), 8: ("බොරැල්ල", "பொரளை"), 9: ("දෙමටගොඩ", "தெமட்டகொடை"),
    10: ("මරදාන", "மருதானை"), 11: ("පිටකොටුව", "புறக்கோட்டை"), 12: ("අලුත්කඩේ", "புதுக்கடை"),
    13: ("කොටහේන", "கொட்டாஞ்சேனை"), 14: ("ග්‍රෑන්ඩ්පාස්", "கிராண்ட்பாஸ்"), 15: ("මට්ටක්කුලිය", "மட்டக்குளி"),
}
# Hulftsdorp has no GeoNames entry: the centre of the court complex there.
HULFTSDORP = (6.9408, 79.8606)
# Spellings people also use for a zone's area.
ZONE_ALIASES = {2: ["Kompannaveediya"], 5: ["Thimbirigasyaya", "Narahenpita", "Kirulapone"], 6: ["Wellawatta"],
                12: ["Aluthkade"], 15: ["Modara", "Mutwal"]}
by_gid = {r["gid"]: r for r in rows}
by_gid.update({k: v for k, v in adm4.items() if k not in by_gid})
COLOMBO_GID = "1248991"
colombo_alt = alt.get(COLOMBO_GID, {"si": [], "ta": []})
col_si, col_ta = pick(colombo_alt["si"]), pick(colombo_alt["ta"])


def rank_of(pop, code, gid, a1=""):
    # Population first, then the kind of place, then how many other names it
    # has (a rough sign of how well known it is). GeoNames has no population
    # for most of Colombo's suburbs, so the Western Province gets a head start
    # among places without one.
    known = alt.get(gid, {}).get("n", 0) + (6 if a1 == "36" else 0)
    return pop * 100 + WEIGHT[code] * 10 + min(9, known)


colombo_rank = rank_of(by_gid[COLOMBO_GID]["pop"], "PPLC", COLOMBO_GID)
colombo_district = dist_index["36.11"]

out = []
used = set()
for n, place, gid in ZONES:
    src = by_gid.get(gid) if gid else None
    lat, lng = (src["lat"], src["lng"]) if src else HULFTSDORP
    a = alt.get(gid or "", {"si": [], "ta": []})
    psi, pta = pick(a["si"]) or ZONE_NAMES[n][0], pick(a["ta"]) or ZONE_NAMES[n][1]
    zz = f"{n:02d}"
    if gid:
        used.add(gid)
    names = [place] + ZONE_ALIASES.get(n, []) + (aliases_for(gid, place) if gid else [])
    out.append({
        "id": f"colombo-{zz}", "name": f"Colombo {zz}, {place}",
        "si": f"{col_si} {zz}, {psi or place}", "ta": f"{col_ta} {zz}, {pta or place}",
        "d": colombo_district, "lat": lat, "lng": lng,
        # Just below Colombo itself, in zone order.
        "rank": colombo_rank - 100 * n, "aka": list(dict.fromkeys(names))[:5],
    })

# Well-known towns that GeoNames lists only as divisions, not as places.
EXTRAS = [("11985160", "Mount Lavinia")]
for gid, name in EXTRAS:
    r = dict(adm4[gid])
    r["name"], r["code"], r["pop"] = name, "PPLA3", 0
    rows.append(r)

# --- populated places, deduplicated ----------------------------------------------
cands = []
# The spelling people use, where GeoNames leads with another one (GeoNames'
# own name stays searchable as an alias).
NAME_OVERRIDES = {"1236571": "Malabe"}  # GeoNames: Malambe

for r in rows:
    if r["gid"] in used:
        continue
    a = alt.get(r["gid"], {"si": [], "ta": []})
    name = NAME_OVERRIDES.get(r["gid"], r["name"])
    aka = aliases_for(r["gid"], name)
    if name != r["name"]:
        aka = list(dict.fromkeys([r["name"]] + aka))[:4]
    cands.append({
        "id": f"gn-{r['gid']}", "name": name, "si": pick(a["si"]), "ta": pick(a["ta"]),
        "d": district_of(r), "lat": r["lat"], "lng": r["lng"],
        "rank": rank_of(r["pop"], r["code"], r["gid"], r["a1"]), "aka": aka,
    })
cands.sort(key=lambda c: (-c["rank"], c["name"]))
kept = {}
dropped = 0
for c in cands:
    key = (fold(c["name"]), c["d"])
    group = kept.setdefault(key, [])
    if any(km((g["lat"], g["lng"]), (c["lat"], c["lng"])) < 2 for g in group):
        dropped += 1
        continue
    group.append(c)
    out.append(c)

out.sort(key=lambda c: (-c["rank"], c["name"]))
ids = [c["id"] for c in out]
assert len(ids) == len(set(ids))

data = {
    "source": "GeoNames (www.geonames.org), CC BY 4.0. Colombo 01 to 15 added by Sewa.",
    "fields": ["id", "name", "nameSi", "nameTa", "district", "lat", "lng", "rank", "aliases"],
    "districts": dist_list,
    "places": [[c["id"], c["name"], c["si"], c["ta"], c["d"], c["lat"], c["lng"], c["rank"], "|".join(c["aka"])]
               for c in out],
}
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"places {len(out)} dropped {dropped} districts {len(dist_list)}")
for d in dist_list:
    print("  ", d)
for c in out[:40]:
    print("  ", c["id"], c["name"], c["si"], c["ta"], dist_list[c["d"]][0], c["rank"], c["aka"])
