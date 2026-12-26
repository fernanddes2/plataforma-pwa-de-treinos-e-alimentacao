"""Gera src/data/taco.json a partir do JSON da TACO (NEPA/UNICAMP).
Uso: python3 -I scripts/build-taco.py TACO.json src/data/taco.json
Saída: [id, nome, categoria, kcal, proteína, carboidrato, gordura, fibra] por 100 g."""
import json, sys

def num(v):
    if isinstance(v, (int, float)): return round(max(v, 0), 1)
    return 0 if v in ("NA", "Tr", "", None) else None   # "*" = valor em reavaliação

out, skipped = [], []
for x in json.load(open(sys.argv[1], encoding="utf-8")):
    vals = [num(x[k]) for k in ("energy_kcal", "protein_g", "carbohydrate_g", "lipid_g")]
    if any(v is None for v in vals):
        skipped.append(x["description"]); continue
    out.append([x["id"], x["description"].strip(), x["category"], *vals, num(x["fiber_g"]) or 0])
with open(sys.argv[2], "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
print(len(out), "alimentos; sem energia/macros na fonte:", skipped)
