// Headless test system for flat planets (flat-maps phase 2): two flat planets
// (one plain, one symmetric) and an ordinary sphere in one system.
//
//     server --headless --state flat_benchmark --no-waiting --time-limit 3 --disable-replays
//
// Set PA_CSG_DUMP_DIR to also write CSG comparison dumps (tools/compare_csg_dumps.py).
exports.config = {
    paused: false,
    maxClients: 16,
    armies: [
        {
            name: "SkyNet 1",
            commander: "/pa/units/commanders/imperial_delta/imperial_delta.json",
            primary_color: [210, 50, 44],
            secondary_color: [51, 151, 197],
            econ_rate: 1
        },
        {
            name: "SkyNet 2",
            commander: "/pa/units/commanders/imperial_delta/imperial_delta.json",
            primary_color: [182, 54, 182],
            secondary_color: [219, 217, 37],
            econ_rate: 1
        }
    ],
    system: {
        name: "Flat Test System",
        description: "Flat planets alongside a sphere",
        planets: [
            {
                // a plain flat planet: 2400 x 1600 m, top face at z = 500
                name: "Flatland",
                starting_planet: false,
                mass: 5000,
                position: [33928.65625, 23136.615234375],
                velocity: [-12.362159729003906, 142.41769409179688],
                required_thrust_to_move: 0,
                generator: {
                    shape: "flat",
                    width: 2400,
                    length: 1600,
                    seed: 4242,
                    radius: 500,
                    heightRange: 30,
                    waterHeight: 40,
                    temperature: 50,
                    metalDensity: 50,
                    metalClusters: 50,
                    biomeScale: 100,
                    biome: "earth"
                }
            },
            {
                // a symmetric flat planet (terrain, brushes, metal and starts rotated 180 degrees)
                name: "Mesa",
                starting_planet: true,
                mass: 5000,
                position: [9795.900390625, 21808.18359375],
                velocity: [-3.3668212890625, -19.79387664794922],
                required_thrust_to_move: 0,
                generator: {
                    shape: "flat",
                    width: 2000,
                    length: 1400,
                    seed: 1789,
                    radius: 600,
                    heightRange: 25,
                    waterHeight: 20,
                    temperature: 100,
                    metalDensity: 40,
                    metalClusters: 40,
                    biomeScale: 100,
                    biome: "desert",
                    symmetryType: "terrain and CSG",
                    flatSymmetry: "rotate_180",
                    symmetricalMetal: true,
                    symmetricalStarts: true
                }
            },
            {
                // an ordinary sphere
                name: "Joyeuse",
                starting_planet: true,
                mass: 5000,
                position: [32692.984375, 48754.07421875],
                velocity: [-184.58935546875, 134.19984436035156],
                required_thrust_to_move: 0,
                generator: {
                    seed: 11468,
                    radius: 450,
                    heightRange: 11,
                    waterHeight: 50,
                    temperature: 0,
                    metalDensity: 30,
                    metalClusters: 30,
                    biomeScale: 100,
                    biome: "earth"
                }
            }
        ]
    }
};
