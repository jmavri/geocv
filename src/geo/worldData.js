// loads natural earth topojson and returns GeoJSON features
import { feature } from "topojson-client";

export async function loadWorld110m(url = "/data/world-110m.json") {
    const topo = await (await fetch(url)).json();

    const obj = topo.objects.countries || topo.objects.ne_110m_admin_0_countries;
    if (!obj) throw new Error("World topo: countries object not found");
    const feats = feature(topo, obj);
    return feats.features;
}

/**
 * Lädt Features aus einer TopoJSON-Datei.
 * objectCandidates: string | string[]  -> Name(n) des Topo-Objects
 */
export async function loadTopoFeatures(url, objectCandidates) {
    const topo = await (await fetch(url)).json();

    const candidates = Array.isArray(objectCandidates)
        ? objectCandidates
        : [objectCandidates];

    const objName = candidates.find((k) => topo.objects?.[k]);
    if (!objName) {
        const keys = Object.keys(topo.objects || {});
        throw new Error(`Topo object not found. Tried: ${candidates.join(", ")}. Available: ${keys.join(", ")}`);
    }
    const feats = feature(topo, topo.objects[objName]);
    return feats.features;
}