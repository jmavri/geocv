import countries from "world-countries";

const byA3 = new Map(countries.map(c => [c.cca3.toLowerCase(), c.cca2.toLowerCase()]));
const byName = new Map(
    countries.flatMap(c => {
        const names = [c.name.common, c.name.official, ...(c.altSpellings || [])].filter(Boolean);
        return names.map(n => [norm(n), c.cca2.toLowerCase()]);
    })
);

const OVERRIDES = new Map([
    ["kosovo", "xk"],
    ["ivorycoast", "ci"], ["cotedivoire", "ci"],
    ["democraticrepublicofthecongo", "cd"], ["republicofthecongo", "cg"],
    ["russia", "ru"], ["southkorea", "kr"], ["northkorea", "kp"],
    ["tanzania", "tz"], ["capeverde", "cv"], ["eswatini", "sz"], ["syria", "sy"],
]);

export function resolveFlagCode(feature) {
    if (!feature) return null;
    const p = feature.properties || {};

    // 1) Direktes ISO2-Feld?
    const iso2 = p.iso_a2 || p.iso2;
    if (typeof iso2 === "string" && iso2.length === 2) return iso2.toLowerCase();

    // 2) ISO3 → ISO2
    const a3 = (p.adm0_a3 || p.iso_a3 || p.gu_a3 || p.sov_a3 || feature.id || "")
        .toString().toLowerCase();
    if (byA3.has(a3)) return byA3.get(a3);

    // 3) Name matchen (mit Overrides)
    const name = p.name_long || p.formal_en || p.name || p.admin || "";
    const key = norm(name);
    if (OVERRIDES.has(key)) return OVERRIDES.get(key);
    if (byName.has(key)) return byName.get(key);

    return null;
}

function norm(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
}
