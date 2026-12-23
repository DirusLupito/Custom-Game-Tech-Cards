// AI vs AI test systems for flat planets (flat-maps phase 3), used by the
// flat_ai and flat_ai_symmetric server states:
//
//     PA_FLAT_DEBUG=1 server --headless --state flat_ai --no-waiting --time-limit 600 --disable-replays
//
// Both armies are AI and start on a flat planet. PA_FLAT_DEBUG=1 logs
// "[flat-debug]" lines (see libs/pasim/flat_debug.h).
function armies() {
    return [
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
    ];
}

// A plain flat starting planet and a small flat planet next to it (somewhere
// for orbital and interplanetary units to go).
exports.plain = {
    paused: false,
    maxClients: 16,
    armies: armies(),
    system: {
        name: "Flat AI Test System",
        description: "Two AI armies on a flat planet",
        planets: [
            {
                // 2400 x 1600 m, top face at z = 500
                name: "Flatland",
                starting_planet: true,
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
                // a small flat planet, 1200 x 900 m
                name: "Plateau",
                starting_planet: false,
                mass: 5000,
                position: [9795.900390625, 21808.18359375],
                velocity: [-3.3668212890625, -19.79387664794922],
                required_thrust_to_move: 0,
                generator: {
                    shape: "flat",
                    width: 1200,
                    length: 900,
                    seed: 77,
                    radius: 400,
                    heightRange: 20,
                    waterHeight: 0,
                    temperature: 50,
                    metalDensity: 50,
                    metalClusters: 50,
                    biomeScale: 100,
                    biome: "earth"
                }
            }
        ]
    }
};

// One symmetric flat planet (terrain, brushes, metal and starts rotated 180 degrees).
exports.symmetric = {
    paused: false,
    maxClients: 16,
    armies: armies(),
    system: {
        name: "Flat AI Symmetric Test System",
        description: "Two AI armies on a symmetric flat planet",
        planets: [
            {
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
            }
        ]
    }
};

// The control: the same two AI armies on a sphere of a similar area (and a
// small sphere next to it), to compare logs and army sizes with (state
// flat_ai_sphere).
exports.sphere = {
    paused: false,
    maxClients: 16,
    armies: armies(),
    system: {
        name: "Flat AI Control System",
        description: "Two AI armies on a sphere",
        planets: [
            {
                name: "Roundland",
                starting_planet: true,
                mass: 5000,
                position: [33928.65625, 23136.615234375],
                velocity: [-12.362159729003906, 142.41769409179688],
                required_thrust_to_move: 0,
                generator: {
                    seed: 4242,
                    radius: 550,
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
                name: "Pebble",
                starting_planet: false,
                mass: 5000,
                position: [9795.900390625, 21808.18359375],
                velocity: [-3.3668212890625, -19.79387664794922],
                required_thrust_to_move: 0,
                generator: {
                    seed: 77,
                    radius: 300,
                    heightRange: 20,
                    waterHeight: 0,
                    temperature: 50,
                    metalDensity: 50,
                    metalClusters: 50,
                    biomeScale: 100,
                    biome: "earth"
                }
            }
        ]
    }
};
