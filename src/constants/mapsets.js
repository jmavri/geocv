// src/constants/mapsets.js
export const MAPSETS = [
    {
        id: "world",
        label: "World",
        url: "/data/world-110m.json",
        objects: ["countries", "ne_110m_admin_0_countries"],
    },
    {
        id: "africa",
        label: "Africa",
        url: "/data/africa.json",
        objects: ["countries", "ne_110m_admin_0_countries"],
    },
    {
        id: "europe",
        label: "Europe",
        url: "/data/europe.json",
        objects: ["countries", "ne_110m_admin_0_countries"],
    },
    {
        id: "asia",
        label: "Asia",
        url: "/data/asia.json",
        objects: ["countries", "ne_110m_admin_0_countries"],
    },
    {
        id: "north_america",
        label: "North America",
        url: "/data/north_america.json",
        objects: ["countries", "ne_110m_admin_0_countries"],
    },
    {
        id: "south_america",
        label: "South America",
        url: "/data/south_america.json",
        objects: ["countries", "ne_110m_admin_0_countries"],
    },
        {
        id: "oceania",
        label: "Oceania",
        url: "/data/oceania.json",
        objects: ["countries", "ne_110m_admin_0_countries"],
    },

    // Optional: weitere (z. B. einzelne Kontinente)
    // { id: 'europe', label: 'Europe', url: '/data/europe-110m.json', objects: ['countries'] }
];
