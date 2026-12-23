// Headless AI vs AI test on a flat planet (flat-maps phase 3): builds the
// "symmetric" system in flat_ai_config.js and runs it with two AI armies (the
// valgrind_playing state, like benchmark and flat_benchmark).
//
//     PA_FLAT_DEBUG=1 server --headless --state flat_ai_symmetric --no-waiting --time-limit 600 --disable-replays
var console = require('console'); // temporary workaround
var main = require('main');
var content_manager = require('content_manager');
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
        console.error('The flat_ai_symmetric state needs --flat-maps');
        server.exit();
        return;
    }

    // The AI needs the Titans content: with the base content alone the
    // commander cannot build factories (as in the benchmark state), so the
    // armies would never grow. Same as running with --game-mode PAExpansion1:...
    content_manager.setRequiredContent(['PAExpansion1']);

    server.maxClients = 0;
    server.beacon = {
        full: true,
        players: 0,
        max_players: 0,
        mode: "FlatAI",
    };

    var gameConfig = require('flat_ai_config').symmetric;
    loadConfig(gameConfig);

    var playingState = main.loadState('valgrind_playing');
    if (sim.ready)
        main.setState(playingState, gameConfig);
    else {
        utils.pushCallback(sim, 'onReady', function (onReady) {
            sim.onReady.pop();
            main.setState(playingState, gameConfig);
            return onReady;
        });
    }
};
