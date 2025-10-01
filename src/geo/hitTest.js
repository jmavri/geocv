import { geoContains } from "d3";

export function findCountryAtLonLat(features, lonlat) {
    return features.find(f => geoContains(f, lonlat)) || null;
}