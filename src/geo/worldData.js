// loads natural earth topojson and returns GeoJSON features
import { feature } from "topojson-client";

export async function loadWorld110m(url = "/data/world-110m.json") {
    const topo = await (await fetch(url)).json();

    const obj = topo.objects.countries || topo.objects.ne_110m_admin_0_countries;
    if (!obj) throw new Error("World topo: countries object not found");
    const feats = feature(topo, obj);
    return feats.features;
}