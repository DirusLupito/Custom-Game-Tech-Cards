// Headless flat-planet test (flat-maps phase 2): builds the system in
// flat_benchmark_config.js (two flat planets and a sphere) and runs the sim,
// like the benchmark state.
var console = require('console'); // temporary workaround
var main = require('main');
var utils = require('utils');
var _ = require('thirdparty/lodash');

function fixupConfig(gameConfig) {
    gameConfig.armies = gameConfig.armies || [];
}

function loadConfig(gameConfig) {
    fixupConfig(gameConfig);

    var systemConfig = gameConfig.system;
    sim.systemName = systemConfig.name;
    sim.planets = systemConfig.planets;
    sim.paused = true;
    sim.create();
}

exports.url = 'coui://ui/main/game/live_game/live_game.html';
exports.enter = function() {
    // flat planets need --flat-maps (libs/planet/flat_maps_option.h): without it
    // the server refuses them and the sim would never be ready
    if (!require('sim_utils').flatMapsEnabled) {
        console.error('The flat_benchmark state needs --flat-maps');
        server.exit();
        return;
    }

    server.maxClients = 0;
    server.beacon = {
        full: true,
        players: 0,
        max_players: 0,
        mode: "FlatBenchmark",
    };

    var valgrindConfig = require('flat_benchmark_config').config;
    loadConfig(valgrindConfig);

    var playingState = main.loadState('valgrind_playing');
    if (sim.ready)
        main.setState(playingState, valgrindConfig);
    else {
        utils.pushCallback(sim, 'onReady', function (onReady) {
            sim.onReady.pop();
            main.setState(playingState, valgrindConfig);
            return onReady;
        });
    }
};
